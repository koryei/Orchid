---
name: apisguru-apis-stream-io-api-com-v80-2-0-openapi
description: Call the Stream Chat API API (version v80.2.0, 116 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-stream-io-api.com-v80.2.0-openapi. Use when a task mentions Stream Chat API or operations such as GetApp, UpdateApp, ListBlockLists.
---

# Stream Chat API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Stream Chat API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-stream-io-api.com-v80.2.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-stream-io-api.com-v80.2.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://chat.stream-io-api.com`.
4. Authentication: API key (`JWT`), API key (`apikey`), API key (`stream-auth-type`).

## Operations (25 of 116 shown)

- `GetApp` — `GET /app`: Get App Settings
- `UpdateApp` — `PATCH /app`: Update App Settings
- `ListBlockLists` — `GET /blocklists`: List block lists
- `CreateBlockList` — `POST /blocklists`: Create block list
- `GetBlockList` — `GET /blocklists/{name}`: Get block list
- `UpdateBlockList` — `PUT /blocklists/{name}`: Update block list
- `DeleteBlockList` — `DELETE /blocklists/{name}`: Delete block list
- `GetCallToken1` — `POST /calls/`: Get Call Token ()
- `GetCallTokencallid0` — `POST /calls/{call_id}`: Get Call Token (callid)
- `QueryCampaigns` — `GET /campaigns`: Query campaigns
- `CreateCampaign` — `POST /campaigns`: Create campaign
- `UpdateCampaign` — `PUT /campaigns/{id}`: Update campaign
- `DeleteCampaign` — `DELETE /campaigns/{id}`: Delete campaign
- `ResumeCampaign` — `PATCH /campaigns/{id}/resume`: Resume campaign
- `ScheduleCampaign` — `PATCH /campaigns/{id}/schedule`: Schedule campaign
- `StopCampaign` — `PATCH /campaigns/{id}/stop`: Stop campaign
- `TestCampaign` — `POST /campaigns/{id}/test`: Test campaign
- `QueryChannels` — `POST /channels`: Query channels
- `DeleteChannels` — `POST /channels/delete`: Deletes channels asynchronously
- `MarkChannelsRead` — `POST /channels/read`: Mark channels as read
- `GetOrCreateChanneltype1` — `POST /channels/{type}/query`: Get or create channel (type)
- `UpdateChannel` — `POST /channels/{type}/{id}`: Update channel
- `DeleteChannel` — `DELETE /channels/{type}/{id}`: Delete channel
- `UpdateChannelPartial` — `PATCH /channels/{type}/{id}`: Partially update channel
- `CreateCall` — `POST /channels/{type}/{id}/call`: Create a call

## Verify

Run `bun test` inside `packages/apisguru-apis-stream-io-api.com-v80.2.0-openapi/`.
