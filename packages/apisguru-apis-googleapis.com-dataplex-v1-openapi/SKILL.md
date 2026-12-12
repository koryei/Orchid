---
name: apisguru-apis-googleapis-com-dataplex-v1-openapi
description: Call the Cloud Dataplex API API (version v1, 40 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-dataplex-v1-openapi. Use when a task mentions Cloud Dataplex API or operations such as dataplex.projects.locations.operations.get, dataplex.projects.locations.lakes.zones.entities.update, dataplex.projects.locations.operations.delete.
---

# Cloud Dataplex API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Dataplex API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-dataplex-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-dataplex-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://dataplex.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 40 shown)

- `dataplex.projects.locations.operations.get` — `GET /v1/{name}`: Gets the latest state of a long-running operation.
- `dataplex.projects.locations.lakes.zones.entities.update` — `PUT /v1/{name}`: Update a metadata entity.
- `dataplex.projects.locations.operations.delete` — `DELETE /v1/{name}`: Deletes a long-running operation.
- `dataplex.projects.locations.lakes.zones.assets.patch` — `PATCH /v1/{name}`: Updates an asset resource.
- `dataplex.projects.locations.list` — `GET /v1/{name}/locations`: Lists information about the supported locations for this service.
- `dataplex.projects.locations.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `dataplex.projects.locations.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `dataplex.projects.locations.lakes.tasks.run` — `POST /v1/{name}:run`: Run an on demand execution of a Task.
- `dataplex.projects.locations.lakes.zones.assets.actions.list` — `GET /v1/{parent}/actions`: Lists action resources in an asset.
- `dataplex.projects.locations.lakes.zones.assets.list` — `GET /v1/{parent}/assets`: Lists asset resources in a zone.
- `dataplex.projects.locations.lakes.zones.assets.create` — `POST /v1/{parent}/assets`: Creates an asset resource.
- `dataplex.projects.locations.dataTaxonomies.attributes.list` — `GET /v1/{parent}/attributes`: Lists Data Attribute resources in a DataTaxonomy.
- `dataplex.projects.locations.dataTaxonomies.attributes.create` — `POST /v1/{parent}/attributes`: Create a DataAttribute resource.
- `dataplex.projects.locations.lakes.content.list` — `GET /v1/{parent}/content`: List content.
- `dataplex.projects.locations.lakes.content.create` — `POST /v1/{parent}/content`: Create a content.
- `dataplex.projects.locations.lakes.contentitems.list` — `GET /v1/{parent}/contentitems`: List content.
- `dataplex.projects.locations.lakes.contentitems.create` — `POST /v1/{parent}/contentitems`: Create a content.
- `dataplex.projects.locations.dataAttributeBindings.list` — `GET /v1/{parent}/dataAttributeBindings`: Lists DataAttributeBinding resources in a project and location.
- `dataplex.projects.locations.dataAttributeBindings.create` — `POST /v1/{parent}/dataAttributeBindings`: Create a DataAttributeBinding resource.
- `dataplex.projects.locations.dataScans.list` — `GET /v1/{parent}/dataScans`: Lists DataScans.
- `dataplex.projects.locations.dataScans.create` — `POST /v1/{parent}/dataScans`: Creates a DataScan resource.
- `dataplex.projects.locations.dataTaxonomies.list` — `GET /v1/{parent}/dataTaxonomies`: Lists DataTaxonomy resources in a project and location.
- `dataplex.projects.locations.dataTaxonomies.create` — `POST /v1/{parent}/dataTaxonomies`: Create a DataTaxonomy resource.
- `dataplex.projects.locations.lakes.zones.entities.list` — `GET /v1/{parent}/entities`: List metadata entities in a zone.
- `dataplex.projects.locations.lakes.zones.entities.create` — `POST /v1/{parent}/entities`: Create a metadata entity.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-dataplex-v1-openapi/`.
