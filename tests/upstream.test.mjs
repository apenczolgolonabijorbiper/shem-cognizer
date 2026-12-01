import test from "node:test";
import assert from "node:assert/strict";
import { deflateRawSync } from "node:zlib";
import { hash } from "../src/util.mjs";
import { verifiedEntries } from "../tools/prepare-upstream.mjs";

// Deliberately small test ZIP writer; no third-party unzip or Python dependency.
function archive(items) {
  const local = [],
    central = [];
  let offset = 0;
  for (const { name, data, method = 8, mode = 0o100644 } of items) {
    const n = Buffer.from(name),
      b = Buffer.from(data),
      compressed = method === 8 ? deflateRawSync(b) : b;
    const h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50);
    h.writeUInt16LE(method, 8);
    h.writeUInt32LE(compressed.length, 18);
    h.writeUInt32LE(b.length, 22);
    h.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50);
    c.writeUInt16LE(method, 10);
    c.writeUInt32LE(compressed.length, 20);
    c.writeUInt32LE(b.length, 24);
    c.writeUInt16LE(n.length, 28);
    c.writeUInt32LE((mode * 65536) >>> 0, 38);
    c.writeUInt32LE(offset, 42);
    local.push(h, n, compressed);
    central.push(c, n);
    offset += h.length + n.length + compressed.length;
  }
  const directory = Buffer.concat(central),
    end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(items.length, 8);
  end.writeUInt16LE(items.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...local, directory, end]);
}
function fixture(
  extra = [],
  manifestFiles = { "file.txt": hash("Zażółć 😀") },
) {
  const manifest = JSON.stringify({
    schema_version: 1,
    version: "test",
    files: manifestFiles,
  });
  const payload = archive([
    { name: "package/RELEASE.json", data: manifest },
    { name: "package/file.txt", data: "Zażółć 😀", method: 0 },
    ...extra,
  ]);
  return {
    payload,
    pin: {
      version: "test",
      archive_sha256: hash(payload),
      manifest_sha256: hash(manifest),
    },
  };
}
test("Node package preparer verifies compressed/stored exact inventory, manifest and UTF-8 bytes", () => {
  const { payload, pin } = fixture(),
    entries = verifiedEntries(payload, pin, "package");
  assert.equal(entries.get("package/file.txt").toString(), "Zażółć 😀");
  assert.equal(entries.size, 2);
});
test("Node package preparer refuses changed archive, manifest, file hash and unlisted inventory", () => {
  const { payload, pin } = fixture();
  assert.throws(
    () => verifiedEntries(Buffer.from("changed"), pin, "package"),
    /upstream_archive_identity/,
  );
  assert.throws(
    () =>
      verifiedEntries(
        payload,
        { ...pin, manifest_sha256: "f".repeat(64) },
        "package",
      ),
    /upstream_manifest_identity/,
  );
  const bad = fixture([], { "file.txt": "a".repeat(64) });
  assert.throws(
    () => verifiedEntries(bad.payload, bad.pin, "package"),
    /upstream_file_identity/,
  );
  const extra = fixture([{ name: "package/secret.txt", data: "unlisted" }]);
  assert.throws(
    () => verifiedEntries(extra.payload, extra.pin, "package"),
    /upstream_inventory/,
  );
});
for (const name of [
  "../escape",
  "package/../escape",
  "other/file",
  "package/",
  "package/a\\b",
  "package/C:drive",
  "package/file.txt",
])
  test(`Node package preparer refuses unsafe/duplicate ZIP path ${JSON.stringify(name)}`, () => {
    const f = fixture([{ name, data: "bad" }]);
    assert.throws(
      () => verifiedEntries(f.payload, f.pin, "package"),
      /upstream_zip_path/,
    );
  });
test("Node package preparer refuses symlink entries and malformed local headers", () => {
  const link = fixture([
    { name: "package/link", data: "file.txt", mode: 0o120777 },
  ]);
  assert.throws(
    () => verifiedEntries(link.payload, link.pin, "package"),
    /upstream_zip_path/,
  );
  const f = fixture();
  f.payload[0] = 0;
  f.pin.archive_sha256 = hash(f.payload);
  assert.throws(
    () => verifiedEntries(f.payload, f.pin, "package"),
    /upstream_zip_invalid/,
  );
});
