---
name: apisguru-apis-azure-com-subscription-subscriptiondefinitio-f69b4
description: Call the SubscriptionDefinitionsClient API (version 2017-11-01-preview, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-subscription-subscriptiondefinitions-2017-11-01-preview-swagger. Use when a task mentions SubscriptionDefinitionsClient or operations such as SubscriptionDefinitionsOperationMetadatalist, SubscriptionDefinitionsList, SubscriptionDefinitionsGet.
---

# SubscriptionDefinitionsClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SubscriptionDefinitionsClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-subscription-subscriptiondefinitions-2017-11-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-subscription-subscriptiondefinitions-2017-11-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (5)

- `SubscriptionDefinitionsOperationMetadatalist` — `GET /providers/Microsoft.Subscription/operations`: Lists all of the available Microsoft.Subscription API operations.
- `SubscriptionDefinitionsList` — `GET /providers/Microsoft.Subscription/subscriptionDefinitions`: List an Azure subscription definition by subscriptionId.
- `SubscriptionDefinitionsGet` — `GET /providers/Microsoft.Subscription/subscriptionDefinitions/{subscriptionDefinitionName}`: Get an Azure subscription definition.
- `SubscriptionDefinitionsCreate` — `PUT /providers/Microsoft.Subscription/subscriptionDefinitions/{subscriptionDefinitionName}`: Create an Azure subscription definition.
- `SubscriptionDefinitionsGetOperationStatus` — `GET /providers/Microsoft.Subscription/subscriptionOperations/{operationId}`: Retrieves the status of the subscription definition PUT operation.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-subscription-subscriptiondefinitions-2017-11-01-preview-swagger/`.
