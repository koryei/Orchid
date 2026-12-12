---
name: apisguru-apis-citrixonline-com-gotomeeting-1-0-0-swagger
description: Call the GoToMeeting API (version 1.0.0, 26 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-citrixonline.com-gotomeeting-1.0.0-swagger. Use when a task mentions GoToMeeting or operations such as GET /groups, GET /groups/{groupKey}/attendees, GET /groups/{groupKey}/historicalMeetings.
---

# GoToMeeting

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the GoToMeeting API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-citrixonline.com-gotomeeting-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-citrixonline.com-gotomeeting-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.citrixonline.com/G2M/rest`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 26 shown)

- `GET /groups`: Get groups
- `GET /groups/{groupKey}/attendees`: Get attendees by group
- `GET /groups/{groupKey}/historicalMeetings`: Get historical meetings by group
- `GET /groups/{groupKey}/meetings`: DEPRECATED: Get historical meetings by group
- `GET /groups/{groupKey}/organizers`: Get organizers by group
- `POST /groups/{groupKey}/organizers`: Create organizer in group
- `GET /groups/{groupKey}/upcomingMeetings`: Get upcoming meetings by group
- `GET /historicalMeetings`: Get historical meetings
- `GET /meetings`: DEPRECATED: Get historical meetings
- `POST /meetings`: Create meeting
- `GET /meetings/{meetingId}`: Get meeting
- `PUT /meetings/{meetingId}`: Update meeting
- `DELETE /meetings/{meetingId}`: Delete meeting
- `GET /meetings/{meetingId}/attendees`: Get attendees by meeting
- `GET /meetings/{meetingId}/start`: Start meeting
- `GET /organizers`: Get organizer by email / Get all organizers
- `POST /organizers`: Create organizer
- `DELETE /organizers`: Delete organizer by email
- `GET /organizers/{organizerKey}`: Get organizer
- `PUT /organizers/{organizerKey}`: Update organizer
- `DELETE /organizers/{organizerKey}`: Delete organizer
- `GET /organizers/{organizerKey}/attendees`: Get attendees by organizer
- `GET /organizers/{organizerKey}/historicalMeetings`: Get historical meetings by organizer
- `GET /organizers/{organizerKey}/meetings`: DEPRECATED: Get meetings by organizer
- `GET /organizers/{organizerKey}/upcomingMeetings`: Get upcoming meetings by organizer

## Verify

Run `bun test` inside `packages/apisguru-apis-citrixonline.com-gotomeeting-1.0.0-swagger/`.
