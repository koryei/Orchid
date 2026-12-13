---
name: apisguru-apis-azure-com-azsadmin-productsecret-2019-01-01-416fa
description: Call the DeploymentAdminClient API (version 2019-01-01, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-azsadmin-productsecret-2019-01-01-swagger. Use when a task mentions DeploymentAdminClient or operations such as ProductSecretsList, ProductSecretsGet, ProductSecretsImport.
---

# DeploymentAdminClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DeploymentAdminClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-azsadmin-productsecret-2019-01-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-azsadmin-productsecret-2019-01-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `ProductSecretsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Deployment.Admin/locations/global/productPackages/{productId}/secrets`: Returns an array of product secrets.
- `ProductSecretsGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Deployment.Admin/locations/global/productSecrets/{productId}/secrets/{secretName}`: Retrieves the specific product secret details.
- `ProductSecretsImport` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Deployment.Admin/locations/global/productSecrets/{productId}/secrets/{secretName}/import`: Imports a product secret.
- `ProductSecretsValidate` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Deployment.Admin/locations/global/productSecrets/{productId}/secrets/{secretName}/validate`: Validates a product secret.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-azsadmin-productsecret-2019-01-01-swagger/`.
