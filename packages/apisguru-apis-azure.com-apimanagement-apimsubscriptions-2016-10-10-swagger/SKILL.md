---
name: apisguru-apis-azure-com-apimanagement-apimsubscriptions-20-eaa6c
description: Call the ApiManagementClient API (version 2016-10-10, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-apimanagement-apimsubscriptions-2016-10-10-swagger. Use when a task mentions ApiManagementClient or operations such as SubscriptionsList, SubscriptionsGet, SubscriptionsCreateOrUpdate.
---

# ApiManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApiManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-apimanagement-apimsubscriptions-2016-10-10-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-apimanagement-apimsubscriptions-2016-10-10-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (7)

- `SubscriptionsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions`: Lists all subscriptions of the API Management service instance.
- `SubscriptionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions/{sid}`: Gets the specified Subscription entity.
- `SubscriptionsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions/{sid}`: Creates or updates the subscription of specified user to the specified product.
- `SubscriptionsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions/{sid}`: Deletes the specified subscription.
- `SubscriptionsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions/{sid}`: Updates the details of a subscription specified by its identifier.
- `SubscriptionsRegeneratePrimaryKey` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions/{sid}/regeneratePrimaryKey`: Regenerates primary key of existing subscription of the API Management service instance.
- `SubscriptionsRegenerateSecondaryKey` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions/{sid}/regenerateSecondaryKey`: Regenerates secondary key of existing subscription of the API Management service instance.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-apimanagement-apimsubscriptions-2016-10-10-swagger/`.
