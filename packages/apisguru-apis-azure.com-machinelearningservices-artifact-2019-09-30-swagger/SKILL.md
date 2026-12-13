---
name: apisguru-apis-azure-com-machinelearningservices-artifact-2-40378
description: Call the Artifact API (version 2019-09-30, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-machinelearningservices-artifact-2019-09-30-swagger. Use when a task mentions Artifact or operations such as ArtifactsBatchGetById, ArtifactsCreate, ArtifactsRegister.
---

# Artifact

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Artifact API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-machinelearningservices-artifact-2019-09-30-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-machinelearningservices-artifact-2019-09-30-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (18)

- `ArtifactsBatchGetById` — `POST /artifact/v2.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/artifacts/batch/metadata`: Get Batch Artifacts by Ids.
- `ArtifactsCreate` — `POST /artifact/v2.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/artifacts/metadata`: Create Artifact.
- `ArtifactsRegister` — `POST /artifact/v2.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/artifacts/register`: Create an Artifact for an existing data location.
- `ArtifactsBatchGetStorageById` — `POST /artifact/v2.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/artifacts/storageuri/batch/metadata`: Get Batch Artifacts storage by Ids.
- `ArtifactsListInContainer` — `GET /artifact/v2.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/artifacts/{origin}/{container}`: Get Artifacts metadata in a container or path.
- `ArtifactsDeleteMetaDataInContainer` — `DELETE /artifact/v2.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/artifacts/{origin}/{container}/batch`: Delete Artifact Metadata.
- `ArtifactsBatchIngestFromSas` — `POST /artifact/v2.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/artifacts/{origin}/{container}/batch/ingest/containersas`: Batch ingest using shared access signature.
- `ArtifactsBatchCreateEmptyArtifacts` — `POST /artifact/v2.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/artifacts/{origin}/{container}/batch/metadata`: Create a batch of empty Artifacts.
- `ArtifactsDeleteBatchMetaData` — `POST /artifact/v2.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/artifacts/{origin}/{container}/batch/metadata:delete`: Delete Batch of Artifact Metadata.
- `ArtifactsDownload` — `GET /artifact/v2.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/artifacts/{origin}/{container}/content`: Get Artifact content by Id.
- `ArtifactsUpload` — `POST /artifact/v2.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/artifacts/{origin}/{container}/content`: Upload Artifact content.
- `ArtifactsGetContentInformation` — `GET /artifact/v2.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/artifacts/{origin}/{container}/contentinfo`: Get Artifact content information.
- `ArtifactsGetStorageContentInformation` — `GET /artifact/v2.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/artifacts/{origin}/{container}/contentinfo/storageuri`: Get Artifact storage content information.
- `ArtifactsGet` — `GET /artifact/v2.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/artifacts/{origin}/{container}/metadata`: Get Artifact metadata by Id.
- `ArtifactsDeleteMetaData` — `DELETE /artifact/v2.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/artifacts/{origin}/{container}/metadata`: Delete Artifact Metadata.
- `ArtifactsListSasByPrefix` — `GET /artifact/v2.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/artifacts/{origin}/{container}/prefix/contentinfo`: Get shared access signature for an Artifact
- `ArtifactsListStorageUriByPrefix` — `GET /artifact/v2.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/artifacts/{origin}/{container}/prefix/contentinfo/storageuri`: Get storage Uri for Artifacts in a path.
- `ArtifactsGetSas` — `GET /artifact/v2.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/artifacts/{origin}/{container}/write`: Get writable shared access signature for Artifact.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-machinelearningservices-artifact-2019-09-30-swagger/`.
