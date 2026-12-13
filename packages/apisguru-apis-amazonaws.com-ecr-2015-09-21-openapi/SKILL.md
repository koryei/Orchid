---
name: apisguru-apis-amazonaws-com-ecr-2015-09-21-openapi
description: Call the Amazon EC2 Container Registry API (version 2015-09-21, 41 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-ecr-2015-09-21-openapi. Use when a task mentions Amazon EC2 Container Registry or operations such as BatchCheckLayerAvailability, BatchDeleteImage, BatchGetImage.
---

# Amazon EC2 Container Registry

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon EC2 Container Registry API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-ecr-2015-09-21-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-ecr-2015-09-21-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://api.ecr.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 41 shown)

- `BatchCheckLayerAvailability` — `POST /#X-Amz-Target=AmazonEC2ContainerRegistry_V20150921.BatchCheckLayerAvailability`: Checks the availability of one or more image layers in a repository.
- `BatchDeleteImage` — `POST /#X-Amz-Target=AmazonEC2ContainerRegistry_V20150921.BatchDeleteImage`: Deletes a list of specified images within a repository.
- `BatchGetImage` — `POST /#X-Amz-Target=AmazonEC2ContainerRegistry_V20150921.BatchGetImage`: Gets detailed information for an image.
- `BatchGetRepositoryScanningConfiguration` — `POST /#X-Amz-Target=AmazonEC2ContainerRegistry_V20150921.BatchGetRepositoryScanningConfiguration`: Gets the scanning configuration for one or more repositories.
- `CompleteLayerUpload` — `POST /#X-Amz-Target=AmazonEC2ContainerRegistry_V20150921.CompleteLayerUpload`: Informs Amazon ECR that the image layer upload has completed for a specified registry, repository…
- `CreatePullThroughCacheRule` — `POST /#X-Amz-Target=AmazonEC2ContainerRegistry_V20150921.CreatePullThroughCacheRule`: Creates a pull through cache rule.
- `CreateRepository` — `POST /#X-Amz-Target=AmazonEC2ContainerRegistry_V20150921.CreateRepository`: Creates a repository.
- `DeleteLifecyclePolicy` — `POST /#X-Amz-Target=AmazonEC2ContainerRegistry_V20150921.DeleteLifecyclePolicy`: Deletes the lifecycle policy associated with the specified repository.
- `DeletePullThroughCacheRule` — `POST /#X-Amz-Target=AmazonEC2ContainerRegistry_V20150921.DeletePullThroughCacheRule`: Deletes a pull through cache rule.
- `DeleteRegistryPolicy` — `POST /#X-Amz-Target=AmazonEC2ContainerRegistry_V20150921.DeleteRegistryPolicy`: Deletes the registry permissions policy.
- `DeleteRepository` — `POST /#X-Amz-Target=AmazonEC2ContainerRegistry_V20150921.DeleteRepository`: Deletes a repository.
- `DeleteRepositoryPolicy` — `POST /#X-Amz-Target=AmazonEC2ContainerRegistry_V20150921.DeleteRepositoryPolicy`: Deletes the repository policy associated with the specified repository.
- `DescribeImageReplicationStatus` — `POST /#X-Amz-Target=AmazonEC2ContainerRegistry_V20150921.DescribeImageReplicationStatus`: Returns the replication status for a specified image.
- `DescribeImageScanFindings` — `POST /#X-Amz-Target=AmazonEC2ContainerRegistry_V20150921.DescribeImageScanFindings`: Returns the scan findings for the specified image.
- `DescribeImages` — `POST /#X-Amz-Target=AmazonEC2ContainerRegistry_V20150921.DescribeImages`: Returns metadata about the images in a repository.
- `DescribePullThroughCacheRules` — `POST /#X-Amz-Target=AmazonEC2ContainerRegistry_V20150921.DescribePullThroughCacheRules`: Returns the pull through cache rules for a registry.
- `DescribeRegistry` — `POST /#X-Amz-Target=AmazonEC2ContainerRegistry_V20150921.DescribeRegistry`: Describes the settings for a registry.
- `DescribeRepositories` — `POST /#X-Amz-Target=AmazonEC2ContainerRegistry_V20150921.DescribeRepositories`: Describes image repositories in a registry.
- `GetAuthorizationToken` — `POST /#X-Amz-Target=AmazonEC2ContainerRegistry_V20150921.GetAuthorizationToken`: Retrieves an authorization token.
- `GetDownloadUrlForLayer` — `POST /#X-Amz-Target=AmazonEC2ContainerRegistry_V20150921.GetDownloadUrlForLayer`: Retrieves the pre-signed Amazon S3 download URL corresponding to an image layer.
- `GetLifecyclePolicy` — `POST /#X-Amz-Target=AmazonEC2ContainerRegistry_V20150921.GetLifecyclePolicy`: Retrieves the lifecycle policy for the specified repository.
- `GetLifecyclePolicyPreview` — `POST /#X-Amz-Target=AmazonEC2ContainerRegistry_V20150921.GetLifecyclePolicyPreview`: Retrieves the results of the lifecycle policy preview request for the specified repository.
- `GetRegistryPolicy` — `POST /#X-Amz-Target=AmazonEC2ContainerRegistry_V20150921.GetRegistryPolicy`: Retrieves the permissions policy for a registry.
- `GetRegistryScanningConfiguration` — `POST /#X-Amz-Target=AmazonEC2ContainerRegistry_V20150921.GetRegistryScanningConfiguration`: Retrieves the scanning configuration for a registry.
- `GetRepositoryPolicy` — `POST /#X-Amz-Target=AmazonEC2ContainerRegistry_V20150921.GetRepositoryPolicy`: Retrieves the repository policy for the specified repository.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-ecr-2015-09-21-openapi/`.
