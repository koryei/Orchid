---
name: apisguru-apis-amazonaws-com-frauddetector-2019-11-15-openapi
description: Call the Amazon Fraud Detector API (version 2019-11-15, 73 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-frauddetector-2019-11-15-openapi. Use when a task mentions Amazon Fraud Detector or operations such as BatchCreateVariable, BatchGetVariable, CancelBatchImportJob.
---

# Amazon Fraud Detector

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Fraud Detector API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-frauddetector-2019-11-15-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-frauddetector-2019-11-15-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://frauddetector.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 73 shown)

- `BatchCreateVariable` — `POST /#X-Amz-Target=AWSHawksNestServiceFacade.BatchCreateVariable`: Creates a batch of variables.
- `BatchGetVariable` — `POST /#X-Amz-Target=AWSHawksNestServiceFacade.BatchGetVariable`: Gets a batch of variables.
- `CancelBatchImportJob` — `POST /#X-Amz-Target=AWSHawksNestServiceFacade.CancelBatchImportJob`: Cancels an in-progress batch import job.
- `CancelBatchPredictionJob` — `POST /#X-Amz-Target=AWSHawksNestServiceFacade.CancelBatchPredictionJob`: Cancels the specified batch prediction job.
- `CreateBatchImportJob` — `POST /#X-Amz-Target=AWSHawksNestServiceFacade.CreateBatchImportJob`: Creates a batch import job.
- `CreateBatchPredictionJob` — `POST /#X-Amz-Target=AWSHawksNestServiceFacade.CreateBatchPredictionJob`: Creates a batch prediction job.
- `CreateDetectorVersion` — `POST /#X-Amz-Target=AWSHawksNestServiceFacade.CreateDetectorVersion`: Creates a detector version.
- `CreateList` — `POST /#X-Amz-Target=AWSHawksNestServiceFacade.CreateList`: Creates a list.
- `CreateModel` — `POST /#X-Amz-Target=AWSHawksNestServiceFacade.CreateModel`: Creates a model using the specified model type.
- `CreateModelVersion` — `POST /#X-Amz-Target=AWSHawksNestServiceFacade.CreateModelVersion`: Creates a version of the model using the specified model type and model id.
- `CreateRule` — `POST /#X-Amz-Target=AWSHawksNestServiceFacade.CreateRule`: Creates a rule for use with the specified detector.
- `CreateVariable` — `POST /#X-Amz-Target=AWSHawksNestServiceFacade.CreateVariable`: Creates a variable.
- `DeleteBatchImportJob` — `POST /#X-Amz-Target=AWSHawksNestServiceFacade.DeleteBatchImportJob`: Deletes the specified batch import job ID record.
- `DeleteBatchPredictionJob` — `POST /#X-Amz-Target=AWSHawksNestServiceFacade.DeleteBatchPredictionJob`: Deletes a batch prediction job.
- `DeleteDetector` — `POST /#X-Amz-Target=AWSHawksNestServiceFacade.DeleteDetector`: Deletes the detector.
- `DeleteDetectorVersion` — `POST /#X-Amz-Target=AWSHawksNestServiceFacade.DeleteDetectorVersion`: Deletes the detector version.
- `DeleteEntityType` — `POST /#X-Amz-Target=AWSHawksNestServiceFacade.DeleteEntityType`: Deletes an entity type.
- `DeleteEvent` — `POST /#X-Amz-Target=AWSHawksNestServiceFacade.DeleteEvent`: Deletes the specified event.
- `DeleteEventType` — `POST /#X-Amz-Target=AWSHawksNestServiceFacade.DeleteEventType`: Deletes an event type.
- `DeleteEventsByEventType` — `POST /#X-Amz-Target=AWSHawksNestServiceFacade.DeleteEventsByEventType`: Deletes all events of a particular event type.
- `DeleteExternalModel` — `POST /#X-Amz-Target=AWSHawksNestServiceFacade.DeleteExternalModel`: Removes a SageMaker model from Amazon Fraud Detector.
- `DeleteLabel` — `POST /#X-Amz-Target=AWSHawksNestServiceFacade.DeleteLabel`: Deletes a label.
- `DeleteList` — `POST /#X-Amz-Target=AWSHawksNestServiceFacade.DeleteList`: Deletes the list, provided it is not used in a rule.
- `DeleteModel` — `POST /#X-Amz-Target=AWSHawksNestServiceFacade.DeleteModel`: Deletes a model.
- `DeleteModelVersion` — `POST /#X-Amz-Target=AWSHawksNestServiceFacade.DeleteModelVersion`: Deletes a model version.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-frauddetector-2019-11-15-openapi/`.
