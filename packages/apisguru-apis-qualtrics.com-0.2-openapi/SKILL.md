---
name: apisguru-apis-qualtrics-com-0-2-openapi
description: Call the Qualtrics API API (version 0.2, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-qualtrics.com-0.2-openapi. Use when a task mentions Qualtrics API or operations such as CreateContactInMailinglist, GetDistributions, GenerateDistributionLinks.
---

# Qualtrics API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Qualtrics API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-qualtrics.com-0.2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-qualtrics.com-0.2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://fra1.qualtrics.com/API/v3`.
4. Authentication: API key (`apikey`).

## Operations (8)

- `CreateContactInMailinglist` — `POST /directories/{DirectoryId}/mailinglists/{MailingListId}/contacts`: Create contact in mailing list
- `GetDistributions` — `GET /distributions`: Get distributions for survey
- `GenerateDistributionLinks` — `POST /distributions`: Generate distribution links
- `Retrievedistributionlinks` — `GET /distributions/{DistributionId}/links`: Retrieve distribution links
- `WhenAResponseIsReceived` — `POST /eventsubscriptions/`: Triggers when a response is submitted to a qualtrics survey
- `WebhookDelete` — `DELETE /eventsubscriptions/`: Remove subscription to response event
- `GetEventSubscriptions` — `GET /eventsubscriptions/{SubscriptionId}`: Get event subscriptions
- `GetSurvey` — `GET /survey-definitions/{SurveyId}`: Get survey

## Verify

Run `bun test` inside `packages/apisguru-apis-qualtrics.com-0.2-openapi/`.
