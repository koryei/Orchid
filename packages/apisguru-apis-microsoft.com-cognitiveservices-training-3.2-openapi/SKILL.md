---
name: apisguru-apis-microsoft-com-cognitiveservices-training-3-2-d9129
description: Call the Custom Vision Training Client API (version 3.2, 48 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-microsoft.com-cognitiveservices-training-3.2-openapi. Use when a task mentions Custom Vision Training Client or operations such as GetDomains, GetDomain, GetProjects.
---

# Custom Vision Training Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Custom Vision Training Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-microsoft.com-cognitiveservices-training-3.2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-microsoft.com-cognitiveservices-training-3.2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://southcentralus.api.cognitive.microsoft.com/customvision/v3.2/training`.
4. Authentication: API key (`apimkey`).

## Operations (25 of 48 shown)

- `GetDomains` — `GET /domains`: Get a list of the available domains.
- `GetDomain` — `GET /domains/{domainId}`: Get information about a specific domain.
- `GetProjects` — `GET /projects`: Get your projects.
- `CreateProject` — `POST /projects`: Create a project.
- `ImportProject` — `POST /projects/import`: Imports a project.
- `GetProject` — `GET /projects/{projectId}`: Get a specific project.
- `DeleteProject` — `DELETE /projects/{projectId}`: Delete a specific project.
- `UpdateProject` — `PATCH /projects/{projectId}`: Update a specific project.
- `ExportProject` — `GET /projects/{projectId}/export`: Exports a project.
- `CreateImagesFromData` — `POST /projects/{projectId}/images`: Add the provided images to the set of training images.
- `DeleteImages` — `DELETE /projects/{projectId}/images`: Delete images from the set of training images.
- `CreateImagesFromFiles` — `POST /projects/{projectId}/images/files`: Add the provided batch of images to the set of training images.
- `GetImagesByIds` — `GET /projects/{projectId}/images/id`: Get images by id for a given project iteration.
- `CreateImagesFromPredictions` — `POST /projects/{projectId}/images/predictions`: Add the specified predicted images to the set of training images.
- `CreateImageRegions` — `POST /projects/{projectId}/images/regions`: Create a set of image regions.
- `DeleteImageRegions` — `DELETE /projects/{projectId}/images/regions`: Delete a set of image regions.
- `QuerySuggestedImages` — `POST /projects/{projectId}/images/suggested`: Get untagged images whose suggested tags match given tags. Returns empty array if no images are…
- `QuerySuggestedImageCount` — `POST /projects/{projectId}/images/suggested/count`: Get count of images whose suggested tags match given tags and their probabilities are greater than…
- `GetTaggedImages` — `GET /projects/{projectId}/images/tagged`: Get tagged images for a given project iteration.
- `GetTaggedImageCount` — `GET /projects/{projectId}/images/tagged/count`: Gets the number of images tagged with the provided {tagIds}.
- `CreateImageTags` — `POST /projects/{projectId}/images/tags`: Associate a set of images with a set of tags.
- `DeleteImageTags` — `DELETE /projects/{projectId}/images/tags`: Remove a set of tags from a set of images.
- `GetUntaggedImages` — `GET /projects/{projectId}/images/untagged`: Get untagged images for a given project iteration.
- `GetUntaggedImageCount` — `GET /projects/{projectId}/images/untagged/count`: Gets the number of untagged images.
- `CreateImagesFromUrls` — `POST /projects/{projectId}/images/urls`: Add the provided images urls to the set of training images.

## Verify

Run `bun test` inside `packages/apisguru-apis-microsoft.com-cognitiveservices-training-3.2-openapi/`.
