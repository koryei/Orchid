---
name: apisguru-apis-getgo-com-gotowebinar-1-0-0-swagger
description: Call the GoToWebinar API (version 1.0.0, 38 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-getgo.com-gotowebinar-1.0.0-swagger. Use when a task mentions GoToWebinar, webinars, registrants, attendees, panelists or co-organizers, or operations such as getAllAccountWebinars, getUpcomingWebinars, createWebinar or getPolls.
---

# GoToWebinar

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the GoToWebinar API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Trigger phrases that mean "use this package":

- "List my upcoming webinars" or "what webinars are scheduled?" → `getUpcomingWebinars` or `getAllWebinars`.
- "Show past or completed webinars" → `getHistoricalWebinars`.
- "List an account's webinars for a date range" → `getAllAccountWebinars`.
- "Create a webinar" or "schedule a webinar" → `createWebinar`.
- "Change a webinar's subject, time or description" → `updateWebinar`.
- "Cancel a webinar" or "delete a webinar" → `cancelWebinar`.
- "Register someone for a webinar" or "sign up an attendee" → `createRegistrant` (check `getRegistrationFields` first).
- "Who registered?" / "Drop a registrant" → `getAllRegistrantsForWebinar`, `getRegistrant`, `deleteRegistrant`.
- "Who attended the session?" → `getOrganizerSessions`, `getAllSessions`, `getWebinarSession`, `getAttendees`, `getAttendee`.
- "What did people answer in the polls or surveys?" → `getPolls`, `getSurveys`, `getAttendeePollAnswers`, `getAttendeeSurveyAnswers`.
- "What questions were asked?" → `getQuestions`, `getAttendeeQuestions`.
- "How did the webinar perform?" → `getPerformanceForAllWebinarSessions` or `getPerformance`.
- "Add or remove a co-organizer or panelist" → `createCoorganizers`, `deleteCoorganizer`, `createPanelists`, `deleteWebinarPanelist`.
- "Set up the audio conference" → `getAudioInformation`, `updateAudioInformation`.

Do not use it for other GoTo products (GoToMeeting, GoToConnect); this package only covers the GoToWebinar endpoints listed below.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-getgo.com-gotowebinar-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id). Create a client with `createClient` or `new OrchidClient(options)` and pass an `accessToken`.
2. MCP: the tools live in `packages/apisguru-apis-getgo.com-gotowebinar-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema, and `createMcpServer(client)` gives you `listTools()` and `callTool(name, input)`.
3. Base URL: `https://api.getgo.com/G2W/rest`.
4. Authentication: an access token in the `Authorization` header. Every operation declares it as a required header parameter; the document defines no security scheme of its own.
5. Extras: `refreshAccessToken`, `timeoutMs`, `maxRetries` and `fetch` are all `ClientOptions`, so you can inject a token refresh, a timeout or a test double.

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

The remaining 13 operations (registrant detail, sessions, attendees, polls, questions and surveys) are listed in the package [README](README.md) and in `SDK_ENDPOINTS`.

## Example

```ts
import { createClient } from "@orchid/apisguru-apis-getgo.com-gotowebinar-1.0.0-swagger";

const client = createClient({ accessToken: process.env.GOTOWEBINAR_TOKEN });
const upcoming = await client.getUpcomingWebinars({ organizerKey: 987654321 });
```

Through MCP:

```ts
import { MCP_TOOLS } from "@orchid/apisguru-apis-getgo.com-gotowebinar-1.0.0-swagger";

const tool = MCP_TOOLS.find((entry) => entry.name === "list_upcoming_webinars");
const result = await tool?.handler({ organizerKey: 987654321 });
```

## Verify

Run `bun test` inside `packages/apisguru-apis-getgo.com-gotowebinar-1.0.0-swagger/`, and `bun run typecheck` for the strict TypeScript check.
