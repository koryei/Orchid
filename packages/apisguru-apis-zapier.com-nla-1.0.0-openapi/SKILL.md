---
name: apisguru-apis-zapier-com-nla-1-0-0-openapi
description: Call the Zapier Natural Language Actions (NLA) API - Beta API (version 1.0.0, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-zapier.com-nla-1.0.0-openapi. Use when a task mentions Zapier Natural Language Actions (NLA) API - Beta or operations such as check, getconfigurationlink, getexecutionlogendpoint.
---

# Zapier Natural Language Actions (NLA) API - Beta

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Zapier Natural Language Actions (NLA) API - Beta API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-zapier.com-nla-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-zapier.com-nla-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://nla.zapier.com`.
4. Authentication: API key (`AccessPointApiKeyHeader`), API key (`AccessPointApiKeyQuery`), OAuth 2.0 (`AccessPointOAuth`), API key (`SessionAuth`).

## Operations (5)

- `check` — `GET /api/v1/check/`: Check
- `getconfigurationlink` — `GET /api/v1/configuration-link/`: Get Configuration Link
- `getexecutionlogendpoint` — `GET /api/v1/execution-log/{execution_log_id}/`: Get Execution Log Endpoint
- `listexposedactions` — `GET /api/v1/exposed/`: List Exposed Actions
- `executeappactionendpoint` — `POST /api/v1/exposed/{exposed_app_action_id}/execute/`: Execute App Action Endpoint

## Verify

Run `bun test` inside `packages/apisguru-apis-zapier.com-nla-1.0.0-openapi/`.
