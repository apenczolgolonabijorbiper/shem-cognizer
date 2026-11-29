// Isolated config-2 complete-file adapter. Provider observations never enter here.
import { bytes, requireThat } from "./util.mjs";

export const isLegacy = (work) =>
  work?.worker_contract === 2 &&
  ["analysis", "integration"].includes(work.kind);

export async function loadLegacy(driver, signal) {
  const w = driver.state.work,
    protocol = {},
    retained = {},
    sources = [];
  let total = 0;
  for (const item of w.artifacts ?? []) {
    const text = await driver.artifact(item, signal);
    total += bytes(text);
    requireThat(total <= driver.config.limits.context_bytes, "context_budget");
    if (item.role === "protocol")
      protocol[item.path] = { text, sha256: item.sha256 };
    else retained[item.path] = text;
  }
  for (const source of w.sources ?? []) {
    const item = w.artifacts.find((x) => x.artifact_id === source.artifact_id);
    requireThat(item && item.sha256 === source.sha256, "source_hash_mismatch");
    requireThat(Object.hasOwn(retained, item.path), "source_missing");
    sources.push({
      id: source.id,
      sha256: source.sha256,
      text: retained[item.path],
    });
  }
  return { protocol, retained, sources };
}

export function checkLegacyFiles(work, files) {
  for (const [name, value] of Object.entries(files)) {
    requireThat(
      work.output_slots.some((s) => s.path === name),
      "unissued_output",
    );
    requireThat(
      name.endsWith(".json")
        ? value && typeof value === "object" && !Array.isArray(value)
        : name.endsWith(".md") && typeof value === "string",
      "legacy_output_type_invalid",
    );
  }
  for (const slot of work.output_slots)
    if (slot.required || work.needs_regeneration?.includes(slot.path))
      requireThat(Object.hasOwn(files, slot.path), "required_output_missing");
}

export async function readLegacySource(driver, input, signal) {
  requireThat(
    Object.keys(input).length === 1 && typeof input.id === "string",
    "legacy_source_id_required",
  );
  const listing = await driver.call(
    "artifacts",
    { observation_id: input.id, limit: 2 },
    signal,
  );
  requireThat(
    listing.artifacts?.length === 1 && listing.next_offset === null,
    "source_missing",
  );
  const item = listing.artifacts[0];
  requireThat(item.path === `inbox/${input.id}.md`, "source_binding_mismatch");
  return {
    id: input.id,
    sha256: item.sha256,
    text: await driver.artifact(item, signal),
  };
}

export async function legacyStatus(driver, signal) {
  try {
    return await driver.host.call("memory", "status", driver.args(), signal);
  } catch (error) {
    if (
      ![
        "host_stale_attempt",
        "host_refused",
        "host_transport_unknown",
      ].includes(error.code)
    )
      throw error;
    // Only this authenticated principal's assignments are visible. No new claim is made.
    let offset = 0;
    while (true) {
      requireThat(
        driver.state.tool_calls < driver.config.limits.tool_calls,
        "tool_budget",
      );
      driver.state.tool_calls++;
      driver.save();
      const page = await driver.host.call(
        "memory",
        "list",
        { offset, limit: 100 },
        signal,
      );
      requireThat(
        bytes(page) <= driver.config.limits.context_bytes,
        "host_response_budget",
      );
      const item = page.work?.find(
        (w) => w.work_id === driver.state.work.work_id,
      );
      if (item) {
        if (item.attempt === driver.state.work.attempt) throw error;
        requireThat(
          item.kind === "integration" &&
            item.attempt === driver.state.work.attempt + 1,
          "integration_binding_mismatch",
        );
        return driver.host.call(
          "memory",
          "status",
          {
            work_id: item.work_id,
            attempt: item.attempt,
          },
          signal,
        );
      }
      requireThat(
        page.next_offset === null ||
          (Number.isInteger(page.next_offset) && page.next_offset > offset),
        "pagination_stalled",
      );
      if (page.next_offset === null) throw error;
      offset = page.next_offset;
    }
  }
}
