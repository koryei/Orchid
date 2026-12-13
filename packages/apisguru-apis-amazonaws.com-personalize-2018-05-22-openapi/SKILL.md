---
name: apisguru-apis-amazonaws-com-personalize-2018-05-22-openapi
description: Call the Amazon Personalize API (version 2018-05-22, 67 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-personalize-2018-05-22-openapi. Use when a task mentions Amazon Personalize or operations such as CreateBatchInferenceJob, CreateBatchSegmentJob, CreateCampaign.
---

# Amazon Personalize

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Personalize API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-personalize-2018-05-22-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-personalize-2018-05-22-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://personalize.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 67 shown)

- `CreateBatchInferenceJob` — `POST /#X-Amz-Target=AmazonPersonalize.CreateBatchInferenceJob`: Creates a batch inference job.
- `CreateBatchSegmentJob` — `POST /#X-Amz-Target=AmazonPersonalize.CreateBatchSegmentJob`: Creates a batch segment job.
- `CreateCampaign` — `POST /#X-Amz-Target=AmazonPersonalize.CreateCampaign`: Creates a campaign that deploys a solution version.
- `CreateDataset` — `POST /#X-Amz-Target=AmazonPersonalize.CreateDataset`: Creates an empty dataset and adds it to the specified dataset group.
- `CreateDatasetExportJob` — `POST /#X-Amz-Target=AmazonPersonalize.CreateDatasetExportJob`: Creates a job that exports data from your dataset to an Amazon S3 bucket.
- `CreateDatasetGroup` — `POST /#X-Amz-Target=AmazonPersonalize.CreateDatasetGroup`: Creates an empty dataset group.
- `CreateDatasetImportJob` — `POST /#X-Amz-Target=AmazonPersonalize.CreateDatasetImportJob`: Creates a job that imports training data from your data source (an Amazon S3 bucket) to an Amazon…
- `CreateEventTracker` — `POST /#X-Amz-Target=AmazonPersonalize.CreateEventTracker`: Creates an event tracker that you use when adding event data to a specified dataset group using…
- `CreateFilter` — `POST /#X-Amz-Target=AmazonPersonalize.CreateFilter`: Creates a recommendation filter.
- `CreateMetricAttribution` — `POST /#X-Amz-Target=AmazonPersonalize.CreateMetricAttribution`: Creates a metric attribution.
- `CreateRecommender` — `POST /#X-Amz-Target=AmazonPersonalize.CreateRecommender`: Creates a recommender with the recipe (a Domain dataset group use case) you specify.
- `CreateSchema` — `POST /#X-Amz-Target=AmazonPersonalize.CreateSchema`: Creates an Amazon Personalize schema from the specified schema string.
- `CreateSolution` — `POST /#X-Amz-Target=AmazonPersonalize.CreateSolution`: Creates the configuration for training a model.
- `CreateSolutionVersion` — `POST /#X-Amz-Target=AmazonPersonalize.CreateSolutionVersion`: Trains or retrains an active solution in a Custom dataset group.
- `DeleteCampaign` — `POST /#X-Amz-Target=AmazonPersonalize.DeleteCampaign`: Removes a campaign by deleting the solution deployment.
- `DeleteDataset` — `POST /#X-Amz-Target=AmazonPersonalize.DeleteDataset`: Deletes a dataset.
- `DeleteDatasetGroup` — `POST /#X-Amz-Target=AmazonPersonalize.DeleteDatasetGroup`: Deletes a dataset group.
- `DeleteEventTracker` — `POST /#X-Amz-Target=AmazonPersonalize.DeleteEventTracker`: Deletes the event tracker.
- `DeleteFilter` — `POST /#X-Amz-Target=AmazonPersonalize.DeleteFilter`: Deletes a filter.
- `DeleteMetricAttribution` — `POST /#X-Amz-Target=AmazonPersonalize.DeleteMetricAttribution`: Deletes a metric attribution.
- `DeleteRecommender` — `POST /#X-Amz-Target=AmazonPersonalize.DeleteRecommender`: Deactivates and removes a recommender.
- `DeleteSchema` — `POST /#X-Amz-Target=AmazonPersonalize.DeleteSchema`: Deletes a schema.
- `DeleteSolution` — `POST /#X-Amz-Target=AmazonPersonalize.DeleteSolution`: Deletes all versions of a solution and the Solution object itself.
- `DescribeAlgorithm` — `POST /#X-Amz-Target=AmazonPersonalize.DescribeAlgorithm`: Describes the given algorithm.
- `DescribeBatchInferenceJob` — `POST /#X-Amz-Target=AmazonPersonalize.DescribeBatchInferenceJob`: Gets the properties of a batch inference job including name, Amazon Resource Name (ARN), status…

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-personalize-2018-05-22-openapi/`.
