---
name: apisguru-apis-nexmo-com-conversation-2-0-1-openapi
description: Call the Conversation API API (version 2.0.1, 23 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-nexmo.com-conversation-2.0.1-openapi. Use when a task mentions Conversation API or operations such as listConversations, createConversation, retrieveConversation.
---

# Conversation API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Conversation API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-nexmo.com-conversation-2.0.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-nexmo.com-conversation-2.0.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.nexmo.com/v0.1`.
4. Authentication: HTTP Bearer (`bearerAuth`).

## Operations (23)

- `listConversations` — `GET /conversations`: List conversations
- `createConversation` — `POST /conversations`: Create a conversation
- `retrieveConversation` — `GET /conversations/{conversation_id}`: Retrieve a conversation
- `replaceConversation` — `PUT /conversations/{conversation_id}`: Update a conversation
- `deleteConversation` — `DELETE /conversations/{conversation_id}`: Delete a conversation
- `getEvents` — `GET /conversations/{conversation_id}/events`: List events
- `createEvent` — `POST /conversations/{conversation_id}/events`: Create an event
- `getEvent` — `GET /conversations/{conversation_id}/events/{event_id}`: Retrieve an event
- `deleteEvent` — `DELETE /conversations/{conversation_id}/events/{event_id}`: Delete an event
- `getMembers` — `GET /conversations/{conversation_id}/members`: List members
- `createMember` — `POST /conversations/{conversation_id}/members`: Create a member
- `getMember` — `GET /conversations/{conversation_id}/members/{member_id}`: Retrieve a member
- `updateMember` — `PUT /conversations/{conversation_id}/members/{member_id}`: Update a member
- `deleteMember` — `DELETE /conversations/{conversation_id}/members/{member_id}`: Delete a member
- `recordConversation` — `PUT /conversations/{conversation_id}/record`: Record a conversation
- `listLegs` — `GET /legs`: List legs
- `deleteLeg` — `DELETE /legs/{leg_id}`: Delete a leg
- `getUsers` — `GET /users`: List users
- `createUser` — `POST /users`: Create a user
- `getUser` — `GET /users/{user_id}`: Retrieve a user
- `updateUser` — `PUT /users/{user_id}`: Update a user
- `deleteUser` — `DELETE /users/{user_id}`: Delete a user
- `getuserConversations` — `GET /users/{user_id}/conversations`: List user conversations

## Verify

Run `bun test` inside `packages/apisguru-apis-nexmo.com-conversation-2.0.1-openapi/`.
