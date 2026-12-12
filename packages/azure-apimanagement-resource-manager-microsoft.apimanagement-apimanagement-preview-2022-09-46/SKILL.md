---
name: azure-apimanagement-resource-manager-microsoft-apimanageme-c8e23
description: Call the ApiManagementClient API (version 2022-09-01-preview, 39 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-46. Use when a task mentions ApiManagementClient or operations such as Product_ListByService, Product_Get, Product_CreateOrUpdate.
---

# ApiManagementClient

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to manage *products* in an Azure API Management service: the bundles of APIs that developers subscribe to. You get a typed, dependency-free client, or ready-made MCP tools, instead of writing HTTP calls by hand.

Trigger phrases that mean you want this package:

- "List the products in my API Management service" → `listProducts` (`Product_ListByService`).
- "Create a product called Starter" or "Publish / unpublish the Starter product" → `createOrUpdateProduct` (`Product_CreateOrUpdate`), `updateProduct` (`Product_Update`).
- "Show me the Starter product" or "What is its ETag?" → `getProduct` (`Product_Get`), `getProductEntityTag` (`Product_GetEntityTag`).
- "Delete the Starter product and its subscriptions" → `deleteProduct` (`Product_Delete`).
- "Which APIs are in this product?" or "Add / remove an API from a product" → `listProductApis`, `addApiToProduct`, `deleteProductApi` (`ProductApi_ListByProduct`, `ProductApi_CreateOrUpdate`, `ProductApi_Delete`).
- "Which groups can see this product?" or "Give a group access to a product" → `listProductGroups`, `addGroupToProduct`, `deleteProductGroup` (`ProductGroup_ListByProduct`, `ProductGroup_CreateOrUpdate`, `ProductGroup_Delete`).
- "Who is subscribed to this product?" → `listProductSubscriptions` (`ProductSubscriptions_List`).
- "Read / set / delete the product policy" → `getProductPolicy`, `createOrUpdateProductPolicy`, `deleteProductPolicy` (`ProductPolicy_Get`, `ProductPolicy_CreateOrUpdate`, `ProductPolicy_Delete`).
- "Tag this product" or "Untag it" → `assignTagToProduct`, `detachTagFromProduct` (`Tag_AssignToProduct`, `Tag_DetachFromProduct`).
- "Edit the product wiki" → `getProductWiki`, `createOrUpdateProductWiki`, `deleteProductWiki` (`ProductWiki_Get`, `ProductWiki_CreateOrUpdate`, `ProductWiki_Delete`).
- "Link an API or a group to the product" → `createOrUpdateProductApiLink`, `createOrUpdateProductGroupLink` (`ProductApiLink_CreateOrUpdate`, `ProductGroupLink_CreateOrUpdate`).

Do not use it for other Azure API Management resources (gateways, backends, users, subscriptions outside a product). This package only covers the product operations.

## How to use it

1. SDK: the client lives in `packages/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-46/src/client.ts`. Create it with `createClient({ accessToken })` or `new OrchidClient(...)`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-46/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema (for example `product_list_by_service`, `product_get`, `product_create_or_update`). `MCP_SERVER.callTool(name, input)` runs one.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0, an Azure Active Directory bearer token (`azure_auth`). Pass it as `accessToken`, as a string or as a function that returns one.

Every operation needs `subscriptionId`, `resourceGroupName` and `serviceName`, plus `productId` for anything below `/products`. Errors come back as `ApiError` with `status` and `body`; MCP tool handlers return them as `{ isError: true }` text results instead of throwing.

## Operations (25 of 39 shown)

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

The remaining 14 operations cover the product wiki (`ProductWiki_Get`, `ProductWiki_CreateOrUpdate`, `ProductWiki_Update`, `ProductWiki_Delete`, `ProductWiki_GetEntityTag`, `ProductWikis_list`), API links (`ProductApiLink_ListByProduct`, `ProductApiLink_Get`, `ProductApiLink_CreateOrUpdate`, `ProductApiLink_Delete`) and group links (`ProductGroupLink_ListByProduct`, `ProductGroupLink_Get`, `ProductGroupLink_CreateOrUpdate`, `ProductGroupLink_Delete`). The full table is in `README.md`.

## Verify

Run `bun test` inside `packages/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-46/`.
