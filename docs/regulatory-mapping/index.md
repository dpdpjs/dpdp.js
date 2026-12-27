# Regulatory mapping

**This is not legal advice, and no lawyer has reviewed it.** It shows how developers of this project read the law, so that you and your lawyer can check it. DPDP.js does not make an organisation compliant.

Sources last checked: 27 December 2026.

## When the law applies

The Act and the Rules start in three steps. The notifications count from the "date of publication" in the Gazette. They are dated 13 November 2025, and the electronic signature on the published file is dated 14 November 2025. Ask your lawyer if one day matters to you.

| Step            | Date             | Act                                                                                           | Rules                 |
| --------------- | ---------------- | --------------------------------------------------------------------------------------------- | --------------------- |
| On publication  | November 2025    | Sections 1(2), 2, 18 to 26, 35, 38 to 43, 44(1) and 44(3)                                     | 1, 2 and 17 to 21     |
| After one year  | November 2026    | Sections 6(9) and 27(1)(d), on Consent Managers                                               | 4                     |
| After 18 months | **Mid-May 2027** | Sections 3 to 5, 6(1) to 6(8), 6(10), 7 to 17, 27 except 27(1)(d), 28 to 34, 36, 37 and 44(2) | 3, 5 to 16, 22 and 23 |

Everything in the table below belongs to the last step. On the date above it was not yet in force.

The [Removal of Difficulties Order, 2026](https://dpbi.gov.in/wp-content/uploads/2026/11/1791395303509.pdf) (S.O. 5458(E), 5 October 2026) corrects the wording of sections 9(1) and 10(2)(c)(ii). It changes no date.

## Official sources

- [Digital Personal Data Protection Act, 2023](https://www.meity.gov.in/static/uploads/2024/06/2bf1f0e9f04e6fb4f8fef35e82c42aa5.pdf)
- [Digital Personal Data Protection Rules, 2025](https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf), G.S.R. 846(E), and their [corrigendum](https://dpbi.gov.in/wp-content/uploads/2026/11/3c7ebbae0e5456f493f486e6845df86b.pdf)
- [Commencement of the Act](https://www.meity.gov.in/static/uploads/2025/11/c56ceae6c383460ca69577428d36828b.pdf), G.S.R. 843(E)
- [Data Protection Board of India](https://dpbi.gov.in/)

## Requirements

"Who" says which organisations the rule addresses. "You" is work that DPDP.js cannot do.

### Consent and notice

| Reference                     | Who                                     | What the text asks                                                                                                                             | DPDP.js                                                                                         | You                                                                          | Limits                                                                                 | Tests                                          |
| ----------------------------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ---------------------------------------------- |
| Section 4                     | Every Data Fiduciary                    | Process only for a lawful purpose, with consent or for a legitimate use                                                                        | Every purpose has a `basis`. The engine refuses consent for other bases                         | Decide the basis of each purpose                                             | The `basis` is not checked against the facts                                           | `engine.test.ts`: rejects                      |
| Section 5(1), Rule 3          | Who asks for consent                    | A separate, plain notice before or with the request: itemised data, purposes, what they enable, and links to withdraw, use rights and complain | The banner shows these items. The config is invalid without data items, descriptions and links  | Write true and clear texts                                                   | Recording a choice shows that the notice was sent to the browser, not that it was read | `core.test.ts`, `sdk.spec.ts`: the banner asks |
| Section 5(2)                  | Who holds consent from before the start | Give a notice as soon as reasonably practicable                                                                                                | None                                                                                            | Contact these people                                                         | Old consent cannot be imported yet                                                     | None                                           |
| Sections 5(3), 6(3)           | Who asks for consent                    | Option to read it in English or any Eighth Schedule language, with contact details                                                             | Language selector, right-to-left layout and a required `contact`. The record keeps the language | Supply and review the translations                                           | No translations included                                                               | `sdk.spec.ts`: switch the notice language      |
| Section 6(1)                  | Who asks for consent                    | Free, specific, informed, unconditional and unambiguous, with a clear affirmative action, limited to necessary data                            | One choice per purpose, nothing switched on in advance, equal accept and reject buttons         | Do not block a service for data it does not need. Collect only what you need | `ui: false` and custom CSS can break this                                              | `sdk.spec.ts`: one by one, look the same       |
| Section 6(4)                  | Who relies on consent                   | Withdrawal at any time, about as easy as giving consent                                                                                        | "Privacy choices" button, `data-dpdp-open` and `withdrawConsent`                                | Keep the button on every page                                                | You can turn the button off                                                            | `sdk.spec.ts`: can be withdrawn                |
| Section 6(6)                  | Who relies on consent                   | Stop within a reasonable time, and make processors stop                                                                                        | Withdrawal handlers with results                                                                | Connect every system, and check failures                                     | Not a durable queue. Cannot stop a script that already runs                            | `engine.test.ts`: withdrawal                   |
| Sections 6(7) to 6(9), Rule 4 | Registered Consent Managers             | Registration and duties of Consent Managers                                                                                                    | None. DPDP.js is not a Consent Manager                                                          | Work with a registered one if you want to                                    | No integration                                                                         | None                                           |
| Section 6(10)                 | Who relies on consent                   | Prove that the notice was given and the consent was valid                                                                                      | Append-only history with notice version, language and server time                               | Keep every notice text by version. Protect and back up the database          | Not tamper-proof                                                                       | `engine.test.ts`: records grants and refusals  |

### Other duties

| Reference                   | Who                                                                                      | What the text asks                                                                                                               | DPDP.js                                                                      | You                                                             | Limits                                              | Tests          |
| --------------------------- | ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | --------------------------------------------------------------- | --------------------------------------------------- | -------------- |
| Section 7                   | Who relies on a legitimate use                                                           | Only the listed uses, each with its conditions                                                                                   | `basisReference` is required and the interface shows these purposes apart    | Check the conditions. Section 7(a) ends when the person objects | An objection is not recorded                        | `core.test.ts` |
| Section 8(5), Rule 6        | Every Data Fiduciary                                                                     | Reasonable security, including access control, logs, backups and contracts                                                       | Safe defaults for the consent API                                            | Everything else in your systems                                 | See the [threat model](../security/threat-model.md) | `http.test.ts` |
| Section 8(6), Rule 7        | Every Data Fiduciary                                                                     | Tell affected people and the Board about a breach without delay, with details to the Board in 72 hours                           | None                                                                         | Prepare a process                                               | Not planned                                         | None           |
| Sections 8(7), 8(8), Rule 8 | Every Data Fiduciary, with extra periods for the classes in the Third Schedule           | Erase data after withdrawal or when the purpose ends, unless a law requires it. Keep certain data and logs for at least one year | Withdrawal handlers can start your erasure                                   | Erase, and decide what you must keep                            | No retention rules yet                              | None           |
| Section 8(9), Rule 9        | Every Data Fiduciary                                                                     | Publish the contact of a person who answers questions                                                                            | Required `contact` text in the interface                                     | Publish it prominently and add it to your replies               |                                                     | `core.test.ts` |
| Section 9, Rules 10 to 12   | Who processes data of children, or of persons with disability who have a lawful guardian | Verifiable consent of the parent or guardian. No tracking or targeted advertising to children, with exemptions                   | **None**                                                                     | Do not use DPDP.js alone for this. A child is anyone under 18   | No age check and no parent verification             | None           |
| Section 10, Rule 13         | Notified Significant Data Fiduciaries                                                    | Data Protection Officer, data auditor and yearly assessment                                                                      | None                                                                         | All of it                                                       |                                                     | None           |
| Sections 11 to 14, Rule 14  | Who relied on consent or section 7(a), mainly                                            | Access, correction, erasure, grievances and nomination. Publish how to ask, and a grievance period of 90 days at most            | A required link to your rights page, and `getHistory` for the consent record | Handle the requests                                             | A rights package is planned                         | `core.test.ts` |
| Section 16, Rule 15         | Who transfers data abroad                                                                | Follow the restrictions the government sets                                                                                      | You choose where the data is stored. DPDP.js sends nothing elsewhere         | Check your hosting and processors                               |                                                     | None           |

## Suggestions that are not in the law

These are technical choices of this project:

- Idempotency keys and the event history format
- Equal looks for "Accept all" and "Reject all"
- Asking again after a new notice version, and not asking again after a refusal
- WCAG 2.2 AA as the target for the interface
- No IP address or browser name in the record

The Act and the Rules do not mention cookies. They apply when a cookie, or a script, processes digital personal data.
