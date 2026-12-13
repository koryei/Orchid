---
name: apisguru-apis-googleapis-com-androidmanagement-v1-openapi
description: Call the Android Management API API (version v1, 17 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-androidmanagement-v1-openapi. Use when a task mentions Android Management API or operations such as androidmanagement.enterprises.list, androidmanagement.enterprises.create, androidmanagement.signupUrls.create.
---

# Android Management API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Android Management API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-androidmanagement-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-androidmanagement-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://androidmanagement.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (17)

- `androidmanagement.enterprises.list` — `GET /v1/enterprises`: Lists EMM-managed enterprises.
- `androidmanagement.enterprises.create` — `POST /v1/enterprises`: Creates an enterprise.
- `androidmanagement.signupUrls.create` — `POST /v1/signupUrls`: Creates an enterprise signup URL.
- `androidmanagement.provisioningInfo.get` — `GET /v1/{name}`: Get the device provisioning information by the identifier provided in the sign-in url.
- `androidmanagement.enterprises.webApps.delete` — `DELETE /v1/{name}`: Deletes a web app.
- `androidmanagement.enterprises.webApps.patch` — `PATCH /v1/{name}`: Updates a web app.
- `androidmanagement.enterprises.devices.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `androidmanagement.enterprises.devices.issueCommand` — `POST /v1/{name}:issueCommand`: Issues a command to a device.
- `androidmanagement.enterprises.devices.list` — `GET /v1/{parent}/devices`: Lists devices for a given enterprise.
- `androidmanagement.enterprises.enrollmentTokens.list` — `GET /v1/{parent}/enrollmentTokens`: Lists active, unexpired enrollment tokens for a given enterprise.
- `androidmanagement.enterprises.enrollmentTokens.create` — `POST /v1/{parent}/enrollmentTokens`: Creates an enrollment token for a given enterprise.
- `androidmanagement.enterprises.migrationTokens.list` — `GET /v1/{parent}/migrationTokens`: Lists migration tokens.
- `androidmanagement.enterprises.migrationTokens.create` — `POST /v1/{parent}/migrationTokens`: Creates a migration token, to migrate an existing device from being managed by the EMM's Device…
- `androidmanagement.enterprises.policies.list` — `GET /v1/{parent}/policies`: Lists policies for a given enterprise.
- `androidmanagement.enterprises.webApps.list` — `GET /v1/{parent}/webApps`: Lists web apps for a given enterprise.
- `androidmanagement.enterprises.webApps.create` — `POST /v1/{parent}/webApps`: Creates a web app.
- `androidmanagement.enterprises.webTokens.create` — `POST /v1/{parent}/webTokens`: Creates a web token to access an embeddable managed Google Play web UI for a given enterprise.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-androidmanagement-v1-openapi/`.
