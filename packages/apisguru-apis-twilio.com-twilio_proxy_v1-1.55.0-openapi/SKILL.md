---
name: apisguru-apis-twilio-com-twilio-proxy-v1-1-55-0-openapi
description: Call the Twilio - Proxy API (version 1.55.0, 30 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-twilioproxyv1-1.55.0-openapi. Use when a task mentions Twilio - Proxy or operations such as ListService, CreateService, ListPhoneNumber.
---

# Twilio - Proxy

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Proxy API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_proxy_v1-1.55.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_proxy_v1-1.55.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://proxy.twilio.com`.
4. Authentication: HTTP Basic (`accountSidauthToken`).

## Operations (25 of 30 shown)

- `ListService` — `GET /v1/Services`: Retrieve a list of all Services for Twilio Proxy.
- `CreateService` — `POST /v1/Services`: Create a new Service for Twilio Proxy
- `ListPhoneNumber` — `GET /v1/Services/{ServiceSid}/PhoneNumbers`: Retrieve a list of all Phone Numbers in the Proxy Number Pool for a Service.
- `CreatePhoneNumber` — `POST /v1/Services/{ServiceSid}/PhoneNumbers`: Add a Phone Number to a Service's Proxy Number Pool.
- `FetchPhoneNumber` — `GET /v1/Services/{ServiceSid}/PhoneNumbers/{Sid}`: Fetch a specific Phone Number.
- `UpdatePhoneNumber` — `POST /v1/Services/{ServiceSid}/PhoneNumbers/{Sid}`: Update a specific Proxy Number.
- `DeletePhoneNumber` — `DELETE /v1/Services/{ServiceSid}/PhoneNumbers/{Sid}`: Delete a specific Phone Number from a Service.
- `ListSession` — `GET /v1/Services/{ServiceSid}/Sessions`: Retrieve a list of all Sessions for the Service.
- `CreateSession` — `POST /v1/Services/{ServiceSid}/Sessions`: Create a new Session
- `ListInteraction` — `GET /v1/Services/{ServiceSid}/Sessions/{SessionSid}/Interactions`: Retrieve a list of all Interactions for a Session.
- `FetchInteraction` — `GET /v1/Services/{ServiceSid}/Sessions/{SessionSid}/Interactions/{Sid}`: Retrieve a list of Interactions for a given Session(https://www.twilio.com/docs/proxy/api/session).
- `DeleteInteraction` — `DELETE /v1/Services/{ServiceSid}/Sessions/{SessionSid}/Interactions/{Sid}`: Delete a specific Interaction.
- `ListParticipant` — `GET /v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants`: Retrieve a list of all Participants in a Session.
- `CreateParticipant` — `POST /v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants`: Add a new Participant to the Session
- `ListMessageInteraction` — `GET /v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants/{ParticipantSid}/MessageInteractions`
- `CreateMessageInteraction` — `POST /v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants/{ParticipantSid}/MessageInteractions`: Create a new message Interaction to send directly from your system to one…
- `FetchMessageInteraction` — `GET /v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants/{ParticipantSid}/MessageInteractions/{Sid}`
- `FetchParticipant` — `GET /v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants/{Sid}`: Fetch a specific Participant.
- `DeleteParticipant` — `DELETE /v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants/{Sid}`: Delete a specific Participant.
- `FetchSession` — `GET /v1/Services/{ServiceSid}/Sessions/{Sid}`: Fetch a specific Session.
- `UpdateSession` — `POST /v1/Services/{ServiceSid}/Sessions/{Sid}`: Update a specific Session.
- `DeleteSession` — `DELETE /v1/Services/{ServiceSid}/Sessions/{Sid}`: Delete a specific Session.
- `ListShortCode` — `GET /v1/Services/{ServiceSid}/ShortCodes`: Retrieve a list of all Short Codes in the Proxy Number Pool for the Service.
- `CreateShortCode` — `POST /v1/Services/{ServiceSid}/ShortCodes`: Add a Short Code to the Proxy Number Pool for the Service.
- `FetchShortCode` — `GET /v1/Services/{ServiceSid}/ShortCodes/{Sid}`: Fetch a specific Short Code.

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_proxy_v1-1.55.0-openapi/`.
