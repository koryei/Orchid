---
name: apisguru-apis-azure-com-eventgrid-eventgrid-2018-01-01-swagger
description: Call the EventGridClient API (version 2018-01-01, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-eventgrid-eventgrid-2018-01-01-swagger. Use when a task mentions EventGridClient or operations such as PublishEvents.
---

# EventGridClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the EventGridClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-eventgrid-eventgrid-2018-01-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-eventgrid-eventgrid-2018-01-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `PublishEvents` — `POST /api/events`: Publishes a batch of events to an Azure Event Grid topic.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-eventgrid-eventgrid-2018-01-01-swagger/`.
