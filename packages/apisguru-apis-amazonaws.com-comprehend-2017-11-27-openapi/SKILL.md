---
name: apisguru-apis-amazonaws-com-comprehend-2017-11-27-openapi
description: Call the Amazon Comprehend API (version 2017-11-27, 84 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-comprehend-2017-11-27-openapi. Use when a task mentions Amazon Comprehend or operations such as BatchDetectDominantLanguage, BatchDetectEntities, BatchDetectKeyPhrases.
---

# Amazon Comprehend

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Comprehend API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-comprehend-2017-11-27-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-comprehend-2017-11-27-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://comprehend.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 84 shown)

- `BatchDetectDominantLanguage` — `POST /#X-Amz-Target=Comprehend_20171127.BatchDetectDominantLanguage`: Determines the dominant language of the input text for a batch of documents.
- `BatchDetectEntities` — `POST /#X-Amz-Target=Comprehend_20171127.BatchDetectEntities`: Inspects the text of a batch of documents for named entities and returns information about them.
- `BatchDetectKeyPhrases` — `POST /#X-Amz-Target=Comprehend_20171127.BatchDetectKeyPhrases`: Detects the key noun phrases found in a batch of documents.
- `BatchDetectSentiment` — `POST /#X-Amz-Target=Comprehend_20171127.BatchDetectSentiment`: Inspects a batch of documents and returns an inference of the prevailing sentiment, POSITIVE …
- `BatchDetectSyntax` — `POST /#X-Amz-Target=Comprehend_20171127.BatchDetectSyntax`: Inspects the text of a batch of documents for the syntax and part of speech of the words in the…
- `BatchDetectTargetedSentiment` — `POST /#X-Amz-Target=Comprehend_20171127.BatchDetectTargetedSentiment`: Inspects a batch of documents and returns a sentiment analysis for each entity identified in the…
- `ClassifyDocument` — `POST /#X-Amz-Target=Comprehend_20171127.ClassifyDocument`: Creates a new document classification request to analyze a single document in real-time, using a…
- `ContainsPiiEntities` — `POST /#X-Amz-Target=Comprehend_20171127.ContainsPiiEntities`: Analyzes input text for the presence of personally identifiable information (PII) and returns the…
- `CreateDataset` — `POST /#X-Amz-Target=Comprehend_20171127.CreateDataset`: Creates a dataset to upload training or test data for a model associated with a flywheel.
- `CreateDocumentClassifier` — `POST /#X-Amz-Target=Comprehend_20171127.CreateDocumentClassifier`: Creates a new document classifier that you can use to categorize documents.
- `CreateEndpoint` — `POST /#X-Amz-Target=Comprehend_20171127.CreateEndpoint`: Creates a model-specific endpoint for synchronous inference for a previously trained custom model…
- `CreateEntityRecognizer` — `POST /#X-Amz-Target=Comprehend_20171127.CreateEntityRecognizer`: Creates an entity recognizer using submitted files.
- `CreateFlywheel` — `POST /#X-Amz-Target=Comprehend_20171127.CreateFlywheel`: A flywheel is an Amazon Web Services resource that orchestrates the ongoing training of a model…
- `DeleteDocumentClassifier` — `POST /#X-Amz-Target=Comprehend_20171127.DeleteDocumentClassifier`: Deletes a previously created document classifier Only those classifiers that are in terminated…
- `DeleteEndpoint` — `POST /#X-Amz-Target=Comprehend_20171127.DeleteEndpoint`: Deletes a model-specific endpoint for a previously-trained custom model.
- `DeleteEntityRecognizer` — `POST /#X-Amz-Target=Comprehend_20171127.DeleteEntityRecognizer`: Deletes an entity recognizer.
- `DeleteFlywheel` — `POST /#X-Amz-Target=Comprehend_20171127.DeleteFlywheel`: Deletes a flywheel.
- `DeleteResourcePolicy` — `POST /#X-Amz-Target=Comprehend_20171127.DeleteResourcePolicy`: Deletes a resource-based policy that is attached to a custom model.
- `DescribeDataset` — `POST /#X-Amz-Target=Comprehend_20171127.DescribeDataset`: Returns information about the dataset that you specify.
- `DescribeDocumentClassificationJob` — `POST /#X-Amz-Target=Comprehend_20171127.DescribeDocumentClassificationJob`: Gets the properties associated with a document classification job.
- `DescribeDocumentClassifier` — `POST /#X-Amz-Target=Comprehend_20171127.DescribeDocumentClassifier`: Gets the properties associated with a document classifier.
- `DescribeDominantLanguageDetectionJob` — `POST /#X-Amz-Target=Comprehend_20171127.DescribeDominantLanguageDetectionJob`: Gets the properties associated with a dominant language detection job.
- `DescribeEndpoint` — `POST /#X-Amz-Target=Comprehend_20171127.DescribeEndpoint`: Gets the properties associated with a specific endpoint.
- `DescribeEntitiesDetectionJob` — `POST /#X-Amz-Target=Comprehend_20171127.DescribeEntitiesDetectionJob`: Gets the properties associated with an entities detection job.
- `DescribeEntityRecognizer` — `POST /#X-Amz-Target=Comprehend_20171127.DescribeEntityRecognizer`: Provides details about an entity recognizer including status, S3 buckets containing training data…

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-comprehend-2017-11-27-openapi/`.
