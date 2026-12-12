---
name: apisguru-apis-twilio-com-twilio-ip-messaging-v2-1-55-0-openapi
description: Call the Twilio - Ipmessaging API (version 1.55.0, 54 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-twilioipmessagingv2-1.55.0-openapi. Use when a task mentions Twilio - Ipmessaging or operations such as ListCredential, CreateCredential, FetchCredential.
---

# Twilio - Ipmessaging

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Ipmessaging API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_ip_messaging_v2-1.55.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_ip_messaging_v2-1.55.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://ip-messaging.twilio.com`.
4. Authentication: HTTP Basic (`accountSidauthToken`).

## Operations (25 of 54 shown)

- `ListCredential` — `GET /v2/Credentials`
- `CreateCredential` — `POST /v2/Credentials`
- `FetchCredential` — `GET /v2/Credentials/{Sid}`
- `UpdateCredential` — `POST /v2/Credentials/{Sid}`
- `DeleteCredential` — `DELETE /v2/Credentials/{Sid}`
- `ListService` — `GET /v2/Services`
- `CreateService` — `POST /v2/Services`
- `ListBinding` — `GET /v2/Services/{ServiceSid}/Bindings`
- `FetchBinding` — `GET /v2/Services/{ServiceSid}/Bindings/{Sid}`
- `DeleteBinding` — `DELETE /v2/Services/{ServiceSid}/Bindings/{Sid}`
- `ListChannel` — `GET /v2/Services/{ServiceSid}/Channels`
- `CreateChannel` — `POST /v2/Services/{ServiceSid}/Channels`
- `ListInvite` — `GET /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites`
- `CreateInvite` — `POST /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites`
- `FetchInvite` — `GET /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites/{Sid}`
- `DeleteInvite` — `DELETE /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites/{Sid}`
- `ListMember` — `GET /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members`
- `CreateMember` — `POST /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members`
- `FetchMember` — `GET /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}`
- `UpdateMember` — `POST /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}`
- `DeleteMember` — `DELETE /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}`
- `ListMessage` — `GET /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages`
- `CreateMessage` — `POST /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages`
- `FetchMessage` — `GET /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}`
- `UpdateMessage` — `POST /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}`

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_ip_messaging_v2-1.55.0-openapi/`.
