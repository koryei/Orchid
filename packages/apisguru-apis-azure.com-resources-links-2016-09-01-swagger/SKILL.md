---
name: apisguru-apis-azure-com-resources-links-2016-09-01-swagger
description: Call the ManagementLinkClient API (version 2016-09-01, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-resources-links-2016-09-01-swagger. Use when a task mentions ManagementLinkClient or operations such as OperationsList, ResourceLinksListAtSubscription, ResourceLinksGet.
---

# ManagementLinkClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ManagementLinkClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-resources-links-2016-09-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-resources-links-2016-09-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `OperationsList` — `GET /providers/Microsoft.Resources/operations`: Lists all of the available Microsoft.Resources REST API operations.
- `ResourceLinksListAtSubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Resources/links`: Gets all the linked resources for the subscription.
- `ResourceLinksGet` — `GET /{linkId}`: Gets a resource link with the specified ID.
- `ResourceLinksCreateOrUpdate` — `PUT /{linkId}`: Creates or updates a resource link between the specified resources.
- `ResourceLinksDelete` — `DELETE /{linkId}`: Deletes a resource link with the specified ID.
- `ResourceLinksListAtSourceScope` — `GET /{scope}/providers/Microsoft.Resources/links`: Gets a list of resource links at and below the specified source scope.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-resources-links-2016-09-01-swagger/`.
