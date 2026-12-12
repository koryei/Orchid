---
name: apisguru-apis-appwrite-io-client-0-9-3-openapi
description: Call the Appwrite API (version 0.9.3, 61 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-appwrite.io-client-0.9.3-openapi. Use when a task mentions Appwrite, or operations such as accountGet, accountCreate, accountDelete, databaseListDocuments, storageCreateFile or teamsCreateMembership.
---

# Appwrite

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the Appwrite API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Concrete triggers, each backed by a real operation:

- "Log a user in with email and password" or "create a session" → `accountCreateSession` (`POST /account/sessions`).
- "Who is the current user?" or "read the logged in account" → `accountGet` (`GET /account`).
- "Register a new account" → `accountCreate` (`POST /account`).
- "Send a password recovery email" → `accountCreateRecovery` (`POST /account/recovery`).
- "List documents in a collection", "filter or page through documents" → `databaseListDocuments` (`GET /database/collections/{collectionId}/documents`).
- "Create, update or delete a document" → `databaseCreateDocument`, `databaseUpdateDocument`, `databaseDeleteDocument`.
- "Upload a file", "list or preview stored files" → `storageCreateFile` (`POST /storage/files`), `storageListFiles`, `storageGetFilePreview`.
- "Create a team", "invite a member", "accept a team invitation" → `teamsCreate`, `teamsCreateMembership`, `teamsUpdateMembershipStatus`.
- "Trigger a function" or "check a function execution" → `functionsCreateExecution`, `functionsGetExecution`.
- "Generate a QR code", "render a country flag or browser icon" → `avatarsGetQR`, `avatarsGetFlag`, `avatarsGetBrowser`.
- "What country or currency is this user in?" → `localeGet`, `localeGetCountries`, `localeGetCurrencies`.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-appwrite.io-client-0.9.3-openapi/src/client.ts`. Create an `AppwriteClient` with a `projectId` and either a `jwt` or a `getJwt` function, then call the method for the operation you need. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-appwrite.io-client-0.9.3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema, and `callMcpTool(name, args, client)` runs one by name.
3. Base URL: `https://appwrite.io/v1`. Override it with the `baseUrl` option.
4. Authentication: a project ID is sent as `X-Appwrite-Project`, a JSON Web Token as `X-Appwrite-JWT`, and a locale as `X-Appwrite-Locale`. A JSON Web Token is a signed string that proves who the user is; it expires after 15 minutes, so `getJwt` is the safer option for long runs.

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

The other 36 operations, including database, storage, teams and functions, are in `SDK_ENDPOINTS`.

## Errors and retries

Failures throw `AppwriteApiError`, which carries the HTTP `status` and the parsed response `body`. Status 429, 502, 503 and 504 are retried with backoff, and a `Retry-After` header is honoured up to 5 seconds.

## Verify

Run `bun test` inside `packages/apisguru-apis-appwrite.io-client-0.9.3-openapi/`.
