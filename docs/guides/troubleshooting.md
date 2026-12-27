# Troubleshooting

Errors have a `code`. Listen for them in the browser with `DPDP.on("error", (error) => console.log(error.code, error.message))`.

| What you see                             | Cause                                                                 | Fix                                                                                            |
| ---------------------------------------- | --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| No banner, `NETWORK`                     | The browser cannot reach the API                                      | Check `apiUrl` and that `GET {apiUrl}/config` answers                                          |
| No banner, `INVALID_CONFIG`              | A purpose ID in `init` is unknown to the server, or a text is missing | Read the message. It names the field                                                           |
| `BACKEND ... 403 (FORBIDDEN_ORIGIN)`     | The page's origin is not the API's host                               | Set `allowedOrigins`. Behind a proxy, pass the original `Host` header or set the public origin |
| `BACKEND ... 409 (UNKNOWN_NOTICE)`       | The page was open while the notice changed                            | Add the old version to `previousNotices`                                                       |
| `BACKEND ... 401 (UNAUTHENTICATED)`      | `identify` returned `null`                                            | Sign the person in, or use `createAnonymousIdentity`                                           |
| The banner comes back on every page      | The identity cookie is missing                                        | On `http://localhost` set `secure: false`. Keep `secret` the same across restarts and servers  |
| `init` rejects, `ALREADY_INITIALIZED`    | `init` ran twice, for example after a client-side navigation          | Call it once, or call `DPDP.destroy()` first                                                   |
| `NOT_INITIALIZED` from `showPreferences` | The first load has not finished, or it failed                         | Wait for `await DPDP.init(...)`, then check `getConsent().status`                              |
| A held-back script does not run          | The attribute or the type is wrong                                    | Use `type="text/plain"` and `data-dpdp-purpose` with the exact purpose ID                      |
| `require() of ES Module` in Node.js      | Node.js is older than 22.12                                           | Update Node.js, or use `import`                                                                |
