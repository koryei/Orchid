---
name: apisguru-apis-azure-com-cognitiveservices-2017-04-18-swagger
description: Call the CognitiveServicesManagementClient API (version 2017-04-18, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-cognitiveservices-2017-04-18-swagger. Use when a task mentions CognitiveServicesManagementClient or operations such as OperationsList, AccountsList, CheckDomainAvailability.
---

# CognitiveServicesManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the CognitiveServicesManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-cognitiveservices-2017-04-18-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-cognitiveservices-2017-04-18-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (14)

- `OperationsList` — `GET /providers/Microsoft.CognitiveServices/operations`: Lists all the available Cognitive Services account operations.
- `AccountsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.CognitiveServices/accounts`: Returns all the resources of a particular type belonging to a subscription.
- `CheckDomainAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.CognitiveServices/checkDomainAvailability`: Check whether a domain is available.
- `CheckSkuAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.CognitiveServices/locations/{location}/checkSkuAvailability`: Check available SKUs.
- `ResourceSkusList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.CognitiveServices/skus`: Gets the list of Microsoft.CognitiveServices SKUs available for your Subscription.
- `AccountsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts`: Returns all the resources of a particular type belonging to a resource group
- `AccountsGetProperties` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}`: Returns a Cognitive Services account specified by the parameters.
- `AccountsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}`: Create Cognitive Services Account.
- `AccountsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}`: Deletes a Cognitive Services account from the resource group.
- `AccountsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}`: Updates a Cognitive Services account
- `AccountsListKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}/listKeys`: Lists the account keys for the specified Cognitive Services account.
- `AccountsRegenerateKey` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}/regenerateKey`: Regenerates the specified account key for the specified Cognitive Services account.
- `AccountsListSkus` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}/skus`: List available SKUs for the requested Cognitive Services account
- `AccountsGetUsages` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}/usages`: Get usages for the requested Cognitive Services account

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-cognitiveservices-2017-04-18-swagger/`.
