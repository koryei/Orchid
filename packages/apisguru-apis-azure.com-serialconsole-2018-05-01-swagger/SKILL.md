---
name: apisguru-apis-azure-com-serialconsole-2018-05-01-swagger
description: Call the MicrosoftSerialConsoleClient API (version 2018-05-01, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-serialconsole-2018-05-01-swagger. Use when a task mentions MicrosoftSerialConsoleClient or operations such as ListOperations, GetConsoleStatus, DisableConsole.
---

# MicrosoftSerialConsoleClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the MicrosoftSerialConsoleClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-serialconsole-2018-05-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-serialconsole-2018-05-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `ListOperations` — `GET /providers/Microsoft.SerialConsole/operations`: Gets a list of Serial Console API operations.
- `GetConsoleStatus` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.SerialConsole/consoleServices/{default}`: Get the disabled status for a subscription
- `DisableConsole` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.SerialConsole/consoleServices/{default}/disableConsole`: Disable Serial Console for a subscription
- `EnableConsole` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.SerialConsole/consoleServices/{default}/enableConsole`: Enable Serial Console for a subscription

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-serialconsole-2018-05-01-swagger/`.
