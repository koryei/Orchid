---
name: apisguru-apis-vtex-local-license-manager-api-1-0-openapi
description: Call the License Manager API API (version 1.0, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vtex.local-license-manager-api-1.0-openapi. Use when a task mentions License Manager API or operations such as GetListUsers, GetListRoles, CreateUser.
---

# License Manager API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the License Manager API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vtex.local-license-manager-api-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vtex.local-license-manager-api-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://vtex.local`.
4. Authentication: API key (`appKey`), API key (`appToken`).

## Operations (12)

- `GetListUsers` — `GET /api/license-manager/site/pvt/logins/list/paged`: Get List of Users
- `GetListRoles` — `GET /api/license-manager/site/pvt/roles/list/paged`: Get List of Roles
- `CreateUser` — `POST /api/license-manager/users`: Create User
- `GetUser` — `GET /api/license-manager/users/{userId}`: Get User
- `GetRolesbyUser` — `GET /api/license-manager/users/{userId}/roles`: Get Roles by User/appKey
- `PutRolesinUser` — `PUT /api/license-manager/users/{userId}/roles`: Put Roles in User/appKey
- `RemoveRolefromUser` — `DELETE /api/license-manager/users/{userId}/roles/{roleId}`: Remove Role from User/appKey
- `GetAccount` — `GET /api/vlm/account`: Get information about account
- `GetByAccount` — `GET /api/vlm/account/stores`: Get Stores
- `Getappkeysfromaccount` — `GET /api/vlm/appkeys`: Get appKeys from account
- `Createnewappkey` — `POST /api/vlm/appkeys`: Create new appkey
- `Updateappkey` — `PUT /api/vlm/appkeys/{id}`: Update appkey

## Verify

Run `bun test` inside `packages/apisguru-apis-vtex.local-license-manager-api-1.0-openapi/`.
