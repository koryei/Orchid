---
name: apisguru-apis-twilio-com-twilio-chat-v2-1-55-0-openapi
description: Call the Twilio Chat v2 API (version 1.55.0, 54 operations) from TypeScript or through MCP tools with the zero-dependency Orchid package apisguru-apis-twilio.com-twilio_chat_v2-1.55.0-openapi. Use it for Twilio Programmable Chat work such as creating a chat service, sending a channel message, inviting or removing members, or managing users, roles, webhooks and push credentials.
---

# Twilio - Chat

<!-- orchid-docs: polished -->

## When to use it

Use this package when a task needs the Twilio Chat v2 REST API and you want a typed,
dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.
Good fits include:

- "Send a message into a Twilio chat channel" (`CreateMessage`).
- "Create a chat service and a public channel" (`CreateService`, `CreateChannel`).
- "Invite a user to a channel, then list the pending invites" (`CreateInvite`, `ListInvite`).
- "Add a member to a channel and update their role or read position" (`CreateMember`, `UpdateMember`).
- "List the messages of a channel, newest first" (`ListMessage` with `Order: "desc"`).
- "Create a user, then mute one of their channels" (`CreateUser`, `UpdateUserChannel`).
- "Register a webhook on a channel" (`CreateChannelWebhook`, `UpdateChannelWebhook`).
- "Create a role with a permission list" (`CreateRole`, `UpdateRole`).
- "Upload an APN or FCM push credential" (`CreateCredential`).
- "Tidy up: delete a channel, a user or a whole service" (`DeleteChannel`, `DeleteUser`, `DeleteService`).

It is a poor fit when you need a Twilio product other than Chat, or when you have no
account SID and auth token.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_chat_v2-1.55.0-openapi/src/client.ts`.
   Use `createClient({ accountSid, authToken })` or `new TwilioChatClient(options)`.
   `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_chat_v2-1.55.0-openapi/src/mcp.ts`.
   `MCP_TOOLS` has one tool per operation with a strict input schema; tool names are
   snake_case, such as `create_message` or `list_channel`.
3. Base URL: `https://chat.twilio.com`.
4. Authentication: HTTP Basic. Pass `accountSid` and `authToken`; the client encodes them.

```ts
import { createClient } from "@orchid/apisguru-apis-twilio.com-twilio_chat_v2-1.55.0-openapi";

const client = createClient({ accountSid: "AC...", authToken: "..." });
const channel = await client.createChannel("IS...", { FriendlyName: "General", Type: "public" });
await client.createMessage("IS...", channel.sid ?? "CH...", { Body: "hello", From: "alice" });
```

## Operations

All 54 operations are available; the table in [`README.md`](README.md) lists each one.
A few common ones:

- `ListService` - `GET /v2/Services`
- `CreateService` - `POST /v2/Services`
- `ListChannel` - `GET /v2/Services/{ServiceSid}/Channels`
- `CreateChannel` - `POST /v2/Services/{ServiceSid}/Channels`
- `ListMessage` / `CreateMessage` - `GET|POST /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages`
- `ListMember` / `CreateMember` - `GET|POST /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members`
- `ListUser` / `CreateUser` - `GET|POST /v2/Services/{ServiceSid}/Users`
- `FetchService` / `UpdateService` / `DeleteService` - `GET|POST|DELETE /v2/Services/{Sid}`

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_chat_v2-1.55.0-openapi/`.
