---
name: apisguru-apis-slmonitor-com-2-1-openapi
description: Call the SafetyLine API (version 2.1, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-slmonitor.com-2.1-openapi. Use when a task mentions SafetyLine or operations such as ApiGetUser, ApiGetUsers, ApiGetUser2.
---

# SafetyLine

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SafetyLine API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-slmonitor.com-2.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-slmonitor.com-2.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.slmonitor.com`.
4. Authentication: OAuth 2.0 (`EmailLogin`), OAuth 2.0 (`MicrosoftLogin`), HTTP Basic (`Pin`).

## Operations (16)

- `ApiGetUser` — `GET /api/v2.1/companies/{companyId}/me`: Get the authenticated user
- `ApiGetUsers` — `GET /api/v2.1/companies/{companyId}/users`: Get all the users
- `ApiGetUser2` — `GET /api/v2.1/companies/{companyId}/users/{uniqueUserId}`: Get the user's profile
- `ApiCheckIn` — `POST /api/v2.1/companies/{companyId}/users/{uniqueUserId}/checkin`: Check in
- `ApiCheckInWithAudio` — `POST /api/v2.1/companies/{companyId}/users/{uniqueUserId}/checkin-audio`: Check in with an audio recording
- `ApiCheckInWithText` — `POST /api/v2.1/companies/{companyId}/users/{uniqueUserId}/checkin-text`: Check in with a text report
- `ApiEmergency` — `POST /api/v2.1/companies/{companyId}/users/{uniqueUserId}/emergency`: Declare an emergency
- `ApiEmergencyWithAudio` — `POST /api/v2.1/companies/{companyId}/users/{uniqueUserId}/emergency-audio`: Declare an emergency with an audio recording
- `ApiEmergencyWithText` — `POST /api/v2.1/companies/{companyId}/users/{uniqueUserId}/emergency-text`: Declare an emergency with a text report
- `ApiEnd` — `POST /api/v2.1/companies/{companyId}/users/{uniqueUserId}/end`: End monitoring
- `ApiEndWithAudio` — `POST /api/v2.1/companies/{companyId}/users/{uniqueUserId}/end-audio`: End monitoring with an audio recording
- `ApiEndWithText` — `POST /api/v2.1/companies/{companyId}/users/{uniqueUserId}/end-text`: End monitoring with a text report
- `ApiUpdateItinerary` — `PUT /api/v2.1/companies/{companyId}/users/{uniqueUserId}/itinerary`: Update the itinerary
- `ApiUpdateItineraryFile` — `PUT /api/v2.1/companies/{companyId}/users/{uniqueUserId}/itinerary-file`: Update the itinerary file
- `ApiReportLocation` — `POST /api/v2.1/companies/{companyId}/users/{uniqueUserId}/location`: Report a location
- `ApiReportText` — `POST /api/v2.1/companies/{companyId}/users/{uniqueUserId}/text`: Send a text message

## Verify

Run `bun test` inside `packages/apisguru-apis-slmonitor.com-2.1-openapi/`.
