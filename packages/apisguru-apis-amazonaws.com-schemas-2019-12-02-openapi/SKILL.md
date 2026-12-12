---
name: apisguru-apis-amazonaws-com-schemas-2019-12-02-openapi
description: Call the Schemas API (version 2019-12-02, 31 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-schemas-2019-12-02-openapi. Use when a task mentions Schemas or operations such as ListDiscoverers, CreateDiscoverer, DescribeRegistry.
---

# Schemas

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Schemas API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-schemas-2019-12-02-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-schemas-2019-12-02-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://schemas.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 31 shown)

- `ListDiscoverers` — `GET /v1/discoverers`: List the discoverers.
- `CreateDiscoverer` — `POST /v1/discoverers`: Creates a discoverer.
- `DescribeRegistry` — `GET /v1/registries/name/{registryName}`: Describes the registry.
- `UpdateRegistry` — `PUT /v1/registries/name/{registryName}`: Updates a registry.
- `CreateRegistry` — `POST /v1/registries/name/{registryName}`: Creates a registry.
- `DeleteRegistry` — `DELETE /v1/registries/name/{registryName}`: Deletes a Registry.
- `DescribeSchema` — `GET /v1/registries/name/{registryName}/schemas/name/{schemaName}`: Retrieve the schema definition.
- `UpdateSchema` — `PUT /v1/registries/name/{registryName}/schemas/name/{schemaName}`: Updates the schema definition Inactive schemas will be deleted after two years.
- `CreateSchema` — `POST /v1/registries/name/{registryName}/schemas/name/{schemaName}`: Creates a schema definition.
- `DeleteSchema` — `DELETE /v1/registries/name/{registryName}/schemas/name/{schemaName}`: Delete a schema definition.
- `DescribeDiscoverer` — `GET /v1/discoverers/id/{discovererId}`: Describes the discoverer.
- `UpdateDiscoverer` — `PUT /v1/discoverers/id/{discovererId}`: Updates the discoverer
- `DeleteDiscoverer` — `DELETE /v1/discoverers/id/{discovererId}`: Deletes a discoverer.
- `GetResourcePolicy` — `GET /v1/policy`: Retrieves the resource-based policy attached to a given registry.
- `PutResourcePolicy` — `PUT /v1/policy`: The name of the policy.
- `DeleteResourcePolicy` — `DELETE /v1/policy`: Delete the resource-based policy attached to the specified registry.
- `DeleteSchemaVersion` — `DELETE /v1/registries/name/{registryName}/schemas/name/{schemaName}/version/{schemaVersion}`: Delete the schema version definition
- `DescribeCodeBinding` — `GET /v1/registries/name/{registryName}/schemas/name/{schemaName}/language/{language}`: Describe the code binding URI.
- `PutCodeBinding` — `POST /v1/registries/name/{registryName}/schemas/name/{schemaName}/language/{language}`: Put code binding URI
- `ExportSchema` — `GET /v1/registries/name/{registryName}/schemas/name/{schemaName}/export#type`
- `GetCodeBindingSource` — `GET /v1/registries/name/{registryName}/schemas/name/{schemaName}/language/{language}/source`: Get the code binding source URI.
- `GetDiscoveredSchema` — `POST /v1/discover`: Get the discovered schema that was generated based on sampled events.
- `ListRegistries` — `GET /v1/registries`: List the registries.
- `ListSchemaVersions` — `GET /v1/registries/name/{registryName}/schemas/name/{schemaName}/versions`: Provides a list of the schema versions and related information.
- `ListSchemas` — `GET /v1/registries/name/{registryName}/schemas`: List the schemas.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-schemas-2019-12-02-openapi/`.
