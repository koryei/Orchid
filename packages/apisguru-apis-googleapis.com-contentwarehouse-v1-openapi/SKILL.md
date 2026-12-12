---
name: apisguru-apis-googleapis-com-contentwarehouse-v1-openapi
description: Call the Document AI Warehouse API API (version v1, 22 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-contentwarehouse-v1-openapi. Use when a task mentions Document AI Warehouse API or operations such as contentwarehouse.projects.locations.getStatus, contentwarehouse.projects.locations.initialize, contentwarehouse.projects.locations.synonymSets.get.
---

# Document AI Warehouse API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Document AI Warehouse API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-contentwarehouse-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-contentwarehouse-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://contentwarehouse.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (22)

- `contentwarehouse.projects.locations.getStatus` — `GET /v1/{location}:getStatus`: Get the project status.
- `contentwarehouse.projects.locations.initialize` — `POST /v1/{location}:initialize`: Provisions resources for given tenant project.
- `contentwarehouse.projects.locations.synonymSets.get` — `GET /v1/{name}`: Gets a SynonymSet for a particular context.
- `contentwarehouse.projects.locations.synonymSets.delete` — `DELETE /v1/{name}`: Deletes a SynonymSet for a given context.
- `contentwarehouse.projects.locations.synonymSets.patch` — `PATCH /v1/{name}`: Remove the existing SynonymSet for the context and replaces it with a new one.
- `contentwarehouse.projects.locations.documents.referenceId.delete` — `POST /v1/{name}:delete`: Deletes a document.
- `contentwarehouse.projects.locations.documents.referenceId.get` — `POST /v1/{name}:get`: Gets a document.
- `contentwarehouse.projects.locations.documents.lock` — `POST /v1/{name}:lock`: Lock the document so the document cannot be updated by other users.
- `contentwarehouse.projects.locations.runPipeline` — `POST /v1/{name}:runPipeline`: Run a predefined pipeline.
- `contentwarehouse.projects.locations.documents.documentLinks.create` — `POST /v1/{parent}/documentLinks`: Create a link between a source document and a target document.
- `contentwarehouse.projects.locations.documentSchemas.list` — `GET /v1/{parent}/documentSchemas`: Lists document schemas.
- `contentwarehouse.projects.locations.documentSchemas.create` — `POST /v1/{parent}/documentSchemas`: Creates a document schema.
- `contentwarehouse.projects.locations.documents.create` — `POST /v1/{parent}/documents`: Creates a document.
- `contentwarehouse.projects.locations.documents.search` — `POST /v1/{parent}/documents:search`: Searches for documents using provided SearchDocumentsRequest.
- `contentwarehouse.projects.locations.documents.linkedSources` — `POST /v1/{parent}/linkedSources`: Return all source document-links from the document.
- `contentwarehouse.projects.locations.documents.linkedTargets` — `POST /v1/{parent}/linkedTargets`: Return all target document-links from the document.
- `contentwarehouse.projects.locations.ruleSets.list` — `GET /v1/{parent}/ruleSets`: Lists rulesets.
- `contentwarehouse.projects.locations.ruleSets.create` — `POST /v1/{parent}/ruleSets`: Creates a ruleset.
- `contentwarehouse.projects.locations.synonymSets.list` — `GET /v1/{parent}/synonymSets`: Returns all SynonymSets (for all contexts) for the specified location.
- `contentwarehouse.projects.locations.synonymSets.create` — `POST /v1/{parent}/synonymSets`: Creates a SynonymSet for a single context.
- `contentwarehouse.projects.locations.documents.fetchAcl` — `POST /v1/{resource}:fetchAcl`: Gets the access control policy for a resource.
- `contentwarehouse.projects.locations.documents.setAcl` — `POST /v1/{resource}:setAcl`: Sets the access control policy for a resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-contentwarehouse-v1-openapi/`.
