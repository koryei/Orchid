---
name: azure-apimanagement-resource-manager-microsoft-apimanageme-e37d7
description: Call the ApiManagementClient API (version 2019-12-01-preview, 25 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12-30. Use when a task mentions ApiManagementClient or operations such as Product_ListByService, Product_Get, Product_CreateOrUpdate.
---

# ApiManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApiManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## Trigger phrases

Reach for this package when a request sounds like one of these:

- "List the products in my API Management service" or "which products are published?" → `Product_ListByService`.
- "Show me the details of product X", "what is product X?", or "read product X" → `Product_Get`.
- "Create a product", "rename product X", "publish or unpublish product X" → `Product_CreateOrUpdate` or `Product_Update`.
- "Delete product X and its subscriptions" → `Product_Delete` (the `deleteSubscriptions` flag drops its subscriptions too).
- "Which APIs belong to product X?", "add API Y to product X", "remove API Y from product X" → `ProductApi_ListByProduct`, `ProductApi_CreateOrUpdate`, `ProductApi_Delete`.
- "Which developer groups can see product X?", "give group G access to product X" → `ProductGroup_ListByProduct`, `ProductGroup_CreateOrUpdate`.
- "Who is subscribed to product X?" → `ProductSubscriptions_List`.
- "What policy is attached to product X?", "set the product policy" → `ProductPolicy_ListByProduct`, `ProductPolicy_Get`, `ProductPolicy_CreateOrUpdate`.
- "Tag product X with Y", "list the tags on product X", "remove tag Y from product X" → `Tag_AssignToProduct`, `Tag_ListByProduct`, `Tag_DetachFromProduct`.
- "Has product X changed? Give me its ETag" → `Product_GetEntityTag` (a `HEAD` call that returns the ETag header).

## How to use it

1. SDK: the client lives in `packages/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12-30/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12-30/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`). Pass a token as `accessToken`, either a string or a function that returns one (the function is called before every request, so it can refresh the token).

## Operations (25)

- `Product_ListByService` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products`: Lists a collection of products in the specified service instance.
- `Product_Get` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}`: Gets the details of the product specified by its identifier.
- `Product_CreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}`: Creates or Updates a product.
- `Product_Delete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}`: Delete product.
- `Product_Update` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}`: Update existing product details.
- `Product_GetEntityTag` — `HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}`: Gets the entity state (Etag) version of the product specified by its identifier.
- `ProductApi_ListByProduct` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/apis`: Lists a collection of the APIs associated with a product.
- `ProductApi_CreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/apis/{apiId}`: Adds an API to the specified product.
- `ProductApi_Delete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/apis/{apiId}`: Deletes the specified API from the specified product.
- `ProductApi_CheckEntityExists` — `HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/apis/{apiId}`: Checks that API entity specified by identifier is associated with the Product entity.
- `ProductGroup_ListByProduct` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/groups`: Lists the collection of developer groups associated with the specified product.
- `ProductGroup_CreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/groups/{groupId}`: Adds the association between the specified developer group with the specified product.
- `ProductGroup_Delete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/groups/{groupId}`: Deletes the association between the specified group and product.
- `ProductGroup_CheckEntityExists` — `HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/groups/{groupId}`: Checks that Group entity specified by identifier is associated with the Product entity.
- `ProductSubscriptions_List` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/subscriptions`: Lists the collection of subscriptions to the specified product.
- `ProductPolicy_ListByProduct` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/policies`: Get the policy configuration at the Product level.
- `ProductPolicy_Get` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/policies/{policyId}`: Get the policy configuration at the Product level.
- `ProductPolicy_CreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/policies/{policyId}`: Creates or updates policy configuration for the Product.
- `ProductPolicy_Delete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/policies/{policyId}`: Deletes the policy configuration at the Product.
- `ProductPolicy_GetEntityTag` — `HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/policies/{policyId}`: Get the ETag of the policy configuration at the Product level.
- `Tag_ListByProduct` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/tags`: Lists all Tags associated with the Product.
- `Tag_GetByProduct` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/tags/{tagId}`: Get tag associated with the Product.
- `Tag_AssignToProduct` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/tags/{tagId}`: Assign tag to the Product.
- `Tag_DetachFromProduct` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/tags/{tagId}`: Detach the tag from the Product.
- `Tag_GetEntityStateByProduct` — `HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/tags/{tagId}`: Gets the entity state version of the tag specified by its identifier.

## Verify

Run `bun test` inside `packages/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12-30/`.
