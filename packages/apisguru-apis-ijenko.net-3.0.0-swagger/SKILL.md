---
name: apisguru-apis-ijenko-net-3-0-0-swagger
description: Call the IoE² IoT API - to create end-user applications API (version 3.0.0, 67 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ijenko.net-3.0.0-swagger. Use when a task mentions IoE² IoT API - to create end-user applications or operations such as Account.changePassword, Account.places, Account.newPlace.
---

# IoE² IoT API - to create end-user applications

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the IoE² IoT API - to create end-user applications API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ijenko.net-3.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ijenko.net-3.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://ioe2api.ijenko.net`.
4. Authentication: API key (`TokeninAccess-Tokenheader`), API key (`Tokeninquery`).

## Operations (25 of 67 shown)

- `Account.changePassword` — `POST /account/change-password`: Change the password
- `Account.places` — `GET /account/places`: List Places of the Account
- `Account.newPlace` — `POST /account/places`: Create a Place
- `Account.tokens` — `GET /account/tokens`: List active Tokens of the Account
- `Account.revokeToken` — `DELETE /account/tokens/{tokenId}`: Revoke a Token
- `Account.users` — `GET /account/users`: List Users of the Account
- `Account.newUser` — `POST /account/users`: New User
- `Account.getUser` — `GET /account/users/{userId}`: Information about a User
- `Account.deleteUser` — `DELETE /account/users/{userId}`: Delete a User
- `Account.patchUser` — `PATCH /account/users/{userId}`: Modify a User
- `User.getMetadata` — `GET /account/users/{userId}/metadata`: List metadata
- `User.patchMetadata` — `PATCH /account/users/{userId}/metadata`: Modify metadata
- `AuthAccountLogin` — `POST /auth/login`: Get a token using login+password
- `AuthRefreshToken` — `POST /auth/refresh`: Refresh a token
- `AuthResetPassword` — `POST /auth/reset-password`: Ask for a new password
- `AuthRevokeToken` — `POST /auth/revoke`: Revoke a token
- `Devices.get` — `GET /devices/{deviceId}`: Information about a Device
- `Devices.patch` — `PATCH /devices/{deviceId}`: Update a Device
- `Device.addFunctionality` — `POST /devices/{deviceId}/functionalities`: Add dynamically a functionality
- `Device.getMetadata` — `GET /devices/{deviceId}/metadata`: List metadata
- `Device.patchMetadata` — `PATCH /devices/{deviceId}/metadata`: Modify metadata
- `Device.run` — `POST /devices/{deviceId}/run/{action}`: Run actions
- `Device.getTags` — `GET /devices/{deviceId}/tags`: List tags
- `Device.patchTags` — `PATCH /devices/{deviceId}/tags`: Modify tags
- `Functionalities.get` — `GET /functionalities/{functionalityId}`: Information about a Functionality

## Verify

Run `bun test` inside `packages/apisguru-apis-ijenko.net-3.0.0-swagger/`.
