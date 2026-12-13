---
name: apisguru-apis-amazonaws-com-medical-imaging-2023-07-19-openapi
description: Call the AWS Health Imaging API (version 2023-07-19, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-medical-imaging-2023-07-19-openapi. Use when a task mentions AWS Health Imaging or operations such as CopyImageSet, ListDatastores, CreateDatastore.
---

# AWS Health Imaging

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Health Imaging API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-medical-imaging-2023-07-19-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-medical-imaging-2023-07-19-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://medical-imaging.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (18)

- `CopyImageSet` — `POST /datastore/{datastoreId}/imageSet/{sourceImageSetId}/copyImageSet`: Copy an image set.
- `ListDatastores` — `GET /datastore`: List data stores created by this AWS account.
- `CreateDatastore` — `POST /datastore`: Create a data store.
- `GetDatastore` — `GET /datastore/{datastoreId}`: Get data store properties.
- `DeleteDatastore` — `DELETE /datastore/{datastoreId}`: Delete a data store.
- `DeleteImageSet` — `POST /datastore/{datastoreId}/imageSet/{imageSetId}/deleteImageSet`: Delete an image set.
- `GetDICOMImportJob` — `GET /getDICOMImportJob/datastore/{datastoreId}/job/{jobId}`: Get the import job properties to learn more about the job or job progress.
- `GetImageFrame` — `POST /datastore/{datastoreId}/imageSet/{imageSetId}/getImageFrame`: Get an image frame (pixel data) for an image set.
- `GetImageSet` — `POST /datastore/{datastoreId}/imageSet/{imageSetId}/getImageSet`: Get image set properties.
- `GetImageSetMetadata` — `POST /datastore/{datastoreId}/imageSet/{imageSetId}/getImageSetMetadata`: Get metadata attributes for an image set.
- `ListDICOMImportJobs` — `GET /listDICOMImportJobs/datastore/{datastoreId}`: List import jobs created by this AWS account for a specific data store.
- `ListImageSetVersions` — `POST /datastore/{datastoreId}/imageSet/{imageSetId}/listImageSetVersions`: List image set versions.
- `ListTagsForResource` — `GET /tags/{resourceArn}`: Lists all tags associated with a medical imaging resource.
- `TagResource` — `POST /tags/{resourceArn}`: Adds a user-specifed key and value tag to a medical imaging resource.
- `SearchImageSets` — `POST /datastore/{datastoreId}/searchImageSets`: Search image sets based on defined input attributes.
- `StartDICOMImportJob` — `POST /startDICOMImportJob/datastore/{datastoreId}`: Start importing bulk data into an ACTIVE data store.
- `UntagResource` — `DELETE /tags/{resourceArn}#tagKeys`: Removes tags from a medical imaging resource.
- `UpdateImageSetMetadata` — `POST /datastore/{datastoreId}/imageSet/{imageSetId}/updateImageSetMetadata#latestVersion`: Update image set metadata attributes.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-medical-imaging-2023-07-19-openapi/`.
