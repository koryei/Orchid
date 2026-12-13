---
name: apisguru-apis-azure-com-datacatalog-2016-03-30-swagger
description: Call the Azure Data Catalog Resource Provider API (version 2016-03-30, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-datacatalog-2016-03-30-swagger. Use when a task mentions Azure Data Catalog Resource Provider or operations such as ADCOperationsList, ADCCatalogsListtByResourceGroup, ADCCatalogsGet.
---

# Azure Data Catalog Resource Provider

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure Data Catalog Resource Provider API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-datacatalog-2016-03-30-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-datacatalog-2016-03-30-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `ADCOperationsList` — `GET /providers/Microsoft.DataCatalog/operations`: Lists all the available Azure Data Catalog service operations.
- `ADCCatalogsListtByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataCatalog/catalogs`: List catalogs in Resource Group (GET Resources)
- `ADCCatalogsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataCatalog/catalogs/{catalogName}`: Get Azure Data Catalog service (GET Resources)
- `ADCCatalogsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataCatalog/catalogs/{catalogName}`: Create or Update Azure Data Catalog service (PUT Resource)
- `ADCCatalogsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataCatalog/catalogs/{catalogName}`: Delete Azure Data Catalog Service (DELETE Resource)
- `ADCCatalogsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataCatalog/catalogs/{catalogName}`: Update Azure Data Catalog Service (PATCH Resource)

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-datacatalog-2016-03-30-swagger/`.
