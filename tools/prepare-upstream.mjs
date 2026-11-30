#!/usr/bin/env node
// Prepare exact published packages in a disposable directory. No consumer writes.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { inflateRawSync } from "node:zlib";
import { hash, requireThat } from "../src/util.mjs";
const MAX_ARCHIVE = 32 * 1024 * 1024;
const MAX_EXPANDED = 64 * 1024 * 1024;

export function verifiedEntries(payload, pin, folder) {
  requireThat(
    payload.length <= MAX_ARCHIVE && hash(payload) === pin.archive_sha256,
    "upstream_archive_identity",
  );
  // Read central directory, then each matching local header. Reject ZIP64/multi-disk,
  // encrypted entries, ambiguous paths and special files before writing any package.
  let end = -1;
  for (
    let i = payload.length - 22;
    i >= Math.max(0, payload.length - 65557);
    i--
  )
    if (
      payload.readUInt32LE(i) === 0x06054b50 &&
      i + 22 + payload.readUInt16LE(i + 20) === payload.length
    ) {
      end = i;
      break;
    }
  requireThat(end >= 0, "upstream_zip_invalid");
  const count = payload.readUInt16LE(end + 10),
    start = payload.readUInt32LE(end + 16);
  requireThat(
    payload.readUInt16LE(end + 4) === 0 &&
      payload.readUInt16LE(end + 6) === 0 &&
      payload.readUInt16LE(end + 8) === count &&
      count > 0 &&
      count <= 2000 &&
      start + payload.readUInt32LE(end + 12) === end,
    "upstream_zip_invalid",
  );
  const entries = new Map(),
    ranges = [];
  let offset = start,
    expanded = 0;
  for (let i = 0; i < count; i++) {
    requireThat(
      offset + 46 <= end && payload.readUInt32LE(offset) === 0x02014b50,
      "upstream_zip_invalid",
    );
    const flags = payload.readUInt16LE(offset + 8),
      method = payload.readUInt16LE(offset + 10),
      compressed = payload.readUInt32LE(offset + 20),
      size = payload.readUInt32LE(offset + 24),
      length = payload.readUInt16LE(offset + 28),
      extra = payload.readUInt16LE(offset + 30),
      comment = payload.readUInt16LE(offset + 32),
      local = payload.readUInt32LE(offset + 42),
      mode = payload.readUInt32LE(offset + 38) >>> 16;
    requireThat(
      offset + 46 + length + extra + comment <= end &&
        payload.readUInt16LE(offset + 34) === 0 &&
        !(flags & ~0x808) &&
        [0, 8].includes(method) &&
        size !== 0xffffffff &&
        compressed !== 0xffffffff,
      "upstream_zip_invalid",
    );
    const rawName = payload.subarray(offset + 46, offset + 46 + length),
      name = new TextDecoder("utf-8", { fatal: true }).decode(rawName),
      parts = name.split("/");
    requireThat(
      parts.length >= 2 &&
        parts[0] === folder &&
        parts.every((p) => p && p !== "." && p !== "..") &&
        !/[\\:\x00-\x1f]/.test(name) &&
        !entries.has(name) &&
        [0, 0o100000].includes(mode & 0o170000),
      "upstream_zip_path",
    );
    expanded += size;
    requireThat(
      expanded <= MAX_EXPANDED &&
        local + 30 <= start &&
        payload.readUInt32LE(local) === 0x04034b50 &&
        payload.readUInt16LE(local + 6) === flags &&
        payload.readUInt16LE(local + 8) === method,
      "upstream_zip_invalid",
    );
    const localLength = payload.readUInt16LE(local + 26),
      localExtra = payload.readUInt16LE(local + 28),
      dataStart = local + 30 + localLength + localExtra,
      dataEnd = dataStart + compressed;
    requireThat(
      dataEnd <= start &&
        payload.subarray(local + 30, local + 30 + localLength).equals(rawName),
      "upstream_zip_invalid",
    );
    if (!(flags & 8))
      requireThat(
        payload.readUInt32LE(local + 18) === compressed &&
          payload.readUInt32LE(local + 22) === size,
        "upstream_zip_invalid",
      );
    ranges.push([local, dataEnd]);
    const data =
      method === 0
        ? payload.subarray(dataStart, dataEnd)
        : inflateRawSync(payload.subarray(dataStart, dataEnd), {
            maxOutputLength: Math.max(1, size),
          });
    requireThat(data.length === size, "upstream_zip_size");
    entries.set(name, data);
    offset += 46 + length + extra + comment;
  }
  requireThat(offset === end, "upstream_zip_invalid");
  ranges.sort((a, b) => a[0] - b[0]);
  requireThat(
    ranges.every((r, i) => i === 0 || r[0] >= ranges[i - 1][1]),
    "upstream_zip_invalid",
  );
  const manifestBytes = entries.get(folder + "/RELEASE.json");
  requireThat(
    manifestBytes && hash(manifestBytes) === pin.manifest_sha256,
    "upstream_manifest_identity",
  );
  const manifest = JSON.parse(
    new TextDecoder("utf-8", { fatal: true }).decode(manifestBytes),
  );
  requireThat(
    manifest.schema_version === 1 &&
      manifest.version === pin.version &&
      manifest.files &&
      entries.size === Object.keys(manifest.files).length + 1,
    "upstream_inventory",
  );
  for (const [file, digest] of Object.entries(manifest.files)) {
    const data = entries.get(folder + "/" + file);
    requireThat(
      data && /^[a-f0-9]{64}$/.test(digest) && hash(data) === digest,
      "upstream_file_identity",
    );
  }
  return entries;
}
async function get(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(60000) });
  requireThat(response.ok, "upstream_download_failed");
  let size = 0;
  const chunks = [];
  for await (const chunk of response.body) {
    size += chunk.length;
    requireThat(size <= MAX_ARCHIVE, "upstream_download_budget");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
export async function prepare(destination) {
  const pins = JSON.parse(
    fs.readFileSync(new URL("../compatibility.json", import.meta.url)),
  );
  destination = path.resolve(destination);
  requireThat(!fs.existsSync(destination), "upstream_destination_exists");
  const verified = [];
  for (const [project, key, folder, prefix] of [
    ["chelm-host", "chelm", "chelm-host", "chelm-host"],
    ["golem14-harness", "harness", "golem-harness", "golem-cognitive-harness"],
  ]) {
    const pin = pins[key],
      archive = `${prefix}-${pin.version}.zip`,
      url = `https://github.com/apenczolgolonabijorbiper/${project}/releases/download/v${pin.version}/${archive}`;
    const payload = await get(url);
    const checksum = (await get(url + ".sha256"))
      .toString("utf8")
      .trim()
      .split(/\s+/);
    requireThat(
      JSON.stringify(checksum) ===
        JSON.stringify([pin.archive_sha256, archive]),
      "upstream_checksum_identity",
    );
    verified.push(...verifiedEntries(payload, pin, folder));
  }
  // All archives pass before an exclusive private staging root is created.
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  const stage = fs.mkdtempSync(
    path.join(path.dirname(destination), ".shem-upstreams-"),
  );
  try {
    for (const [file, data] of verified) {
      const output = path.join(stage, file);
      fs.mkdirSync(path.dirname(output), { recursive: true });
      fs.writeFileSync(output, data, { flag: "wx" });
    }
    requireThat(!fs.existsSync(destination), "upstream_destination_exists");
    fs.renameSync(stage, destination);
  } finally {
    fs.rmSync(stage, { recursive: true, force: true });
  }
  return {
    chelm: path.join(destination, "chelm-host"),
    harness: path.join(destination, "golem-harness"),
    verified: true,
  };
}
if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  try {
    requireThat(
      process.argv.length === 4 && process.argv[2] === "--destination",
      "usage_prepare-upstream_--destination_PATH",
    );
    console.log(JSON.stringify(await prepare(process.argv[3])));
  } catch (error) {
    console.error(error.code ?? "upstream_preparation_failed");
    process.exitCode = 1;
  }
}
