---
name: apisguru-apis-microsoft-com-cognitiveservices-training-1-2-55038
description: Call the TrainingApi API (version 1.2, 34 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-microsoft.com-cognitiveservices-training-1.2-openapi. Use when a task mentions TrainingApi or operations such as GetAccountInfo, GetDomains, GetDomain.
---

# TrainingApi

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the TrainingApi API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-microsoft.com-cognitiveservices-training-1.2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-microsoft.com-cognitiveservices-training-1.2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://southcentralus.api.cognitive.microsoft.com/customvision/v1.2/Training`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 34 shown)

- `GetAccountInfo` — `GET /account`: Get basic information about your account
- `GetDomains` — `GET /domains`: Get a list of the available domains
- `GetDomain` — `GET /domains/{domainId}`: Get information about a specific domain
- `GetProjects` — `GET /projects`: Get your projects
- `CreateProject` — `POST /projects`: Create a project
- `GetProject` — `GET /projects/{projectId}`: Get a specific project
- `DeleteProject` — `DELETE /projects/{projectId}`: Delete a specific project
- `UpdateProject` — `PATCH /projects/{projectId}`: Update a specific project
- `CreateImagesFromData` — `POST /projects/{projectId}/images`: Add the provided images to the set of training images
- `DeleteImages` — `DELETE /projects/{projectId}/images`: Delete images from the set of training images
- `CreateImagesFromFiles` — `POST /projects/{projectId}/images/files`: Add the provided batch of images to the set of training images
- `CreateImagesFromPredictions` — `POST /projects/{projectId}/images/predictions`: Add the specified predicted images to the set of training images
- `GetTaggedImages` — `GET /projects/{projectId}/images/tagged`: Get tagged images for a given project iteration
- `PostImageTags` — `POST /projects/{projectId}/images/tags`: Associate a set of images with a set of tags
- `DeleteImageTags` — `DELETE /projects/{projectId}/images/tags`: Remove a set of tags from a set of images
- `GetUntaggedImages` — `GET /projects/{projectId}/images/untagged`: Get untagged images for a given project iteration
- `CreateImagesFromUrls` — `POST /projects/{projectId}/images/urls`: Add the provided images urls to the set of training images
- `GetIterations` — `GET /projects/{projectId}/iterations`: Get iterations for the project
- `GetIteration` — `GET /projects/{projectId}/iterations/{iterationId}`: Get a specific iteration
- `DeleteIteration` — `DELETE /projects/{projectId}/iterations/{iterationId}`: Delete a specific iteration of a project
- `UpdateIteration` — `PATCH /projects/{projectId}/iterations/{iterationId}`: Update a specific iteration
- `GetExports` — `GET /projects/{projectId}/iterations/{iterationId}/export`: Get the list of exports for a specific iteration
- `ExportIteration` — `POST /projects/{projectId}/iterations/{iterationId}/export`: Export a trained iteration
- `GetIterationPerformance` — `GET /projects/{projectId}/iterations/{iterationId}/performance`: Get detailed performance information about a trained iteration
- `DeletePrediction` — `DELETE /projects/{projectId}/predictions`: Delete a set of predicted images and their associated prediction results

## Verify

Run `bun test` inside `packages/apisguru-apis-microsoft.com-cognitiveservices-training-1.2-openapi/`.
