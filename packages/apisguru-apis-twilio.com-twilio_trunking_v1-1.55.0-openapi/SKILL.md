---
name: apisguru-apis-twilio-com-twilio-trunking-v1-1-55-0-openapi
description: Call the Twilio - Trunking API (version 1.55.0, 24 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-twiliotrunkingv1-1.55.0-openapi. Use when a task mentions Twilio - Trunking or operations such as ListTrunk, CreateTrunk, FetchTrunk.
---

# Twilio - Trunking

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Trunking API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_trunking_v1-1.55.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_trunking_v1-1.55.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://trunking.twilio.com`.
4. Authentication: HTTP Basic (`accountSidauthToken`).

## Operations (24)

- `ListTrunk` — `GET /v1/Trunks`
- `CreateTrunk` — `POST /v1/Trunks`
- `FetchTrunk` — `GET /v1/Trunks/{Sid}`
- `UpdateTrunk` — `POST /v1/Trunks/{Sid}`
- `DeleteTrunk` — `DELETE /v1/Trunks/{Sid}`
- `ListCredentialList` — `GET /v1/Trunks/{TrunkSid}/CredentialLists`
- `CreateCredentialList` — `POST /v1/Trunks/{TrunkSid}/CredentialLists`
- `FetchCredentialList` — `GET /v1/Trunks/{TrunkSid}/CredentialLists/{Sid}`
- `DeleteCredentialList` — `DELETE /v1/Trunks/{TrunkSid}/CredentialLists/{Sid}`
- `ListIpAccessControlList` — `GET /v1/Trunks/{TrunkSid}/IpAccessControlLists`: List all IP Access Control Lists for a Trunk
- `CreateIpAccessControlList` — `POST /v1/Trunks/{TrunkSid}/IpAccessControlLists`: Associate an IP Access Control List with a Trunk
- `FetchIpAccessControlList` — `GET /v1/Trunks/{TrunkSid}/IpAccessControlLists/{Sid}`
- `DeleteIpAccessControlList` — `DELETE /v1/Trunks/{TrunkSid}/IpAccessControlLists/{Sid}`: Remove an associated IP Access Control List from a Trunk
- `ListOriginationUrl` — `GET /v1/Trunks/{TrunkSid}/OriginationUrls`
- `CreateOriginationUrl` — `POST /v1/Trunks/{TrunkSid}/OriginationUrls`
- `FetchOriginationUrl` — `GET /v1/Trunks/{TrunkSid}/OriginationUrls/{Sid}`
- `UpdateOriginationUrl` — `POST /v1/Trunks/{TrunkSid}/OriginationUrls/{Sid}`
- `DeleteOriginationUrl` — `DELETE /v1/Trunks/{TrunkSid}/OriginationUrls/{Sid}`
- `ListPhoneNumber` — `GET /v1/Trunks/{TrunkSid}/PhoneNumbers`
- `CreatePhoneNumber` — `POST /v1/Trunks/{TrunkSid}/PhoneNumbers`
- `FetchPhoneNumber` — `GET /v1/Trunks/{TrunkSid}/PhoneNumbers/{Sid}`
- `DeletePhoneNumber` — `DELETE /v1/Trunks/{TrunkSid}/PhoneNumbers/{Sid}`
- `FetchRecording` — `GET /v1/Trunks/{TrunkSid}/Recording`
- `UpdateRecording` — `POST /v1/Trunks/{TrunkSid}/Recording`

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_trunking_v1-1.55.0-openapi/`.
