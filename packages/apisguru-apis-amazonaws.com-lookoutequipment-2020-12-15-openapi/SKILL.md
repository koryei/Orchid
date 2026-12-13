---
name: apisguru-apis-amazonaws-com-lookoutequipment-2020-12-15-openapi
description: Call the Amazon Lookout for Equipment API (version 2020-12-15, 41 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-lookoutequipment-2020-12-15-openapi. Use when a task mentions Amazon Lookout for Equipment or operations such as CreateDataset, CreateInferenceScheduler, CreateLabel.
---

# Amazon Lookout for Equipment

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Lookout for Equipment API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-lookoutequipment-2020-12-15-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-lookoutequipment-2020-12-15-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://lookoutequipment.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 41 shown)

- `CreateDataset` — `POST /#X-Amz-Target=AWSLookoutEquipmentFrontendService.CreateDataset`: Creates a container for a collection of data being ingested for analysis.
- `CreateInferenceScheduler` — `POST /#X-Amz-Target=AWSLookoutEquipmentFrontendService.CreateInferenceScheduler`: Creates a scheduled inference.
- `CreateLabel` — `POST /#X-Amz-Target=AWSLookoutEquipmentFrontendService.CreateLabel`: Creates a label for an event.
- `CreateLabelGroup` — `POST /#X-Amz-Target=AWSLookoutEquipmentFrontendService.CreateLabelGroup`: Creates a group of labels.
- `CreateModel` — `POST /#X-Amz-Target=AWSLookoutEquipmentFrontendService.CreateModel`: Creates an ML model for data inference.
- `DeleteDataset` — `POST /#X-Amz-Target=AWSLookoutEquipmentFrontendService.DeleteDataset`: Deletes a dataset and associated artifacts.
- `DeleteInferenceScheduler` — `POST /#X-Amz-Target=AWSLookoutEquipmentFrontendService.DeleteInferenceScheduler`: Deletes an inference scheduler that has been set up.
- `DeleteLabel` — `POST /#X-Amz-Target=AWSLookoutEquipmentFrontendService.DeleteLabel`: Deletes a label.
- `DeleteLabelGroup` — `POST /#X-Amz-Target=AWSLookoutEquipmentFrontendService.DeleteLabelGroup`: Deletes a group of labels.
- `DeleteModel` — `POST /#X-Amz-Target=AWSLookoutEquipmentFrontendService.DeleteModel`: Deletes an ML model currently available for Amazon Lookout for Equipment.
- `DeleteResourcePolicy` — `POST /#X-Amz-Target=AWSLookoutEquipmentFrontendService.DeleteResourcePolicy`: Deletes the resource policy attached to the resource.
- `DescribeDataIngestionJob` — `POST /#X-Amz-Target=AWSLookoutEquipmentFrontendService.DescribeDataIngestionJob`: Provides information on a specific data ingestion job such as creation time, dataset ARN, and…
- `DescribeDataset` — `POST /#X-Amz-Target=AWSLookoutEquipmentFrontendService.DescribeDataset`: Provides a JSON description of the data in each time series dataset, including names, column…
- `DescribeInferenceScheduler` — `POST /#X-Amz-Target=AWSLookoutEquipmentFrontendService.DescribeInferenceScheduler`: Specifies information about the inference scheduler being used, including name, model, status, and…
- `DescribeLabel` — `POST /#X-Amz-Target=AWSLookoutEquipmentFrontendService.DescribeLabel`: Returns the name of the label.
- `DescribeLabelGroup` — `POST /#X-Amz-Target=AWSLookoutEquipmentFrontendService.DescribeLabelGroup`: Returns information about the label group.
- `DescribeModel` — `POST /#X-Amz-Target=AWSLookoutEquipmentFrontendService.DescribeModel`: Provides a JSON containing the overall information about a specific ML model, including model name…
- `DescribeModelVersion` — `POST /#X-Amz-Target=AWSLookoutEquipmentFrontendService.DescribeModelVersion`: Retrieves information about a specific machine learning model version.
- `DescribeResourcePolicy` — `POST /#X-Amz-Target=AWSLookoutEquipmentFrontendService.DescribeResourcePolicy`: Provides the details of a resource policy attached to a resource.
- `ImportDataset` — `POST /#X-Amz-Target=AWSLookoutEquipmentFrontendService.ImportDataset`: Imports a dataset.
- `ImportModelVersion` — `POST /#X-Amz-Target=AWSLookoutEquipmentFrontendService.ImportModelVersion`: Imports a model that has been trained successfully.
- `ListDataIngestionJobs` — `POST /#X-Amz-Target=AWSLookoutEquipmentFrontendService.ListDataIngestionJobs`: Provides a list of all data ingestion jobs, including dataset name and ARN, S3 location of the…
- `ListDatasets` — `POST /#X-Amz-Target=AWSLookoutEquipmentFrontendService.ListDatasets`: Lists all datasets currently available in your account, filtering on the dataset name.
- `ListInferenceEvents` — `POST /#X-Amz-Target=AWSLookoutEquipmentFrontendService.ListInferenceEvents`: Lists all inference events that have been found for the specified inference scheduler.
- `ListInferenceExecutions` — `POST /#X-Amz-Target=AWSLookoutEquipmentFrontendService.ListInferenceExecutions`: Lists all inference executions that have been performed by the specified inference scheduler.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-lookoutequipment-2020-12-15-openapi/`.
