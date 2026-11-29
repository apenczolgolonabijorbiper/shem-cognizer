// Scripted fixture only. No language model is used.
export function legacyStep(messages) {
  const initial = JSON.parse(messages.find((m) => m.role === "user").content);
  const w = initial.assignment,
    retained = initial.retained_files;
  const results = messages
    .filter((m) => m.role === "user")
    .map((m) => {
      try {
        return JSON.parse(m.content).untrusted_tool_result;
      } catch {
        return null;
      }
    })
    .filter(Boolean);
  if (!results.length)
    return {
      type: "read",
      operation: "context",
      input: { filters: { current: false } },
    };
  // Exercise assignment-scoped artifact lookup and exact source bytes, including Unicode.
  if (results.length === 1)
    return {
      type: "read",
      operation: "source",
      input: { id: w.sources[0].id },
    };
  const files = {};
  if (w.kind === "analysis") {
    const graph = JSON.parse(retained["memory/graph.json"]);
    graph.updated_at = new Date().toISOString();
    for (const s of w.sources) {
      const artifact = w.artifacts.find((a) => a.artifact_id === s.artifact_id);
      const quote = retained[artifact.path]
        .split("\n---\n")
        .slice(1)
        .join("\n---\n")
        .trim();
      graph.sources.push({
        id: s.id,
        path: artifact.path,
        sha256: s.sha256,
        recorded_at: s.recorded_at,
      });
      graph.entities.push({
        id: "ent-" + s.id,
        type: "other",
        kind: "record",
        label: "Synthetic " + s.id,
        aliases: [],
        source_ids: [s.id],
        uncertainty: [],
        created_at: graph.updated_at,
      });
      graph.claims.push({
        id: "clm-" + s.id,
        subject_id: "ent-" + s.id,
        attributed_to_id: "ent-" + s.id,
        predicate: "describes",
        object: { value: "Synthetic" },
        classification: "source_assertion",
        sources: [{ observation_id: s.id, quote }],
        asserted_at: s.recorded_at,
        valid_time: {
          from: null,
          to: null,
          expression: null,
          precision: "unknown",
        },
        status: "active",
        supersedes: [],
        uncertainty: [],
        created_at: graph.updated_at,
      });
    }
    files["memory/graph.json"] = graph;
  } else {
    files["memory/index.md"] =
      "# Combined memory\nSynthetic sources retained; host checks pending.\n";
    files["questions/queue.md"] = retained["questions/queue.md"];
  }
  const journal = w.output_slots.find(
    (s) => s.path.startsWith("memory/runs/") && s.path.endsWith(".md"),
  );
  files[journal.path] =
    `# Synthetic cycle\nStarted: ${w.claimed_at}\nModel: ${initial.declared_executor.model}\nguidance_version: ${w.guidance_identity}\nSources: ${w.sources.map((s) => s.id).join(", ")}\nWarnings reviewed. No language model used; semantic acceptance pending. Host checks pending. Durable report: invocation.json, work ${w.work_id}, attempt ${w.attempt}.\n`;
  return { type: "final", files };
}
