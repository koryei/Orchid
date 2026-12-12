---
name: apisguru-apis-appwrite-io-client-0-9-3-openapi
description: Call the Appwrite API (version 0.9.3, 61 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-appwrite.io-client-0.9.3-openapi. Use when a task mentions Appwrite or operations such as accountGet, accountCreate, accountDelete.
---

# Appwrite

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Appwrite API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-appwrite.io-client-0.9.3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-appwrite.io-client-0.9.3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://appwrite.io/v1`.
4. Authentication: API key (`JWT`), API key (`Locale`), API key (`Project`).

## Operations (25 of 61 shown)

- `accountGet` — `GET /account`: Get Account
- `accountCreate` — `POST /account`: Create Account
- `accountDelete` — `DELETE /account`: Delete Account
- `accountUpdateEmail` — `PATCH /account/email`: Update Account Email
- `accountCreateJWT` — `POST /account/jwt`: Create Account JWT
- `accountGetLogs` — `GET /account/logs`: Get Account Logs
- `accountUpdateName` — `PATCH /account/name`: Update Account Name
- `accountUpdatePassword` — `PATCH /account/password`: Update Account Password
- `accountGetPrefs` — `GET /account/prefs`: Get Account Preferences
- `accountUpdatePrefs` — `PATCH /account/prefs`: Update Account Preferences
- `accountUpdateRecovery` — `PUT /account/recovery`: Complete Password Recovery
- `accountCreateRecovery` — `POST /account/recovery`: Create Password Recovery
- `accountGetSessions` — `GET /account/sessions`: Get Account Sessions
- `accountCreateSession` — `POST /account/sessions`: Create Account Session
- `accountDeleteSessions` — `DELETE /account/sessions`: Delete All Account Sessions
- `accountCreateAnonymousSession` — `POST /account/sessions/anonymous`: Create Anonymous Session
- `accountCreateOAuth2Session` — `GET /account/sessions/oauth2/{provider}`: Create Account Session with OAuth2
- `accountGetSession` — `GET /account/sessions/{sessionId}`: Get Session By ID
- `accountDeleteSession` — `DELETE /account/sessions/{sessionId}`: Delete Account Session
- `accountUpdateVerification` — `PUT /account/verification`: Complete Email Verification
- `accountCreateVerification` — `POST /account/verification`: Create Email Verification
- `avatarsGetBrowser` — `GET /avatars/browsers/{code}`: Get Browser Icon
- `avatarsGetCreditCard` — `GET /avatars/credit-cards/{code}`: Get Credit Card Icon
- `avatarsGetFavicon` — `GET /avatars/favicon`: Get Favicon
- `avatarsGetFlag` — `GET /avatars/flags/{code}`: Get Country Flag

## Verify

Run `bun test` inside `packages/apisguru-apis-appwrite.io-client-0.9.3-openapi/`.
