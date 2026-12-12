---
name: apisguru-apis-amazonaws-com-appconfigdata-2021-11-11-openapi
description: Call the AWS AppConfig Data API (version 2021-11-11, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-appconfigdata-2021-11-11-openapi. Use when a task mentions AWS AppConfig Data or operations such as GetLatestConfiguration, StartConfigurationSession.
---

# AWS AppConfig Data

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS AppConfig Data API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-appconfigdata-2021-11-11-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-appconfigdata-2021-11-11-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://appconfigdata.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (2)

- `GetLatestConfiguration` — `GET /configuration#configuration_token`: Retrieves the latest deployed configuration.
- `StartConfigurationSession` — `POST /configurationsessions`: Starts a configuration session used to retrieve a deployed configuration.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-appconfigdata-2021-11-11-openapi/`.
