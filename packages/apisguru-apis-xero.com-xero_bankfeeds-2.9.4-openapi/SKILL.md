---
name: apisguru-apis-xero-com-xero-bankfeeds-2-9-4-openapi
description: Call the Xero Bank Feeds API API (version 2.9.4, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-xero.com-xerobankfeeds-2.9.4-openapi. Use when a task mentions Xero Bank Feeds API or operations such as getFeedConnections, createFeedConnections, deleteFeedConnections.
---

# Xero Bank Feeds API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Xero Bank Feeds API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-xero.com-xero_bankfeeds-2.9.4-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-xero.com-xero_bankfeeds-2.9.4-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.xero.com/bankfeeds.xro/1.0`.
4. Authentication: OAuth 2.0 (`OAuth2`).

## Operations (7)

- `getFeedConnections` — `GET /FeedConnections`: Searches for feed connections
- `createFeedConnections` — `POST /FeedConnections`: Create one or more new feed connection
- `deleteFeedConnections` — `POST /FeedConnections/DeleteRequests`: Delete an existing feed connection
- `getFeedConnection` — `GET /FeedConnections/{id}`: Retrieve single feed connection based on a unique id provided
- `getStatements` — `GET /Statements`: Retrieve all statements
- `createStatements` — `POST /Statements`: Creates one or more new statements
- `getStatement` — `GET /Statements/{statementID}`: Retrieve single statement based on unique id provided

## Verify

Run `bun test` inside `packages/apisguru-apis-xero.com-xero_bankfeeds-2.9.4-openapi/`.
