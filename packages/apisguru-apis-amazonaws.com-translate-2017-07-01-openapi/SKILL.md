---
name: apisguru-apis-amazonaws-com-translate-2017-07-01-openapi
description: Call the Amazon Translate API (version 2017-07-01, 19 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-translate-2017-07-01-openapi. Use when a task mentions Amazon Translate or operations such as CreateParallelData, DeleteParallelData, DeleteTerminology.
---

# Amazon Translate

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Translate API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-translate-2017-07-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-translate-2017-07-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://translate.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (19)

- `CreateParallelData` — `POST /#X-Amz-Target=AWSShineFrontendService_20170701.CreateParallelData`: Creates a parallel data resource in Amazon Translate by importing an input file from Amazon S3.
- `DeleteParallelData` — `POST /#X-Amz-Target=AWSShineFrontendService_20170701.DeleteParallelData`: Deletes a parallel data resource in Amazon Translate.
- `DeleteTerminology` — `POST /#X-Amz-Target=AWSShineFrontendService_20170701.DeleteTerminology`: A synchronous action that deletes a custom terminology.
- `DescribeTextTranslationJob` — `POST /#X-Amz-Target=AWSShineFrontendService_20170701.DescribeTextTranslationJob`: Gets the properties associated with an asynchronous batch translation job including name, ID…
- `GetParallelData` — `POST /#X-Amz-Target=AWSShineFrontendService_20170701.GetParallelData`: Provides information about a parallel data resource.
- `GetTerminology` — `POST /#X-Amz-Target=AWSShineFrontendService_20170701.GetTerminology`: Retrieves a custom terminology.
- `ImportTerminology` — `POST /#X-Amz-Target=AWSShineFrontendService_20170701.ImportTerminology`: Creates or updates a custom terminology, depending on whether one already exists for the given…
- `ListLanguages` — `POST /#X-Amz-Target=AWSShineFrontendService_20170701.ListLanguages`: Provides a list of languages (RFC-5646 codes and names) that Amazon Translate supports.
- `ListParallelData` — `POST /#X-Amz-Target=AWSShineFrontendService_20170701.ListParallelData`: Provides a list of your parallel data resources in Amazon Translate.
- `ListTagsForResource` — `POST /#X-Amz-Target=AWSShineFrontendService_20170701.ListTagsForResource`: Lists all tags associated with a given Amazon Translate resource.
- `ListTerminologies` — `POST /#X-Amz-Target=AWSShineFrontendService_20170701.ListTerminologies`: Provides a list of custom terminologies associated with your account.
- `ListTextTranslationJobs` — `POST /#X-Amz-Target=AWSShineFrontendService_20170701.ListTextTranslationJobs`: Gets a list of the batch translation jobs that you have submitted.
- `StartTextTranslationJob` — `POST /#X-Amz-Target=AWSShineFrontendService_20170701.StartTextTranslationJob`: Starts an asynchronous batch translation job.
- `StopTextTranslationJob` — `POST /#X-Amz-Target=AWSShineFrontendService_20170701.StopTextTranslationJob`: Stops an asynchronous batch translation job that is in progress.
- `TagResource` — `POST /#X-Amz-Target=AWSShineFrontendService_20170701.TagResource`: Associates a specific tag with a resource.
- `TranslateDocument` — `POST /#X-Amz-Target=AWSShineFrontendService_20170701.TranslateDocument`: Translates the input document from the source language to the target language.
- `TranslateText` — `POST /#X-Amz-Target=AWSShineFrontendService_20170701.TranslateText`: Translates input text from the source language to the target language.
- `UntagResource` — `POST /#X-Amz-Target=AWSShineFrontendService_20170701.UntagResource`: Removes a specific tag associated with an Amazon Translate resource.
- `UpdateParallelData` — `POST /#X-Amz-Target=AWSShineFrontendService_20170701.UpdateParallelData`: Updates a previously created parallel data resource by importing a new input file from Amazon S3.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-translate-2017-07-01-openapi/`.
