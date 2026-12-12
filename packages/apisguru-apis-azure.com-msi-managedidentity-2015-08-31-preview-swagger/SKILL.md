---
name: apisguru-apis-azure-com-msi-managedidentity-2015-08-31-pre-28d32
description: Call the ManagedServiceIdentityClient API (version 2015-08-31-preview, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-msi-managedidentity-2015-08-31-preview-swagger. Use when a task mentions ManagedServiceIdentityClient or operations such as OperationsList, UserAssignedIdentitiesListBySubscription, UserAssignedIdentitiesListByResourceGroup.
---

# ManagedServiceIdentityClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ManagedServiceIdentityClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-msi-managedidentity-2015-08-31-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-msi-managedidentity-2015-08-31-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (7)

- `OperationsList` — `GET /providers/Microsoft.ManagedIdentity/operations`: Lists available operations for the Microsoft.ManagedIdentity provider
- `UserAssignedIdentitiesListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ManagedIdentity/userAssignedIdentities`: Lists all the userAssignedIdentities available under the specified subscription.
- `UserAssignedIdentitiesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedIdentity/userAssignedIdentities`: Lists all the userAssignedIdentities available under the specified ResourceGroup.
- `UserAssignedIdentitiesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedIdentity/userAssignedIdentities/{resourceName}`: Gets the identity.
- `UserAssignedIdentitiesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedIdentity/userAssignedIdentities/{resourceName}`: Create or update an identity in the specified subscription and resource group.
- `UserAssignedIdentitiesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedIdentity/userAssignedIdentities/{resourceName}`: Deletes the identity.
- `UserAssignedIdentitiesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedIdentity/userAssignedIdentities/{resourceName}`: Update an identity in the specified subscription and resource group.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-msi-managedidentity-2015-08-31-preview-swagger/`.
