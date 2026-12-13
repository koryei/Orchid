---
name: azure-apimanagement-resource-manager-microsoft-apimanageme-55644
description: Call the ApiManagementClient API (version 2021-01-01-preview, 25 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01-35. Use when a task mentions ApiManagementClient, product policies, product subscriptions, or operations such as ProductListByService, ProductGet, ProductCreateOrUpdate.
---

# ApiManagementClient

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the ApiManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Trigger phrases that should bring you here:

- "List the products in my API Management service" or "which products exist in this APIM instance?" → `ProductListByService` (`product_list_by_service`).
- "Create a product", "publish this product", or "rename a product" → `ProductCreateOrUpdate` / `ProductUpdate` (`product_create_or_update`, `product_update`).
- "Delete the product and its subscriptions" → `ProductDelete` (`product_delete`), which takes `deleteSubscriptions`.
- "Which APIs are in this product?" or "add this API to the product" → `ProductApiListByProduct` / `ProductApiCreateOrUpdate` (`product_api_list_by_product`, `product_api_create_or_update`).
- "Give this developer group access to the product" → `ProductGroupCreateOrUpdate` (`product_group_create_or_update`).
- "Set the policy on a product" or "read the product policy XML" → `ProductPolicyCreateOrUpdate` / `ProductPolicyGet` (`product_policy_create_or_update`, `product_policy_get`).
- "How many subscriptions does this product have?" → `ProductSubscriptionsList` (`product_subscriptions_list`).
- "Tag the product" or "remove a tag from the product" → `TagAssignToProduct` / `TagDetachFromProduct` (`tag_assign_to_product`, `tag_detach_from_product`).
- "Has this product changed? Give me its ETag" → the `HEAD` operations `ProductGetEntityTag`, `ProductApiCheckEntityExists`, `ProductGroupCheckEntityExists`, `ProductPolicyGetEntityTag` and `TagGetEntityStateByProduct`.

Do not use it for anything outside the Product resource: APIs, subscriptions, users and gateways have their own packages.

## How to use it

1. SDK: the client lives in `packages/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01-35/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01-35/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`). Pass a bearer token as `accessToken`, or a function that returns one if the token expires.

## Operations (25)

- `ProductListByService` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products`: Lists a collection of products in the specified service instance.
- `ProductGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}`: Gets the details of the product specified by its identifier.
- `ProductCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}`: Creates or Updates a product.
- `ProductDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}`: Delete product.
- `ProductUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}`: Update existing product details.
- `ProductGetEntityTag` — `HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}`: Gets the entity state (Etag) version of the product specified by its identifier.
- `ProductApiListByProduct` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/apis`: Lists a collection of the APIs associated with a product.
- `ProductApiCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/apis/{apiId}`: Adds an API to the specified product.
- `ProductApiDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/apis/{apiId}`: Deletes the specified API from the specified product.
- `ProductApiCheckEntityExists` — `HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/apis/{apiId}`: Checks that API entity specified by identifier is associated with the Product entity.
- `ProductGroupListByProduct` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/groups`: Lists the collection of developer groups associated with the specified product.
- `ProductGroupCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/groups/{groupId}`: Adds the association between the specified developer group with the specified product.
- `ProductGroupDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/groups/{groupId}`: Deletes the association between the specified group and product.
- `ProductGroupCheckEntityExists` — `HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/groups/{groupId}`: Checks that Group entity specified by identifier is associated with the Product entity.
- `ProductSubscriptionsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/subscriptions`: Lists the collection of subscriptions to the specified product.
- `ProductPolicyListByProduct` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/policies`: Get the policy configuration at the Product level.
- `ProductPolicyGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/policies/{policyId}`: Get the policy configuration at the Product level.
- `ProductPolicyCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/policies/{policyId}`: Creates or updates policy configuration for the Product.
- `ProductPolicyDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/policies/{policyId}`: Deletes the policy configuration at the Product.
- `ProductPolicyGetEntityTag` — `HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/policies/{policyId}`: Get the ETag of the policy configuration at the Product level.
- `TagListByProduct` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/tags`: Lists all Tags associated with the Product.
- `TagGetByProduct` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/tags/{tagId}`: Get tag associated with the Product.
- `TagAssignToProduct` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/tags/{tagId}`: Assign tag to the Product.
- `TagDetachFromProduct` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/tags/{tagId}`: Detach the tag from the Product.
- `TagGetEntityStateByProduct` — `HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/tags/{tagId}`: Gets the entity state version of the tag specified by its identifier.

## Notes

- `policyId` is optional and defaults to `policy`; it is the only value the API accepts.
- Writes that change an existing resource need `ifMatch`: an ETag from a `HEAD` or `GET` call, or `*` to skip the check.
- The client retries `429`, `502`, `503` and `504` responses (default 2 retries) and honours `Retry-After`.
- Path parameters are checked: a value containing `..`, `/` or `\` is rejected before any request is sent.

## Verify

Run `bun test` inside `packages/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01-35/`.
