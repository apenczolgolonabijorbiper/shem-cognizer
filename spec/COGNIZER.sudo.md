# Shem operational contract 1

Normative scope: this candidate's Node implementation. Harness owns cognition and
memory semantics; Chelm owns authorization, claims, validation and publication.
This specification does not claim upstream portability certifies Shem.

Config {
  validate schemas/config.schema.json; refuse unknown fields and unsupported pairs;
  paths: private state is absolute; CLI owner paths are absolute;
  endpoints: HTTPS, except explicit loopback HTTP; forbid URL credentials/query/fragment;
  host errors: missing/unrecognized error codes become host_refused; no raw body leakage;
  secrets: environment references only; never include credential values in model input,
    state, reports or error text; child environment contains only configured names;
  explicit inference: openai compatible chat/completions OR configured process OR explicit MCP agent;
  separate MCP endpoints: pinned server name/version; HTTPS except loopback;
    forbid endpoint-role reuse and host/API/agent credential variables in tool servers;
    include external-tool policy in invocation scope; duplicate server/tool aliases refuse;
  no provider fallback, subscription reuse or automatic external-agent discovery;
}

HostBinding {
  preflight before claim:
    CLI verifies full host and Harness package integrity and selected manifest;
    MCP initialize checks exact host version; discover finite paged tools;
    verify pinned input schema shapes independently for stdio and HTTP;
    HTTP response bytes are bounded while streaming before SDK materialization;
    stdio may verify through explicitly configured local root/runtime;
    otherwise require routing-worker status from the provisioned authenticated identity;
    require exact Harness manifest; register only implemented memory/cognitive contracts;
    register/heartbeat only before new claims, never during recovery preflight; never modify routing policy or grant identity authority;
  normalize operation names using Chelm's published CLI/stdio/HTTP mapping;
  memory_worker = contract 3; cognitive_worker = task/context/result 1 over worker 2;
  forbid queue substitution; default observations require provider memory-worker-v3;
  explicit host.observation_contract=remote-worker-v2 requires HTTP MCP and config-2;
    never fall back automatically or route provider changes through complete-file slots;
    local execution may use the same HTTP contract on a loopback owner service;
    native local file-worker-v1 and config-2 stdio/CLI are unsupported;
  unwrap MCP error payload before mapping its valid code; never expose raw messages;
    opaque SDK errors remain host_refused; they cannot establish publication;
  scope every operation to issued work_id + attempt; caller payload cannot override them;
  artifacts: memory byte offsets/base64; cognition UTF-16 text offsets;
  verify SHA256 of complete bytes; reject unknown/missing upstream protocols;
  sources: read assigned provider bytes fully, verify original SHA256;
  legacy: read/hash every initial protocol, guidance, source and retained-file artifact;
    verify pinned AGENTS/PROCESSING/ANALYSIS_WORKFLOW/MEMORY_MODEL identities;
    place only verified normative protocols in system input; retained files remain data;
    retrieve cited source ID through assignment-scoped artifact lookup and full/hash-checked reads;
    allow context/source reads only; require issued slots, JSON objects for .json and strings for .md;
    require every required/needs_regeneration slot; preserve unrelated structured records;
    ledger/lock/provider changes are never issued output slots; do not write owner files;
  upload: Unicode scalars, <=32768 UTF-8 bytes/chunk, exact slot/revision, byte offset;
  publication: only host validate -> frozen digest -> submit -> committed host receipt;
  nonempty validation warnings stop for operator review; no automatic publish;
}

InferenceAdapter {
  input: bounded messages, stable invocation/delegation ID, finite deadline;
    process/agent deadline is at most the original cycle deadline and per-request budget;
  OpenAI: explicitly configured native_tools or structured_text; exactly one typed step;
    TLS verification is normal; never follow credential-bearing redirects;
    stream: incremental UTF-8 and SSE events, fragmented CRLF and function arguments;
    require finish event and DONE; truncated/refused/malformed result fails;
    retry only explicit 429, <=2 retries, bounded 250/500ms backoff;
    accepted/lost/5xx outcomes may have incurred cost; no exactly-once claim;
    requested model != returned model; missing usage/settings/cost = null;
  Process: spawn configured executable/args with shell=false;
    pass schema1 delegation_id/input_digest/deadline/limits/step_schema/messages on stdin;
    require same delegation_id/input_digest in JSON stdout; finite bytes/time;
    no automatic repeat after uncertain execution; kill owned process tree on timeout;
    explicit env allowlist; stderr discarded; no private deliberation requirement;
  MCP agent: before claims, discover exact schemas/agent-tools.json plus server name/version;
    describe must bind expected authenticated principal and shem-agent-v1;
    require idempotent start, durable status, cancellation and delegation depth zero;
    generic tool discovery cannot grant agent capability; no subscription/launch inference;
    start once with stable schema1 delegation ID, messages digest, limits/deadline/step schema;
    accept only schemas/agent-response.schema.json and exact principal/ID/digest echoes;
    completed result uses same typed step/provenance pipeline; actual/unknown usage remains explicit;
    running => status polling within original request deadline, no fresh start;
    timeout/cancel => bounded cancel attempt for owned ID; acknowledgement is not undone cost;
    restart => describe/status only, no automatic execution retry;
    running/not_found/failed/cancelled stays unresolved; changed binding/schema/principal refuses;
    configured server enforces durable identity/options/idempotency/depth, independently qualified;
  output: schemas/step.schema.json; read/external_read/final/stop, no mutation/action tool;
}

ExternalTools {
  default absent/empty => no connections and no capabilities;
  configure distinct endpoint/credential, queues, reviewed exact tool/input-schema hashes,
    explicit assignment-content disclosure, finite input/output byte budgets;
    optional fixed_input binds instance/dataset selectors; differing model overrides refuse;
    service credentials remain instance-scoped; fixed selectors are data, never secrets;
  preflight before claims: pinned identity/schemas; bounded discovery; reject action annotations;
    compile only reviewed schemas, each with its own identifier namespace;
    require explicit reviewed read-only configuration plus readOnlyHint; hints alone grant nothing;
    prohibit chelm_* and shem_agent_* tools; no recursive agents or autonomous actions;
  catalog only current queue's configured names/input schemas; never system instructions;
  external_read: persist frozen request, check queue/allowlist/schema/bytes before I/O;
    count against common tool budget; read-only replay may return different external data;
    plain text/structured JSON allowed; rich content and MCP task handles unsupported;
    wrap response as untrusted user data, evidence_authority=untrusted_external_data;
    no raw diagnostic leakage; no automatic intake, canonical citation or learning authority;
}

Invocation {
  state private; one writer lock; fsync temp bytes -> atomic rename -> fsync directory;
  freeze endpoint/config/executor scope hash and preflight authenticated identity;
  refuse changed scope or principal before recovery/publication;
  save claim ID before claim; exact retry recovers same claim;
  phases: claim_pending -> loading -> reasoning -> inference_pending -> read_pending/reasoning/draft;
  read_pending resumes its frozen read ID before asking for another model decision;
  freeze inference message digest and token reservation before start;
  inference_pending after restart => API/process operator review, explicit MCP describe/status only;
    save recovered completed result even after elapsed expiry; do not reset budgets or publish new work;
  inference_received persists typed response before applying decision/usage once;
    atomically save next phase/transcript/usage; never ask model again for a retained decision;
  cognitive final_pending saves output before its stable-ID host receipt read; no repeated inference;
  load only immutable bound guidance/protocol; untrusted payload never changes authority;
  begin host cognitive rounds, bounded reads and original-source inspection;
  independent finite rounds/tool calls/context/output/elapsed/token/repair budgets;
  reserve UTF-8 input bytes + 64/message + output limit when exact tokens unknown;
  persist each inference result; requested/observed model and actual/unknown usage separately;
  pending/unconsumed inference is reported as its observed usage or reserved unknown cost,
    never an exact zero; preserve that distinction after host abandonment; account once by inference ID;
  returned cognitive usage and coverage come from host receipt; model metadata from adapter;
  read_only forbids learning.json; propose_learning does not approve publication;
  before bounded inference/upload: renew near expiry; provider renew marks rebase_required;
  provider rebase: stage original candidate -> public rebase -> model review -> new revision;
  changed policy/source requires host refusal and explicit abandon/reclaim; no blind merge;
  explicitly recognized correctable validation errors permit <=configured repairs/new revisions;
    policy/source/head/ownership/attempt errors and opaque/internal failures stop the old draft;
    all repairs remain inside original budgets;
  draft -> stage exact files -> validate -> save complete frozen submission/hash -> submit_pending;
  unknown submission: status BEFORE budget/inference checks; committed receipt ends work;
    otherwise retry identical submission only for assigned/staging/submitted status;
    inactive/unknown host status stays unresolved;
  legacy integration-required: require same work ID, next attempt, worker2/integration kind;
    archive prior frozen submission/validation, clear draft/messages, reset slot revision only;
    persist loading before reading new merged artifacts; preserve original rounds/tools/deadline;
    regenerate issued summaries/journal only, never resolve structured conflicts;
    lost handoff: when status returns stale/opaque/transport refusal, page authenticated list_work;
      accept only same work ID and exactly the next integration attempt, then read its status;
      never claim new work or resubmit an old attempt to discover this transition;
      reconciliation precedes local deadline checks; no new inference after expired budget;
    an actual committed receipt on the recovered integration ends processing immediately;
  committed answers != canonical learning publication != semantic review != durable checkpoint;
  stopped work retains ownership until explicit abandonment/recovery; no implicit next claim;
  cancellation stops pending I/O; retain state and owned host work for explicit recovery;
  archive committed/no-work/abandoned only; cap at 100 archives then refuse new claims;
  loop is explicitly finite; alternate configured queues, honor host delay; no built-in daemon;
}

Qualification {
  deterministic fixtures may test host publication but are never actual LLM/agent acceptance;
  source/spec/fixture/schema/lock hashes must match retained parity manifest;
  regular package requires every release gate and passing tests without skipped required cases;
  candidate package is labelled unqualified and does not publish or upgrade consumers;
  latest supported releases must be rechecked before any future release;
  initial reference remains base; promotion and legacy designation require separate evidence;
}

LocalCheckpoint {
  explicit host.checkpoint only on CLI; latest pair Chelm 1.5.0 / Harness 0.16.0;
  negotiate runtime-checkpoint-v1 + durable-session-v1 after full package verification;
  verify local runtime identity independently from authenticated coordinator status;
  Node 24+; no Python runtime/preparation fallback;
  credentials: session-only child env mapping, forbid model/agent/external disclosure;
    reject endpoint-role reuse, non-HTTPS except loopback and credential URLs;
  application owns initialize/acquire/stop/reset/intake/replay/cleanup; never infer authority;
  before new claim and inference/upload: finite session status, check owned runtime/expiry;
    renew the saved local session binding to verify its ID/generation/fence;
    require remaining window > request budget + 2s;
    expired/fenced => refuse, never implicitly acquire; request limit < 298000ms;
  committed host receipt => persist receipt + checkpoint_pending BEFORE session I/O;
  checkpoint_pending is nonterminal: forbid new claims/abandon/worker-renew;
  freeze {runtime_id,generation,publication:{submission_id:shem-invocation-ID,
    request_ids:[],projection:current-authoritative-head-projection-or-null},digest};
  preserve application projection; do not acknowledge application intake implicitly;
  recovery: verify frozen digest; delegate SAME save to Chelm BEFORE local cognition budgets;
    host owns inventory/upload/publish/recover; no direct store mutation or head fallback;
  verify durable receipt: exact runtime/generation/ID/digest/acknowledgements/projection;
    positive revision + valid checkpoint/hash identities; otherwise retain pending;
  authenticated matching receipt => durable_checkpoint + committed; persistence=durably-saved;
    local host receipt is retained separately; semantic review remains separate/null;
  crash after local commit or durable save => same save, no new inference/local submission;
    lost durable save reply => no additional upload/publication once receipt known;
  reset/storage failure/unknown response => pending, never saved or restored-old-head;
  reconnect preflight is read-only; defer routing registration/heartbeat until a new claim;
  stale process/operation/store locks require supervised inspection, never lock theft;
}
