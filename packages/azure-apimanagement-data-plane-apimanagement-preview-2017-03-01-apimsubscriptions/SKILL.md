---
name: azure-apimanagement-data-plane-apimanagement-preview-2017-80bf3
description: Call the ApiManagementClient API (version 2017-03-01, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimsubscriptions. Use when a task mentions ApiManagementClient or operations such as SubscriptionList, SubscriptionGet, SubscriptionCreateOrUpdate.
---

# ApiManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApiManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimsubscriptions/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimsubscriptions/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `{apimBaseUrl}`.
4. Authentication: API key (`apimkey`).

## Operations (7)

- `SubscriptionList` — `GET /subscriptions`: Lists all subscriptions of the API Management service instance.
- `SubscriptionGet` — `GET /subscriptions/{sid}`: Gets the specified Subscription entity.
- `SubscriptionCreateOrUpdate` — `PUT /subscriptions/{sid}`: Creates or updates the subscription of specified user to the specified product.
- `SubscriptionDelete` — `DELETE /subscriptions/{sid}`: Deletes the specified subscription.
- `SubscriptionUpdate` — `PATCH /subscriptions/{sid}`: Updates the details of a subscription specified by its identifier.
- `SubscriptionRegeneratePrimaryKey` — `POST /subscriptions/{sid}/regeneratePrimaryKey`: Regenerates primary key of existing subscription of the API Management service instance.
- `SubscriptionRegenerateSecondaryKey` — `POST /subscriptions/{sid}/regenerateSecondaryKey`: Regenerates secondary key of existing subscription of the API Management service instance.

## Verify

Run `bun test` inside `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimsubscriptions/`.
