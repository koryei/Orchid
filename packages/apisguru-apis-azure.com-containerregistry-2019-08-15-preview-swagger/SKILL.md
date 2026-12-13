---
name: apisguru-apis-azure-com-containerregistry-2019-08-15-previ-8c62b
description: Call the Azure Container Registry API (version 2019-08-15-preview, 26 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-containerregistry-2019-08-15-preview-swagger. Use when a task mentions Azure Container Registry or operations such as Repository_GetList, Repository_GetAttributes, Repository_Delete.
---

# Azure Container Registry

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure Container Registry API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Typical requests that should trigger this package:

- "List the repositories in my Azure container registry." → `repository_get_list` (`GET /acr/v1/_catalog`)
- "Show the tags of the repository `prod/bash`." → `tag_get_list` (`GET /acr/v1/{name}/_tags`)
- "What manifests does this repository have, and what are their attributes?" → `manifests_get_list`, `manifests_get_attributes`
- "Turn off write access on the tag `latest`." → `tag_update_attributes` (`PATCH /acr/v1/{name}/_tags/{reference}`)
- "Delete the tag `v1` / delete the repository `prod/bash`." → `tag_delete`, `repository_delete`
- "Exchange my AAD token for an ACR refresh token, then get an access token." → `refresh_tokens_get_from_exchange` (`POST /oauth2/exchange`), then `access_tokens_get` (`POST /oauth2/token`)
- "Get an access token from a username, password and scope." → `access_tokens_get_from_login` (`GET /oauth2/token`)
- "Does this registry speak Docker Registry HTTP API v2?" → `v2_support_check` (`GET /v2/`)
- "Download, check or delete the blob with digest `sha256:…`." → `blob_get`, `blob_check`, `blob_delete`
- "Mount a blob from another repository." → `blob_mount` (`POST /v2/{name}/blobs/uploads/`)
- "Get, create or delete a manifest." → `manifests_get`, `manifests_create`, `manifests_delete`
- "Resume or finish a blob upload." → `blob_get_status`, `blob_upload`, `blob_end_upload`, `blob_cancel_upload`

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-containerregistry-2019-08-15-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id); `OrchidClient` (or `createClient()`) has one method per operation.
2. MCP: the tools live in `packages/apisguru-apis-azure.com-containerregistry-2019-08-15-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema; `createMcpServer(client)` wraps them for an MCP host.
3. Base URL: `https://azure.local` by default. Pass your registry login URL (for example `https://myregistry.azurecr.io`) as `baseUrl`.
4. Authentication: HTTP Basic (`registryauth`) via `username`/`password`, or a bearer token via `bearerToken`.

```ts
import { createClient } from "apisguru-apis-azure.com-containerregistry-2019-08-15-preview-swagger";

const client = createClient({ baseUrl: "https://myregistry.azurecr.io", username: "user", password: "password" });
const catalog = await client.getCatalog();
```

## Operations (26)

- `Repository_GetList` — `GET /acr/v1/_catalog`: List repositories
- `Repository_GetAttributes` — `GET /acr/v1/{name}`: Get repository attributes
- `Repository_Delete` — `DELETE /acr/v1/{name}`: Delete the repository identified by name
- `Repository_UpdateAttributes` — `PATCH /acr/v1/{name}`: Update the attributes of a repository
- `Manifests_GetList` — `GET /acr/v1/{name}/_manifests`: List manifests of a repository
- `Manifests_GetAttributes` — `GET /acr/v1/{name}/_manifests/{reference}`: Get manifest attributes
- `Manifests_UpdateAttributes` — `PATCH /acr/v1/{name}/_manifests/{reference}`: Update attributes of a manifest
- `Tag_GetList` — `GET /acr/v1/{name}/_tags`: List tags of a repository
- `Tag_GetAttributes` — `GET /acr/v1/{name}/_tags/{reference}`: Get tag attributes by tag
- `Tag_Delete` — `DELETE /acr/v1/{name}/_tags/{reference}`: Delete tag
- `Tag_UpdateAttributes` — `PATCH /acr/v1/{name}/_tags/{reference}`: Update tag attributes
- `RefreshTokens_GetFromExchange` — `POST /oauth2/exchange`: Exchange AAD tokens for an ACR refresh token
- `AccessTokens_GetFromLogin` — `GET /oauth2/token`: Exchange username, password and scope for an ACR access token
- `AccessTokens_Get` — `POST /oauth2/token`: Exchange an ACR refresh token for an ACR access token
- `V2Support_Check` — `GET /v2/`: Check whether the registry supports Docker Registry HTTP API v2
- `Blob_Mount` — `POST /v2/{name}/blobs/uploads/`: Mount a blob identified by the mount parameter from another repository
- `Blob_Get` — `GET /v2/{name}/blobs/{digest}`: Retrieve the blob identified by digest
- `Blob_Delete` — `DELETE /v2/{name}/blobs/{digest}`: Remove an already uploaded blob
- `Blob_Check` — `HEAD /v2/{name}/blobs/{digest}`: Same as GET, except only the headers are returned
- `Manifests_Get` — `GET /v2/{name}/manifests/{reference}`: Get a manifest by tag or digest
- `Manifests_Create` — `PUT /v2/{name}/manifests/{reference}`: Create or update a manifest by tag or digest
- `Manifests_Delete` — `DELETE /v2/{name}/manifests/{reference}`: Delete a manifest by tag or digest
- `Blob_GetStatus` — `GET /{nextBlobUuidLink}`: Retrieve the status of a resumable upload
- `Blob_EndUpload` — `PUT /{nextBlobUuidLink}`: Complete an upload, with an optional final chunk
- `Blob_CancelUpload` — `DELETE /{nextBlobUuidLink}`: Cancel an outstanding upload and release its resources
- `Blob_Upload` — `PATCH /{nextBlobUuidLink}`: Upload a chunk of data without completing the upload

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-containerregistry-2019-08-15-preview-swagger/`.
