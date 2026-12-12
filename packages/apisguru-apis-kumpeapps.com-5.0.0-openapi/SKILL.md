---
name: apisguru-apis-kumpeapps-com-5-0-0-openapi
description: Call the KumpeApps API API (version 5.0.0, 33 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-kumpeapps.com-5.0.0-openapi. Use when a task mentions KumpeApps API or operations such as appkeyput, appkeypost, appkeypatch.
---

# KumpeApps API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the KumpeApps API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-kumpeapps.com-5.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-kumpeapps.com-5.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://restapi.kumpeapps.com/{version}`.
4. Authentication: API key (`appkey`), API key (`authkey`).

## Operations (25 of 33 shown)

- `appkeyput` — `PUT /appkey`: Deactivate app key
- `appkeypost` — `POST /appkey`: Request app key
- `appkeypatch` — `PATCH /appkey`: Compromise app key
- `authappkeyput` — `PUT /authentication/appkey`: Deactivate app key
- `authappkeypost` — `POST /authentication/appkey`: Request app key
- `authappkeypatch` — `PATCH /authentication/appkey`: Compromise app key
- `authauthkeyget` — `GET /authentication/authkey`: Request auth key for user (login user)
- `authauthkeyput` — `PUT /authentication/authkey`: Deactivate auth key (logout)
- `authauthkeypost` — `POST /authentication/authkey`: Request auth key for user (login user)
- `authauthkeypatch` — `PATCH /authentication/authkey`: Compromise auth key
- `authverifyotpget` — `GET /authentication/verifyotp`: Verifies YubiKey OTP for authenticated user
- `authkeyget` — `GET /authkey`: Request auth key for user (login user)
- `authkeyput` — `PUT /authkey`: Deactivate auth key (logout)
- `authkeypost` — `POST /authkey`: Request auth key for user (login user)
- `authkeypatch` — `PATCH /authkey`: Compromise auth key
- `kkidallowanceget` — `GET /kkid/allowance`: returns allowance balance and allowance transactions
- `kkidallowancepost` — `POST /kkid/allowance`: adds new allowance transaction to kidUserID
- `kkidapnspost` — `POST /kkid/apns`: subscribes/unsubscribes/registers for apns push notifications
- `kkidchorelistget` — `GET /kkid/chorelist`: returns list of chores for given user
- `kkidchorelistput` — `PUT /kkid/chorelist`: updates chore for given chore id
- `kkidchorelistpost` — `POST /kkid/chorelist`: adds chore for given user
- `kkidchorelistdelete` — `DELETE /kkid/chorelist`: deletes chore for given chore id
- `kkidmasteruserpost` — `POST /kkid/masteruser`: adds new master user account
- `kkidshareget` — `GET /kkid/share`: Create Share Link
- `kkiduserget` — `GET /kkid/user`: Gets user info

## Verify

Run `bun test` inside `packages/apisguru-apis-kumpeapps.com-5.0.0-openapi/`.
