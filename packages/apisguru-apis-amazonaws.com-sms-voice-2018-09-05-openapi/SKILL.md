---
name: apisguru-apis-amazonaws-com-sms-voice-2018-09-05-openapi
description: Call the Amazon Pinpoint SMS and Voice Service API (version 2018-09-05, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-sms-voice-2018-09-05-openapi. Use when a task mentions Amazon Pinpoint SMS and Voice Service or operations such as ListConfigurationSets, CreateConfigurationSet, GetConfigurationSetEventDestinations.
---

# Amazon Pinpoint SMS and Voice Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Pinpoint SMS and Voice Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-sms-voice-2018-09-05-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-sms-voice-2018-09-05-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://sms-voice.pinpoint.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (8)

- `ListConfigurationSets` — `GET /v1/sms-voice/configuration-sets`: List all of the configuration sets associated with your Amazon Pinpoint account in the current…
- `CreateConfigurationSet` — `POST /v1/sms-voice/configuration-sets`: Create a new configuration set.
- `GetConfigurationSetEventDestinations` — `GET /v1/sms-voice/configuration-sets/{ConfigurationSetName}/event-destinations`: Obtain information about an event destination, including the types of events it reports, the…
- `CreateConfigurationSetEventDestination` — `POST /v1/sms-voice/configuration-sets/{ConfigurationSetName}/event-destinations`: Create a new event destination in a configuration set.
- `DeleteConfigurationSet` — `DELETE /v1/sms-voice/configuration-sets/{ConfigurationSetName}`: Deletes an existing configuration set.
- `UpdateConfigurationSetEventDestination` — `PUT /v1/sms-voice/configuration-sets/{ConfigurationSetName}/event-destinations/{EventDestinationName}`: Update an event destination in a configuration set.
- `DeleteConfigurationSetEventDestination` — `DELETE /v1/sms-voice/configuration-sets/{ConfigurationSetName}/event-destinations/{EventDestinationName}`: Deletes an event destination in a configuration set.
- `SendVoiceMessage` — `POST /v1/sms-voice/voice/message`: Create a new voice message and send it to a recipient's phone number.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-sms-voice-2018-09-05-openapi/`.
