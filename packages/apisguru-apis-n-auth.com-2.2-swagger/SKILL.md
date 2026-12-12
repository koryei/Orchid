---
name: apisguru-apis-n-auth-com-2-2-swagger
description: Call the nextAuth API API (version 2.2, 55 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-n-auth.com-2.2-swagger. Use when a task mentions nextAuth API or operations such as getApiKeys, createApiKey, getGlobalAttributes.
---

# nextAuth API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the nextAuth API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-n-auth.com-2.2-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-n-auth.com-2.2-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.nextauth.com`.
4. Authentication: API key (`apikey`), API key (`roleid`).

## Operations (25 of 55 shown)

- `getApiKeys` — `GET /apikeys/`: Get all API keys.
- `createApiKey` — `POST /apikeys/`: Create a new API key.
- `getGlobalAttributes` — `GET /attributes/`: Get all global attributes
- `updateGlobalAttributes` — `PUT /attributes/`: Update specified global attributes
- `setGlobalAttributes` — `POST /attributes/`: Set all global attributes
- `deleteGlobalAttributes` — `DELETE /attributes/`: Delete all global attributes
- `deleteGlobalAttribute` — `DELETE /attributes/{attributekey}`: Delete specific global attribute
- `getServers` — `GET /servers/`: List all your servers
- `createServer` — `POST /servers/`: Create a new server
- `getServer` — `GET /servers/{serverid}/`: Configuration of a specific server
- `updateServer` — `PUT /servers/{serverid}/`: Update configuration of a specific server
- `getAllAccounts` — `GET /servers/{serverid}/accounts/`: Get all accounts
- `getAccount` — `GET /servers/{serverid}/accounts/{accountid}/`: Get specific account
- `updateAccount` — `PUT /servers/{serverid}/accounts/{accountid}/`: Update specific account
- `deleteAccount` — `DELETE /servers/{serverid}/accounts/{accountid}/`: Delete specific account
- `provokeLoginOnAccount` — `POST /servers/{serverid}/accounts/{accountid}/provokelogin`: Push a login confirmation to the user's app
- `updateAccountUser` — `PUT /servers/{serverid}/accounts/{accountid}/user`: Update user of the given account.
- `getServerAttributes` — `GET /servers/{serverid}/attributes/`: Get all attributes of a specific server
- `updateServerAttributes` — `PUT /servers/{serverid}/attributes/`: Update specified attributes of a specific server
- `setServerAttributes` — `POST /servers/{serverid}/attributes/`: Set all attributes of a specific server
- `deleteServerAttributes` — `DELETE /servers/{serverid}/attributes/`: Delete all attributes of a specific server
- `deleteServerAttribute` — `DELETE /servers/{serverid}/attributes/{attributekey}`: Delete specific attribute of a specific server
- `getAllPermissions` — `GET /servers/{serverid}/permissions/`: Get all permissions for the specified server.
- `getPermissions` — `GET /servers/{serverid}/permissions/{roleid}`: Get all permissions for the specified server and role.
- `grantPermissions` — `POST /servers/{serverid}/permissions/{roleid}`: Set new permissions for the specified role on a server

## Verify

Run `bun test` inside `packages/apisguru-apis-n-auth.com-2.2-swagger/`.
