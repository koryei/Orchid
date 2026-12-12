---
name: apisguru-apis-googleapis-com-containeranalysis-v1alpha1-openapi
description: Call the Container Analysis API API (version v1alpha1, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-containeranalysis-v1alpha1-openapi. Use when a task mentions Container Analysis API or operations such as containeranalysis.providers.notes.get, containeranalysis.providers.notes.delete, containeranalysis.providers.notes.patch.
---

# Container Analysis API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Container Analysis API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-containeranalysis-v1alpha1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-containeranalysis-v1alpha1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://containeranalysis.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (16)

- `containeranalysis.providers.notes.get` — `GET /v1alpha1/{name}`: Returns the requested Note.
- `containeranalysis.providers.notes.delete` — `DELETE /v1alpha1/{name}`: Deletes the given Note from the system.
- `containeranalysis.providers.notes.patch` — `PATCH /v1alpha1/{name}`: Updates an existing Note.
- `containeranalysis.providers.notes.list` — `GET /v1alpha1/{name}/notes`: Lists all Notes for a given project.
- `containeranalysis.providers.notes.create` — `POST /v1alpha1/{name}/notes`: Creates a new Note.
- `containeranalysis.providers.notes.occurrences.list` — `GET /v1alpha1/{name}/occurrences`: Lists Occurrences referencing the specified Note.
- `containeranalysis.projects.notes.list` — `GET /v1alpha1/{parent}/notes`: Lists all Notes for a given project.
- `containeranalysis.projects.notes.create` — `POST /v1alpha1/{parent}/notes`: Creates a new Note.
- `containeranalysis.projects.occurrences.list` — `GET /v1alpha1/{parent}/occurrences`: Lists active Occurrences for a given project matching the filters.
- `containeranalysis.projects.occurrences.create` — `POST /v1alpha1/{parent}/occurrences`: Creates a new Occurrence.
- `containeranalysis.projects.occurrences.getVulnerabilitySummary` — `GET /v1alpha1/{parent}/occurrences:vulnerabilitySummary`: Gets a summary of the number and severity of occurrences.
- `containeranalysis.projects.operations.create` — `POST /v1alpha1/{parent}/operations`: Creates a new Operation.
- `containeranalysis.projects.scanConfigs.list` — `GET /v1alpha1/{parent}/scanConfigs`: Lists scan configurations for a project.
- `containeranalysis.providers.notes.getIamPolicy` — `POST /v1alpha1/{resource}:getIamPolicy`: Gets the access control policy for a note or an Occurrence resource.
- `containeranalysis.providers.notes.setIamPolicy` — `POST /v1alpha1/{resource}:setIamPolicy`: Sets the access control policy on the specified Note or Occurrence.
- `containeranalysis.providers.notes.testIamPermissions` — `POST /v1alpha1/{resource}:testIamPermissions`: Returns the permissions that a caller has on the specified note or occurrence resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-containeranalysis-v1alpha1-openapi/`.
