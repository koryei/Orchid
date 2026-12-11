# Authentiq SDK and MCP server

A small TypeScript toolkit for the **Authentiq API**, version 6.
It contains two things:

- a **software development kit (SDK)** — ready-made functions that call the API for you;
- a **Model Context Protocol (MCP) server** — the same operations described as tools that an AI assistant can pick up and call.

The package is `@orchid/apisguru-apis-6-dot-authentiqio.appspot.com-6-openapi`.
The SDK has no runtime dependencies: it uses only Web Standards already built into modern JavaScript runtimes (`fetch`, `URL`, `Headers`, `AbortController`). The MCP layer uses `zod` to check the shape of tool inputs.

## What Authentiq is

Authentiq is a strong-authentication service: it proves who someone is without a password.
The API in this package manages **Authentiq IDs** (a public signing key plus the details bound to it) and **scope verification jobs** (requests that check claims such as an email address or phone number).

Some terms used throughout:

- **JWT** (JSON Web Token) — a signed, compact string that carries claims. This API sends and returns them with the content type `application/jwt`.
- **Authentiq ID / key** — an identity, named by a public signing key (`PK`).
- **Scope** — the set of claims being verified.
- **Job** — one running verification, named by a 20-character job id.

## Where the SDK talks

`DEFAULT_BASE_URL` is `https://6-dot-authentiqio.appspot.com`. Pass `baseUrl` to point the client elsewhere.
The MCP tools read the `AUTHENTIQ_BASE_URL` environment variable when no client is supplied.

## Authentication

Authentiq does not use a password or a fixed API key here. Instead, requests carry **self-signed or issuer-signed JWTs** in the request body, and a registered key is revoked with a **revocation secret** returned at registration.
Keep any secret or token out of your source code: read it from the environment.

## Quick start

```ts
import { createClient } from "@orchid/apisguru-apis-6-dot-authentiqio.appspot.com-6-openapi";

const client = createClient();

const details = await client.keyRetrieve(pk);       // public details of an ID
const job = await client.signRequest(claimsJwt);     // start a verification job
const status = await client.signRetrieve(job.job);   // check it
```

## Every endpoint

The SDK covers all 14 operations in the OpenAPI document. The same list is exported as `SDK_ENDPOINTS`.

| Method | Path | Operation | SDK method | MCP tool |
| --- | --- | --- | --- | --- |
| DELETE | `/key` | `key_revoke_nosecret` | `keyRevokeNoSecret` | `key_revoke_nosecret` |
| POST | `/key` | `key_register` | `keyRegister` | `key_register` |
| GET | `/key/{PK}` | `key_retrieve` | `keyRetrieve` | `key_retrieve` |
| HEAD | `/key/{PK}` | `key_retrieve_head` | `keyRetrieveHead` | `key_retrieve_head` |
| POST | `/key/{PK}` | `key_update` | `keyUpdate` | `key_update` |
| PUT | `/key/{PK}` | `key_bind` | `keyBind` | `key_bind` |
| DELETE | `/key/{PK}` | `key_revoke` | `keyRevoke` | `key_revoke` |
| POST | `/login` | `push_login_request` | `pushLoginRequest` | `push_login_request` |
| POST | `/scope` | `sign_request` | `signRequest` | `sign_request` |
| GET | `/scope/{job}` | `sign_retrieve` | `signRetrieve` | `sign_retrieve` |
| HEAD | `/scope/{job}` | `sign_retrieve_head` | `signRetrieveHead` | `sign_retrieve_head` |
| POST | `/scope/{job}` | `sign_confirm` | `signConfirm` | `sign_confirm` |
| PUT | `/scope/{job}` | `sign_update` | `signUpdate` | `sign_update` |
| DELETE | `/scope/{job}` | `sign_delete` | `signDelete` | `sign_delete` |

### A few notes on individual calls

- `keyRevokeNoSecret` takes `email` and `phone`. The first call sends a verification code by email; call it again with `code` to finish the revocation.
- `keyRegister` posts a self-signed ID JWT and returns a `status` plus a `secret` you keep to revoke the key later.
- `pushLoginRequest` needs a `callback` URI (where the app connects) and a self-signed push token.
- `signRequest` posts the claims and returns a `job` id; `signConfirm` confirms it and `signUpdate` lets the authority attach its signature.
- HEAD calls (`keyRetrieveHead`, `signRetrieveHead`) return only `{ status, ok }`.

## The MCP server

`MCP_TOOLS` holds one tool per endpoint, each with a name, a plain-words description, a strict Zod input schema and a handler that calls the SDK.
Helpers: `findTool(name)`, `callTool(name, input, client?)` and `listTools()`.

```ts
import { callTool } from "@orchid/apisguru-apis-6-dot-authentiqio.appspot.com-6-openapi";

const details = await callTool("key_retrieve", { pk });
```

## Behaviour you get for free

- **Retries** on status codes 429 (too many requests), 502, 503 and 504, with a short wait between attempts. The default is 2 retries.
- **`Retry-After` support**: when the server says how long to wait, the client honours it (capped at 2 seconds).
- **Timeouts**: each request is aborted after 15 seconds by default; set `timeoutMs` to change it.
- **Errors** are thrown as `ApiError`, which carries the HTTP `status` and the parsed `body`.
- **Safe URLs**: path values containing `/`, `\` or `..` are rejected, and the resolved URL must stay on the configured origin.

## Package layout

- `src/client.ts` — the SDK client and `SDK_ENDPOINTS`
- `src/mcp.ts` — the MCP tools
- `src/index.ts` — re-exports everything
- `test/sdk.test.ts` — tests run with `bun test`

## Running the tests

```sh
bun test
```

## Where this comes from

The package is generated from the OpenAPI 3.0.0 document `specs/valid/apisguru-apis-6-dot-authentiqio.appspot.com-6-openapi.json`, published under the Apache 2.0 licence (provider `6-dot-authentiqio.appspot.com`).
