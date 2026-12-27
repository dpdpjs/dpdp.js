# @dpdpjs/ui

An accessible consent banner and preference centre for [DPDP.js](https://github.com/dpdpjs/dpdp.js), without a framework. Most sites should use [`@dpdpjs/browser`](https://github.com/dpdpjs/dpdp.js/tree/main/packages/browser), which includes it.

```js
import { createConsentUI } from "@dpdpjs/ui";
import { privacyConfig } from "./privacy.config.js";

const ui = createConsentUI({
  ...privacyConfig,
  getState: () => null,
  onSubmit: async (choices, language) => {
    // Send the choices to your server. Throw to show an error.
  },
});

ui.showBanner();
```

## More

[Documentation](https://github.com/dpdpjs/dpdp.js/tree/main/docs) · [Security policy](https://github.com/dpdpjs/dpdp.js/blob/main/SECURITY.md) · Apache-2.0

Installing DPDP.js does not make an organisation compliant with the DPDP Act.
