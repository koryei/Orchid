---
name: apisguru-apis-amazonaws-com-rekognition-2016-06-27-openapi
description: Call the Amazon Rekognition API (version 2016-06-27, 72 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-rekognition-2016-06-27-openapi. Use when a task mentions Amazon Rekognition or operations such as AssociateFaces, CompareFaces, CopyProjectVersion.
---

# Amazon Rekognition

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Rekognition API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-rekognition-2016-06-27-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-rekognition-2016-06-27-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://rekognition.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 72 shown)

- `AssociateFaces` — `POST /#X-Amz-Target=RekognitionService.AssociateFaces`: Associates one or more faces with an existing UserID.
- `CompareFaces` — `POST /#X-Amz-Target=RekognitionService.CompareFaces`: Compares a face in the source input image with each of the 100 largest faces detected in the…
- `CopyProjectVersion` — `POST /#X-Amz-Target=RekognitionService.CopyProjectVersion`: Copies a version of an Amazon Rekognition Custom Labels model from a source project to a…
- `CreateCollection` — `POST /#X-Amz-Target=RekognitionService.CreateCollection`: Creates a collection in an AWS Region.
- `CreateDataset` — `POST /#X-Amz-Target=RekognitionService.CreateDataset`: Creates a new Amazon Rekognition Custom Labels dataset.
- `CreateFaceLivenessSession` — `POST /#X-Amz-Target=RekognitionService.CreateFaceLivenessSession`: This API operation initiates a Face Liveness session.
- `CreateProject` — `POST /#X-Amz-Target=RekognitionService.CreateProject`: Creates a new Amazon Rekognition Custom Labels project.
- `CreateProjectVersion` — `POST /#X-Amz-Target=RekognitionService.CreateProjectVersion`: Creates a new version of a model and begins training.
- `CreateStreamProcessor` — `POST /#X-Amz-Target=RekognitionService.CreateStreamProcessor`: Creates an Amazon Rekognition stream processor that you can use to detect and recognize faces or…
- `CreateUser` — `POST /#X-Amz-Target=RekognitionService.CreateUser`: Creates a new User within a collection specified by CollectionId .
- `DeleteCollection` — `POST /#X-Amz-Target=RekognitionService.DeleteCollection`: Deletes the specified collection.
- `DeleteDataset` — `POST /#X-Amz-Target=RekognitionService.DeleteDataset`: Deletes an existing Amazon Rekognition Custom Labels dataset.
- `DeleteFaces` — `POST /#X-Amz-Target=RekognitionService.DeleteFaces`: Deletes faces from a collection.
- `DeleteProject` — `POST /#X-Amz-Target=RekognitionService.DeleteProject`: Deletes an Amazon Rekognition Custom Labels project.
- `DeleteProjectPolicy` — `POST /#X-Amz-Target=RekognitionService.DeleteProjectPolicy`: Deletes an existing project policy.
- `DeleteProjectVersion` — `POST /#X-Amz-Target=RekognitionService.DeleteProjectVersion`: Deletes an Amazon Rekognition Custom Labels model.
- `DeleteStreamProcessor` — `POST /#X-Amz-Target=RekognitionService.DeleteStreamProcessor`: Deletes the stream processor identified by Name .
- `DeleteUser` — `POST /#X-Amz-Target=RekognitionService.DeleteUser`: Deletes the specified UserID within the collection.
- `DescribeCollection` — `POST /#X-Amz-Target=RekognitionService.DescribeCollection`: Describes the specified collection.
- `DescribeDataset` — `POST /#X-Amz-Target=RekognitionService.DescribeDataset`: Describes an Amazon Rekognition Custom Labels dataset.
- `DescribeProjectVersions` — `POST /#X-Amz-Target=RekognitionService.DescribeProjectVersions`: Lists and describes the versions of a model in an Amazon Rekognition Custom Labels project.
- `DescribeProjects` — `POST /#X-Amz-Target=RekognitionService.DescribeProjects`: Gets information about your Amazon Rekognition Custom Labels projects.
- `DescribeStreamProcessor` — `POST /#X-Amz-Target=RekognitionService.DescribeStreamProcessor`: Provides information about a stream processor created by CreateStreamProcessor .
- `DetectCustomLabels` — `POST /#X-Amz-Target=RekognitionService.DetectCustomLabels`: Detects custom labels in a supplied image by using an Amazon Rekognition Custom Labels model.
- `DetectFaces` — `POST /#X-Amz-Target=RekognitionService.DetectFaces`: Detects faces within an image that is provided as input.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-rekognition-2016-06-27-openapi/`.
