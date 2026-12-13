---
name: apisguru-apis-googleapis-com-chat-v1-openapi
description: Call the Google Chat API API (version v1, 17 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-chat-v1-openapi. Use when a task mentions Google Chat API or operations such as chat.media.download, chat.spaces.list, chat.spaces.create.
---

# Google Chat API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Chat API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-chat-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-chat-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://chat.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (17)

- `chat.media.download` — `GET /v1/media/{resourceName}`: Downloads media.
- `chat.spaces.list` — `GET /v1/spaces`: Lists spaces the caller is a member of.
- `chat.spaces.create` — `POST /v1/spaces`: Creates a named space.
- `chat.spaces.findDirectMessage` — `GET /v1/spaces:findDirectMessage`: Returns the existing direct message with the specified user.
- `chat.spaces.setup` — `POST /v1/spaces:setup`: Creates a space and adds specified users to it.
- `chat.spaces.messages.attachments.get` — `GET /v1/{name}`: Gets the metadata of a message attachment.
- `chat.spaces.messages.update` — `PUT /v1/{name}`: Updates a message.
- `chat.spaces.messages.reactions.delete` — `DELETE /v1/{name}`: Deletes a reaction to a message.
- `chat.spaces.messages.patch` — `PATCH /v1/{name}`: Updates a message.
- `chat.spaces.completeImport` — `POST /v1/{name}:completeImport`: Completes the import process(https://developers.google.com/chat/api/guides/import-data) for the…
- `chat.media.upload` — `POST /v1/{parent}/attachments:upload`: Uploads an attachment.
- `chat.spaces.members.list` — `GET /v1/{parent}/members`: Lists memberships in a space.
- `chat.spaces.members.create` — `POST /v1/{parent}/members`: Creates a human membership or app membership for the calling app.
- `chat.spaces.messages.list` — `GET /v1/{parent}/messages`: Lists messages in a space that the caller is a member of, including messages from blocked members…
- `chat.spaces.messages.create` — `POST /v1/{parent}/messages`: Creates a message in a Google Chat space.
- `chat.spaces.messages.reactions.list` — `GET /v1/{parent}/reactions`: Lists reactions to a message.
- `chat.spaces.messages.reactions.create` — `POST /v1/{parent}/reactions`: Creates a reaction and adds it to a message.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-chat-v1-openapi/`.
