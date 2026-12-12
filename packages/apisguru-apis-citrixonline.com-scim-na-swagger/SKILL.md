---
name: apisguru-apis-citrixonline-com-scim-na-swagger
description: Call the SCIM API (version N/A, 17 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-citrixonline.com-scim-na-swagger. Use when a task mentions SCIM or operations such as getGroups, createGroup, getGroup.
---

# SCIM

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SCIM API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-citrixonline.com-scim-na-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-citrixonline.com-scim-na-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.citrixonline.com/identity/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (17)

- `getGroups` — `GET /Groups`: Get Groups
- `createGroup` — `POST /Groups`: Create Group
- `getGroup` — `GET /Groups/{groupKey}`: Get Group
- `replaceGroup` — `PUT /Groups/{groupKey}`: Replace Group
- `deleteGroup` — `DELETE /Groups/{groupKey}`: Delete Group
- `updateGroup` — `PATCH /Groups/{groupKey}`: Update Group
- `getUserSchema` — `GET /Schemas/Users`: Get User Schema
- `getServiceProviderConfigs` — `GET /ServiceProviderConfigs`: Get Service Provider Configurations
- `getUsers` — `GET /Users`: Get Users
- `createUsers` — `POST /Users`: Create User
- `getMe` — `GET /Users/me`: Get Current User
- `replaceMe` — `PUT /Users/me`: Replace Current User
- `updateMe` — `PATCH /Users/me`: Update Current User
- `getUser` — `GET /Users/{userKey}`: Get User
- `replaceUser` — `PUT /Users/{userKey}`: Replace User
- `deleteUser` — `DELETE /Users/{userKey}`: Delete User
- `updateUser` — `PATCH /Users/{userKey}`: Update User

## Verify

Run `bun test` inside `packages/apisguru-apis-citrixonline.com-scim-na-swagger/`.
