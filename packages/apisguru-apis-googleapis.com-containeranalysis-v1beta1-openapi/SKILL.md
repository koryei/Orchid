---
name: apisguru-apis-googleapis-com-containeranalysis-v1beta1-openapi
description: Call the Container Analysis API API (version v1beta1, 17 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-containeranalysis-v1beta1-openapi. Use when a task mentions Container Analysis API or operations such as containeranalysis.projects.occurrences.get, containeranalysis.projects.occurrences.delete, containeranalysis.projects.occurrences.patch.
---

# Container Analysis API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Container Analysis API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-containeranalysis-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-containeranalysis-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://containeranalysis.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (17)

- `containeranalysis.projects.occurrences.get` — `GET /v1beta1/{name}`: Gets the specified occurrence.
- `containeranalysis.projects.occurrences.delete` — `DELETE /v1beta1/{name}`: Deletes the specified occurrence.
- `containeranalysis.projects.occurrences.patch` — `PATCH /v1beta1/{name}`: Updates the specified occurrence.
- `containeranalysis.projects.occurrences.getNotes` — `GET /v1beta1/{name}/notes`: Gets the note attached to the specified occurrence.
- `containeranalysis.projects.notes.occurrences.list` — `GET /v1beta1/{name}/occurrences`: Lists occurrences referencing the specified note.
- `containeranalysis.projects.resources.exportSBOM` — `POST /v1beta1/{name}:exportSBOM`: Generates an SBOM and other dependency information for the given resource.
- `containeranalysis.projects.resources.generatePackagesSummary` — `POST /v1beta1/{name}:generatePackagesSummary`: Gets a summary of the packages within a given resource.
- `containeranalysis.projects.notes.list` — `GET /v1beta1/{parent}/notes`: Lists notes for the specified project.
- `containeranalysis.projects.notes.create` — `POST /v1beta1/{parent}/notes`: Creates a new note.
- `containeranalysis.projects.notes.batchCreate` — `POST /v1beta1/{parent}/notes:batchCreate`: Creates new notes in batch.
- `containeranalysis.projects.occurrences.list` — `GET /v1beta1/{parent}/occurrences`: Lists occurrences for the specified project.
- `containeranalysis.projects.occurrences.create` — `POST /v1beta1/{parent}/occurrences`: Creates a new occurrence.
- `containeranalysis.projects.occurrences.batchCreate` — `POST /v1beta1/{parent}/occurrences:batchCreate`: Creates new occurrences in batch.
- `containeranalysis.projects.occurrences.getVulnerabilitySummary` — `GET /v1beta1/{parent}/occurrences:vulnerabilitySummary`: Gets a summary of the number and severity of occurrences.
- `containeranalysis.projects.occurrences.getIamPolicy` — `POST /v1beta1/{resource}:getIamPolicy`: Gets the access control policy for a note or an occurrence resource.
- `containeranalysis.projects.occurrences.setIamPolicy` — `POST /v1beta1/{resource}:setIamPolicy`: Sets the access control policy on the specified note or occurrence.
- `containeranalysis.projects.occurrences.testIamPermissions` — `POST /v1beta1/{resource}:testIamPermissions`: Returns the permissions that a caller has on the specified note or occurrence.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-containeranalysis-v1beta1-openapi/`.
