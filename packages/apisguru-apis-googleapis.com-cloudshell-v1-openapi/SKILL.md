---
name: apisguru-apis-googleapis-com-cloudshell-v1-openapi
description: Call the Cloud Shell API API (version v1, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-cloudshell-v1-openapi. Use when a task mentions Cloud Shell API or operations such as cloudshell.users.environments.addPublicKey, cloudshell.users.environments.removePublicKey, cloudshell.users.environments.get.
---

# Cloud Shell API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Shell API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-cloudshell-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-cloudshell-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cloudshell.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (7)

- `cloudshell.users.environments.addPublicKey` — `POST /v1/{environment}:addPublicKey`: Adds a public SSH key to an environment, allowing clients with the corresponding private key to…
- `cloudshell.users.environments.removePublicKey` — `POST /v1/{environment}:removePublicKey`: Removes a public SSH key from an environment.
- `cloudshell.users.environments.get` — `GET /v1/{name}`: Gets an environment.
- `cloudshell.operations.delete` — `DELETE /v1/{name}`: Deletes a long-running operation.
- `cloudshell.users.environments.authorize` — `POST /v1/{name}:authorize`: Sends OAuth credentials to a running environment on behalf of a user.
- `cloudshell.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `cloudshell.users.environments.start` — `POST /v1/{name}:start`: Starts an existing environment, allowing clients to connect to it.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-cloudshell-v1-openapi/`.
