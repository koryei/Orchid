---
name: apisguru-apis-pandorabots-com-1-0-0-swagger
description: Call the Pandorabots AIaaS API (version 1.0.0, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-pandorabots.com-1.0.0-swagger. Use when a task mentions Pandorabots AIaaS or operations such as atalkBot, listBots, listBotFiles.
---

# Pandorabots AIaaS

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Pandorabots AIaaS API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-pandorabots.com-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-pandorabots.com-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://aiaas.pandorabots.com`.
4. Authentication: API key (`userkey`).

## Operations (13)

- `atalkBot` — `POST /atalk/{app_id}/{botname}`: Anonymous Talk
- `listBots` — `GET /bot/{app_id}`: List of bots
- `listBotFiles` — `GET /bot/{app_id}/{botname}`: List of bot files
- `createBot` — `PUT /bot/{app_id}/{botname}`: Create a bot
- `deleteBot` — `DELETE /bot/{app_id}/{botname}`: Delete a bot
- `compileBot` — `GET /bot/{app_id}/{botname}/verify`: Compile a bot
- `getBotFile2` — `GET /bot/{app_id}/{botname}/{file-kind}`: Retrieve a bot file (pdefaults, properties)
- `uploadFile2` — `PUT /bot/{app_id}/{botname}/{file-kind}`: Upload a bot file (pdefaults, properties)
- `deleteBotFile2` — `DELETE /bot/{app_id}/{botname}/{file-kind}`: Delete a bot file (pdefaults, properties)
- `getBotFile1` — `GET /bot/{app_id}/{botname}/{file-kind}/{filename}`: Retrieve a bot file (AIML, set, map, substitution)
- `uploadFile1` — `PUT /bot/{app_id}/{botname}/{file-kind}/{filename}`: Upload a bot file (AIML, set, substitution, map)
- `deleteBotFile1` — `DELETE /bot/{app_id}/{botname}/{file-kind}/{filename}`: Delete a bot file (AIML, set, map, substitution)
- `debugBot` — `POST /talk/{app_id}/{botname}`: Debug a bot conversation

## Verify

Run `bun test` inside `packages/apisguru-apis-pandorabots.com-1.0.0-swagger/`.
