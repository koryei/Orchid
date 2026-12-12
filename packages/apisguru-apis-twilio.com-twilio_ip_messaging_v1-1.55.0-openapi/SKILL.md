---
name: apisguru-apis-twilio-com-twilio-ip-messaging-v1-1-55-0-openapi
description: Call the Twilio - Ipmessaging API (version 1.55.0, 40 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-twilioipmessagingv1-1.55.0-openapi. Use when a task mentions Twilio - Ipmessaging or operations such as ListCredential, CreateCredential, FetchCredential.
---

# Twilio - Ipmessaging

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Ipmessaging API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_ip_messaging_v1-1.55.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_ip_messaging_v1-1.55.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://ip-messaging.twilio.com`.
4. Authentication: HTTP Basic (`accountSidauthToken`).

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

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_ip_messaging_v1-1.55.0-openapi/`.
