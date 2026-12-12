---
name: apisguru-apis-googleapis-com-oslogin-v1alpha-openapi
description: Call the Cloud OS Login API API (version v1alpha, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-oslogin-v1alpha-openapi. Use when a task mentions Cloud OS Login API or operations such as oslogin.users.sshPublicKeys.get, oslogin.users.sshPublicKeys.delete, oslogin.users.sshPublicKeys.patch.
---

# Cloud OS Login API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud OS Login API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-oslogin-v1alpha-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-oslogin-v1alpha-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://oslogin.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (7)

- `oslogin.users.sshPublicKeys.get` — `GET /v1alpha/{name}`: Retrieves an SSH public key.
- `oslogin.users.sshPublicKeys.delete` — `DELETE /v1alpha/{name}`: Deletes an SSH public key.
- `oslogin.users.sshPublicKeys.patch` — `PATCH /v1alpha/{name}`: Updates an SSH public key and returns the profile information.
- `oslogin.users.getLoginProfile` — `GET /v1alpha/{name}/loginProfile`: Retrieves the profile information used for logging in to a virtual machine on Google Compute Engine.
- `oslogin.users.sshPublicKeys.create` — `POST /v1alpha/{parent}/sshPublicKeys`: Create an SSH public key
- `oslogin.users.importSshPublicKey` — `POST /v1alpha/{parent}:importSshPublicKey`: Adds an SSH public key and returns the profile information.
- `oslogin.users.projects.zones.signSshPublicKey` — `POST /v1alpha/{parent}:signSshPublicKey`: Signs an SSH public key for a user to authenticate to a virtual machine on Google Compute Engine.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-oslogin-v1alpha-openapi/`.
