---
name: apisguru-apis-amazonaws-com-connect-2017-08-08-openapi
description: Call the Amazon Connect Service API (version 2017-08-08, 197 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-connect-2017-08-08-openapi. Use when a task mentions Amazon Connect Service or operations such as ActivateEvaluationForm, AssociateApprovedOrigin, AssociateBot.
---

# Amazon Connect Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Connect Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-connect-2017-08-08-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-connect-2017-08-08-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://connect.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 197 shown)

- `ActivateEvaluationForm` — `POST /evaluation-forms/{InstanceId}/{EvaluationFormId}/activate`: Activates an evaluation form in the specified Amazon Connect instance.
- `AssociateApprovedOrigin` — `PUT /instance/{InstanceId}/approved-origin`: This API is in preview release for Amazon Connect and is subject to change.
- `AssociateBot` — `PUT /instance/{InstanceId}/bot`: This API is in preview release for Amazon Connect and is subject to change.
- `DisassociateBot` — `POST /instance/{InstanceId}/bot`: This API is in preview release for Amazon Connect and is subject to change.
- `AssociateDefaultVocabulary` — `PUT /default-vocabulary/{InstanceId}/{LanguageCode}`: Associates an existing vocabulary as the default.
- `AssociateInstanceStorageConfig` — `PUT /instance/{InstanceId}/storage-config`: This API is in preview release for Amazon Connect and is subject to change.
- `AssociateLambdaFunction` — `PUT /instance/{InstanceId}/lambda-function`: This API is in preview release for Amazon Connect and is subject to change.
- `AssociateLexBot` — `PUT /instance/{InstanceId}/lex-bot`: This API is in preview release for Amazon Connect and is subject to change.
- `AssociatePhoneNumberContactFlow` — `PUT /phone-number/{PhoneNumberId}/contact-flow`: Associates a flow with a phone number claimed to your Amazon Connect instance.
- `AssociateQueueQuickConnects` — `POST /queues/{InstanceId}/{QueueId}/associate-quick-connects`: This API is in preview release for Amazon Connect and is subject to change.
- `AssociateRoutingProfileQueues` — `POST /routing-profiles/{InstanceId}/{RoutingProfileId}/associate-queues`: Associates a set of queues with a routing profile.
- `AssociateSecurityKey` — `PUT /instance/{InstanceId}/security-key`: This API is in preview release for Amazon Connect and is subject to change.
- `ClaimPhoneNumber` — `POST /phone-number/claim`: Claims an available phone number to your Amazon Connect instance or traffic distribution group.
- `ListAgentStatuses` — `GET /agent-status/{InstanceId}`: This API is in preview release for Amazon Connect and is subject to change.
- `CreateAgentStatus` — `PUT /agent-status/{InstanceId}`: This API is in preview release for Amazon Connect and is subject to change.
- `CreateContactFlow` — `PUT /contact-flows/{InstanceId}`: Creates a flow for the specified Amazon Connect instance.
- `CreateContactFlowModule` — `PUT /contact-flow-modules/{InstanceId}`: Creates a flow module for the specified Amazon Connect instance.
- `ListEvaluationForms` — `GET /evaluation-forms/{InstanceId}`: Lists evaluation forms in the specified Amazon Connect instance.
- `CreateEvaluationForm` — `PUT /evaluation-forms/{InstanceId}`: Creates an evaluation form in the specified Amazon Connect instance.
- `CreateHoursOfOperation` — `PUT /hours-of-operations/{InstanceId}`: This API is in preview release for Amazon Connect and is subject to change.
- `ListInstances` — `GET /instance`: This API is in preview release for Amazon Connect and is subject to change.
- `CreateInstance` — `PUT /instance`: This API is in preview release for Amazon Connect and is subject to change.
- `ListIntegrationAssociations` — `GET /instance/{InstanceId}/integration-associations`: Provides summary information about the Amazon Web Services resource associations for the specified…
- `CreateIntegrationAssociation` — `PUT /instance/{InstanceId}/integration-associations`: Creates an Amazon Web Services resource association with an Amazon Connect instance.
- `CreateParticipant` — `POST /contact/create-participant`: Adds a new participant into an on-going chat contact.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-connect-2017-08-08-openapi/`.
