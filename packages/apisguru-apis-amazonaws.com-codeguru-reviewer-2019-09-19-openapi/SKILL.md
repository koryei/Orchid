---
name: apisguru-apis-amazonaws-com-codeguru-reviewer-2019-09-19-openapi
description: Call the Amazon CodeGuru Reviewer API (version 2019-09-19, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-codeguru-reviewer-2019-09-19-openapi. Use when a task mentions Amazon CodeGuru Reviewer or operations such as ListRepositoryAssociations, AssociateRepository, CreateCodeReview.
---

# Amazon CodeGuru Reviewer

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon CodeGuru Reviewer API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-codeguru-reviewer-2019-09-19-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-codeguru-reviewer-2019-09-19-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://codeguru-reviewer.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (14)

- `ListRepositoryAssociations` — `GET /associations`: Returns a list of RepositoryAssociationSummary objects that contain summary information about a…
- `AssociateRepository` — `POST /associations`: Use to associate an Amazon Web Services CodeCommit repository or a repository managed by Amazon…
- `CreateCodeReview` — `POST /codereviews`: Use to create a code review with a CodeReviewType of RepositoryAnalysis .
- `DescribeCodeReview` — `GET /codereviews/{CodeReviewArn}`: Returns the metadata associated with the code review along with its status.
- `DescribeRecommendationFeedback` — `GET /feedback/{CodeReviewArn}#RecommendationId`: Describes the customer feedback for a CodeGuru Reviewer recommendation.
- `DescribeRepositoryAssociation` — `GET /associations/{AssociationArn}`: Returns a RepositoryAssociation object that contains information about the requested repository…
- `DisassociateRepository` — `DELETE /associations/{AssociationArn}`: Removes the association between Amazon CodeGuru Reviewer and a repository.
- `ListCodeReviews` — `GET /codereviews#Type`: Lists all the code reviews that the customer has created in the past 90 days.
- `ListRecommendationFeedback` — `GET /feedback/{CodeReviewArn}/RecommendationFeedback`: Returns a list of RecommendationFeedbackSummary objects that contain customer recommendation…
- `ListRecommendations` — `GET /codereviews/{CodeReviewArn}/Recommendations`: Returns the list of all recommendations for a completed code review.
- `ListTagsForResource` — `GET /tags/{resourceArn}`: Returns the list of tags associated with an associated repository resource.
- `TagResource` — `POST /tags/{resourceArn}`: Adds one or more tags to an associated repository.
- `PutRecommendationFeedback` — `PUT /feedback`: Stores customer feedback for a CodeGuru Reviewer recommendation.
- `UntagResource` — `DELETE /tags/{resourceArn}#tagKeys`: Removes a tag from an associated repository.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-codeguru-reviewer-2019-09-19-openapi/`.
