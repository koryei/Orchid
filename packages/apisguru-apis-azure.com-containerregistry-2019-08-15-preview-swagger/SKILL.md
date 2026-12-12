---
name: apisguru-apis-azure-com-containerregistry-2019-08-15-previ-8c62b
description: Call the Azure Container Registry API (version 2019-08-15-preview, 26 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-containerregistry-2019-08-15-preview-swagger. Use when a task mentions Azure Container Registry or operations such as RepositoryGetList, RepositoryGetAttributes, RepositoryDelete.
---

# Azure Container Registry

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure Container Registry API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-containerregistry-2019-08-15-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-containerregistry-2019-08-15-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local`.
4. Authentication: HTTP Basic (`registryauth`), API key (`registryoauth2`).

## Operations (25 of 26 shown)

- `RepositoryGetList` — `GET /acr/v1/_catalog`: List repositories
- `RepositoryGetAttributes` — `GET /acr/v1/{name}`: Get repository attributes
- `RepositoryDelete` — `DELETE /acr/v1/{name}`: Delete the repository identified by name
- `RepositoryUpdateAttributes` — `PATCH /acr/v1/{name}`: Update the attribute identified by name where reference is the name of the repository.
- `ManifestsGetList` — `GET /acr/v1/{name}/_manifests`: List manifests of a repository
- `ManifestsGetAttributes` — `GET /acr/v1/{name}/_manifests/{reference}`: Get manifest attributes
- `ManifestsUpdateAttributes` — `PATCH /acr/v1/{name}/_manifests/{reference}`: Update attributes of a manifest
- `TagGetList` — `GET /acr/v1/{name}/_tags`: List tags of a repository
- `TagGetAttributes` — `GET /acr/v1/{name}/_tags/{reference}`: Get tag attributes by tag
- `TagDelete` — `DELETE /acr/v1/{name}/_tags/{reference}`: Delete tag
- `TagUpdateAttributes` — `PATCH /acr/v1/{name}/_tags/{reference}`: Update tag attributes
- `RefreshTokensGetFromExchange` — `POST /oauth2/exchange`: Exchange AAD tokens for an ACR refresh Token
- `AccessTokensGetFromLogin` — `GET /oauth2/token`: Exchange Username, Password and Scope an ACR Access Token
- `AccessTokensGet` — `POST /oauth2/token`: Exchange ACR Refresh token for an ACR Access Token
- `V2SupportCheck` — `GET /v2/`: Tells whether this Docker Registry instance supports Docker Registry HTTP API v2
- `BlobMount` — `POST /v2/{name}/blobs/uploads/`: Mount a blob identified by the mount parameter from another repository.
- `BlobGet` — `GET /v2/{name}/blobs/{digest}`: Retrieve the blob from the registry identified by digest.
- `BlobDelete` — `DELETE /v2/{name}/blobs/{digest}`: Removes an already uploaded blob.
- `BlobCheck` — `HEAD /v2/{name}/blobs/{digest}`: Same as GET, except only the headers are returned.
- `ManifestsGet` — `GET /v2/{name}/manifests/{reference}`: Get the manifest identified by name and reference where reference can be a tag or digest.
- `ManifestsCreate` — `PUT /v2/{name}/manifests/{reference}`: Put the manifest identified by name and reference where reference can be a tag or digest.
- `ManifestsDelete` — `DELETE /v2/{name}/manifests/{reference}`: Delete the manifest identified by name and reference.
- `BlobGetStatus` — `GET /{nextBlobUuidLink}`: Retrieve status of upload identified by uuid.
- `BlobEndUpload` — `PUT /{nextBlobUuidLink}`: Complete the upload, providing all the data in the body, if necessary.
- `BlobCancelUpload` — `DELETE /{nextBlobUuidLink}`: Cancel outstanding upload processes, releasing associated resources.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-containerregistry-2019-08-15-preview-swagger/`.
