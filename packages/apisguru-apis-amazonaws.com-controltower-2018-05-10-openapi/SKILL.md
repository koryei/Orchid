---
name: apisguru-apis-amazonaws-com-controltower-2018-05-10-openapi
description: Call the AWS Control Tower API (version 2018-05-10, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-controltower-2018-05-10-openapi. Use when a task mentions AWS Control Tower or operations such as DisableControl, EnableControl, GetControlOperation.
---

# AWS Control Tower

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Control Tower API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-controltower-2018-05-10-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-controltower-2018-05-10-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://controltower.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (4)

- `DisableControl` — `POST /disable-control`: This API call turns off a control.
- `EnableControl` — `POST /enable-control`: This API call activates a control.
- `GetControlOperation` — `POST /get-control-operation`: Returns the status of a particular EnableControl or DisableControl operation.
- `ListEnabledControls` — `POST /list-enabled-controls`: Lists the controls enabled by AWS Control Tower on the specified organizational unit and the…

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-controltower-2018-05-10-openapi/`.
