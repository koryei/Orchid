---
name: apisguru-apis-microsoft-com-cognitiveservices-training-3-0-7c04b
description: Call the Custom Vision Training Client API (version 3.0, 43 operations) from TypeScript or through MCP tools using the Orchid package apisguru-apis-microsoft.com-cognitiveservices-training-3.0-openapi. Use when a task mentions Custom Vision Training Client or operations such as GetDomains, GetDomain, GetProjects.
---

# Custom Vision Training Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Custom Vision Training Client API and want a typed client or ready-made MCP tools instead of writing HTTP calls by hand. The SDK in `src/client.ts` uses only web standards (`fetch`, `URL`, `Headers`, `AbortController`) and has no runtime dependencies; `zod` is used only by the MCP server.

## Trigger phrases

Reach for this package when a request sounds like one of these, and map it to the operation on the right:

- "List the custom vision domains" or "which domains can I train on?" → `getDomains` / `get_domains`.
- "Show me my projects" or "open the project named …" → `getProjects`, `getProject` / `get_projects`, `get_project`.
- "Create a new image-classification project" → `createProject` / `create_project`.
- "Rename the project" or "change the project description" → `updateProject` / `update_project`.
- "Delete this project" → `deleteProject` / `delete_project`.
- "Upload these images to the training set" → `createImagesFromData`, `createImagesFromFiles`, `createImagesFromUrls` / `create_images_from_data`, `create_images_from_files`, `create_images_from_urls`.
- "Tag these images" or "remove tags from these images" → `createImageTags`, `deleteImageTags` / `create_image_tags`, `delete_image_tags`.
- "How many images are tagged?" → `getTaggedImageCount` / `get_tagged_image_count`.
- "Train the project" → `trainProject` / `train_project`.
- "How did the last iteration score?" → `getIterations`, `getIterationPerformance` / `get_iterations`, `get_iteration_performance`.
- "Export the model as ONNX" → `exportIteration` / `export_iteration`.
- "Publish this iteration to a prediction resource" → `publishIteration` / `publish_iteration`.
- "Quick test this image" → `quickTestImage`, `quickTestImageUrl` / `quick_test_image`, `quick_test_image_url`.
- "Query the stored predictions" → `queryPredictions` / `query_predictions`.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-microsoft.com-cognitiveservices-training-3.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-microsoft.com-cognitiveservices-training-3.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema, one that rejects unknown keys.
3. Base URL: `https://southcentralus.api.cognitive.microsoft.com/customvision/v3.0/training`.
4. Authentication: pass your key as `apiKey` to `OrchidClient`; it is sent in the `Training-Key` header, which the OpenAPI document marks as required.
5. Retries: `429`, `502`, `503` and `504` responses and network failures are retried twice by default, honouring `Retry-After`. A non-2xx response throws `ApiError` with the HTTP status and the parsed body.

```ts
import { createClient } from "@orchid/apisguru-apis-microsoft.com-cognitiveservices-training-3.0-openapi";

const client = createClient({ apiKey: process.env.TRAINING_KEY });
const domains = await client.getDomains();
```

## Operations (26 of 43 shown)

- `GetDomains` — `GET /domains`: Get a list of the available domains.
- `GetDomain` — `GET /domains/{domainId}`: Get information about a specific domain.
- `GetProjects` — `GET /projects`: Get your projects.
- `CreateProject` — `POST /projects`: Create a project.
- `GetProject` — `GET /projects/{projectId}`: Get a specific project.
- `DeleteProject` — `DELETE /projects/{projectId}`: Delete a specific project.
- `UpdateProject` — `PATCH /projects/{projectId}`: Update a specific project.
- `CreateImagesFromData` — `POST /projects/{projectId}/images`: Add the provided images to the set of training images.
- `DeleteImages` — `DELETE /projects/{projectId}/images`: Delete images from the set of training images.
- `CreateImagesFromFiles` — `POST /projects/{projectId}/images/files`: Add the provided batch of images to the set of training images.
- `GetImagesByIds` — `GET /projects/{projectId}/images/id`: Get images by id for a given project iteration.
- `CreateImagesFromPredictions` — `POST /projects/{projectId}/images/predictions`: Add the specified predicted images to the set of training images.
- `CreateImageRegions` — `POST /projects/{projectId}/images/regions`: Create a set of image regions.
- `DeleteImageRegions` — `DELETE /projects/{projectId}/images/regions`: Delete a set of image regions.
- `GetTaggedImages` — `GET /projects/{projectId}/images/tagged`: Get tagged images for a given project iteration.
- `GetTaggedImageCount` — `GET /projects/{projectId}/images/tagged/count`: Gets the number of images tagged with the provided {tagIds}.
- `CreateImageTags` — `POST /projects/{projectId}/images/tags`: Associate a set of images with a set of tags.
- `DeleteImageTags` — `DELETE /projects/{projectId}/images/tags`: Remove a set of tags from a set of images.
- `GetUntaggedImages` — `GET /projects/{projectId}/images/untagged`: Get untagged images for a given project iteration.
- `GetUntaggedImageCount` — `GET /projects/{projectId}/images/untagged/count`: Gets the number of untagged images.
- `CreateImagesFromUrls` — `POST /projects/{projectId}/images/urls`: Add the provided images urls to the set of training images.
- `GetImageRegionProposals` — `POST /projects/{projectId}/images/{imageId}/regionproposals`: Get region proposals for an image. Returns empty array if no proposals are found.
- `GetIterations` — `GET /projects/{projectId}/iterations`: Get iterations for the project.
- `GetIteration` — `GET /projects/{projectId}/iterations/{iterationId}`: Get a specific iteration.
- `DeleteIteration` — `DELETE /projects/{projectId}/iterations/{iterationId}`: Delete a specific iteration of a project.
- `TrainProject` — `POST /projects/{projectId}/train`: Queues project for training.

The other 17 operations, including `PublishIteration`, `ExportIteration` and `QuickTestImage`, are listed in `SDK_ENDPOINTS` in `src/client.ts`.

## Verify

Run `bun test` inside `packages/apisguru-apis-microsoft.com-cognitiveservices-training-3.0-openapi/`.
