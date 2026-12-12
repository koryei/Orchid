---
name: azure-apimanagement-data-plane-apimanagement-preview-2017-5e2d1
description: Call the ApiManagementClient API (version 2017-03-01, 23 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimapis. Use when a task mentions ApiManagementClient or operations such as ApiList, ApiGet, ApiCreateOrUpdate.
---

# ApiManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApiManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimapis/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimapis/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `{apimBaseUrl}`.
4. Authentication: API key (`apimkey`).

## Operations (23)

- `ApiList` — `GET /apis`: Lists all APIs of the API Management service instance.
- `ApiGet` — `GET /apis/{apiId}`: Gets the details of the API specified by its identifier.
- `ApiCreateOrUpdate` — `PUT /apis/{apiId}`: Creates new or updates existing specified API of the API Management service instance.
- `ApiDelete` — `DELETE /apis/{apiId}`: Deletes the specified API of the API Management service instance.
- `ApiUpdate` — `PATCH /apis/{apiId}`: Updates the specified API of the API Management service instance.
- `ApiOperationListByApi` — `GET /apis/{apiId}/operations`: Lists a collection of the operations for the specified API.
- `ApiOperationGet` — `GET /apis/{apiId}/operations/{operationId}`: Gets the details of the API Operation specified by its identifier.
- `ApiOperationCreateOrUpdate` — `PUT /apis/{apiId}/operations/{operationId}`: Creates a new operation in the API or updates an existing one.
- `ApiOperationDelete` — `DELETE /apis/{apiId}/operations/{operationId}`: Deletes the specified operation in the API.
- `ApiOperationUpdate` — `PATCH /apis/{apiId}/operations/{operationId}`: Updates the details of the operation in the API specified by its identifier.
- `ApiOperationPolicyListByOperation` — `GET /apis/{apiId}/operations/{operationId}/policies`: Get the list of policy configuration at the API Operation level.
- `ApiOperationPolicyGet` — `GET /apis/{apiId}/operations/{operationId}/policies/{policyId}`: Get the policy configuration at the API Operation level.
- `ApiOperationPolicyCreateOrUpdate` — `PUT /apis/{apiId}/operations/{operationId}/policies/{policyId}`: Creates or updates policy configuration for the API Operation level.
- `ApiOperationPolicyDelete` — `DELETE /apis/{apiId}/operations/{operationId}/policies/{policyId}`: Deletes the policy configuration at the Api Operation.
- `ApiProductListByApis` — `GET /apis/{apiId}/products`: Lists all Products, which the API is part of.
- `ApiPolicyListByApi` — `GET /apis/{apiId}/policies`: Get the policy configuration at the API level.
- `ApiPolicyGet` — `GET /apis/{apiId}/policies/{policyId}`: Get the policy configuration at the API level.
- `ApiPolicyCreateOrUpdate` — `PUT /apis/{apiId}/policies/{policyId}`: Creates or updates policy configuration for the API.
- `ApiPolicyDelete` — `DELETE /apis/{apiId}/policies/{policyId}`: Deletes the policy configuration at the Api.
- `ApiSchemaListByApi` — `GET /apis/{apiId}/schemas`: Get the schema configuration at the API level.
- `ApiSchemaGet` — `GET /apis/{apiId}/schemas/{schemaId}`: Get the schema configuration at the API level.
- `ApiSchemaCreateOrUpdate` — `PUT /apis/{apiId}/schemas/{schemaId}`: Creates or updates schema configuration for the API.
- `ApiSchemaDelete` — `DELETE /apis/{apiId}/schemas/{schemaId}`: Deletes the schema configuration at the Api.

## Verify

Run `bun test` inside `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimapis/`.
