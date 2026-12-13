---
name: apisguru-apis-googleapis-com-secretmanager-v1beta1-openapi
description: Call the Secret Manager API API (version v1beta1, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-secretmanager-v1beta1-openapi. Use when a task mentions Secret Manager API or operations such as secretmanager.projects.secrets.versions.get, secretmanager.projects.secrets.delete, secretmanager.projects.secrets.patch.
---

# Secret Manager API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Secret Manager API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-secretmanager-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-secretmanager-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://secretmanager.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (15)

- `secretmanager.projects.secrets.versions.get` — `GET /v1beta1/{name}`: Gets metadata for a SecretVersion.
- `secretmanager.projects.secrets.delete` — `DELETE /v1beta1/{name}`: Deletes a Secret.
- `secretmanager.projects.secrets.patch` — `PATCH /v1beta1/{name}`: Updates metadata of an existing Secret.
- `secretmanager.projects.locations.list` — `GET /v1beta1/{name}/locations`: Lists information about the supported locations for this service.
- `secretmanager.projects.secrets.versions.access` — `GET /v1beta1/{name}:access`: Accesses a SecretVersion.
- `secretmanager.projects.secrets.versions.destroy` — `POST /v1beta1/{name}:destroy`: Destroys a SecretVersion.
- `secretmanager.projects.secrets.versions.disable` — `POST /v1beta1/{name}:disable`: Disables a SecretVersion.
- `secretmanager.projects.secrets.versions.enable` — `POST /v1beta1/{name}:enable`: Enables a SecretVersion.
- `secretmanager.projects.secrets.list` — `GET /v1beta1/{parent}/secrets`: Lists Secrets.
- `secretmanager.projects.secrets.create` — `POST /v1beta1/{parent}/secrets`: Creates a new Secret containing no SecretVersions.
- `secretmanager.projects.secrets.versions.list` — `GET /v1beta1/{parent}/versions`: Lists SecretVersions.
- `secretmanager.projects.secrets.addVersion` — `POST /v1beta1/{parent}:addVersion`: Creates a new SecretVersion containing secret data and attaches it to an existing Secret.
- `secretmanager.projects.secrets.getIamPolicy` — `GET /v1beta1/{resource}:getIamPolicy`: Gets the access control policy for a secret.
- `secretmanager.projects.secrets.setIamPolicy` — `POST /v1beta1/{resource}:setIamPolicy`: Sets the access control policy on the specified secret.
- `secretmanager.projects.secrets.testIamPermissions` — `POST /v1beta1/{resource}:testIamPermissions`: Returns permissions that a caller has for the specified secret.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-secretmanager-v1beta1-openapi/`.
