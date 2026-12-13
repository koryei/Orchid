---
name: apisguru-apis-googleapis-com-calendar-v3-openapi
description: Call the Calendar API API (version v3, 37 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-calendar-v3-openapi. Use when a task mentions Calendar API or operations such as calendar.calendars.insert, calendar.calendars.get, calendar.calendars.update.
---

# Calendar API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Calendar API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-calendar-v3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-calendar-v3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://www.googleapis.com/calendar/v3`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 37 shown)

- `calendar.calendars.insert` — `POST /calendars`: Creates a secondary calendar.
- `calendar.calendars.get` — `GET /calendars/{calendarId}`: Returns metadata for a calendar.
- `calendar.calendars.update` — `PUT /calendars/{calendarId}`: Updates metadata for a calendar.
- `calendar.calendars.delete` — `DELETE /calendars/{calendarId}`: Deletes a secondary calendar.
- `calendar.calendars.patch` — `PATCH /calendars/{calendarId}`: Updates metadata for a calendar.
- `calendar.acl.list` — `GET /calendars/{calendarId}/acl`: Returns the rules in the access control list for the calendar.
- `calendar.acl.insert` — `POST /calendars/{calendarId}/acl`: Creates an access control rule.
- `calendar.acl.watch` — `POST /calendars/{calendarId}/acl/watch`: Watch for changes to ACL resources.
- `calendar.acl.get` — `GET /calendars/{calendarId}/acl/{ruleId}`: Returns an access control rule.
- `calendar.acl.update` — `PUT /calendars/{calendarId}/acl/{ruleId}`: Updates an access control rule.
- `calendar.acl.delete` — `DELETE /calendars/{calendarId}/acl/{ruleId}`: Deletes an access control rule.
- `calendar.acl.patch` — `PATCH /calendars/{calendarId}/acl/{ruleId}`: Updates an access control rule.
- `calendar.calendars.clear` — `POST /calendars/{calendarId}/clear`: Clears a primary calendar.
- `calendar.events.list` — `GET /calendars/{calendarId}/events`: Returns events on the specified calendar.
- `calendar.events.insert` — `POST /calendars/{calendarId}/events`: Creates an event.
- `calendar.events.import` — `POST /calendars/{calendarId}/events/import`: Imports an event.
- `calendar.events.quickAdd` — `POST /calendars/{calendarId}/events/quickAdd`: Creates an event based on a simple text string.
- `calendar.events.watch` — `POST /calendars/{calendarId}/events/watch`: Watch for changes to Events resources.
- `calendar.events.get` — `GET /calendars/{calendarId}/events/{eventId}`: Returns an event based on its Google Calendar ID.
- `calendar.events.update` — `PUT /calendars/{calendarId}/events/{eventId}`: Updates an event.
- `calendar.events.delete` — `DELETE /calendars/{calendarId}/events/{eventId}`: Deletes an event.
- `calendar.events.patch` — `PATCH /calendars/{calendarId}/events/{eventId}`: Updates an event.
- `calendar.events.instances` — `GET /calendars/{calendarId}/events/{eventId}/instances`: Returns instances of the specified recurring event.
- `calendar.events.move` — `POST /calendars/{calendarId}/events/{eventId}/move`: Moves an event to another calendar, i.e.
- `calendar.channels.stop` — `POST /channels/stop`: Stop watching resources through this channel

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-calendar-v3-openapi/`.
