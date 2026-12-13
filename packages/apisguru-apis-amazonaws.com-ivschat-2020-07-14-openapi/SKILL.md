---
name: apisguru-apis-amazonaws-com-ivschat-2020-07-14-openapi
description: Call the Amazon Interactive Video Service Chat API (version 2020-07-14, 17 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-ivschat-2020-07-14-openapi. Use when a task mentions Amazon Interactive Video Service Chat or operations such as CreateChatToken, CreateLoggingConfiguration, CreateRoom.
---

# Amazon Interactive Video Service Chat

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Interactive Video Service Chat API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-ivschat-2020-07-14-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-ivschat-2020-07-14-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://ivschat.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (17)

- `CreateChatToken` — `POST /CreateChatToken`: Creates an encrypted token that is used by a chat participant to establish an individual WebSocket…
- `CreateLoggingConfiguration` — `POST /CreateLoggingConfiguration`: Creates a logging configuration that allows clients to store and record sent messages.
- `CreateRoom` — `POST /CreateRoom`: Creates a room that allows clients to connect and pass messages.
- `DeleteLoggingConfiguration` — `POST /DeleteLoggingConfiguration`: Deletes the specified logging configuration.
- `DeleteMessage` — `POST /DeleteMessage`: Sends an event to a specific room which directs clients to delete a specific message; that is…
- `DeleteRoom` — `POST /DeleteRoom`: Deletes the specified room.
- `DisconnectUser` — `POST /DisconnectUser`: Disconnects all connections using a specified user ID from a room.
- `GetLoggingConfiguration` — `POST /GetLoggingConfiguration`: Gets the specified logging configuration.
- `GetRoom` — `POST /GetRoom`: Gets the specified room.
- `ListLoggingConfigurations` — `POST /ListLoggingConfigurations`: Gets summary information about all your logging configurations in the AWS region where the API…
- `ListRooms` — `POST /ListRooms`: Gets summary information about all your rooms in the AWS region where the API request is processed.
- `ListTagsForResource` — `GET /tags/{resourceArn}`: Gets information about AWS tags for the specified ARN.
- `TagResource` — `POST /tags/{resourceArn}`: Adds or updates tags for the AWS resource with the specified ARN.
- `SendEvent` — `POST /SendEvent`: Sends an event to a room.
- `UntagResource` — `DELETE /tags/{resourceArn}#tagKeys`: Removes tags from the resource with the specified ARN.
- `UpdateLoggingConfiguration` — `POST /UpdateLoggingConfiguration`: Updates a specified logging configuration.
- `UpdateRoom` — `POST /UpdateRoom`: Updates a room’s configuration.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-ivschat-2020-07-14-openapi/`.
