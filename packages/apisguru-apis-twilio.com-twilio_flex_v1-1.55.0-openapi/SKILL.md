---
name: apisguru-apis-twilio-com-twilio-flex-v1-1-55-0-openapi
description: Call the Twilio - Flex API (version 1.55.0, 50 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-twilioflexv1-1.55.0-openapi. Use when a task mentions Twilio - Flex or operations such as ListChannel, CreateChannel, FetchChannel.
---

# Twilio - Flex

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Flex API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_flex_v1-1.55.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_flex_v1-1.55.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://flex-api.twilio.com`.
4. Authentication: HTTP Basic (`accountSidauthToken`).

## Operations (25 of 50 shown)

- `ListChannel` — `GET /v1/Channels`
- `CreateChannel` — `POST /v1/Channels`
- `FetchChannel` — `GET /v1/Channels/{Sid}`
- `DeleteChannel` — `DELETE /v1/Channels/{Sid}`
- `FetchConfiguration` — `GET /v1/Configuration`
- `ListFlexFlow` — `GET /v1/FlexFlows`
- `CreateFlexFlow` — `POST /v1/FlexFlows`
- `FetchFlexFlow` — `GET /v1/FlexFlows/{Sid}`
- `UpdateFlexFlow` — `POST /v1/FlexFlows/{Sid}`
- `DeleteFlexFlow` — `DELETE /v1/FlexFlows/{Sid}`
- `ListInsightsConversations` — `GET /v1/Insights/Conversations`: To get conversation with segment id
- `ListInsightsAssessments` — `GET /v1/Insights/QualityManagement/Assessments`: Get assessments done for a conversation by logged in user
- `CreateInsightsAssessments` — `POST /v1/Insights/QualityManagement/Assessments`: Add assessments against conversation to dynamo db.
- `ListInsightsAssessmentsComment` — `GET /v1/Insights/QualityManagement/Assessments/Comments`: To create a comment assessment for a conversation
- `CreateInsightsAssessmentsComment` — `POST /v1/Insights/QualityManagement/Assessments/Comments`: To create a comment assessment for a conversation
- `UpdateInsightsAssessments` — `POST /v1/Insights/QualityManagement/Assessments/{AssessmentSid}`: Update a specific Assessment assessed earlier
- `ListInsightsQuestionnairesCategory` — `GET /v1/Insights/QualityManagement/Categories`: To get all the categories
- `CreateInsightsQuestionnairesCategory` — `POST /v1/Insights/QualityManagement/Categories`: To create a category for Questions
- `UpdateInsightsQuestionnairesCategory` — `POST /v1/Insights/QualityManagement/Categories/{CategorySid}`: To update the category for Questions
- `DeleteInsightsQuestionnairesCategory` — `DELETE /v1/Insights/QualityManagement/Categories/{CategorySid}`
- `ListInsightsQuestionnaires` — `GET /v1/Insights/QualityManagement/Questionnaires`: To get all questionnaires with questions
- `CreateInsightsQuestionnaires` — `POST /v1/Insights/QualityManagement/Questionnaires`: To create a Questionnaire
- `FetchInsightsQuestionnaires` — `GET /v1/Insights/QualityManagement/Questionnaires/{QuestionnaireSid}`: To get the Questionnaire Detail
- `UpdateInsightsQuestionnaires` — `POST /v1/Insights/QualityManagement/Questionnaires/{QuestionnaireSid}`: To update the questionnaire
- `DeleteInsightsQuestionnaires` — `DELETE /v1/Insights/QualityManagement/Questionnaires/{QuestionnaireSid}`: To delete the questionnaire

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_flex_v1-1.55.0-openapi/`.
