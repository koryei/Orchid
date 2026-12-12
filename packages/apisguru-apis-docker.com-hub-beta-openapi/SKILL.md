---
name: apisguru-apis-docker-com-hub-beta-openapi
description: Call the Docker HUB API API (version beta, 28 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-docker.com-hub-beta-openapi. Use when a task mentions Docker HUB API or operations such as GET /v2/access-tokens, POST /v2/access-tokens, GET /v2/access-tokens/{uuid}.
---

# Docker HUB API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Docker HUB API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-docker.com-hub-beta-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-docker.com-hub-beta-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://hub.docker.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 28 shown)

- `GET /v2/access-tokens`: Get a list of personal access tokens
- `POST /v2/access-tokens`: Create a personal access token
- `GET /v2/access-tokens/{uuid}`: Get a personal access token
- `DELETE /v2/access-tokens/{uuid}`: Delete a personal access token
- `PATCH /v2/access-tokens/{uuid}`: Update a personal access token
- `AuditLogsGetAuditLogs` — `GET /v2/auditlogs/{account}`: Returns list of audit log events.
- `AuditLogsGetAuditActions` — `GET /v2/auditlogs/{account}/actions`: Returns list of audit log actions.
- `PostNamespacesDeleteImages` — `POST /v2/namespaces/{namespace}/delete-images`: Delete images
- `GetNamespacesRepositoriesImages` — `GET /v2/namespaces/{namespace}/repositories/{repository}/images`: Get details of repository's images
- `GetNamespacesRepositoriesImagesSummary` — `GET /v2/namespaces/{namespace}/repositories/{repository}/images-summary`: Get summary of repository's images
- `GetNamespacesRepositoriesImagesTags` — `GET /v2/namespaces/{namespace}/repositories/{repository}/images/{digest}/tags`: Get image's tags
- `GET /v2/namespaces/{namespace}/repositories/{repository}/tags`: List repository tags
- `HEAD /v2/namespaces/{namespace}/repositories/{repository}/tags`: Check repository tags
- `GET /v2/namespaces/{namespace}/repositories/{repository}/tags/{tag}`: Read repository tag
- `HEAD /v2/namespaces/{namespace}/repositories/{repository}/tags/{tag}`: Check repository tag
- `GET /v2/orgs/{name}/settings`: Get organization settings
- `PUT /v2/orgs/{name}/settings`: Update organization settings
- `GET /v2/scim/2.0/ResourceTypes`: List resource types
- `GET /v2/scim/2.0/ResourceTypes/{name}`: Get a resource type
- `GET /v2/scim/2.0/Schemas`: List schemas
- `GET /v2/scim/2.0/Schemas/{id}`: Get a schema
- `GET /v2/scim/2.0/ServiceProviderConfig`: Get service provider config
- `GET /v2/scim/2.0/Users`: List users
- `POST /v2/scim/2.0/Users`: Create user
- `GET /v2/scim/2.0/Users/{id}`: Get a user

## Verify

Run `bun test` inside `packages/apisguru-apis-docker.com-hub-beta-openapi/`.
