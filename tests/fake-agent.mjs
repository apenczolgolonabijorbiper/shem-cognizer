import { legacyStep } from "./legacy-steps.mjs";
import { scriptedStep } from "./scripted-steps.mjs";
let input = "";
for await (const chunk of process.stdin) input += chunk;
const request = JSON.parse(input);
process.stdout.write(
  JSON.stringify({
    delegation_id: request.delegation_id,
    input_digest: request.input_digest,
    step:
      JSON.parse(request.messages.find((m) => m.role === "user").content)
        .assignment.worker_contract === 2 &&
      ["analysis", "integration"].includes(
        JSON.parse(request.messages.find((m) => m.role === "user").content)
          .assignment.kind,
      )
        ? legacyStep(request.messages)
        : scriptedStep(request.messages),
  }),
);
