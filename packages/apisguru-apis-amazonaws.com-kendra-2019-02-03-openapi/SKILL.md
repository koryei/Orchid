---
name: apisguru-apis-amazonaws-com-kendra-2019-02-03-openapi
description: Call the AWSKendraFrontendService API (version 2019-02-03, 66 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-kendra-2019-02-03-openapi. Use when a task mentions AWSKendraFrontendService or operations such as AssociateEntitiesToExperience, AssociatePersonasToEntities, BatchDeleteDocument.
---

# AWSKendraFrontendService

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWSKendraFrontendService API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-kendra-2019-02-03-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-kendra-2019-02-03-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://kendra.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 66 shown)

- `AssociateEntitiesToExperience` — `POST /#X-Amz-Target=AWSKendraFrontendService.AssociateEntitiesToExperience`: Grants users or groups in your IAM Identity Center identity source access to your Amazon Kendra…
- `AssociatePersonasToEntities` — `POST /#X-Amz-Target=AWSKendraFrontendService.AssociatePersonasToEntities`: Defines the specific permissions of users or groups in your IAM Identity Center identity source…
- `BatchDeleteDocument` — `POST /#X-Amz-Target=AWSKendraFrontendService.BatchDeleteDocument`: Removes one or more documents from an index.
- `BatchDeleteFeaturedResultsSet` — `POST /#X-Amz-Target=AWSKendraFrontendService.BatchDeleteFeaturedResultsSet`: Removes one or more sets of featured results.
- `BatchGetDocumentStatus` — `POST /#X-Amz-Target=AWSKendraFrontendService.BatchGetDocumentStatus`: Returns the indexing status for one or more documents submitted with the BatchPutDocument API.
- `BatchPutDocument` — `POST /#X-Amz-Target=AWSKendraFrontendService.BatchPutDocument`: Adds one or more documents to an index.
- `ClearQuerySuggestions` — `POST /#X-Amz-Target=AWSKendraFrontendService.ClearQuerySuggestions`: Clears existing query suggestions from an index.
- `CreateAccessControlConfiguration` — `POST /#X-Amz-Target=AWSKendraFrontendService.CreateAccessControlConfiguration`: Creates an access configuration for your documents.
- `CreateDataSource` — `POST /#X-Amz-Target=AWSKendraFrontendService.CreateDataSource`: Creates a data source connector that you want to use with an Amazon Kendra index.
- `CreateExperience` — `POST /#X-Amz-Target=AWSKendraFrontendService.CreateExperience`: Creates an Amazon Kendra experience such as a search application.
- `CreateFaq` — `POST /#X-Amz-Target=AWSKendraFrontendService.CreateFaq`: Creates a set of frequently ask questions (FAQs) using a specified FAQ file stored in an Amazon S3…
- `CreateFeaturedResultsSet` — `POST /#X-Amz-Target=AWSKendraFrontendService.CreateFeaturedResultsSet`: Creates a set of featured results to display at the top of the search results page.
- `CreateIndex` — `POST /#X-Amz-Target=AWSKendraFrontendService.CreateIndex`: Creates an Amazon Kendra index.
- `CreateQuerySuggestionsBlockList` — `POST /#X-Amz-Target=AWSKendraFrontendService.CreateQuerySuggestionsBlockList`: Creates a block list to exlcude certain queries from suggestions.
- `CreateThesaurus` — `POST /#X-Amz-Target=AWSKendraFrontendService.CreateThesaurus`: Creates a thesaurus for an index.
- `DeleteAccessControlConfiguration` — `POST /#X-Amz-Target=AWSKendraFrontendService.DeleteAccessControlConfiguration`: Deletes an access control configuration that you created for your documents in an index.
- `DeleteDataSource` — `POST /#X-Amz-Target=AWSKendraFrontendService.DeleteDataSource`: Deletes an Amazon Kendra data source connector.
- `DeleteExperience` — `POST /#X-Amz-Target=AWSKendraFrontendService.DeleteExperience`: Deletes your Amazon Kendra experience such as a search application.
- `DeleteFaq` — `POST /#X-Amz-Target=AWSKendraFrontendService.DeleteFaq`: Removes an FAQ from an index.
- `DeleteIndex` — `POST /#X-Amz-Target=AWSKendraFrontendService.DeleteIndex`: Deletes an existing Amazon Kendra index.
- `DeletePrincipalMapping` — `POST /#X-Amz-Target=AWSKendraFrontendService.DeletePrincipalMapping`: Deletes a group so that all users and sub groups that belong to the group can no longer access…
- `DeleteQuerySuggestionsBlockList` — `POST /#X-Amz-Target=AWSKendraFrontendService.DeleteQuerySuggestionsBlockList`: Deletes a block list used for query suggestions for an index.
- `DeleteThesaurus` — `POST /#X-Amz-Target=AWSKendraFrontendService.DeleteThesaurus`: Deletes an existing Amazon Kendra thesaurus.
- `DescribeAccessControlConfiguration` — `POST /#X-Amz-Target=AWSKendraFrontendService.DescribeAccessControlConfiguration`: Gets information about an access control configuration that you created for your documents in an…
- `DescribeDataSource` — `POST /#X-Amz-Target=AWSKendraFrontendService.DescribeDataSource`: Gets information about an Amazon Kendra data source connector.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-kendra-2019-02-03-openapi/`.
