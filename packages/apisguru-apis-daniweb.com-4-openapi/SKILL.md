---
name: apisguru-apis-daniweb-com-4-openapi
description: Call the DaniWeb Connect API (version 4, 67 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package @orchid/apisguru-apis-daniweb.com-4-openapi. Use when a task mentions DaniWeb Connect, or needs conversations, groups, users, metadata, CV positions or webhooks from it.
---

# DaniWeb Connect API

<!-- orchid-docs: polished -->

## When to use this

Use this package when a task needs to talk to DaniWeb Connect and you want a
typed client or ready-made MCP tools instead of hand-written HTTP calls. It
covers 67 operations across apps, audiences, conversations, groups, messages,
users, positions, markdown and webhooks.

Concrete triggers, drawn from the API's real operations:

- "Show my DaniWeb profile" or "who is the current user?" → `users_me` (`getUsersMe`, `GET /users/~`).
- "Update my headline" or "change my matching goals" → `users_me_update` (`patchUsersMe`, `PATCH /users/~`).
- "List my conversations that I have not replied to" → `conversations_statuses` (`getConversationsStatuses`, `GET /conversations/statuses`).
- "Send a message in conversation 42" → `conversations_messages_create` (`postConversationsMessages`, `POST /conversations/{ID}/messages`).
- "Archive this conversation" → `conversations_statuses_update` (`patchConversationsIdStatuses`, `PATCH /conversations/{ID}/statuses`).
- "Poll for new messages in a conversation" → `conversations_messages_list` (`getConversationsMessages`, `GET /conversations/{ID}/messages`).
- "Create a private group" → `groups_create` (`postGroups`, `POST /groups`).
- "Who is in group 7?" → `groups_memberships_list` (`getGroupsMemberships`, `GET /groups/{ID}/memberships`).
- "Post to a group" → `groups_messages_post` (`postGroupsIdMessages`, `POST /groups/{ID}/messages`).
- "Leave a group" → `groups_memberships_leave` (`deleteGroupsMemberships`, `DELETE /groups/{ID}/memberships`).
- "Find users near these coordinates" → `users_nearby` (`getUsersNearby`, `GET /users/nearby`).
- "Search users by profile and CV fields" → `users_searches` (`postUsersSearches`, `POST /users/searches`).
- "Can I meet this user, and what does it cost?" → `users_synergies_list` (`getUsersSynergies`, `GET /users/{ID}/synergies`).
- "Mute this match" → `users_synergies_update` (`patchUsersSynergies`, `PATCH /users/{ID}/synergies`).
- "Add a position to my CV" → `positions_create` (`postPositions`, `POST /positions`).
- "Tag this user with metadata" → `users_metadata_create` (`postUsersMetadata`, `POST /users/{ID}/metadata`).
- "Find users whose metadata matches these keys" → `users_metadata_filters` (`postUsersMetadataFilters`, `POST /users/metadata/filters`).
- "Register a webhook for new group messages" → `webhooks_create` (`postWebhooks`, `POST /webhooks`).
- "Render some markdown" → `markdown_parse` (`postMarkdown`, `POST /markdown`).
- "What industries does the platform support?" → `industries_list` (`getIndustries`, `GET /industries`).

Do not use this package for unrelated web APIs, and do not use it to guess
data: it only ever calls DaniWeb Connect.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-daniweb.com-4-openapi/src/client.ts`. Call `createClient({ token })` to get a `DaniWebClient`. `SDK_ENDPOINTS` lists every operation as method, path and operation id; `ENDPOINTS` has the same entries keyed by short name.
2. MCP: the tools live in `packages/apisguru-apis-daniweb.com-4-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict Zod input schema; `callTool(client, name, args)` runs one.
3. Path parameters are named `ID` in every tool schema and in `RequestOptions.pathParams`. A number, or a list of numbers, is accepted; a list is sent comma-separated.
4. Base URL: `https://www.daniweb.com/connect/api/v4` (`DEFAULT_BASE_URL`).
5. Authentication: OAuth 2.0, authorization code or implicit flow. Pass the access token as `token` (a string or a function that returns one). Scopes: `basic`, `conversations_read`, `conversations_write`, `groups_read`, `groups_write`, `profile_read`, `profile_write`.
6. Write operations take multipart form fields (`FormFields`), not JSON bodies. Field names are the API's own, such as `text_raw` or `archived_status`.

```ts
import { createClient, callTool } from "@orchid/apisguru-apis-daniweb.com-4-openapi";

const client = createClient({ token: process.env.DANIWEB_TOKEN });
const me = await client.getUsersMe();
const groups = await callTool(client, "groups_list", { limit: 5 });
```

## Operations

All 67 operations are implemented in both the SDK and the MCP server. The
full list, grouped by resource with the SDK method for each, is in
[`README.md`](README.md).

## Errors and limits

- `ApiError` is thrown for non-2xx responses and carries `status` and `body`.
- Timeout is 15 seconds per request by default; 429, 502, 503, 504 and network
  errors are retried twice by default.
- Long-polling reads (`timeout` query parameter) intentionally wait on the
  server; give them a longer `timeoutMs` than the default.

## Verify

Run `bun test` inside `packages/apisguru-apis-daniweb.com-4-openapi/`.
