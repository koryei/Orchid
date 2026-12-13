---
name: apisguru-apis-amazonaws-com-iotanalytics-2017-11-27-openapi
description: Call the AWS IoT Analytics API (version 2017-11-27, 34 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-iotanalytics-2017-11-27-openapi. Use when a task mentions AWS IoT Analytics or operations such as BatchPutMessage, CancelPipelineReprocessing, ListChannels.
---

# AWS IoT Analytics

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS IoT Analytics API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-iotanalytics-2017-11-27-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-iotanalytics-2017-11-27-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://iotanalytics.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 34 shown)

- `BatchPutMessage` — `POST /messages/batch`: Sends messages to a channel.
- `CancelPipelineReprocessing` — `DELETE /pipelines/{pipelineName}/reprocessing/{reprocessingId}`: Cancels the reprocessing of data through the pipeline.
- `ListChannels` — `GET /channels`: Retrieves a list of channels.
- `CreateChannel` — `POST /channels`: Used to create a channel.
- `ListDatasets` — `GET /datasets`: Retrieves information about datasets.
- `CreateDataset` — `POST /datasets`: Used to create a dataset.
- `GetDatasetContent` — `GET /datasets/{datasetName}/content`: Retrieves the contents of a dataset as presigned URIs.
- `CreateDatasetContent` — `POST /datasets/{datasetName}/content`: Creates the content of a dataset by applying a queryAction (a SQL query) or a containerAction…
- `DeleteDatasetContent` — `DELETE /datasets/{datasetName}/content`: Deletes the content of the specified dataset.
- `ListDatastores` — `GET /datastores`: Retrieves a list of data stores.
- `CreateDatastore` — `POST /datastores`: Creates a data store, which is a repository for messages.
- `ListPipelines` — `GET /pipelines`: Retrieves a list of pipelines.
- `CreatePipeline` — `POST /pipelines`: Creates a pipeline.
- `DescribeChannel` — `GET /channels/{channelName}`: Retrieves information about a channel.
- `UpdateChannel` — `PUT /channels/{channelName}`: Used to update the settings of a channel.
- `DeleteChannel` — `DELETE /channels/{channelName}`: Deletes the specified channel.
- `DescribeDataset` — `GET /datasets/{datasetName}`: Retrieves information about a dataset.
- `UpdateDataset` — `PUT /datasets/{datasetName}`: Updates the settings of a dataset.
- `DeleteDataset` — `DELETE /datasets/{datasetName}`: Deletes the specified dataset.
- `DescribeDatastore` — `GET /datastores/{datastoreName}`: Retrieves information about a data store.
- `UpdateDatastore` — `PUT /datastores/{datastoreName}`: Used to update the settings of a data store.
- `DeleteDatastore` — `DELETE /datastores/{datastoreName}`: Deletes the specified data store.
- `DescribePipeline` — `GET /pipelines/{pipelineName}`: Retrieves information about a pipeline.
- `UpdatePipeline` — `PUT /pipelines/{pipelineName}`: Updates the settings of a pipeline.
- `DeletePipeline` — `DELETE /pipelines/{pipelineName}`: Deletes the specified pipeline.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-iotanalytics-2017-11-27-openapi/`.
