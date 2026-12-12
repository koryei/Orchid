---
name: apisguru-apis-openstf-io-2-3-0-swagger
description: Call the Smartphone Test Farm API (version 2.3.0, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-openstf.io-2.3.0-swagger. Use when a task mentions Smartphone Test Farm or operations such as getDevices, getDeviceBySerial, getUser.
---

# Smartphone Test Farm

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Smartphone Test Farm API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-openstf.io-2.3.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-openstf.io-2.3.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://openstf.local/api/v1`.
4. Authentication: API key (`accessTokenAuth`).

## Operations (10)

- `getDevices` — `GET /devices`: Device List
- `getDeviceBySerial` — `GET /devices/{serial}`: Device Information
- `getUser` — `GET /user`: User Profile
- `getUserAccessTokens` — `GET /user/accessTokens`: Access Tokens
- `getUserDevices` — `GET /user/devices`: User Devices
- `addUserDevice` — `POST /user/devices`: Add a device to a user
- `getUserDeviceBySerial` — `GET /user/devices/{serial}`: User Device
- `deleteUserDeviceBySerial` — `DELETE /user/devices/{serial}`: Delete User Device
- `remoteConnectUserDeviceBySerial` — `POST /user/devices/{serial}/remoteConnect`: Remote Connect
- `remoteDisconnectUserDeviceBySerial` — `DELETE /user/devices/{serial}/remoteConnect`: Remote Disconnect

## Verify

Run `bun test` inside `packages/apisguru-apis-openstf.io-2.3.0-swagger/`.
