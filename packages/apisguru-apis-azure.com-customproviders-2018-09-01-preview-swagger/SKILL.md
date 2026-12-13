---
name: apisguru-apis-azure-com-customproviders-2018-09-01-preview-590bc
description: Call the customproviders API (version 2018-09-01-preview, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-customproviders-2018-09-01-preview-swagger. Use when a task mentions customproviders or operations such as OperationsList, CustomResourceProviderListBySubscription, CustomResourceProviderListByResourceGroup.
---

# customproviders

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the customproviders API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-customproviders-2018-09-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-customproviders-2018-09-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (11)

- `OperationsList` — `GET /providers/Microsoft.CustomProviders/operations`: The list of operations provided by Microsoft CustomProviders.
- `CustomResourceProviderListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.CustomProviders/resourceProviders`: Gets all the custom resource providers within a subscription.
- `CustomResourceProviderListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomProviders/resourceProviders`: Gets all the custom resource providers within a resource group.
- `CustomResourceProviderGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomProviders/resourceProviders/{resourceProviderName}`: Gets the custom resource provider manifest.
- `CustomResourceProviderCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomProviders/resourceProviders/{resourceProviderName}`: Creates or updates the custom resource provider.
- `CustomResourceProviderDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomProviders/resourceProviders/{resourceProviderName}`: Deletes the custom resource provider.
- `CustomResourceProviderUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomProviders/resourceProviders/{resourceProviderName}`: Updates an existing custom resource provider.
- `AssociationsListAll` — `GET /{scope}/providers/Microsoft.CustomProviders/associations`: Gets all association for the given scope.
- `AssociationsGet` — `GET /{scope}/providers/Microsoft.CustomProviders/associations/{associationName}`: Get an association.
- `AssociationsCreateOrUpdate` — `PUT /{scope}/providers/Microsoft.CustomProviders/associations/{associationName}`: Create or update an association.
- `AssociationsDelete` — `DELETE /{scope}/providers/Microsoft.CustomProviders/associations/{associationName}`: Delete an association.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-customproviders-2018-09-01-preview-swagger/`.
