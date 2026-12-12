---
name: apisguru-apis-swaggerhub-com-1-0-66-swagger
description: Call the SwaggerHub Registry API API (version 1.0.66, 87 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-swaggerhub.com-1.0.66-swagger. Use when a task mentions SwaggerHub Registry API or operations such as searchApis, getOwnerApis, getApiVersions.
---

# SwaggerHub Registry API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SwaggerHub Registry API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-swaggerhub.com-1.0.66-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-swaggerhub.com-1.0.66-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.swaggerhub.com`.
4. Authentication: API key (`TokenSecured`).

## Operations (25 of 87 shown)

- `searchApis` — `GET /apis`: Search APIs
- `getOwnerApis` — `GET /apis/{owner}`: Get a list of APIs of the specified owner
- `getApiVersions` — `GET /apis/{owner}/{api}`: Get a list of API versions
- `saveDefinition` — `POST /apis/{owner}/{api}`: Create or update an API
- `deleteApi` — `DELETE /apis/{owner}/{api}`: Delete an API
- `renameApi` — `POST /apis/{owner}/{api}/rename`: Rename an API
- `getApiDefaultVersion` — `GET /apis/{owner}/{api}/settings/default`: Get the default version of an API
- `setApiDefaultVersion` — `PUT /apis/{owner}/{api}/settings/default`: Set the default API version
- `getDefinition` — `GET /apis/{owner}/{api}/{version}`: Get the OpenAPI definition of the specified API version
- `deleteApiVersion` — `DELETE /apis/{owner}/{api}/{version}`: Delete an API version
- `cloneApi` — `POST /apis/{owner}/{api}/{version}/clone`: Create a new API version
- `getApiCommentsV2` — `GET /apis/{owner}/{api}/{version}/comments`: Get comments for the specified API version
- `addApiCommentV2` — `POST /apis/{owner}/{api}/{version}/comments`: Add a new comment
- `updateApiCommentsV2` — `POST /apis/{owner}/{api}/{version}/comments/batch`: Bulk update comments
- `deleteApiCommentV2` — `DELETE /apis/{owner}/{api}/{version}/comments/{comment}`: Delete a comment
- `updateApiCommentV2` — `PATCH /apis/{owner}/{api}/{version}/comments/{comment}`: Update a comment
- `addApiCommentReplyV2` — `POST /apis/{owner}/{api}/{version}/comments/{comment}/replies`: Reply to a comment
- `deleteApiCommentReplyV2` — `DELETE /apis/{owner}/{api}/{version}/comments/{comment}/replies/{reply}`: Delete a comment reply
- `updateApiCommentReplyV2` — `PATCH /apis/{owner}/{api}/{version}/comments/{comment}/replies/{reply}`: Update a comment reply
- `setApiCommentStatusV2` — `PUT /apis/{owner}/{api}/{version}/comments/{comment}/status/{status}`: Resolve or reopen a comment
- `forkApi` — `POST /apis/{owner}/{api}/{version}/fork`: Fork an API
- `getIntegrations` — `GET /apis/{owner}/{api}/{version}/integrations`: Get all integrations configured for the specified API version
- `createIntegration` — `POST /apis/{owner}/{api}/{version}/integrations`: Create an integration for the specified API and version
- `getIntegrationById` — `GET /apis/{owner}/{api}/{version}/integrations/{integrationId}`: Get integration settings
- `updateIntegration` — `PUT /apis/{owner}/{api}/{version}/integrations/{integrationId}`: Update integration settings

## Verify

Run `bun test` inside `packages/apisguru-apis-swaggerhub.com-1.0.66-swagger/`.
