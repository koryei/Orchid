---
name: apisguru-apis-amazonaws-com-machinelearning-2014-12-12-openapi
description: Call the Amazon Machine Learning API (version 2014-12-12, 28 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-machinelearning-2014-12-12-openapi. Use when a task mentions Amazon Machine Learning or operations such as AddTags, CreateBatchPrediction, CreateDataSourceFromRDS.
---

# Amazon Machine Learning

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Machine Learning API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-machinelearning-2014-12-12-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-machinelearning-2014-12-12-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://machinelearning.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 28 shown)

- `AddTags` — `POST /#X-Amz-Target=AmazonML_20141212.AddTags`: Adds one or more tags to an object, up to a limit of 10.
- `CreateBatchPrediction` — `POST /#X-Amz-Target=AmazonML_20141212.CreateBatchPrediction`: Generates predictions for a group of observations.
- `CreateDataSourceFromRDS` — `POST /#X-Amz-Target=AmazonML_20141212.CreateDataSourceFromRDS`: Creates a DataSource object from an Amazon Relational Database Service (Amazon RDS).
- `CreateDataSourceFromRedshift` — `POST /#X-Amz-Target=AmazonML_20141212.CreateDataSourceFromRedshift`: Creates a DataSource from a database hosted on an Amazon Redshift cluster.
- `CreateDataSourceFromS3` — `POST /#X-Amz-Target=AmazonML_20141212.CreateDataSourceFromS3`: Creates a DataSource object.
- `CreateEvaluation` — `POST /#X-Amz-Target=AmazonML_20141212.CreateEvaluation`: Creates a new Evaluation of an MLModel .
- `CreateMLModel` — `POST /#X-Amz-Target=AmazonML_20141212.CreateMLModel`: Creates a new MLModel using the DataSource and the recipe as information sources.
- `CreateRealtimeEndpoint` — `POST /#X-Amz-Target=AmazonML_20141212.CreateRealtimeEndpoint`: Creates a real-time endpoint for the MLModel .
- `DeleteBatchPrediction` — `POST /#X-Amz-Target=AmazonML_20141212.DeleteBatchPrediction`: Assigns the DELETED status to a BatchPrediction , rendering it unusable.
- `DeleteDataSource` — `POST /#X-Amz-Target=AmazonML_20141212.DeleteDataSource`: Assigns the DELETED status to a DataSource , rendering it unusable.
- `DeleteEvaluation` — `POST /#X-Amz-Target=AmazonML_20141212.DeleteEvaluation`: Assigns the DELETED status to an Evaluation , rendering it unusable.
- `DeleteMLModel` — `POST /#X-Amz-Target=AmazonML_20141212.DeleteMLModel`: Assigns the DELETED status to an MLModel , rendering it unusable.
- `DeleteRealtimeEndpoint` — `POST /#X-Amz-Target=AmazonML_20141212.DeleteRealtimeEndpoint`: Deletes a real time endpoint of an MLModel .
- `DeleteTags` — `POST /#X-Amz-Target=AmazonML_20141212.DeleteTags`: Deletes the specified tags associated with an ML object.
- `DescribeBatchPredictions` — `POST /#X-Amz-Target=AmazonML_20141212.DescribeBatchPredictions`: Returns a list of BatchPrediction operations that match the search criteria in the request.
- `DescribeDataSources` — `POST /#X-Amz-Target=AmazonML_20141212.DescribeDataSources`: Returns a list of DataSource that match the search criteria in the request.
- `DescribeEvaluations` — `POST /#X-Amz-Target=AmazonML_20141212.DescribeEvaluations`: Returns a list of DescribeEvaluations that match the search criteria in the request.
- `DescribeMLModels` — `POST /#X-Amz-Target=AmazonML_20141212.DescribeMLModels`: Returns a list of MLModel that match the search criteria in the request.
- `DescribeTags` — `POST /#X-Amz-Target=AmazonML_20141212.DescribeTags`: Describes one or more of the tags for your Amazon ML object.
- `GetBatchPrediction` — `POST /#X-Amz-Target=AmazonML_20141212.GetBatchPrediction`: Returns a BatchPrediction that includes detailed metadata, status, and data file information for a…
- `GetDataSource` — `POST /#X-Amz-Target=AmazonML_20141212.GetDataSource`: Returns a DataSource that includes metadata and data file information, as well as the current…
- `GetEvaluation` — `POST /#X-Amz-Target=AmazonML_20141212.GetEvaluation`: Returns an Evaluation that includes metadata as well as the current status of the Evaluation .
- `GetMLModel` — `POST /#X-Amz-Target=AmazonML_20141212.GetMLModel`: Returns an MLModel that includes detailed metadata, data source information, and the current…
- `Predict` — `POST /#X-Amz-Target=AmazonML_20141212.Predict`: Generates a prediction for the observation using the specified ML Model .
- `UpdateBatchPrediction` — `POST /#X-Amz-Target=AmazonML_20141212.UpdateBatchPrediction`: Updates the BatchPredictionName of a BatchPrediction .

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-machinelearning-2014-12-12-openapi/`.
