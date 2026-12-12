---
name: apisguru-apis-googleapis-com-streetviewpublish-v1-openapi
description: Call the Street View Publish API API (version v1, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-streetviewpublish-v1-openapi. Use when a task mentions Street View Publish API or operations such as streetviewpublish.photo.create, streetviewpublish.photo.update, streetviewpublish.photo.get.
---

# Street View Publish API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Street View Publish API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-streetviewpublish-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-streetviewpublish-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://streetviewpublish.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (14)

- `streetviewpublish.photo.create` — `POST /v1/photo`: After the client finishes uploading the photo with the returned UploadRef, CreatePhoto publishes…
- `streetviewpublish.photo.update` — `PUT /v1/photo/{id}`: Updates the metadata of a Photo, such as pose, place association, connections, etc.
- `streetviewpublish.photo.get` — `GET /v1/photo/{photoId}`: Gets the metadata of the specified Photo.
- `streetviewpublish.photo.delete` — `DELETE /v1/photo/{photoId}`: Deletes a Photo and its metadata.
- `streetviewpublish.photo.startUpload` — `POST /v1/photo:startUpload`: Creates an upload session to start uploading photo bytes.
- `streetviewpublish.photoSequence.create` — `POST /v1/photoSequence`: After the client finishes uploading the PhotoSequence with the returned UploadRef…
- `streetviewpublish.photoSequence.get` — `GET /v1/photoSequence/{sequenceId}`: Gets the metadata of the specified PhotoSequence via the Operation interface.
- `streetviewpublish.photoSequence.delete` — `DELETE /v1/photoSequence/{sequenceId}`: Deletes a PhotoSequence and its metadata.
- `streetviewpublish.photoSequence.startUpload` — `POST /v1/photoSequence:startUpload`: Creates an upload session to start uploading photo sequence data.
- `streetviewpublish.photoSequences.list` — `GET /v1/photoSequences`: Lists all the PhotoSequences that belong to the user, in descending CreatePhotoSequence timestamp…
- `streetviewpublish.photos.list` — `GET /v1/photos`: Lists all the Photos that belong to the user.
- `streetviewpublish.photos.batchDelete` — `POST /v1/photos:batchDelete`: Deletes a list of Photos and their metadata.
- `streetviewpublish.photos.batchGet` — `GET /v1/photos:batchGet`: Gets the metadata of the specified Photo batch.
- `streetviewpublish.photos.batchUpdate` — `POST /v1/photos:batchUpdate`: Updates the metadata of Photos, such as pose, place association, connections, etc.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-streetviewpublish-v1-openapi/`.
