---
name: apisguru-apis-twilio-com-twilio-autopilot-v1-1-53-0-openapi
description: Call the Twilio - Autopilot API (version 1.53.0, 52 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-twilioautopilotv1-1.53.0-openapi. Use when a task mentions Twilio - Autopilot or operations such as ListAssistant, CreateAssistant, UpdateRestoreAssistant.
---

# Twilio - Autopilot

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Autopilot API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_autopilot_v1-1.53.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_autopilot_v1-1.53.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://autopilot.twilio.com`.
4. Authentication: HTTP Basic (`accountSidauthToken`).

## Operations (25 of 52 shown)

- `ListAssistant` — `GET /v1/Assistants`
- `CreateAssistant` — `POST /v1/Assistants`
- `UpdateRestoreAssistant` — `POST /v1/Assistants/Restore`
- `FetchDefaults` — `GET /v1/Assistants/{AssistantSid}/Defaults`
- `UpdateDefaults` — `POST /v1/Assistants/{AssistantSid}/Defaults`
- `FetchDialogue` — `GET /v1/Assistants/{AssistantSid}/Dialogues/{Sid}`
- `ListFieldType` — `GET /v1/Assistants/{AssistantSid}/FieldTypes`
- `CreateFieldType` — `POST /v1/Assistants/{AssistantSid}/FieldTypes`
- `ListFieldValue` — `GET /v1/Assistants/{AssistantSid}/FieldTypes/{FieldTypeSid}/FieldValues`
- `CreateFieldValue` — `POST /v1/Assistants/{AssistantSid}/FieldTypes/{FieldTypeSid}/FieldValues`
- `FetchFieldValue` — `GET /v1/Assistants/{AssistantSid}/FieldTypes/{FieldTypeSid}/FieldValues/{Sid}`
- `DeleteFieldValue` — `DELETE /v1/Assistants/{AssistantSid}/FieldTypes/{FieldTypeSid}/FieldValues/{Sid}`
- `FetchFieldType` — `GET /v1/Assistants/{AssistantSid}/FieldTypes/{Sid}`
- `UpdateFieldType` — `POST /v1/Assistants/{AssistantSid}/FieldTypes/{Sid}`
- `DeleteFieldType` — `DELETE /v1/Assistants/{AssistantSid}/FieldTypes/{Sid}`
- `ListModelBuild` — `GET /v1/Assistants/{AssistantSid}/ModelBuilds`
- `CreateModelBuild` — `POST /v1/Assistants/{AssistantSid}/ModelBuilds`
- `FetchModelBuild` — `GET /v1/Assistants/{AssistantSid}/ModelBuilds/{Sid}`
- `UpdateModelBuild` — `POST /v1/Assistants/{AssistantSid}/ModelBuilds/{Sid}`
- `DeleteModelBuild` — `DELETE /v1/Assistants/{AssistantSid}/ModelBuilds/{Sid}`
- `ListQuery` — `GET /v1/Assistants/{AssistantSid}/Queries`
- `CreateQuery` — `POST /v1/Assistants/{AssistantSid}/Queries`
- `FetchQuery` — `GET /v1/Assistants/{AssistantSid}/Queries/{Sid}`
- `UpdateQuery` — `POST /v1/Assistants/{AssistantSid}/Queries/{Sid}`
- `DeleteQuery` — `DELETE /v1/Assistants/{AssistantSid}/Queries/{Sid}`

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_autopilot_v1-1.53.0-openapi/`.
