---
name: apisguru-apis-salesforce-local-einstein-2-0-1-openapi
description: Call the Einstein Vision and Einstein Language API (version 2.0.1, 45 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-salesforce.local-einstein-2.0.1-openapi. Use when a task mentions Einstein Vision and Einstein Language or operations such as getApiUsagePlansV2, listDatasets, uploadDatasetAsync.
---

# Einstein Vision and Einstein Language

<!-- orchid-docs: polished -->

## When to use this

Use this package when a task is about Salesforce Einstein image or text models and you want a typed, dependency-free client, or ready-made MCP tools, instead of writing HTTP calls by hand.

Trigger phrases that should bring you here:

- "What class does this sentence belong to?" or "How positive is this review?" — use `intent` or `sentiment` on `/v2/language/intent` and `/v2/language/sentiment`.
- "What is in this picture?" or "Label this image" — use `predict` on `/v2/vision/predict`.
- "Find the objects in this photo" or "Draw boxes around what you see" — use `detect` on `/v2/vision/detect`.
- "Read the text off this receipt" or "Extract the table from this scan" — use `ocr` on `/v2/vision/ocr`.
- "Train a model on this dataset", "Retrain this model", or "How far along is training?" — use `train`, `retrain`, `trainVision`, `retrainVision`, then `getTrainStatusAndProgress` or `getVisionTrainStatus`.
- "Upload these labelled examples", "Create a dataset", or "Delete this dataset" — use the dataset calls such as `uploadDatasetSync`, `createVisionDataset`, `deleteDataset`.
- "How many predictions do I have left this month?" — use `getApiUsage` on `/v2/apiusage`.
- "Get a token" or "Revoke this refresh token" — use `generateToken` or `revokeRefreshToken`.
- "Show the confusion metrics" or "Plot the learning curve" for a model — use `getTrainedModelMetrics` or `getTrainedModelLearningCurve` (and their vision twins).

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-salesforce.local-einstein-2.0.1-openapi/src/client.ts`. Build one with `createClient({ accessToken })`. `SDK_ENDPOINTS` lists every operation (method, path, operation id), and `EinsteinClient` has one method per operation.
2. MCP: the tools live in `packages/apisguru-apis-salesforce.local-einstein-2.0.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation, each named `einstein_<operationId>` with a strict input schema. Call one with `callTool(name, input, createToolContext({ accessToken }))`.
3. Base URL: `https://api.einstein.ai` by default. Pass `baseUrl` to `createClient` to point at another host.
4. Authentication: a bearer token in the `Authorization` header. Get one from `generateToken`, or pass `accessToken` when you build the client.

```ts
import { createClient } from "@orchid/apisguru-apis-salesforce.local-einstein-2.0.1-openapi";

const client = createClient({ accessToken: process.env.EINSTEIN_TOKEN });
const usage = await client.getApiUsage();
console.log(usage.data?.[0]?.predictionsUsed);
```

## Operations (25 of 45 shown)

- `getApiUsagePlansV2` — `GET /v2/apiusage`: Get API Usage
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
- `updateDatasetAsync_1` — `PUT /v2/vision/bulkfeedback`: Create Feedback Examples From a Zip File
- `listDatasets_1` — `GET /v2/vision/datasets`: Get All Datasets
- `createDataset` — `POST /v2/vision/datasets`: Create a Dataset

## Verify

Run `bun test` inside `packages/apisguru-apis-salesforce.local-einstein-2.0.1-openapi/`.
