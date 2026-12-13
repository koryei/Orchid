---
name: apisguru-apis-circuitsandbox-net-2-9-235-openapi
description: Call the REST API Version 2 API (version 2.9.235, 123 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-circuitsandbox.net-2.9.235-openapi. Use when a task mentions REST API Version 2 or operations such as getConversations, getConversationsById, getCommunityConversations.
---

# REST API Version 2

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the REST API Version 2 API and want a typed,
dependency-free client or ready-made MCP tools instead of writing HTTP calls by
hand.

Typical requests that should trigger this package:

- "List my Circuit conversations and the communities I am in" → `getConversations`, `getCommunityConversations`.
- "Find or start a 1-to-1 chat with a colleague" → `getDirectConversation`, `createDirectConversation`.
- "Post a message into a conversation and reply to an existing one" → `addTextItem`, `addTextItemWithParent`.
- "Search conversation content for a term" → `searchConversations`.
- "Flag, like or pin a message" → `flagItem`, `likeItem`, `pinAConversation`.
- "Create a space, add members to it and post a topic" → `createSpace`, `addParticipantsToSpace`, `createSpaceTopic`.
- "Browse the space directory or search spaces" → `getDirectory`, `startBasicSpacesSearch`, `startDetailedSpaceSearch`.
- "Join, leave or request access to a space" → `joinSpace`, `leaveSpace`, `requestSpaceAcces`.
- "Check who is online before sending a message" → `getPresence`, `setUserPresence`.
- "Register a webhook for new events" → `addWebHook`, `addPresenceWebHook`.
- "Look up a user by email address" → `getUserByEmailAddress`.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-circuitsandbox.net-2.9.235-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id). Call one with `client.call(operationId, { path, query, body })`.
2. MCP: the tools live in `packages/apisguru-apis-circuitsandbox.net-2.9.235-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema; tool names are the snake_case form of the operation id, for example `get_conversations`.
3. Base URL: `https://circuitsandbox.net/rest/v2`.
4. Authentication: OAuth 2.0 (`oauth`). Pass the token as `accessToken`; the client sends it as an `Authorization: Bearer` header.

## Operations (25 of 123 shown)

- `getConversations` — `GET /conversations`: Gets a list of conversations
- `getConversationsById` — `GET /conversations/byIds`: Gets conversations
- `getCommunityConversations` — `GET /conversations/community`: Gets a list of communities
- `createCommunityConversation` — `POST /conversations/community`: Creates a community conversation
- `updateConversationCommunity` — `PUT /conversations/community/{convId}`: Updates the information of a community
- `joinCommunityConversation` — `POST /conversations/community/{convId}/join`: Adds the authenticated user to a community
- `addParticipantCommunity` — `POST /conversations/community/{convId}/participants`: Adds participants to a community
- `removeParticipantCommunity` — `DELETE /conversations/community/{convId}/participants`: Removes participants from a community
- `getJoinDetailsMultiple` — `GET /conversations/conversationdetails`: Gets the conference details for multiple conversations
- `getDirectConversation` — `GET /conversations/direct`: Checks for a 1-to-1 conversation
- `createDirectConversation` — `POST /conversations/direct`: Creates a 1-to-1 conversation
- `getFavoriteConversations` — `GET /conversations/favorite`: Gets favorite conversations
- `createGroupConversation` — `POST /conversations/group`: Creates a group conversation
- `updateConversationGroup` — `PUT /conversations/group/{convId}`: Updates the information of a group conversation
- `addParticipantGroup` — `POST /conversations/group/{convId}/participants`: Adds participants to a group conversation
- `removeParticipantGroup` — `DELETE /conversations/group/{convId}/participants`: Removes participants from a group conversation
- `getConversationsByLabel` — `GET /conversations/label/{labelId}`: Returns conversations with a certain label
- `getFlagItemConv` — `GET /conversations/messages/flag`: Gets a list of the flagged messages
- `getSingleConversationtem` — `GET /conversations/messages/{itemId}`: Returns a text item
- `moderateConversation` — `POST /conversations/moderate/{convId}`: Set conversation moderated
- `resolveInvitationToken` — `GET /conversations/resolveinvitetoken`: Resolves an invite token to a conversation
- `searchConversations` — `GET /conversations/search`: Performs a conversation search
- `unmoderateConversation` — `POST /conversations/unmoderate/{convId}`: Set conversation unmoderated
- `getConversationbyId` — `GET /conversations/{convId}`: Gets a conversation
- `archiveConversation` — `POST /conversations/{convId}/archive`: Archives conversation

## Verify

Run `bun test` inside `packages/apisguru-apis-circuitsandbox.net-2.9.235-openapi/`.
