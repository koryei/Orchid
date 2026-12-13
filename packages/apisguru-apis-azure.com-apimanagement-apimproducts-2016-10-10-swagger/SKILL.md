---
name: apisguru-apis-azure-com-apimanagement-apimproducts-2016-10-699de
description: Call the ApiManagementClient API (version 2016-10-10, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-apimanagement-apimproducts-2016-10-10-swagger. Use when a task mentions ApiManagementClient or operations such as ProductsListByService, ProductsGet, ProductsCreateOrUpdate.
---

# ApiManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApiManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-apimanagement-apimproducts-2016-10-10-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-apimanagement-apimproducts-2016-10-10-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (15)

- `ProductsListByService` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products`: Lists a collection of products in the specified service instance.
- `ProductsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}`: Gets the details of the product specified by its identifier.
- `ProductsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}`: Creates or Updates a product.
- `ProductsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}`: Delete product.
- `ProductsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}`: Update product.
- `ProductApisListByProducts` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/apis`: Lists a collection of the APIs associated with a product.
- `ProductApisCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/apis/{apiId}`: Adds an API to the specified product.
- `ProductApisDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/apis/{apiId}`: Deletes the specified API from the specified product.
- `ProductGroupsListByProducts` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/groups`: Lists the collection of developer groups associated with the specified product.
- `ProductGroupsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/groups/{groupId}`: Adds the association between the specified developer group with the specified product.
- `ProductGroupsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/groups/{groupId}`: Deletes the association between the specified group and product.
- `ProductPolicyGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/policy`: Get the policy configuration at the Product level.
- `ProductPolicyCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/policy`: Creates or updates policy configuration for the Product.
- `ProductPolicyDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/policy`: Deletes the policy configuration at the Product.
- `ProductSubscriptionsListByProducts` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/subscriptions`: Lists the collection of subscriptions to the specified product.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-apimanagement-apimproducts-2016-10-10-swagger/`.
