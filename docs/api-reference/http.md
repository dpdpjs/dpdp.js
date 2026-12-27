# HTTP API

`createConsentHandler` serves this protocol. You can also write it in another language: the browser SDK only needs these endpoints.

| Request                          | Body                                  | Response               |
| -------------------------------- | ------------------------------------- | ---------------------- |
| `GET {apiUrl}/config`            |                                       | `{ purposes, notice }` |
| `GET {apiUrl}/consent`           |                                       | `{ consent }`          |
| `POST {apiUrl}/consent`          | `{ choices, notice, idempotencyKey }` | `{ consent }`          |
| `POST {apiUrl}/consent/withdraw` | `{ purposes, idempotencyKey }`        | `{ consent }`          |
| `GET {apiUrl}/consent/history`   |                                       | `{ history }`          |

The SDK calls the history endpoint only when you use `DPDP.getHistory()`.

```json
{
  "consent": {
    "sequence": 1,
    "purposes": {
      "analytics": {
        "status": "granted",
        "notice": { "id": "website", "version": "2027-01", "language": "en" },
        "updatedAt": "2027-06-01T09:30:00.000Z"
      }
    },
    "needsDecision": []
  }
}
```

Errors have the form `{ "error": { "code": "UNKNOWN_NOTICE", "message": "…" } }`.

## Rules for your own implementation

1. Find the person from the session or a signed cookie. Ignore any ID in the body.
2. Accept a `POST` only with `Content-Type: application/json` and an `Origin` you know.
3. Set the time on the server.
4. Store the same `idempotencyKey` once.
5. Refuse unknown purposes and notice versions.
6. Send `Cache-Control: no-store`.

## Handler options

| Option           | Default            | Meaning                                                    |
| ---------------- | ------------------ | ---------------------------------------------------------- |
| `engine`         |                    | The consent engine                                         |
| `identify`       |                    | Finds the person behind a request                          |
| `basePath`       | `"/api/privacy"`   | Path the handler is mounted at                             |
| `allowedOrigins` | the request's host | Exact origins that may call the API. `"*"` is not accepted |
| `onError`        |                    | Receives unexpected errors. The response never shows them  |

The handler takes a `Request` and returns a `Response`. `toNodeListener` from `@dpdpjs/consent/node` turns it into a listener for `node:http`.

## identify

For visitors who are not signed in:

```js
identify: createAnonymousIdentity({ secret: process.env.DPDP_SECRET });
```

For people who are signed in, use your own session:

```js
identify: async (request) => {
  const session = await getSession(request.headers.get("cookie"));
  return session ? { subjectId: session.userId } : null;
};
```

If you use both, decide what happens at sign-in. DPDP.js does not join an anonymous record to an account.

## An API on another origin

Set `allowedOrigins: ["https://www.example.com"]` on the server and `credentials: "include"` in the SDK. The anonymous cookie is `SameSite=Lax`, so both hosts must belong to the same site, such as `www.example.com` and `api.example.com`.
