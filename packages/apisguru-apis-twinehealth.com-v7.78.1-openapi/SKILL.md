---
name: apisguru-apis-twinehealth-com-v7-78-1-openapi
description: Call the Fitbit Plus API (version v7.78.1, 62 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twinehealth.com-v7.78.1-openapi. Use when a task mentions Fitbit Plus, Twine Health, patients, coaches, groups, calendar events, health profiles, plan summaries, metrics, results or rewards.
---

# Fitbit Plus API

<!-- orchid-docs: polished -->

## When to use this

Use this package when a task is about the Fitbit Plus (Twine Health) API and you want
typed calls or ready-made MCP tools instead of hand-written HTTP. Typical requests:

- "List the patients in this organization" or "Get patient `<id>`" (`fetchPatients`,
  `fetchPatient`).
- "Create a patient", "Update a patient" or "Upsert a patient by identifier"
  (`createPatient`, `updatePatient`, `upsertPatient`).
- "Which coaches and groups is this patient in?" (`fetchPatientCoaches`,
  `fetchPatientGroups`).
- "Book a calendar event for a patient", "Mark it completed" or "Delete it"
  (`createCalendarEvent`, `updateCalendarEvent`, `deleteCalendarEvent`).
- "Record that the attendee accepted the meeting" (`createCalendarEventResponse`).
- "Show this patient's health profile, questions and answers" (`fetchHealthProfiles`,
  `fetchHealthProfileQuestions`, `fetchHealthProfileAnswers`).
- "Record a blood-pressure or weight reading" (`createPatientHealthMetric`).
- "What is in this patient's plan?" (`fetchPatientPlanSummary`, then the `actions` and
  `bundles` it relates to).
- "List this patient's health results" (`fetchPatientHealthResults`).
- "Set up a reward program, activate it, then allocate, earn and fulfil rewards"
  (`createRewardProgram`, `createRewardProgramActivation`, `createReward`,
  `createRewardEarning`, `createRewardEarningFulfillment`).
- "Get an OAuth token" or "Which groups can this token reach?" (`createToken`,
  `fetchTokenGroups`, `fetchTokenOrganization`).

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twinehealth.com-v7.78.1-openapi/src/client.ts`.
   `createClient({ token })` returns a `TwineHealthClient`; `SDK_ENDPOINTS` lists every
   operation as `{ method, path, operationId }`.
2. MCP: the tools live in `packages/apisguru-apis-twinehealth.com-v7.78.1-openapi/src/mcp.ts`.
   `MCP_TOOLS` has one tool per operation, named `twine_<operationId>`, with a strict Zod
   input schema. Call one with `callTool(name, input, createToolContext({ token }))`.
3. Base URL: `https://api.twinehealth.com/pub` (override with `baseUrl`).
4. Authentication: OAuth 2.0 (`OAuth2`). Get a bearer token from `POST /oauth/token`
   with grant type `client_credentials`, then pass it as `token`.

Requests and responses use JSON:API documents (`{ data, included?, links?, meta? }`).
Write operations take a JSON:API body, for example
`{ data: { type: "group", attributes: { name: "New Group" } } }`.

## Operations

All 62 operations are listed in the package [`README.md`](README.md), in
`SDK_ENDPOINTS` and in `MCP_TOOLS`. The five HTTP verbs in use are `GET`, `POST`, `PUT`,
`PATCH` and `DELETE`.

### Paging and filters

List operations accept `page[number]`, `page[size]`, `page[limit]`, `page[after]` /
`page[cursor]`, `include`, `sort` and `filters`. Each filter entry becomes a literal
`filter[<key>]` query parameter.

Many list operations require at least one filter, as the OpenAPI document states:

- `fetchPatients`: `filter[groups]` or `filter[organization]`.
- `fetchCalendarEvents`: `filter[patient]`, `filter[groups]`, `filter[organization]` or
  `filter[attendees]`.
- `fetchGroups`: `filter[organization]`.
- `fetchHealthProfiles`, `fetchHealthProfileAnswers`, `fetchHealthProfileQuestions`:
  `filter[patient]`, `filter[groups]` or `filter[organization]`.
- `fetchPatientHealthResults` and `fetchRewardEarningFulfillments`: `filter[patient]`.
- `fetchRewardEarnings`: `filter[patient]` and `filter[groups]`.

### Errors and retries

A non-2xx response throws `ApiError` (`status`, `body`). `429`, `502`, `503` and `504` are
retried, each request has a timeout (`timeoutMs`, default 15000), and a supplied
`refreshToken` handles a `401` once, even when several requests fail at the same time.

## Verify

Run `bun test` inside `packages/apisguru-apis-twinehealth.com-v7.78.1-openapi/`.
