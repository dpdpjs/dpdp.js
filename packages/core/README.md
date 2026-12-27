# @dpdpjs/core

Shared types, validation, errors and storage contracts for [DPDP.js](https://github.com/dpdpjs/dpdp.js). It has no dependencies and runs in browsers and Node.js.

```js
import { definePrivacyConfig } from "@dpdpjs/core";

export const privacyConfig = definePrivacyConfig({
  purposes: [
    {
      id: "analytics",
      name: "Analytics",
      description: "We count visits to learn which pages need work.",
      dataItems: ["Pages you open", "Device type"],
      basis: "consent",
    },
  ],
  notice: {
    id: "website",
    version: "2027-01",
    language: "en",
    label: "English",
    title: "Your privacy choices",
    summary: "We ask for your consent for the purposes below.",
    links: { rights: "/privacy#rights", complaint: "/privacy#complaint" },
    contact: "privacy@example.com",
  },
});
```

`definePrivacyConfig` throws a `DpdpError` that names the first wrong field.

## More

[Documentation](https://github.com/dpdpjs/dpdp.js/tree/main/docs) · [Security policy](https://github.com/dpdpjs/dpdp.js/blob/main/SECURITY.md) · Apache-2.0

Installing DPDP.js does not make an organisation compliant with the DPDP Act.
