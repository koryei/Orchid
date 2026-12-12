---
name: apisguru-apis-amazonaws-com-rbin-2021-06-15-openapi
description: Call the Amazon Recycle Bin API (version 2021-06-15, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-rbin-2021-06-15-openapi. Use when a task mentions Amazon Recycle Bin or operations such as CreateRule, GetRule, DeleteRule.
---

# Amazon Recycle Bin

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Recycle Bin API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-rbin-2021-06-15-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-rbin-2021-06-15-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://rbin.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (10)

- `CreateRule` — `POST /rules`: Creates a Recycle Bin retention rule.
- `GetRule` — `GET /rules/{identifier}`: Gets information about a Recycle Bin retention rule.
- `DeleteRule` — `DELETE /rules/{identifier}`: Deletes a Recycle Bin retention rule.
- `UpdateRule` — `PATCH /rules/{identifier}`: Updates an existing Recycle Bin retention rule.
- `ListRules` — `POST /list-rules`: Lists the Recycle Bin retention rules in the Region.
- `ListTagsForResource` — `GET /tags/{resourceArn}`: Lists the tags assigned to a retention rule.
- `TagResource` — `POST /tags/{resourceArn}`: Assigns tags to the specified retention rule.
- `LockRule` — `PATCH /rules/{identifier}/lock`: Locks a retention rule.
- `UnlockRule` — `PATCH /rules/{identifier}/unlock`: Unlocks a retention rule.
- `UntagResource` — `DELETE /tags/{resourceArn}#tagKeys`: Unassigns a tag from a retention rule.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-rbin-2021-06-15-openapi/`.
