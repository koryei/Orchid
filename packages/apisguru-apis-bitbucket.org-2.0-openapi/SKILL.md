---
name: apisguru-apis-bitbucket-org-2-0-openapi
description: Call the Bitbucket API API (version 2.0, 305 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-bitbucket.org-2.0-openapi. Use when a task mentions Bitbucket API or operations such as PUT /addon, DELETE /addon, GET /addon/linkers.
---

# Bitbucket API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Bitbucket API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-bitbucket.org-2.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-bitbucket.org-2.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.bitbucket.org/2.0`.
4. Authentication: API key (`apikey`), HTTP Basic (`basic`), OAuth 2.0 (`oauth2`).

## Operations (25 of 305 shown)

- `PUT /addon`: Update an installed app
- `DELETE /addon`: Delete an app
- `GET /addon/linkers`: List linkers for an app
- `GET /addon/linkers/{linker_key}`: Get a linker for an app
- `GET /addon/linkers/{linker_key}/values`: List linker values for a linker
- `PUT /addon/linkers/{linker_key}/values`: Update a linker value
- `POST /addon/linkers/{linker_key}/values`: Create a linker value
- `DELETE /addon/linkers/{linker_key}/values`: Delete all linker values
- `GET /addon/linkers/{linker_key}/values/{value_id}`: Get a linker value
- `DELETE /addon/linkers/{linker_key}/values/{value_id}`: Delete a linker value
- `GET /hook_events`: Get a webhook resource
- `GET /hook_events/{subject_type}`: List subscribable webhook types
- `GET /pullrequests/{selected_user}`: List pull requests for a user
- `GET /repositories`: List public repositories
- `GET /repositories/{workspace}`: List repositories in a workspace
- `GET /repositories/{workspace}/{repo_slug}`: Get a repository
- `PUT /repositories/{workspace}/{repo_slug}`: Update a repository
- `POST /repositories/{workspace}/{repo_slug}`: Create a repository
- `DELETE /repositories/{workspace}/{repo_slug}`: Delete a repository
- `GET /repositories/{workspace}/{repo_slug}/branch-restrictions`: List branch restrictions
- `POST /repositories/{workspace}/{repo_slug}/branch-restrictions`: Create a branch restriction rule
- `GET /repositories/{workspace}/{repo_slug}/branch-restrictions/{id}`: Get a branch restriction rule
- `PUT /repositories/{workspace}/{repo_slug}/branch-restrictions/{id}`: Update a branch restriction rule
- `DELETE /repositories/{workspace}/{repo_slug}/branch-restrictions/{id}`: Delete a branch restriction rule
- `GET /repositories/{workspace}/{repo_slug}/branching-model`: Get the branching model for a repository

## Verify

Run `bun test` inside `packages/apisguru-apis-bitbucket.org-2.0-openapi/`.
