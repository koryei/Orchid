---
name: apisguru-apis-orbit-love-v1-openapi
description: Call the Orbit API API (version v1, 33 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-orbit.love-v1-openapi. Use when a task mentions Orbit API or operations such as GET /user, GET /workspaces, GET /workspaces/{workspaceslug}.
---

# Orbit API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Orbit API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-orbit.love-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-orbit.love-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://app.orbit.love/api/v1`.
4. Authentication: API key (`apikey`), HTTP Bearer (`bearer`).

## Operations (25 of 33 shown)

- `GET /user`: Get info about the current user
- `GET /workspaces`: Get all workspaces for the current user
- `GET /workspaces/{workspace_slug}`: Get a workspace
- `GET /{workspace_slug}/activities`: List activities for a workspace
- `POST /{workspace_slug}/activities`: Create a Custom or a Content activity for a new or existing member
- `GET /{workspace_slug}/activities/{id}`: Get an activity in the workspace
- `GET /{workspace_slug}/activity_types`: List all activity types for a workspace
- `GET /{workspace_slug}/members`: List members in a workspace
- `POST /{workspace_slug}/members`: Create or update a member
- `GET /{workspace_slug}/members/find`: Find a member by an identity
- `GET /{workspace_slug}/members/{member_slug}`: Get a member
- `PUT /{workspace_slug}/members/{member_slug}`: Update a member
- `DELETE /{workspace_slug}/members/{member_slug}`: Delete a member
- `GET /{workspace_slug}/members/{member_slug}/activities`: List activities for a member
- `POST /{workspace_slug}/members/{member_slug}/activities`: Create a Custom or a Content activity for a member
- `PUT /{workspace_slug}/members/{member_slug}/activities/{id}`: Update a custom activity for a member
- `DELETE /{workspace_slug}/members/{member_slug}/activities/{id}`: Delete a post activity
- `POST /{workspace_slug}/members/{member_slug}/identities`: Add identity to a member
- `DELETE /{workspace_slug}/members/{member_slug}/identities`: Remove identity from a member
- `GET /{workspace_slug}/members/{member_slug}/notes`: Get the member's notes
- `POST /{workspace_slug}/members/{member_slug}/notes`: Create a note
- `PUT /{workspace_slug}/members/{member_slug}/notes/{id}`: Update a note
- `GET /{workspace_slug}/organizations`: List organizations in a workspace
- `GET /{workspace_slug}/organizations/{organization_id}`: Get an organization
- `PUT /{workspace_slug}/organizations/{organization_id}`: Update an organization

## Verify

Run `bun test` inside `packages/apisguru-apis-orbit.love-v1-openapi/`.
