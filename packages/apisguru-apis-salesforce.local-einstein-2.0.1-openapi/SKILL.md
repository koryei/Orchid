---
name: apisguru-apis-salesforce-local-einstein-2-0-1-openapi
description: Call the Einstein Vision and Einstein Language API (version 2.0.1, 45 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-salesforce.local-einstein-2.0.1-openapi. Use when a task mentions Einstein Vision and Einstein Language or operations such as getApiUsagePlansV2, listDatasets, uploadDatasetAsync.
---

# Einstein Vision and Einstein Language

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Einstein Vision and Einstein Language API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-salesforce.local-einstein-2.0.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-salesforce.local-einstein-2.0.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://salesforce.local`.
4. Authentication: HTTP Bearer (`bearertoken`).

## Operations (25 of 45 shown)

- `getApiUsagePlansV2` — `GET /v2/apiusage`: Get API Isage
- `listDatasets` — `GET /v2/language/datasets`: Get All Datasets
- `uploadDatasetAsync` — `POST /v2/language/datasets/upload`: Create a Dataset From a File Asynchronously
- `uploadDatasetSync` — `POST /v2/language/datasets/upload/sync`: Create a Dataset From a File Synchronously
- `getDataset` — `GET /v2/language/datasets/{datasetId}`: Get a Dataset
- `deleteDataset` — `DELETE /v2/language/datasets/{datasetId}`: Delete a Dataset
- `getExamples` — `GET /v2/language/datasets/{datasetId}/examples`: Get All Examples
- `getTrainedModels` — `GET /v2/language/datasets/{datasetId}/models`: Get All Models
- `updateDatasetAsync` — `PUT /v2/language/datasets/{datasetId}/upload`: Create Examples From a File
- `get` — `GET /v2/language/deletion/{id}`: Get Deletion Status
- `getExamplesByLabel` — `GET /v2/language/examples`: Get All Examples for Label
- `provideFeedback` — `POST /v2/language/feedback`: Create a Feedback Example
- `intentMultipart` — `POST /v2/language/intent`: Prediction for Intent
- `getTrainedModelMetrics` — `GET /v2/language/models/{modelId}`: Get Model Metrics
- `deleteModel` — `DELETE /v2/language/models/{modelId}`: Delete a Model
- `getTrainedModelLearningCurve` — `GET /v2/language/models/{modelId}/lc`: Get Model Learning Curve
- `retrain` — `POST /v2/language/retrain`: Retrain a Dataset
- `sentimentMultipart` — `POST /v2/language/sentiment`: Prediction for Sentiment
- `train` — `POST /v2/language/train`: Train a Dataset
- `getTrainStatusAndProgress` — `GET /v2/language/train/{modelId}`: Get Training Status
- `generateTokenV2` — `POST /v2/oauth2/token`: Generate an OAuth Token
- `revokeRefreshTokenV2` — `DELETE /v2/oauth2/tokens/{token}`: Delete a Refresh Token
- `updateDatasetAsync1` — `PUT /v2/vision/bulkfeedback`: Create Feedback Examples From a Zip File
- `listDatasets1` — `GET /v2/vision/datasets`: Get All Datasets
- `createDataset` — `POST /v2/vision/datasets`: Create a Dataset

## Verify

Run `bun test` inside `packages/apisguru-apis-salesforce.local-einstein-2.0.1-openapi/`.
