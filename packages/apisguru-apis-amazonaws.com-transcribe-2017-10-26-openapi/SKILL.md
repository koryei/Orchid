---
name: apisguru-apis-amazonaws-com-transcribe-2017-10-26-openapi
description: Call the Amazon Transcribe Service API (version 2017-10-26, 39 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-transcribe-2017-10-26-openapi. Use when a task mentions Amazon Transcribe Service or operations such as CreateCallAnalyticsCategory, CreateLanguageModel, CreateMedicalVocabulary.
---

# Amazon Transcribe Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Transcribe Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-transcribe-2017-10-26-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-transcribe-2017-10-26-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://transcribe.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 39 shown)

- `CreateCallAnalyticsCategory` — `POST /#X-Amz-Target=Transcribe.CreateCallAnalyticsCategory`: Creates a new Call Analytics category.
- `CreateLanguageModel` — `POST /#X-Amz-Target=Transcribe.CreateLanguageModel`: Creates a new custom language model.
- `CreateMedicalVocabulary` — `POST /#X-Amz-Target=Transcribe.CreateMedicalVocabulary`: Creates a new custom medical vocabulary.
- `CreateVocabulary` — `POST /#X-Amz-Target=Transcribe.CreateVocabulary`: Creates a new custom vocabulary.
- `CreateVocabularyFilter` — `POST /#X-Amz-Target=Transcribe.CreateVocabularyFilter`: Creates a new custom vocabulary filter.
- `DeleteCallAnalyticsCategory` — `POST /#X-Amz-Target=Transcribe.DeleteCallAnalyticsCategory`: Deletes a Call Analytics category.
- `DeleteCallAnalyticsJob` — `POST /#X-Amz-Target=Transcribe.DeleteCallAnalyticsJob`: Deletes a Call Analytics job.
- `DeleteLanguageModel` — `POST /#X-Amz-Target=Transcribe.DeleteLanguageModel`: Deletes a custom language model.
- `DeleteMedicalTranscriptionJob` — `POST /#X-Amz-Target=Transcribe.DeleteMedicalTranscriptionJob`: Deletes a medical transcription job.
- `DeleteMedicalVocabulary` — `POST /#X-Amz-Target=Transcribe.DeleteMedicalVocabulary`: Deletes a custom medical vocabulary.
- `DeleteTranscriptionJob` — `POST /#X-Amz-Target=Transcribe.DeleteTranscriptionJob`: Deletes a transcription job.
- `DeleteVocabulary` — `POST /#X-Amz-Target=Transcribe.DeleteVocabulary`: Deletes a custom vocabulary.
- `DeleteVocabularyFilter` — `POST /#X-Amz-Target=Transcribe.DeleteVocabularyFilter`: Deletes a custom vocabulary filter.
- `DescribeLanguageModel` — `POST /#X-Amz-Target=Transcribe.DescribeLanguageModel`: Provides information about the specified custom language model.
- `GetCallAnalyticsCategory` — `POST /#X-Amz-Target=Transcribe.GetCallAnalyticsCategory`: Provides information about the specified Call Analytics category.
- `GetCallAnalyticsJob` — `POST /#X-Amz-Target=Transcribe.GetCallAnalyticsJob`: Provides information about the specified Call Analytics job.
- `GetMedicalTranscriptionJob` — `POST /#X-Amz-Target=Transcribe.GetMedicalTranscriptionJob`: Provides information about the specified medical transcription job.
- `GetMedicalVocabulary` — `POST /#X-Amz-Target=Transcribe.GetMedicalVocabulary`: Provides information about the specified custom medical vocabulary.
- `GetTranscriptionJob` — `POST /#X-Amz-Target=Transcribe.GetTranscriptionJob`: Provides information about the specified transcription job.
- `GetVocabulary` — `POST /#X-Amz-Target=Transcribe.GetVocabulary`: Provides information about the specified custom vocabulary.
- `GetVocabularyFilter` — `POST /#X-Amz-Target=Transcribe.GetVocabularyFilter`: Provides information about the specified custom vocabulary filter.
- `ListCallAnalyticsCategories` — `POST /#X-Amz-Target=Transcribe.ListCallAnalyticsCategories`: Provides a list of Call Analytics categories, including all rules that make up each category.
- `ListCallAnalyticsJobs` — `POST /#X-Amz-Target=Transcribe.ListCallAnalyticsJobs`: Provides a list of Call Analytics jobs that match the specified criteria.
- `ListLanguageModels` — `POST /#X-Amz-Target=Transcribe.ListLanguageModels`: Provides a list of custom language models that match the specified criteria.
- `ListMedicalTranscriptionJobs` — `POST /#X-Amz-Target=Transcribe.ListMedicalTranscriptionJobs`: Provides a list of medical transcription jobs that match the specified criteria.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-transcribe-2017-10-26-openapi/`.
