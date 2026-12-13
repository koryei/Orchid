---
name: apisguru-apis-azure-com-azsadmin-productdeployment-2019-01-c9948
description: Call the DeploymentAdminClient API (version 2019-01-01, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-azsadmin-productdeployment-2019-01-01-swagger. Use when a task mentions DeploymentAdminClient or operations such as ProductDeploymentsList, ProductDeploymentsGet, ProductDeploymentsBootStrap.
---

# DeploymentAdminClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DeploymentAdminClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-azsadmin-productdeployment-2019-01-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-azsadmin-productdeployment-2019-01-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (8)

- `ProductDeploymentsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Deployment.Admin/locations/global/productDeployments`: Invokes bootstrap action on the product deployment
- `ProductDeploymentsGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Deployment.Admin/locations/global/productDeployments/{productId}`: Invokes bootstrap action on the product deployment
- `ProductDeploymentsBootStrap` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Deployment.Admin/locations/global/productDeployments/{productId}/bootstrap`: Invokes bootstrap action on the product deployment
- `ProductDeploymentsDeploy` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Deployment.Admin/locations/global/productDeployments/{productId}/deploy`: Invokes deploy action on the product
- `ProductDeploymentsLock` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Deployment.Admin/locations/global/productDeployments/{productId}/lock`: locks the product subscription
- `ProductDeploymentsRemove` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Deployment.Admin/locations/global/productDeployments/{productId}/remove`: Invokes remove action on the product deployment
- `ProductDeploymentsRotateSecrets` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Deployment.Admin/locations/global/productDeployments/{productId}/rotateSecrets`: Invokes rotate secrets action on the product deployment
- `ProductDeploymentsUnlock` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Deployment.Admin/locations/global/productDeployments/{productId}/unlock`: Unlocks the product subscription

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-azsadmin-productdeployment-2019-01-01-swagger/`.
