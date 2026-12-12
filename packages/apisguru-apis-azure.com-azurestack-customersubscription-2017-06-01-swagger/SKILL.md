---
name: apisguru-apis-azure-com-azurestack-customersubscription-20-71abc
description: Call the AzureStack Azure Bridge Client API (version 2017-06-01, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-azurestack-customersubscription-2017-06-01-swagger. Use when a task mentions AzureStack Azure Bridge Client or operations such as CustomerSubscriptionsList, CustomerSubscriptionsGet, CustomerSubscriptionsCreate.
---

# AzureStack Azure Bridge Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AzureStack Azure Bridge Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-azurestack-customersubscription-2017-06-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-azurestack-customersubscription-2017-06-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `CustomerSubscriptionsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.AzureStack/registrations/{registrationName}/customerSubscriptions`: Returns a list of products.
- `CustomerSubscriptionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.AzureStack/registrations/{registrationName}/customerSubscriptions/{customerSubscriptionName}`: Returns the specified product.
- `CustomerSubscriptionsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.AzureStack/registrations/{registrationName}/customerSubscriptions/{customerSubscriptionName}`: Creates a new customer subscription under a registration.
- `CustomerSubscriptionsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.AzureStack/registrations/{registrationName}/customerSubscriptions/{customerSubscriptionName}`: Deletes a customer subscription under a registration.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-azurestack-customersubscription-2017-06-01-swagger/`.
