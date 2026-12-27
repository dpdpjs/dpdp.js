// Entry of the script-tag files. Exports become the global `DPDP`.
import { init } from "./index.js";

export * from "./index.js";

// <script src="/api/privacy/dpdp.js" data-dpdp></script> starts the SDK without more code. The API
// is where the script came from, unless the attribute names another address.
const script = document.currentScript;
if (script instanceof HTMLScriptElement && script.dataset.dpdp !== undefined) {
  void init({ apiUrl: script.dataset.dpdp || new URL(".", script.src).href });
}
