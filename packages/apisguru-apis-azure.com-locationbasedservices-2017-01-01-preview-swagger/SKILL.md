---
name: apisguru-apis-azure-com-locationbasedservices-2017-01-01-p-10bec
description: Call the Azure Location Based Services Resource Provider API (version 2017-01-01-preview, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-locationbasedservices-2017-01-01-preview-swagger. Use when a task mentions Azure Location Based Services Resource Provider or operations such as AccountsListOperations, AccountsListBySubscription, AccountsMove.
---

# Azure Location Based Services Resource Provider

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure Location Based Services Resource Provider API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-locationbasedservices-2017-01-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-locationbasedservices-2017-01-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (10)

- `AccountsListOperations` — `GET /providers/Microsoft.LocationBasedServices/operations`: List operations available for the Location Based Services Resource Provider
- `AccountsListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.LocationBasedServices/accounts`: Get all Location Based Services Accounts in a Subscription
- `AccountsMove` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/moveResources`: Moves Location Based Services Accounts from one ResourceGroup (or Subscription) to another
- `AccountsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LocationBasedServices/accounts`: Get all Location Based Services Accounts in a Resource Group
- `AccountsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LocationBasedServices/accounts/{accountName}`: Get a Location Based Services Account
- `AccountsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LocationBasedServices/accounts/{accountName}`: Create or update a Location Based Services Account.
- `AccountsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LocationBasedServices/accounts/{accountName}`: Delete a Location Based Services Account
- `AccountsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LocationBasedServices/accounts/{accountName}`: Updates a Location Based Services Account.
- `AccountsListKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LocationBasedServices/accounts/{accountName}/listKeys`: Get the keys to use with the Location Based Services APIs.
- `AccountsRegenerateKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LocationBasedServices/accounts/{accountName}/regenerateKey`: Regenerate either the primary or secondary key for use with the Location Based Services APIs.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-locationbasedservices-2017-01-01-preview-swagger/`.
