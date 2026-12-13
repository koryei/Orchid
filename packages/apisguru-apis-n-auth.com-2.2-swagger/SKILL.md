---
name: apisguru-apis-n-auth-com-2-2-swagger
description: Call the nextAuth API (version 2.2, 55 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-n-auth.com-2.2-swagger. Use when a task mentions nextAuth, login QR codes, session or account management, server attributes, users, roles or permissions.
---

# nextAuth API

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the nextAuth API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Typical requests that should trigger this package:

- "list the servers my API key can reach" or "show the configuration of this server" (`getServers`, `getServer`)
- "create a new server" or "rename my server" (`createServer`, `updateServer`)
- "list the accounts of a server" or "block this account" (`getAllAccounts`, `updateAccount`)
- "check whether the user is logged in" or "log the user out" (`getSession`, `logout`)
- "push a login confirmation to the user's app" (`provokeLogin`, `provokeLoginOnAccount`, `provokeLoginOnUser`)
- "generate the login HTML block", "the enrol HTML" or "the footer HTML" (`getHtmlLogin`, `getHtmlEnrol`, `getHtmlFooter`)
- "show the login QR code", "the enrol QR code" or "the server visual hash" (`getQrLogin`, `getQrEnrol`, `getServerVash`)
- "register this user id for the current session" (`registerUser`)
- "list users of a server", "delete a user" or "set an attribute on a user" (`getUsers`, `deleteUser`, `setUserAttributes`)
- "get or create a role for a user" or "grant permissions to a role" (`getOrCreateUserRole`, `grantPermissions`)
- "create an API key" (`createApiKey`)
- "create a transaction for approval" or "get the transaction result" (`createTransaction`, `getTransactionResult`)

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-n-auth.com-2.2-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-n-auth.com-2.2-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema. Tool names are the operation id in snake case, for example `get_servers`.
3. Base URL: `https://api.nextauth.com`.
4. Authentication: send the API key in the `X-apikey` header and, optionally, the role id to impersonate in the `X-su` header.

```ts
import { OrchidClient } from "@orchid/apisguru-apis-n-auth.com-2.2-swagger";

const client = new OrchidClient({ apiKey: process.env.NEXTAUTH_API_KEY });
const { servers } = await client.getServers();
```

Session operations also need the `X-nonce` header, which identifies the browser or webserver session. In the SDK it is a method argument, for example `client.getSession(serverid, nonce)`.

## Operations

All 55 operations, grouped the way the OpenAPI document's tags are.

### Management

- `getApiKeys` — `GET /apikeys/`
- `createApiKey` — `POST /apikeys/`
- `getAllPermissions` — `GET /servers/{serverid}/permissions/`
- `getPermissions` — `GET /servers/{serverid}/permissions/{roleid}`
- `grantPermissions` — `POST /servers/{serverid}/permissions/{roleid}`
- `revokePermissions` — `DELETE /servers/{serverid}/permissions/{roleid}`
- `getUserRole` — `GET /servers/{serverid}/users/{userid}/role/`
- `getOrCreateUserRole` — `POST /servers/{serverid}/users/{userid}/role/`

### Global and privileged attributes

- `getGlobalAttributes` — `GET /attributes/`
- `setGlobalAttributes` — `POST /attributes/`
- `updateGlobalAttributes` — `PUT /attributes/`
- `deleteGlobalAttributes` — `DELETE /attributes/`
- `deleteGlobalAttribute` — `DELETE /attributes/{attributekey}`
- `getServerPrivilegedAttributes` — `GET /servers/{serverid}/privilegedattributes/`
- `setServerPrivilegedAttributes` — `POST /servers/{serverid}/privilegedattributes/`
- `updateServerPrivilegedAttributes` — `PUT /servers/{serverid}/privilegedattributes/`
- `deleteServerPrivilegedAttributes` — `DELETE /servers/{serverid}/privilegedattributes/`
- `deleteServerPrivilegedAttribute` — `DELETE /servers/{serverid}/privilegedattributes/{attributekey}`

### Servers

- `getServers` — `GET /servers/`
- `createServer` — `POST /servers/`
- `getServer` — `GET /servers/{serverid}/`
- `updateServer` — `PUT /servers/{serverid}/`
- `getServerAttributes` — `GET /servers/{serverid}/attributes/`
- `setServerAttributes` — `POST /servers/{serverid}/attributes/`
- `updateServerAttributes` — `PUT /servers/{serverid}/attributes/`
- `deleteServerAttributes` — `DELETE /servers/{serverid}/attributes/`
- `deleteServerAttribute` — `DELETE /servers/{serverid}/attributes/{attributekey}`

### Accounts

- `getAllAccounts` — `GET /servers/{serverid}/accounts/`
- `getAccount` — `GET /servers/{serverid}/accounts/{accountid}/`
- `updateAccount` — `PUT /servers/{serverid}/accounts/{accountid}/`
- `deleteAccount` — `DELETE /servers/{serverid}/accounts/{accountid}/`
- `updateAccountUser` — `PUT /servers/{serverid}/accounts/{accountid}/user`

### Sessions and HTML

- `getSession` — `GET /servers/{serverid}/sessions/`
- `logout` — `POST /servers/{serverid}/sessions/logout`
- `provokeLogin` — `POST /servers/{serverid}/sessions/provokelogin`
- `getQrLogin` — `GET /servers/{serverid}/sessions/qr/login`
- `getHtmlLogin` — `GET /servers/{serverid}/sessions/html/login`
- `getHtmlEnrol` — `GET /servers/{serverid}/sessions/html/enrol`
- `getHtmlFooter` — `GET /servers/{serverid}/sessions/html/footer`
- `provokeLoginOnAccount` — `POST /servers/{serverid}/accounts/{accountid}/provokelogin`
- `provokeLoginOnUser` — `POST /servers/{serverid}/users/{userid}/provokelogin`

### Registration

- `getQrEnrol` — `GET /servers/{serverid}/sessions/qr/enrol`
- `registerUser` — `POST /servers/{serverid}/sessions/registeruser`
- `getServerVash` — `GET /servers/{serverid}/vash`

### Transactions

- `createTransaction` — `POST /servers/{serverid}/sessions/transactions`
- `getTransactionResult` — `GET /servers/{serverid}/transactions/{transactionid}`

### Users

- `getUsers` — `GET /servers/{serverid}/users/`
- `deleteUser` — `DELETE /servers/{serverid}/users/{userid}/`
- `getUser` — `GET /servers/{serverid}/users/{userid}/accounts`
- `deleteUserAccounts` — `DELETE /servers/{serverid}/users/{userid}/accounts`
- `getUserAttributes` — `GET /servers/{serverid}/users/{userid}/attributes/`
- `setUserAttributes` — `POST /servers/{serverid}/users/{userid}/attributes/`
- `updateUserAttributes` — `PUT /servers/{serverid}/users/{userid}/attributes/`
- `deleteUserAttributes` — `DELETE /servers/{serverid}/users/{userid}/attributes/`
- `deleteUserAttribute` — `DELETE /servers/{serverid}/users/{userid}/attributes/{attributekey}`

## Notes

- Responses are JSON by default. Attribute endpoints return plain text, and the QR code and visual hash endpoints return binary data (`ArrayBuffer`).
- GET requests with a `marker` parameter page through results: `marker` is the offset in the list and `limit` caps the page size.
- Errors are thrown as `ApiError` (SDK) or returned as an error result with `isError: true` (MCP).

## Verify

Run `bun test` inside `packages/apisguru-apis-n-auth.com-2.2-swagger/`.
