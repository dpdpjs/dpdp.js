# Consent

## Record a choice

`recordChoices` stores one set of answers as one operation. All of it is saved, or nothing.

```js
const { consent, events } = await engine.recordChoices({
  subjectId: "user_42",
  choices: { analytics: true, marketing: false },
  notice: { id: "website", version: "2027-01", language: "en" },
  idempotencyKey: "6f1c0a52-7f0e-4a53-9a5e-0d9d6f7f2f11",
});
```

`grant({ subjectId, purposes, notice })` is a shorter form for grants only.

`subjectId` must be an opaque ID from your server. An email address is rejected.

## Status

| Status      | Meaning                              | A `true` choice gives | A `false` choice gives |
| ----------- | ------------------------------------ | --------------------- | ---------------------- |
| `not_asked` | No record                            | `granted`             | `refused`              |
| `refused`   | The person said no                   | `granted`             | no change              |
| `granted`   | The person said yes                  | no change             | `withdrawn`            |
| `withdrawn` | The person said yes, then stopped it | `granted`             | no change              |

Granting again under a new notice version adds a second `granted` event.

## Check consent before you process

```js
if (await engine.hasConsent({ subjectId: "user_42" }, "marketing")) {
  await sendOffers();
}
```

Check on the server at the moment you process. The state in the browser is for page logic only.

## Change the notice

Give the notice a new `version` when its meaning changes. People who granted under another version then appear in `needsDecision`, and the browser SDK shows the banner again. Refusals and withdrawals stay as they are, so nobody is asked again after saying no.

`hasConsent` stays `true` for a grant under the old version. Your organisation decides whether the old consent still covers what you do.

Pages that were open during the change still send the old version. List it so those choices are accepted:

```js
createConsentEngine({
  ...privacyConfig,
  store,
  previousNotices: [{ id: "website", version: "2027-01" }],
});
```

## Languages

Section 5(3) of the Act gives people the option to read the notice in English or in any language of the Eighth Schedule to the Constitution, which lists 22. Add `translations` to the notice and to every purpose:

```js
notice: {
  // ...
  translations: {
    hi: { label: "हिन्दी", title: "…", summary: "…", messages: { acceptAll: "…" } },
  },
},
```

DPDP.js has no translations of its own, because nobody has reviewed them. The record stores the language the person used.

## Retries and concurrency

Send the same `idempotencyKey` when you repeat a request. The engine then returns the first result and records nothing new. The same key with different content fails with `IDEMPOTENCY_MISMATCH`.

Two operations for one person at the same time are both stored, one after the other.

## Tenants

Pass `tenantId` to keep several organisations apart in one database. The default is `"default"`. Take it from your own routing or session, never from the request body.
