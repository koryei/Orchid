---
name: apisguru-apis-twinehealth-com-v7-78-1-openapi
description: Call the Fitbit Plus API API (version v7.78.1, 62 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twinehealth.com-v7.78.1-openapi. Use when a task mentions Fitbit Plus API or operations such as createAction, fetchAction, updateAction.
---

# Fitbit Plus API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Fitbit Plus API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twinehealth.com-v7.78.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twinehealth.com-v7.78.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.twinehealth.com/pub`.
4. Authentication: OAuth 2.0 (`OAuth2`).

## Operations (25 of 62 shown)

- `createAction` — `POST /action`: Create action
- `fetchAction` — `GET /action/{id}`: Get an action
- `updateAction` — `PATCH /action/{id}`: Update an action
- `createBundle` — `POST /bundle`: Create bundle
- `fetchBundle` — `GET /bundle/{id}`: Get a bundle
- `updateBundle` — `PATCH /bundle/{id}`: Update a bundle
- `fetchCalendarEvents` — `GET /calendar_event`: List calendar events
- `createCalendarEvent` — `POST /calendar_event`: Create calendar event
- `fetchCalendarEvent` — `GET /calendar_event/{id}`: Get a calendar event
- `deleteCalendarEvent` — `DELETE /calendar_event/{id}`: Delete a calendar event
- `updateCalendarEvent` — `PATCH /calendar_event/{id}`: Update a calendar event
- `createCalendarEventResponse` — `POST /calendar_event_response`: Create calendar event response
- `fetchCoaches` — `GET /coach`: List coaches
- `fetchCoach` — `GET /coach/{id}`: Get a coach
- `fetchEmailHistories` — `GET /email_history`: List email histories
- `fetchEmailHistory` — `GET /email_history/{id}`: Get an email history
- `fetchGroups` — `GET /group`: List groups
- `createGroup` — `POST /group`: Create a group
- `fetchGroup` — `GET /group/{id}`: Get a group
- `fetchHealthProfiles` — `GET /health_profile`: List health profiles
- `fetchHealthProfile` — `GET /health_profile/{id}`: Get a health profile
- `fetchHealthProfileAnswers` — `GET /health_profile_answer`: List health profile answers
- `fetchHealthProfileAnswer` — `GET /health_profile_answer/{id}`: Get a health profile answer
- `fetchHealthProfileQuestions` — `GET /health_profile_question`: List health profile questions
- `fetchHealthProfileQuestion` — `GET /health_profile_question/{id}`: Get a health profile question

## Verify

Run `bun test` inside `packages/apisguru-apis-twinehealth.com-v7.78.1-openapi/`.
