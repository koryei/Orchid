---
name: apisguru-apis-adyen-com-tfmapiservice-1-openapi
description: Call the POS Terminal Management API API (version 1, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-adyen.com-tfmapiservice-1-openapi. Use when a task mentions POS Terminal Management API or operations such as post-assignTerminals, post-findTerminal, post-getStoresUnderAccount.
---

# POS Terminal Management API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the POS Terminal Management API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-adyen.com-tfmapiservice-1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-adyen.com-tfmapiservice-1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://postfmapi-test.adyen.com/postfmapi/terminal/v1`.
4. Authentication: API key (`ApiKeyAuth`), HTTP Basic (`BasicAuth`).

## Operations (5)

- `post-assignTerminals` — `POST /assignTerminals`: Assign terminals
- `post-findTerminal` — `POST /findTerminal`: Get the account or store of a terminal
- `post-getStoresUnderAccount` — `POST /getStoresUnderAccount`: Get the stores of an account
- `post-getTerminalDetails` — `POST /getTerminalDetails`: Get the details of a terminal
- `post-getTerminalsUnderAccount` — `POST /getTerminalsUnderAccount`: Get the list of terminals

## Verify

Run `bun test` inside `packages/apisguru-apis-adyen.com-tfmapiservice-1-openapi/`.
