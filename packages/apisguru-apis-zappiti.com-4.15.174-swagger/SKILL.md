---
name: apisguru-apis-zappiti-com-4-15-174-swagger
description: Call the Zappiti Player API API (version 4.15.174, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-zappiti.com-4.15.174-swagger. Use when a task mentions Zappiti Player API or operations such as POST /CheckZappitiService, POST /ConnectionDetails, POST /InstallZappitiService.
---

# Zappiti Player API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Zappiti Player API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-zappiti.com-4.15.174-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-zappiti.com-4.15.174-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://{ip-address}:8990/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (7)

- `POST /CheckZappitiService`: Check if Zappiti Service app status on the player
- `POST /ConnectionDetails`: Get user's login details
- `POST /InstallZappitiService`: Open a popup that allow the user to install Zappiti Service, if not already installed
- `POST /IsAlive`: Get server status
- `POST /LastMedia`: Get informations about last media playback
- `POST /StartVideo`: Start the playback
- `POST /StartZappitiService`: Start Zappiti Service if not started yet

## Verify

Run `bun test` inside `packages/apisguru-apis-zappiti.com-4.15.174-swagger/`.
