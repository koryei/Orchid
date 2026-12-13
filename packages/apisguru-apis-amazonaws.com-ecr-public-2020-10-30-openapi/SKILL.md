---
name: apisguru-apis-amazonaws-com-ecr-public-2020-10-30-openapi
description: Call the Amazon Elastic Container Registry Public API (version 2020-10-30, 23 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-ecr-public-2020-10-30-openapi. Use when a task mentions Amazon Elastic Container Registry Public or operations such as BatchCheckLayerAvailability, BatchDeleteImage, CompleteLayerUpload.
---

# Amazon Elastic Container Registry Public

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Elastic Container Registry Public API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-ecr-public-2020-10-30-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-ecr-public-2020-10-30-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://api.ecr-public.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (23)

- `BatchCheckLayerAvailability` — `POST /#X-Amz-Target=SpencerFrontendService.BatchCheckLayerAvailability`: Checks the availability of one or more image layers that are within a repository in a public…
- `BatchDeleteImage` — `POST /#X-Amz-Target=SpencerFrontendService.BatchDeleteImage`: Deletes a list of specified images that are within a repository in a public registry.
- `CompleteLayerUpload` — `POST /#X-Amz-Target=SpencerFrontendService.CompleteLayerUpload`: Informs Amazon ECR that the image layer upload is complete for a specified public registry…
- `CreateRepository` — `POST /#X-Amz-Target=SpencerFrontendService.CreateRepository`: Creates a repository in a public registry.
- `DeleteRepository` — `POST /#X-Amz-Target=SpencerFrontendService.DeleteRepository`: Deletes a repository in a public registry.
- `DeleteRepositoryPolicy` — `POST /#X-Amz-Target=SpencerFrontendService.DeleteRepositoryPolicy`: Deletes the repository policy that's associated with the specified repository.
- `DescribeImageTags` — `POST /#X-Amz-Target=SpencerFrontendService.DescribeImageTags`: Returns the image tag details for a repository in a public registry.
- `DescribeImages` — `POST /#X-Amz-Target=SpencerFrontendService.DescribeImages`: Returns metadata that's related to the images in a repository in a public registry.
- `DescribeRegistries` — `POST /#X-Amz-Target=SpencerFrontendService.DescribeRegistries`: Returns details for a public registry.
- `DescribeRepositories` — `POST /#X-Amz-Target=SpencerFrontendService.DescribeRepositories`: Describes repositories that are in a public registry.
- `GetAuthorizationToken` — `POST /#X-Amz-Target=SpencerFrontendService.GetAuthorizationToken`: Retrieves an authorization token.
- `GetRegistryCatalogData` — `POST /#X-Amz-Target=SpencerFrontendService.GetRegistryCatalogData`: Retrieves catalog metadata for a public registry.
- `GetRepositoryCatalogData` — `POST /#X-Amz-Target=SpencerFrontendService.GetRepositoryCatalogData`: Retrieve catalog metadata for a repository in a public registry.
- `GetRepositoryPolicy` — `POST /#X-Amz-Target=SpencerFrontendService.GetRepositoryPolicy`: Retrieves the repository policy for the specified repository.
- `InitiateLayerUpload` — `POST /#X-Amz-Target=SpencerFrontendService.InitiateLayerUpload`: Notifies Amazon ECR that you intend to upload an image layer.
- `ListTagsForResource` — `POST /#X-Amz-Target=SpencerFrontendService.ListTagsForResource`: List the tags for an Amazon ECR Public resource.
- `PutImage` — `POST /#X-Amz-Target=SpencerFrontendService.PutImage`: Creates or updates the image manifest and tags that are associated with an image.
- `PutRegistryCatalogData` — `POST /#X-Amz-Target=SpencerFrontendService.PutRegistryCatalogData`: Create or update the catalog data for a public registry.
- `PutRepositoryCatalogData` — `POST /#X-Amz-Target=SpencerFrontendService.PutRepositoryCatalogData`: Creates or updates the catalog data for a repository in a public registry.
- `SetRepositoryPolicy` — `POST /#X-Amz-Target=SpencerFrontendService.SetRepositoryPolicy`: Applies a repository policy to the specified public repository to control access permissions.
- `TagResource` — `POST /#X-Amz-Target=SpencerFrontendService.TagResource`: Associates the specified tags to a resource with the specified resourceArn .
- `UntagResource` — `POST /#X-Amz-Target=SpencerFrontendService.UntagResource`: Deletes specified tags from a resource.
- `UploadLayerPart` — `POST /#X-Amz-Target=SpencerFrontendService.UploadLayerPart`: Uploads an image layer part to Amazon ECR.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-ecr-public-2020-10-30-openapi/`.
