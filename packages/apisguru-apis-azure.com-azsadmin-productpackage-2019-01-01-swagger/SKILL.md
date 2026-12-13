---
name: apisguru-apis-azure-com-azsadmin-productpackage-2019-01-01-8c5db
description: Call the DeploymentAdminClient API (version 2019-01-01, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-azsadmin-productpackage-2019-01-01-swagger. Use when a task mentions DeploymentAdminClient or operations such as ProductPackagesList, ProductPackagesGet, ProductPackagesCreate.
---

# DeploymentAdminClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DeploymentAdminClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-azsadmin-productpackage-2019-01-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-azsadmin-productpackage-2019-01-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `ProductPackagesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Deployment.Admin/locations/global/productPackages`: Returns an array of product packages.
- `ProductPackagesGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Deployment.Admin/locations/global/productPackages/{productId}`: Retrieves the specific product package details.
- `ProductPackagesCreate` — `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Deployment.Admin/locations/global/productPackages/{productId}`: Creates a new product package.
- `ProductPackagesDelete` — `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Deployment.Admin/locations/global/productPackages/{productId}`: Deletes a product package.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-azsadmin-productpackage-2019-01-01-swagger/`.
