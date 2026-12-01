// Disposable deterministic fault injector. This intentionally skips cleanup.
import { loadConfig, scopeOf } from "../src/config.mjs";
import { StateStore } from "../src/state.mjs";
import { HostBinding } from "../src/host.mjs";
import { InferenceAdapter } from "../src/inference.mjs";
import { Driver } from "../src/driver.mjs";
const [file, boundary] = process.argv.slice(2);
const config = loadConfig(file),
  scope = scopeOf(config);
class KillStore extends StateStore {
  save(state) {
    super.save(state);
    if (boundary === "phase:" + state.phase) process.exit(87);
  }
}
const store = new KillStore(config.state_dir, scope);
store.acquire();
const host = new HostBinding(config.host, config.limits);
await host.connect();
const call = host.call.bind(host);
host.call = async (kind, op, input, signal) => {
  const result = await call(kind, op, input, signal);
  if (boundary === "after:" + op) process.exit(87);
  return result;
};
const session = host.session.bind(host);
host.session = async (operation, input, signal) => {
  const result = await session(operation, input, signal);
  if (boundary === "after:session-" + operation) process.exit(87);
  return result;
};
const inference = new InferenceAdapter(config.inference, config.limits);
await inference.ready();
const driver = new Driver({ config, scope, store, host, inference });
await driver.once(boundary === "phase:final_pending" ? "cognitive" : "memory");
await host.close();
await inference.close();
store.release();
