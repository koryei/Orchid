---
name: apisguru-apis-amazonaws-com-chime-sdk-voice-2022-08-03-openapi
description: Call the Amazon Chime SDK Voice API (version 2022-08-03, 93 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-chime-sdk-voice-2022-08-03-openapi. Use when a task mentions Amazon Chime SDK Voice or operations such as AssociatePhoneNumbersWithVoiceConnector, AssociatePhoneNumbersWithVoiceConnectorGroup, BatchDeletePhoneNumber.
---

# Amazon Chime SDK Voice

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Chime SDK Voice API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-chime-sdk-voice-2022-08-03-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-chime-sdk-voice-2022-08-03-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://voice-chime.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 93 shown)

- `AssociatePhoneNumbersWithVoiceConnector` — `POST /voice-connectors/{voiceConnectorId}#operation=associate-phone-numbers`: Associates phone numbers with the specified Amazon Chime SDK Voice Connector.
- `AssociatePhoneNumbersWithVoiceConnectorGroup` — `POST /voice-connector-groups/{voiceConnectorGroupId}#operation=associate-phone-numbers`: Associates phone numbers with the specified Amazon Chime SDK Voice Connector group.
- `BatchDeletePhoneNumber` — `POST /phone-numbers#operation=batch-delete`: Moves phone numbers into the Deletion queue .
- `BatchUpdatePhoneNumber` — `POST /phone-numbers#operation=batch-update`: Updates one or more phone numbers.
- `ListPhoneNumberOrders` — `GET /phone-number-orders`: Lists the phone numbers for an administrator's Amazon Chime SDK account.
- `CreatePhoneNumberOrder` — `POST /phone-number-orders`: Creates an order for phone numbers to be provisioned.
- `ListProxySessions` — `GET /voice-connectors/{voiceConnectorId}/proxy-sessions`: Lists the proxy sessions for the specified Amazon Chime SDK Voice Connector.
- `CreateProxySession` — `POST /voice-connectors/{voiceConnectorId}/proxy-sessions`: Creates a proxy session for the specified Amazon Chime SDK Voice Connector for the specified…
- `ListSipMediaApplications` — `GET /sip-media-applications`: Lists the SIP media applications under the administrator's AWS account.
- `CreateSipMediaApplication` — `POST /sip-media-applications`: Creates a SIP media application.
- `CreateSipMediaApplicationCall` — `POST /sip-media-applications/{sipMediaApplicationId}/calls`: Creates an outbound call to a phone number from the phone number specified in the request, and it…
- `ListSipRules` — `GET /sip-rules`: Lists the SIP rules under the administrator's AWS account.
- `CreateSipRule` — `POST /sip-rules`: Creates a SIP rule, which can be used to run a SIP media application as a target for a specific…
- `ListVoiceConnectors` — `GET /voice-connectors`: Lists the Amazon Chime SDK Voice Connectors in the administrators AWS account.
- `CreateVoiceConnector` — `POST /voice-connectors`: Creates an Amazon Chime SDK Voice Connector.
- `ListVoiceConnectorGroups` — `GET /voice-connector-groups`: Lists the Amazon Chime SDK Voice Connector groups in the administrator's AWS account.
- `CreateVoiceConnectorGroup` — `POST /voice-connector-groups`: Creates an Amazon Chime SDK Voice Connector group under the administrator's AWS account.
- `CreateVoiceProfile` — `POST /voice-profiles`: Creates a voice profile, which consists of an enrolled user and their latest voice print.
- `ListVoiceProfileDomains` — `GET /voice-profile-domains`: Lists the specified voice profile domains in the administrator's AWS account.
- `CreateVoiceProfileDomain` — `POST /voice-profile-domains`: Creates a voice profile domain, a collection of voice profiles, their voice prints, and encrypted…
- `GetPhoneNumber` — `GET /phone-numbers/{phoneNumberId}`: Retrieves details for the specified phone number ID, such as associations, capabilities, and…
- `UpdatePhoneNumber` — `POST /phone-numbers/{phoneNumberId}`: Updates phone number details, such as product type or calling name, for the specified phone number…
- `DeletePhoneNumber` — `DELETE /phone-numbers/{phoneNumberId}`: Moves the specified phone number into the Deletion queue .
- `GetProxySession` — `GET /voice-connectors/{voiceConnectorId}/proxy-sessions/{proxySessionId}`: Retrieves the specified proxy session details for the specified Amazon Chime SDK Voice Connector.
- `UpdateProxySession` — `POST /voice-connectors/{voiceConnectorId}/proxy-sessions/{proxySessionId}`: Updates the specified proxy session details, such as voice or SMS capabilities.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-chime-sdk-voice-2022-08-03-openapi/`.
