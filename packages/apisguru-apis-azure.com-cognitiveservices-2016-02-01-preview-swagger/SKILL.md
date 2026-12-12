---
name: apisguru-apis-azure-com-cognitiveservices-2016-02-01-previ-09f59
description: Call the CognitiveServicesManagementClient API (version 2016-02-01-preview, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-cognitiveservices-2016-02-01-preview-swagger. Use when a task mentions CognitiveServicesManagementClient or operations such as CognitiveServicesAccountsList, CognitiveServicesAccountsListByResourceGroup, CognitiveServicesAccountsGetProperties.
---

# CognitiveServicesManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the CognitiveServicesManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-cognitiveservices-2016-02-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-cognitiveservices-2016-02-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (9)

- `CognitiveServicesAccountsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.CognitiveServices/accounts`: Returns all the resources of a particular type belonging to a subscription.
- `CognitiveServicesAccountsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts`: Returns all the resources of a particular type belonging to a resource group
- `CognitiveServicesAccountsGetProperties` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}`: Returns a Cognitive Services account specified by the parameters.
- `CognitiveServicesAccountsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}`: Create Cognitive Services Account.
- `CognitiveServicesAccountsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}`: Deletes a Cognitive Services account from the resource group.
- `CognitiveServicesAccountsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}`: Updates a Cognitive Services account
- `CognitiveServicesAccountsListKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}/listKeys`: Lists the account keys for the specified Cognitive Services account.
- `CognitiveServicesAccountsRegenerateKey` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}/regenerateKey`: Regenerates the specified account key for the specified Cognitive Services account.
- `CognitiveServicesAccountsListSkus` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}/skus`: List available SKUs for the requested Cognitive Services account

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-cognitiveservices-2016-02-01-preview-swagger/`.
