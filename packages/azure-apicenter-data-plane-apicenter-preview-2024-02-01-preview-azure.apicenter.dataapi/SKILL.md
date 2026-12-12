---
name: azure-apicenter-data-plane-apicenter-preview-2024-02-01-pr-77a5c
description: Call the Azure API Center Data API API (version 2024-02-01-preview, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package azure-apicenter-data-plane-apicenter-preview-2024-02-01-preview-azure.apicenter.dataapi. Use when a task mentions Azure API Center Data API or operations such as ApisListAll, EnvironmentsListAll, ApisList.
---

# Azure API Center Data API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure API Center Data API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/azure-apicenter-data-plane-apicenter-preview-2024-02-01-preview-azure.apicenter.dataapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/azure-apicenter-data-plane-apicenter-preview-2024-02-01-preview-azure.apicenter.dataapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://{serviceName}.data.{region}.azure-apicenter.ms`.
4. Authentication: OAuth 2.0 (`AadOauth2Auth`).

## Operations (14)

- `ApisListAll` — `GET /apis`: List a collection of APIs across workspaces.
- `EnvironmentsListAll` — `GET /environments`: List a collection of environments across workspaces.
- `ApisList` — `GET /workspaces/{workspaceName}/apis`: List a collection of APIs.
- `ApisGet` — `GET /workspaces/{workspaceName}/apis/{apiName}`: Get an API.
- `ApiDeploymentsListDeployments` — `GET /workspaces/{workspaceName}/apis/{apiName}/deployments`: List a collection of API deployments.
- `ApiDeploymentsGetDeployment` — `GET /workspaces/{workspaceName}/apis/{apiName}/deployments/{deploymentName}`: Get an API deployment.
- `ApiVersionsListVersions` — `GET /workspaces/{workspaceName}/apis/{apiName}/versions`: List a collection of API versions.
- `ApiVersionsGetVersion` — `GET /workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}`: Get an API version.
- `ApiDefinitionsListDefinitions` — `GET /workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}/definitions`: List a collection of API definitions.
- `ApiDefinitionsGetDefinition` — `GET /workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}/definitions/{definitionName}`: Get an API definition.
- `ApiDefinitionsExportSpecification` — `POST /workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}/definitions/{definitionName}:exportSpecification`: Export an API specification asynchronously.
- `ApiDefinitionsGetExportSpecificationOperationStatus` — `GET /workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}/definitions/{definitionName}/operations/{operationId}`: Gets status of a an API specification export operation.
- `EnvironmentsList` — `GET /workspaces/{workspaceName}/environments`: List a collection of environments.
- `EnvironmentsGet` — `GET /workspaces/{workspaceName}/environments/{environmentName}`: Get an environment.

## Verify

Run `bun test` inside `packages/azure-apicenter-data-plane-apicenter-preview-2024-02-01-preview-azure.apicenter.dataapi/`.
