# Roadmap

The order can change. Dates are not promised.

| Phase | Content                                   | State                                    |
| ----- | ----------------------------------------- | ---------------------------------------- |
| 1     | Repository audit and architecture         | Done                                     |
| 2     | Monorepo, build and CI                    | Done. CI has not run on GitHub yet       |
| 3     | `core` and `consent`                      | Done                                     |
| 4     | `browser`                                 | Done                                     |
| 5     | `ui`                                      | Done                                     |
| 6     | `storage`                                 | In-memory store done. PostgreSQL is next |
| 7     | `react`, `next` and `express`             | Not started                              |
| 8     | `notice`, `audit` and `rights`            | Not started                              |
| 9     | `retention` and a command line tool       | Not started                              |
| 10    | Outside security review and alpha release | Not started                              |

## Known gaps

- No durable delivery of withdrawals to other systems
- No import of consent from before DPDP.js
- No verification of parents or guardians
- No protection against changes by a database administrator
- No reviewed translations
- No test with real screen readers. Only automated checks have run
