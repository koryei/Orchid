---
name: apisguru-apis-trashnothing-com-1-3-openapi
description: Call the trash nothing API (version 1.3, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-trashnothing.com-1.3-openapi. Use when a task mentions trash nothing or operations such as searchgroups, getgroupsbyids, getgroup.
---

# trash nothing

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the trash nothing API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-trashnothing.com-1.3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-trashnothing.com-1.3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://trashnothing.com/api/v1.3`.
4. Authentication: API key (`apikey`).

## Operations (12)

- `searchgroups` — `GET /groups`: Search groups
- `getgroupsbyids` — `GET /groups/multiple`: Retrieve multiple groups
- `getgroup` — `GET /groups/{group_id}`: Retrieve a group
- `getposts` — `GET /posts`: List posts
- `getallposts` — `GET /posts/all`: List all posts
- `getallpostschanges` — `GET /posts/all/changes`: List all post changes
- `getpostsbyids` — `GET /posts/multiple`: Retrieve multiple posts
- `searchposts` — `GET /posts/search`: Search posts
- `getpost` — `GET /posts/{post_id}`: Retrieve a post
- `getpostandrelateddata` — `GET /posts/{post_id}/display`: Retrieve post display data
- `getuserposts` — `GET /users/{user_id}/posts`: List posts by a user
- `searchuserposts` — `GET /users/{user_id}/posts/search`: Search posts by a user

## Verify

Run `bun test` inside `packages/apisguru-apis-trashnothing.com-1.3-openapi/`.
