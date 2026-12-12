---
name: apisguru-apis-getgo-com-gotowebinar-1-0-0-swagger
description: Call the GoToWebinar API (version 1.0.0, 38 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-getgo.com-gotowebinar-1.0.0-swagger. Use when a task mentions GoToWebinar or operations such as getAllAccountWebinars, getHistoricalWebinars, getOrganizerSessions.
---

# GoToWebinar

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the GoToWebinar API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-getgo.com-gotowebinar-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-getgo.com-gotowebinar-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.getgo.com/G2W/rest`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 38 shown)

- `getAllAccountWebinars` — `GET /accounts/{accountKey}/webinars`: Get all webinars for an account
- `getHistoricalWebinars` — `GET /organizers/{organizerKey}/historicalWebinars`: Get historical webinars
- `getOrganizerSessions` — `GET /organizers/{organizerKey}/sessions`: Get organizer sessions
- `getUpcomingWebinars` — `GET /organizers/{organizerKey}/upcomingWebinars`: Get upcoming webinars
- `getAllWebinars` — `GET /organizers/{organizerKey}/webinars`: Get all webinars
- `createWebinar` — `POST /organizers/{organizerKey}/webinars`: Create webinar
- `getWebinar` — `GET /organizers/{organizerKey}/webinars/{webinarKey}`: Get webinar
- `updateWebinar` — `PUT /organizers/{organizerKey}/webinars/{webinarKey}`: Update webinar
- `cancelWebinar` — `DELETE /organizers/{organizerKey}/webinars/{webinarKey}`: Cancel webinar
- `getAttendeesForAllWebinarSessions` — `GET /organizers/{organizerKey}/webinars/{webinarKey}/attendees`: Get attendees for all webinar sessions
- `getAudioInformation` — `GET /organizers/{organizerKey}/webinars/{webinarKey}/audio`: Get audio information
- `updateAudioInformation` — `POST /organizers/{organizerKey}/webinars/{webinarKey}/audio`: Update audio information
- `getCoorganizers` — `GET /organizers/{organizerKey}/webinars/{webinarKey}/coorganizers`: Get co-organizers
- `createCoorganizers` — `POST /organizers/{organizerKey}/webinars/{webinarKey}/coorganizers`: Create co-organizers
- `deleteCoorganizer` — `DELETE /organizers/{organizerKey}/webinars/{webinarKey}/coorganizers/{coorganizerKey}`: Delete co-organizer
- `resendCoorganizerInvitation` — `POST /organizers/{organizerKey}/webinars/{webinarKey}/coorganizers/{coorganizerKey}/resendInvitation`: Resend invitation
- `getWebinarMeetingTimes` — `GET /organizers/{organizerKey}/webinars/{webinarKey}/meetingtimes`: Get webinar meeting times
- `getPanelists` — `GET /organizers/{organizerKey}/webinars/{webinarKey}/panelists`: Get webinar panelists
- `createPanelists` — `POST /organizers/{organizerKey}/webinars/{webinarKey}/panelists`: Create Panelists
- `deleteWebinarPanelist` — `DELETE /organizers/{organizerKey}/webinars/{webinarKey}/panelists/{panelistKey}`: Delete webinar panelist
- `resendPanelistInvitation` — `POST /organizers/{organizerKey}/webinars/{webinarKey}/panelists/{panelistKey}/resendInvitation`: Resend panelist invitation
- `getPerformanceForAllWebinarSessions` — `GET /organizers/{organizerKey}/webinars/{webinarKey}/performance`: Get performance for all webinar sessions
- `getAllRegistrantsForWebinar` — `GET /organizers/{organizerKey}/webinars/{webinarKey}/registrants`: Get registrants
- `createRegistrant` — `POST /organizers/{organizerKey}/webinars/{webinarKey}/registrants`: Create registrant
- `getRegistrationFields` — `GET /organizers/{organizerKey}/webinars/{webinarKey}/registrants/fields`: Get registration fields

## Verify

Run `bun test` inside `packages/apisguru-apis-getgo.com-gotowebinar-1.0.0-swagger/`.
