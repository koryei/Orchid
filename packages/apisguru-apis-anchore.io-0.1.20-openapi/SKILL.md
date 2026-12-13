---
name: apisguru-apis-anchore-io-0-1-20-openapi
description: Call the Anchore Engine API Server API (version 0.1.20, 112 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-anchore.io-0.1.20-openapi. Use when a task mentions Anchore Engine API Server or operations such as ping, getusersaccount, listaccounts.
---

# Anchore Engine API Server

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Anchore Engine API Server API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-anchore.io-0.1.20-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-anchore.io-0.1.20-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 112 shown)

- `ping` — `GET /`: Simple status check
- `getusersaccount` — `GET /account`: List the account for the authenticated user
- `listaccounts` — `GET /accounts`: List user summaries. Only available to the system admin user.
- `createaccount` — `POST /accounts`: Create a new user. Only avaialble to admin user.
- `getaccount` — `GET /accounts/{accountname}`: Get info about an user. Only available to admin user. Uses the main user Id, not a username.
- `deleteaccount` — `DELETE /accounts/{accountname}`: Delete the specified account, only allowed if the account is in the disabled state. All users will…
- `updateaccountstate` — `PUT /accounts/{accountname}/state`: Update the state of an account to either enabled or disabled. For deletion use the DELETE route
- `listusers` — `GET /accounts/{accountname}/users`: List accounts for the user
- `createuser` — `POST /accounts/{accountname}/users`: Create a new user
- `getaccountuser` — `GET /accounts/{accountname}/users/{username}`: Get a specific user in the specified account
- `deleteuser` — `DELETE /accounts/{accountname}/users/{username}`: Delete a specific user credential by username of the credential. Cannot be the credential used to…
- `listusercredentials` — `GET /accounts/{accountname}/users/{username}/credentials`: Get current credential summary
- `createusercredential` — `POST /accounts/{accountname}/users/{username}/credentials`: add/replace credential
- `deleteusercredential` — `DELETE /accounts/{accountname}/users/{username}/credentials`: Delete a credential by type
- `listarchives` — `GET /archives`
- `listanalysisarchive` — `GET /archives/images`
- `archiveimageanalysis` — `POST /archives/images`
- `getarchivedanalysis` — `GET /archives/images/{imageDigest}`: Returns the archive metadata record identifying the image and tags for the analysis in the archive.
- `deletearchivedanalysis` — `DELETE /archives/images/{imageDigest}`: Performs a synchronous archive deletion
- `listanalysisarchiverules` — `GET /archives/rules`
- `createanalysisarchiverule` — `POST /archives/rules`
- `getanalysisarchiverule` — `GET /archives/rules/{ruleId}`
- `deleteanalysisarchiverule` — `DELETE /archives/rules/{ruleId}`
- `listeventtypes` — `GET /event_types`: List Event Types
- `listevents` — `GET /events`: List Events

## Verify

Run `bun test` inside `packages/apisguru-apis-anchore.io-0.1.20-openapi/`.
