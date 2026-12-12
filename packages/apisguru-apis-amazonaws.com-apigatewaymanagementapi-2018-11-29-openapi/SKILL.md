---
name: apisguru-apis-amazonaws-com-apigatewaymanagementapi-2018-1-39f03
description: Call the AmazonApiGatewayManagementApi API (version 2018-11-29, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-apigatewaymanagementapi-2018-11-29-openapi. Use when a task mentions AmazonApiGatewayManagementApi or operations such as GetConnection, PostToConnection, DeleteConnection.
---

# AmazonApiGatewayManagementApi

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AmazonApiGatewayManagementApi API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-apigatewaymanagementapi-2018-11-29-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-apigatewaymanagementapi-2018-11-29-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://execute-api.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (3)

- `GetConnection` — `GET /@connections/{connectionId}`: Get information about the connection with the provided id.
- `PostToConnection` — `POST /@connections/{connectionId}`: Sends the provided data to the specified connection.
- `DeleteConnection` — `DELETE /@connections/{connectionId}`: Delete the connection with the provided id.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-apigatewaymanagementapi-2018-11-29-openapi/`.
