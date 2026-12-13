---
name: apisguru-apis-docker-com-hub-beta-openapi
description: Call the Docker Hub API (version beta, 28 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package @orchid/apisguru-apis-docker.com-hub-beta-openapi. Use when a task mentions Docker Hub, container image tags, repository images, personal access tokens, audit logs, SCIM users, or organization settings.
---

# Docker Hub API

<!-- orchid-docs: polished -->

This package wraps the Docker Hub REST API (`https://hub.docker.com/`). It ships a typed, dependency-free TypeScript client and an MCP server that turns every operation into a tool an AI assistant can call.

## When to use this

Reach for this package when a request is about Docker Hub data or account management. Typical trigger phrases:

- "List the tags of the `library/alpine` repository on Docker Hub."
- "Does tag `latest` exist in `library/alpine`?" (uses the HEAD check, which answers yes or no)
- "How many images does this repository have, and how many are active?"
- "Which tags point at this image digest?"
- "Delete the old inactive images in my namespace, first as a dry run."
- "Create a personal access token with `repo:read`, then disable it later."
- "Show the audit log events for my organization since last week."
- "List the audit actions I can filter by."
- "Read or update the restricted-images setting of my organization."
- "Provision a user through SCIM, or deactivate one."
- "Log in to Docker Hub and get a bearer token, including the two-factor step."

Do not use it for pulling or pushing images over the Docker registry protocol, or for rate-limit questions about pulls; it covers only the operations listed below.

## How to use it

1. **SDK.** The client lives in `packages/apisguru-apis-docker.com-hub-beta-openapi/src/client.ts`. Build one with `createClient()` or `new OrchidClient(options)`. `SDK_ENDPOINTS` lists every operation as `{ method, path, operationId }`.
2. **MCP.** The tools live in `src/mcp.ts`. `MCP_TOOLS` has one tool per operation, each with a strict Zod input schema and a handler wired to the SDK. `createMcpServer(client)` returns a server with `listTools()` and `callTool(name, input)`.
3. **Base URL.** `https://hub.docker.com/` by default; pass `baseUrl` to change it.
4. **Authentication.** The OpenAPI document declares no security scheme, but most endpoints expect a bearer token. Get one with `login` (`POST /v2/users/login`), then pass `headers: { Authorization: "Bearer <token>" }` to the client.
5. **Errors.** Non-2xx responses throw `ApiError` with `status` and the parsed `body`. MCP tool handlers return `{ isError: true }` with the status and message as text instead of throwing.

## Operations

28 operations in total:

- `GET /v2/access-tokens` (`listAccessTokens`, `list_access_tokens`) - Get a list of personal access tokens
- `POST /v2/access-tokens` (`createAccessToken`, `create_access_token`) - Create a personal access token
- `GET /v2/access-tokens/{uuid}` (`getAccessToken`, `get_access_token`) - Get a personal access token
- `DELETE /v2/access-tokens/{uuid}` (`deleteAccessToken`, `delete_access_token`) - Delete a personal access token
- `PATCH /v2/access-tokens/{uuid}` (`patchAccessToken`, `patch_access_token`) - Update a personal access token
- `GET /v2/auditlogs/{account}` (`getAuditLogs`, `get_audit_logs`) - Returns list of audit log events
- `GET /v2/auditlogs/{account}/actions` (`getAuditActions`, `get_audit_actions`) - Returns list of audit log actions
- `POST /v2/namespaces/{namespace}/delete-images` (`deleteImages`, `delete_images`) - Delete images
- `GET /v2/namespaces/{namespace}/repositories/{repository}/images` (`listRepositoryImages`, `list_repository_images`) - Get details of repository's images
- `GET /v2/namespaces/{namespace}/repositories/{repository}/images-summary` (`getRepositoryImagesSummary`, `get_repository_images_summary`) - Get summary of repository's images
- `GET /v2/namespaces/{namespace}/repositories/{repository}/images/{digest}/tags` (`listImageTags`, `list_image_tags`) - Get image's tags
- `GET /v2/namespaces/{namespace}/repositories/{repository}/tags` (`listRepositoryTags`, `list_repository_tags`) - List repository tags
- `HEAD /v2/namespaces/{namespace}/repositories/{repository}/tags` (`checkRepositoryTags`, `check_repository_tags`) - Check repository tags
- `GET /v2/namespaces/{namespace}/repositories/{repository}/tags/{tag}` (`getRepositoryTag`, `get_repository_tag`) - Read repository tag
- `HEAD /v2/namespaces/{namespace}/repositories/{repository}/tags/{tag}` (`checkRepositoryTag`, `check_repository_tag`) - Check repository tag
- `GET /v2/orgs/{name}/settings` (`getOrgSettings`, `get_org_settings`) - Get organization settings
- `PUT /v2/orgs/{name}/settings` (`updateOrgSettings`, `update_org_settings`) - Update organization settings
- `GET /v2/scim/2.0/ResourceTypes` (`listScimResourceTypes`, `list_scim_resource_types`) - List resource types
- `GET /v2/scim/2.0/ResourceTypes/{name}` (`getScimResourceType`, `get_scim_resource_type`) - Get a resource type
- `GET /v2/scim/2.0/Schemas` (`listScimSchemas`, `list_scim_schemas`) - List schemas
- `GET /v2/scim/2.0/Schemas/{id}` (`getScimSchema`, `get_scim_schema`) - Get a schema
- `GET /v2/scim/2.0/ServiceProviderConfig` (`getScimServiceProviderConfig`, `get_scim_service_provider_config`) - Get service provider config
- `GET /v2/scim/2.0/Users` (`listScimUsers`, `list_scim_users`) - List users
- `POST /v2/scim/2.0/Users` (`createScimUser`, `create_scim_user`) - Create user
- `GET /v2/scim/2.0/Users/{id}` (`getScimUser`, `get_scim_user`) - Get a user
- `PUT /v2/scim/2.0/Users/{id}` (`updateScimUser`, `update_scim_user`) - Update a user
- `POST /v2/users/2fa-login` (`login2fa`, `login_2fa`) - Second factor authentication
- `POST /v2/users/login` (`login`, `login`) - Create an authentication token

## Example

```ts
import { createClient } from "@orchid/apisguru-apis-docker.com-hub-beta-openapi";

const client = createClient();
const tags = await client.listRepositoryTags({ namespace: "library", repository: "alpine" });
console.log(tags.results?.map((tag) => tag.name));
```

## Verify

Run `bun test` inside `packages/apisguru-apis-docker.com-hub-beta-openapi/`. It runs the mock-HTTP tests for the SDK and the MCP tool handlers.
