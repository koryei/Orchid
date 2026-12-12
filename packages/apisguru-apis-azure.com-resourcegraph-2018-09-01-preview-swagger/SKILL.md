---
name: apisguru-apis-azure-com-resourcegraph-2018-09-01-preview-swagger
description: Call the Azure Resource Graph API (version 2018-09-01-preview, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-resourcegraph-2018-09-01-preview-swagger. Use when a task mentions Azure Resource Graph or operations such as OperationsList, ResourceChangeDetails, ResourceChanges.
---

# Azure Resource Graph

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure Resource Graph API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-resourcegraph-2018-09-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-resourcegraph-2018-09-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `OperationsList` — `GET /providers/Microsoft.ResourceGraph/operations`: Lists all of the available REST API operations.
- `ResourceChangeDetails` — `POST /providers/Microsoft.ResourceGraph/resourceChangeDetails`: Get resource change details.
- `ResourceChanges` — `POST /providers/Microsoft.ResourceGraph/resourceChanges`: List changes to a resource for a given time interval.
- `Resources` — `POST /providers/Microsoft.ResourceGraph/resources`: Queries the resources managed by Azure Resource Manager for all subscriptions specified in the…

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-resourcegraph-2018-09-01-preview-swagger/`.
