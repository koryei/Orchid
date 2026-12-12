---
name: azure-apimanagement-data-plane-apimanagement-preview-2017-a69e8
description: Call the ApiManagementClient API (version 2017-03-01, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimproducts. Use when a task mentions ApiManagementClient or operations such as ProductList, ProductGet, ProductCreateOrUpdate.
---

# ApiManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApiManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimproducts/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimproducts/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `{apimBaseUrl}`.
4. Authentication: API key (`apimkey`).

## Operations (16)

- `ProductList` — `GET /products`: Lists a collection of products in the specified service instance.
- `ProductGet` — `GET /products/{productId}`: Gets the details of the product specified by its identifier.
- `ProductCreateOrUpdate` — `PUT /products/{productId}`: Creates or Updates a product.
- `ProductDelete` — `DELETE /products/{productId}`: Delete product.
- `ProductUpdate` — `PATCH /products/{productId}`: Update product.
- `ProductApiListByProduct` — `GET /products/{productId}/apis`: Lists a collection of the APIs associated with a product.
- `ProductApiCreateOrUpdate` — `PUT /products/{productId}/apis/{apiId}`: Adds an API to the specified product.
- `ProductApiDelete` — `DELETE /products/{productId}/apis/{apiId}`: Deletes the specified API from the specified product.
- `ProductGroupListByProduct` — `GET /products/{productId}/groups`: Lists the collection of developer groups associated with the specified product.
- `ProductGroupCreateOrUpdate` — `PUT /products/{productId}/groups/{groupId}`: Adds the association between the specified developer group with the specified product.
- `ProductGroupDelete` — `DELETE /products/{productId}/groups/{groupId}`: Deletes the association between the specified group and product.
- `ProductSubscriptionsList` — `GET /products/{productId}/subscriptions`: Lists the collection of subscriptions to the specified product.
- `ProductPolicyListByProduct` — `GET /products/{productId}/policies`: Get the policy configuration at the Product level.
- `ProductPolicyGet` — `GET /products/{productId}/policies/{policyId}`: Get the policy configuration at the Product level.
- `ProductPolicyCreateOrUpdate` — `PUT /products/{productId}/policies/{policyId}`: Creates or updates policy configuration for the Product.
- `ProductPolicyDelete` — `DELETE /products/{productId}/policies/{policyId}`: Deletes the policy configuration at the Product.

## Verify

Run `bun test` inside `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimproducts/`.
