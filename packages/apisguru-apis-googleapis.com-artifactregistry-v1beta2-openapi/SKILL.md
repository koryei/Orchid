---
name: apisguru-apis-googleapis-com-artifactregistry-v1beta2-openapi
description: Call the Artifact Registry API API (version v1beta2, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-artifactregistry-v1beta2-openapi. Use when a task mentions Artifact Registry API or operations such as artifactregistry.projects.locations.repositories.packages.versions.get, artifactregistry.projects.locations.repositories.packages.versions.delete, artifactregistry.projects.locations.repositories.packages.tags.patch.
---

# Artifact Registry API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Artifact Registry API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Concrete phrases that should trigger this package:

- "List the repositories in my Artifact Registry location" (`listRepositories`).
- "Create a Docker repository in Artifact Registry" (`createRepository`).
- "List the packages and versions in a repository" (`listPackages`, `listVersions`).
- "Show the files stored in a repository" (`listFiles`).
- "Get or delete version 1.0 of a package" (`getVersion`, `deleteVersion`).
- "Tag a version, or list the tags of a package" (`createTag`, `patchTag`, `listTags`).
- "Import Apt or Yum artifacts from a Cloud Storage bucket" (`importAptArtifacts`, `importYumArtifacts`).
- "Upload an Apt or Yum artifact" (`uploadAptArtifact`, `uploadYumArtifact`).
- "Which locations support Artifact Registry?" (`listLocations`).
- "Check IAM permissions on a repository" (`testIamPermissions`), "read the IAM policy" (`getIamPolicy`) or "grant a role on a repository" (`setIamPolicy`).

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-artifactregistry-v1beta2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-artifactregistry-v1beta2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://artifactregistry.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (18)

- `artifactregistry.projects.locations.repositories.packages.versions.get` — `GET /v1beta2/{name}`: Gets a version
- `artifactregistry.projects.locations.repositories.packages.versions.delete` — `DELETE /v1beta2/{name}`: Deletes a version and all of its content.
- `artifactregistry.projects.locations.repositories.packages.tags.patch` — `PATCH /v1beta2/{name}`: Updates a tag.
- `artifactregistry.projects.locations.list` — `GET /v1beta2/{name}/locations`: Lists information about the supported locations for this service.
- `artifactregistry.projects.locations.repositories.aptArtifacts.upload` — `POST /v1beta2/{parent}/aptArtifacts:create`: Directly uploads an Apt artifact.
- `artifactregistry.projects.locations.repositories.aptArtifacts.import` — `POST /v1beta2/{parent}/aptArtifacts:import`: Imports Apt artifacts.
- `artifactregistry.projects.locations.repositories.files.list` — `GET /v1beta2/{parent}/files`: Lists files.
- `artifactregistry.projects.locations.repositories.packages.list` — `GET /v1beta2/{parent}/packages`: Lists packages.
- `artifactregistry.projects.locations.repositories.list` — `GET /v1beta2/{parent}/repositories`: Lists repositories.
- `artifactregistry.projects.locations.repositories.create` — `POST /v1beta2/{parent}/repositories`: Creates a repository.
- `artifactregistry.projects.locations.repositories.packages.tags.list` — `GET /v1beta2/{parent}/tags`: Lists tags.
- `artifactregistry.projects.locations.repositories.packages.tags.create` — `POST /v1beta2/{parent}/tags`: Creates a tag.
- `artifactregistry.projects.locations.repositories.packages.versions.list` — `GET /v1beta2/{parent}/versions`: Lists versions.
- `artifactregistry.projects.locations.repositories.yumArtifacts.upload` — `POST /v1beta2/{parent}/yumArtifacts:create`: Directly uploads a Yum artifact.
- `artifactregistry.projects.locations.repositories.yumArtifacts.import` — `POST /v1beta2/{parent}/yumArtifacts:import`: Imports Yum (RPM) artifacts.
- `artifactregistry.projects.locations.repositories.getIamPolicy` — `GET /v1beta2/{resource}:getIamPolicy`: Gets the IAM policy for a given resource.
- `artifactregistry.projects.locations.repositories.setIamPolicy` — `POST /v1beta2/{resource}:setIamPolicy`: Updates the IAM policy for a given resource.
- `artifactregistry.projects.locations.repositories.testIamPermissions` — `POST /v1beta2/{resource}:testIamPermissions`: Tests if the caller has a list of permissions on a resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-artifactregistry-v1beta2-openapi/`.
