---
name: apisguru-apis-opto22-com-groov-r4-2a-swagger
description: Call the groov View Public API API (version R4.2a, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-opto22.com-groov-r4.2a-swagger. Use when a task mentions groov View Public API or operations such as groovInfo, listDevices, listDeviceTags.
---

# groov View Public API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the groov View Public API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-opto22.com-groov-r4.2a-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-opto22.com-groov-r4.2a-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/api`.
4. Authentication: API key (`apikey`).

## Operations (10)

- `groovInfo` — `GET /info`: Get information about groov View.
- `listDevices` — `GET /v1/data-store/devices`: List devices available in the data store.
- `listDeviceTags` — `GET /v1/data-store/devices/{id}/tags`: List tags of the given device.
- `batchReadTags` — `POST /v1/data-store/read`: Read selected tags from the data store.
- `readTag` — `GET /v1/data-store/read/{id}`: Read the current value of a single tag.
- `listAllTags` — `GET /v1/data-store/tags`: List all data store tags defined in the project.
- `writeTag` — `POST /v1/data-store/write/{id}`: Writes a new value to the given tag.
- `downloadLogJson` — `GET /v1/logging/groovLogs.json`: Downloads the complete groov View log in JSON format.
- `downloadLogText` — `GET /v1/logging/groovLogs.txt`: Downloads the complete groov View log.
- `whoAmI` — `GET /whoami`: Get information about the user you are authenticated as.

## Verify

Run `bun test` inside `packages/apisguru-apis-opto22.com-groov-r4.2a-swagger/`.
