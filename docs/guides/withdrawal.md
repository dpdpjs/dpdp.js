# Withdrawal

Section 6(4) of the Act says that withdrawing must be about as easy as giving consent. Section 6(6) says that you, and the companies that process data for you, must then stop within a reasonable time, unless a law allows the processing without consent.

## For the person

The browser SDK shows a "Privacy choices" button after the first choice. You can also open the preference centre from your own button or link:

```html
<button type="button" data-dpdp-open>Privacy choices</button>
```

Withdraw from code:

```js
await DPDP.withdrawConsent({ purposes: ["marketing"] });
```

`DPDP.hasConsent("marketing")` returns `false` at once, before the server answers. If saving fails, the call rejects and the interface asks the person to try again.

A script that already runs cannot be unloaded. Stop it yourself, or reload the page once the withdrawal is saved:

```js
let ran = false;
DPDP.on("change", ({ pending }) => {
  if (DPDP.hasConsent("analytics")) ran = true;
  else if (ran && !pending.includes("analytics")) location.reload();
});
```

`change` fires twice for a withdrawal: when it starts and when the server confirms it. `pending` lists the purposes in between, so the page does not reload before the save is done.

## For your systems

```js
const engine = createConsentEngine({
  ...privacyConfig,
  store,
  withdrawalHandlers: [
    {
      name: "mailing-list",
      purposes: ["marketing"],
      async handle(event, signal) {
        await mailingList.remove(event.subjectId, { signal });
      },
    },
  ],
  onError: (error) => logger.error(error),
});
```

- The withdrawal is stored first. A handler that fails cannot undo it.
- `engine.withdraw()` returns `propagation`, with one result per handler.
- A handler has 10 seconds. Change this with `withdrawalTimeoutMs`.
- Handlers can run twice for one withdrawal, so make them safe to repeat.

**Handlers are not a queue.** If the process stops between saving and calling a handler, the handler runs only if the client sends the request again. For work that must happen, compare `engine.getHistory()` or your store with the other system on a schedule, or let the handler write to a durable queue.

## Erasure

Section 8(7) also asks you to erase the data after a withdrawal, unless a law requires you to keep it. Rule 8(3) sets a minimum of one year for certain data and logs. DPDP.js never deletes your data. `store.deleteSubject()` removes the consent record itself: think first, because section 6(10) makes you prove the consent you relied on.
