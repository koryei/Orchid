---
name: apisguru-apis-googleapis-com-artifactregistry-v1-openapi
description: Call the Artifact Registry API API (version v1, 27 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-artifactregistry-v1-openapi. Use when a task mentions Artifact Registry API or operations such as artifactregistry.projects.locations.repositories.pythonPackages.get, artifactregistry.projects.locations.repositories.packages.versions.delete, artifactregistry.projects.locations.repositories.packages.tags.patch.
---

# Artifact Registry API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Artifact Registry API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-artifactregistry-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-artifactregistry-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://artifactregistry.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 27 shown)

- `artifactregistry.projects.locations.repositories.pythonPackages.get` — `GET /v1/{name}`: Gets a python package.
- `artifactregistry.projects.locations.repositories.packages.versions.delete` — `DELETE /v1/{name}`: Deletes a version and all of its content.
- `artifactregistry.projects.locations.repositories.packages.tags.patch` — `PATCH /v1/{name}`: Updates a tag.
- `artifactregistry.projects.locations.list` — `GET /v1/{name}/locations`: Lists information about the supported locations for this service.
- `artifactregistry.projects.locations.repositories.aptArtifacts.upload` — `POST /v1/{parent}/aptArtifacts:create`: Directly uploads an Apt artifact.
- `artifactregistry.projects.locations.repositories.aptArtifacts.import` — `POST /v1/{parent}/aptArtifacts:import`: Imports Apt artifacts.
- `artifactregistry.projects.locations.repositories.dockerImages.list` — `GET /v1/{parent}/dockerImages`: Lists docker images.
- `artifactregistry.projects.locations.repositories.files.list` — `GET /v1/{parent}/files`: Lists files.
- `artifactregistry.projects.locations.repositories.goModules.upload` — `POST /v1/{parent}/goModules:create`: Directly uploads a Go module.
- `artifactregistry.projects.locations.repositories.googetArtifacts.upload` — `POST /v1/{parent}/googetArtifacts:create`: Directly uploads a GooGet artifact.
- `artifactregistry.projects.locations.repositories.googetArtifacts.import` — `POST /v1/{parent}/googetArtifacts:import`: Imports GooGet artifacts.
- `artifactregistry.projects.locations.repositories.kfpArtifacts.upload` — `POST /v1/{parent}/kfpArtifacts:create`: Directly uploads a KFP artifact.
- `artifactregistry.projects.locations.repositories.mavenArtifacts.list` — `GET /v1/{parent}/mavenArtifacts`: Lists maven artifacts.
- `artifactregistry.projects.locations.repositories.npmPackages.list` — `GET /v1/{parent}/npmPackages`: Lists npm packages.
- `artifactregistry.projects.locations.repositories.packages.list` — `GET /v1/{parent}/packages`: Lists packages.
- `artifactregistry.projects.locations.repositories.pythonPackages.list` — `GET /v1/{parent}/pythonPackages`: Lists python packages.
- `artifactregistry.projects.locations.repositories.list` — `GET /v1/{parent}/repositories`: Lists repositories.
- `artifactregistry.projects.locations.repositories.create` — `POST /v1/{parent}/repositories`: Creates a repository.
- `artifactregistry.projects.locations.repositories.packages.tags.list` — `GET /v1/{parent}/tags`: Lists tags.
- `artifactregistry.projects.locations.repositories.packages.tags.create` — `POST /v1/{parent}/tags`: Creates a tag.
- `artifactregistry.projects.locations.repositories.packages.versions.list` — `GET /v1/{parent}/versions`: Lists versions.
- `artifactregistry.projects.locations.repositories.packages.versions.batchDelete` — `POST /v1/{parent}/versions:batchDelete`: Deletes multiple versions across a repository.
- `artifactregistry.projects.locations.repositories.yumArtifacts.upload` — `POST /v1/{parent}/yumArtifacts:create`: Directly uploads a Yum artifact.
- `artifactregistry.projects.locations.repositories.yumArtifacts.import` — `POST /v1/{parent}/yumArtifacts:import`: Imports Yum (RPM) artifacts.
- `artifactregistry.projects.locations.repositories.getIamPolicy` — `GET /v1/{resource}:getIamPolicy`: Gets the IAM policy for a given resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-artifactregistry-v1-openapi/`.
