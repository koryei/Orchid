---
name: apisguru-apis-twilio-com-twilio-autopilot-v1-1-53-0-openapi
description: Call the Twilio - Autopilot API (version 1.53.0, 52 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package @orchid/apisguru-apis-twilio.com-twilio_autopilot_v1-1.53.0-openapi. Use when a task mentions Twilio - Autopilot or operations such as ListAssistant, CreateAssistant, UpdateRestoreAssistant.
---

# Twilio - Autopilot

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Autopilot API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Concrete cases where this package is the right tool:

- **"List my Twilio Autopilot assistants"** or "how many assistants do I have?" → `list_assistant` (`GET /v1/Assistants`).
- **"Create a new assistant called Support bot"** → `create_assistant` (`POST /v1/Assistants`).
- **"Restore the assistant I deleted"** → `update_restore_assistant` (`POST /v1/Assistants/Restore`).
- **"Add a task named greet to the assistant"** → `create_task` (`POST /v1/Assistants/{AssistantSid}/Tasks`).
- **"Give this task some example phrases"** → `create_sample` (`POST /v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Samples`).
- **"What actions does the task run?"** or "set the task actions" → `fetch_task_actions` / `update_task_actions` (`GET`/`POST /v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Actions`).
- **"Teach the assistant a custom field type"** → `create_field_type`, then `create_field_value` under `FieldTypes/{FieldTypeSid}/FieldValues`.
- **"Test what the assistant understands from this sentence"** → `create_query` (`POST /v1/Assistants/{AssistantSid}/Queries`), then `fetch_query` for the result.
- **"Rebuild the assistant model"** → `create_model_build` (`POST /v1/Assistants/{AssistantSid}/ModelBuilds`).
- **"Change the assistant's style sheet"** → `fetch_style_sheet` / `update_style_sheet` (`GET`/`POST /v1/Assistants/{AssistantSid}/StyleSheet`).
- **"Notify my server when a dialogue starts"** → `create_webhook` (`POST /v1/Assistants/{AssistantSid}/Webhooks`).
- **"How many samples and fields does this task have?"** → `fetch_task_statistics` (`GET /v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Statistics`).

Do not use it for other Twilio products (Messaging, Voice, Verify, Studio): this package only covers Autopilot.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_autopilot_v1-1.53.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_autopilot_v1-1.53.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://autopilot.twilio.com`.
4. Authentication: HTTP Basic, with your Twilio account SID as the user name and your auth token as the password.

A tool name is the operation id in snake case, for example `ListAssistant` becomes `list_assistant`. Tool inputs are strict: an unknown property is rejected rather than ignored.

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

The remaining 27 operations are listed in `SDK_ENDPOINTS` and `MCP_TOOLS`.

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_autopilot_v1-1.53.0-openapi/`.
