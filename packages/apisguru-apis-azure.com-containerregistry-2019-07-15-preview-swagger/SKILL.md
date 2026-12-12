---
name: apisguru-apis-azure-com-containerregistry-2019-07-15-previ-dd9c9
description: Call the Azure Container Registry API (version 2019-07-15-preview, 20 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-containerregistry-2019-07-15-preview-swagger. Use when a task mentions Azure Container Registry or operations such as GetAcrRepositories, GetAcrRepositoryAttributes, DeleteAcrRepository.
---

# Azure Container Registry

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure Container Registry API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-containerregistry-2019-07-15-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-containerregistry-2019-07-15-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local`.
4. Authentication: HTTP Basic (`registryauth`), API key (`registryoauth2`).

## Operations (20)

- `GetAcrRepositories` — `GET /acr/v1/_catalog`: List repositories
- `GetAcrRepositoryAttributes` — `GET /acr/v1/{name}`: Get repository attributes
- `DeleteAcrRepository` — `DELETE /acr/v1/{name}`: Delete the repository identified by name
- `UpdateAcrRepositoryAttributes` — `PATCH /acr/v1/{name}`: Update the attribute identified by name where reference is the name of the repository.
- `GetAcrManifests` — `GET /acr/v1/{name}/_manifests`: List manifests of a repository
- `GetAcrManifestAttributes` — `GET /acr/v1/{name}/_manifests/{reference}`: Get manifest attributes
- `UpdateAcrManifestAttributes` — `PATCH /acr/v1/{name}/_manifests/{reference}`: Update attributes of a manifest
- `GetAcrTags` — `GET /acr/v1/{name}/_tags`: List tags of a repository
- `GetAcrTagAttributes` — `GET /acr/v1/{name}/_tags/{reference}`: Get tag attributes by tag
- `DeleteAcrTag` — `DELETE /acr/v1/{name}/_tags/{reference}`: Delete tag
- `UpdateAcrTagAttributes` — `PATCH /acr/v1/{name}/_tags/{reference}`: Update tag attributes
- `GetAcrRefreshTokenFromExchange` — `POST /oauth2/exchange`: Exchange AAD tokens for an ACR refresh Token
- `GetAcrAccessTokenFromLogin` — `GET /oauth2/token`: Exchange Username, Password and Scope an ACR Access Token
- `GetAcrAccessToken` — `POST /oauth2/token`: Exchange ACR Refresh token for an ACR Access Token
- `GetDockerRegistryV2Support` — `GET /v2/`: Tells whether this Docker Registry instance supports Docker Registry HTTP API v2
- `GetRepositories` — `GET /v2/_catalog`: List repositories
- `GetManifest` — `GET /v2/{name}/manifests/{reference}`: Pulls the image manifest file associated with the specified name and reference.
- `CreateManifest` — `PUT /v2/{name}/manifests/{reference}`: Put the manifest identified by name and reference where reference can be a tag or digest.
- `DeleteManifest` — `DELETE /v2/{name}/manifests/{reference}`: Delete the manifest identified by name and reference.
- `GetTagList` — `GET /v2/{name}/tags/list`: Fetch the tags under the repository identified by name

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-containerregistry-2019-07-15-preview-swagger/`.
