---
name: apisguru-apis-azure-com-resourcehealth-resourcehealth-2018-6b6fa
description: Call the Microsoft.ResourceHealth API (version 2018-07-01, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-resourcehealth-resourcehealth-2018-07-01-swagger. Use when a task mentions Microsoft.ResourceHealth or operations such as EmergingIssuesList, EmergingIssuesGet, OperationsList.
---

# Microsoft.ResourceHealth

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Microsoft.ResourceHealth API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-resourcehealth-resourcehealth-2018-07-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-resourcehealth-resourcehealth-2018-07-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (9)

- `EmergingIssuesList` — `GET /providers/Microsoft.ResourceHealth/emergingIssues`: Lists Azure services' emerging issues.
- `EmergingIssuesGet` — `GET /providers/Microsoft.ResourceHealth/emergingIssues/{issueName}`: Gets Azure services' emerging issues.
- `OperationsList` — `GET /providers/Microsoft.ResourceHealth/operations`: Lists available operations for the resourcehealth resource provider
- `AvailabilityStatusesListBySubscriptionId` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ResourceHealth/availabilityStatuses`: Lists the current availability status for all the resources in the subscription.
- `EventsListBySubscriptionId` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ResourceHealth/events`: Lists current service health events in the subscription.
- `AvailabilityStatusesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ResourceHealth/availabilityStatuses`: Lists the current availability status for all the resources in the resource group.
- `AvailabilityStatusesList` — `GET /{resourceUri}/providers/Microsoft.ResourceHealth/availabilityStatuses`: Lists all historical availability transitions and impacting events for a single resource.
- `AvailabilityStatusesGetByResource` — `GET /{resourceUri}/providers/Microsoft.ResourceHealth/availabilityStatuses/current`: Gets current availability status for a single resource
- `EventsListBySingleResource` — `GET /{resourceUri}/providers/Microsoft.ResourceHealth/events`: Lists current service health events for given resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-resourcehealth-resourcehealth-2018-07-01-swagger/`.
