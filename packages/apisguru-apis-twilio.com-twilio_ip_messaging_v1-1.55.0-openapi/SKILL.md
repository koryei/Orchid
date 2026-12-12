---
name: apisguru-apis-twilio-com-twilio-ip-messaging-v1-1-55-0-openapi
description: Call the Twilio - Ipmessaging API (version 1.55.0, 40 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-twilio_ip_messaging_v1-1.55.0-openapi. Use when a task mentions Twilio IP Messaging or operations such as ListCredential, CreateMessage, UpdateService.
---

# Twilio - Ipmessaging

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio IP Messaging API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Trigger phrases that should bring you here:

- "Send a message to a Twilio channel" or "post into an IP Messaging channel" → `CreateMessage`.
- "Create a Twilio chat service" or "set up an IP Messaging service" → `CreateService`.
- "Make a new channel" or "create a private channel" → `CreateChannel`.
- "Invite a user to a channel" or "add a member to a channel" → `CreateInvite`, `CreateMember`.
- "List the messages in a channel" or "read the last messages" → `ListMessage`.
- "Edit or delete a message" → `UpdateMessage`, `DeleteMessage`.
- "Which channels is this user in?" or "unread counts for a user" → `ListUserChannel`.
- "Configure webhooks, limits or notifications on a service" → `UpdateService`.
- "Manage roles and permissions" → `CreateRole`, `UpdateRole`.
- "Register a push notification credential" → `CreateCredential`.
- "Clean up a service, channel, user or message" → `DeleteService`, `DeleteChannel`, `DeleteUser`, `DeleteMessage`.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_ip_messaging_v1-1.55.0-openapi/src/client.ts`. `createClient({ accountSid, authToken })` returns an `IpMessagingClient`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_ip_messaging_v1-1.55.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema; `findTool("CreateMessage")` returns one by name.
3. Base URL: `https://ip-messaging.twilio.com`.
4. Authentication: HTTP Basic (`accountSid` and auth token, or a pre-encoded `basicAuth` string).

## Operations (25 of 40 shown)

- `ListCredential` — `GET /v1/Credentials`
- `CreateCredential` — `POST /v1/Credentials`
- `FetchCredential` — `GET /v1/Credentials/{Sid}`
- `UpdateCredential` — `POST /v1/Credentials/{Sid}`
- `DeleteCredential` — `DELETE /v1/Credentials/{Sid}`
- `ListService` — `GET /v1/Services`
- `CreateService` — `POST /v1/Services`
- `ListChannel` — `GET /v1/Services/{ServiceSid}/Channels`
- `CreateChannel` — `POST /v1/Services/{ServiceSid}/Channels`
- `ListInvite` — `GET /v1/Services/{ServiceSid}/Channels/{ChannelSid}/Invites`
- `CreateInvite` — `POST /v1/Services/{ServiceSid}/Channels/{ChannelSid}/Invites`
- `FetchInvite` — `GET /v1/Services/{ServiceSid}/Channels/{ChannelSid}/Invites/{Sid}`
- `DeleteInvite` — `DELETE /v1/Services/{ServiceSid}/Channels/{ChannelSid}/Invites/{Sid}`
- `ListMember` — `GET /v1/Services/{ServiceSid}/Channels/{ChannelSid}/Members`
- `CreateMember` — `POST /v1/Services/{ServiceSid}/Channels/{ChannelSid}/Members`
- `FetchMember` — `GET /v1/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}`
- `UpdateMember` — `POST /v1/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}`
- `DeleteMember` — `DELETE /v1/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}`
- `ListMessage` — `GET /v1/Services/{ServiceSid}/Channels/{ChannelSid}/Messages`
- `CreateMessage` — `POST /v1/Services/{ServiceSid}/Channels/{ChannelSid}/Messages`
- `FetchMessage` — `GET /v1/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}`
- `UpdateMessage` — `POST /v1/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}`
- `DeleteMessage` — `DELETE /v1/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}`
- `FetchChannel` — `GET /v1/Services/{ServiceSid}/Channels/{Sid}`
- `UpdateChannel` — `POST /v1/Services/{ServiceSid}/Channels/{Sid}`

The full list is in `SDK_ENDPOINTS`, `MCP_TOOLS` and the package README.

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_ip_messaging_v1-1.55.0-openapi/`.
