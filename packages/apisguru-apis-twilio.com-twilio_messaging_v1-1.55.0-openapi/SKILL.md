---
name: apisguru-apis-twilio-com-twilio-messaging-v1-1-55-0-openapi
description: Call the Twilio - Messaging API (version 1.55.0, 50 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-twiliomessagingv1-1.55.0-openapi. Use when a task mentions Twilio - Messaging or operations such as FetchDeactivation, FetchDomainCertV4, UpdateDomainCertV4.
---

# Twilio - Messaging

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Messaging API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_messaging_v1-1.55.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_messaging_v1-1.55.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://messaging.twilio.com`.
4. Authentication: HTTP Basic (`accountSidauthToken`).

## Operations (25 of 50 shown)

- `FetchDeactivation` — `GET /v1/Deactivations`: Fetch a list of all United States numbers that have been deactivated on a specific date.
- `FetchDomainCertV4` — `GET /v1/LinkShortening/Domains/{DomainSid}/Certificate`
- `UpdateDomainCertV4` — `POST /v1/LinkShortening/Domains/{DomainSid}/Certificate`
- `DeleteDomainCertV4` — `DELETE /v1/LinkShortening/Domains/{DomainSid}/Certificate`
- `FetchDomainConfig` — `GET /v1/LinkShortening/Domains/{DomainSid}/Config`
- `UpdateDomainConfig` — `POST /v1/LinkShortening/Domains/{DomainSid}/Config`
- `CreateLinkshorteningMessagingService` — `POST /v1/LinkShortening/Domains/{DomainSid}/MessagingServices/{MessagingServiceSid}`
- `DeleteLinkshorteningMessagingService` — `DELETE /v1/LinkShortening/Domains/{DomainSid}/MessagingServices/{MessagingServiceSid}`
- `FetchDomainConfigMessagingService` — `GET /v1/LinkShortening/MessagingService/{MessagingServiceSid}/DomainConfig`
- `FetchLinkshorteningMessagingServiceDomainAssociation` — `GET /v1/LinkShortening/MessagingServices/{MessagingServiceSid}/Domain`
- `ListService` — `GET /v1/Services`
- `CreateService` — `POST /v1/Services`
- `CreateExternalCampaign` — `POST /v1/Services/PreregisteredUsa2p`
- `FetchUsecase` — `GET /v1/Services/Usecases`
- `ListChannelSender` — `GET /v1/Services/{MessagingServiceSid}/ChannelSenders`
- `FetchChannelSender` — `GET /v1/Services/{MessagingServiceSid}/ChannelSenders/{Sid}`
- `ListUsAppToPerson` — `GET /v1/Services/{MessagingServiceSid}/Compliance/Usa2p`
- `CreateUsAppToPerson` — `POST /v1/Services/{MessagingServiceSid}/Compliance/Usa2p`
- `FetchUsAppToPersonUsecase` — `GET /v1/Services/{MessagingServiceSid}/Compliance/Usa2p/Usecases`
- `FetchUsAppToPerson` — `GET /v1/Services/{MessagingServiceSid}/Compliance/Usa2p/{Sid}`
- `UpdateUsAppToPerson` — `POST /v1/Services/{MessagingServiceSid}/Compliance/Usa2p/{Sid}`
- `DeleteUsAppToPerson` — `DELETE /v1/Services/{MessagingServiceSid}/Compliance/Usa2p/{Sid}`
- `ListAlphaSender` — `GET /v1/Services/{ServiceSid}/AlphaSenders`
- `CreateAlphaSender` — `POST /v1/Services/{ServiceSid}/AlphaSenders`
- `FetchAlphaSender` — `GET /v1/Services/{ServiceSid}/AlphaSenders/{Sid}`

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_messaging_v1-1.55.0-openapi/`.
