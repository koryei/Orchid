---
name: apisguru-apis-getgo-com-gototraining-1-0-0-swagger
description: Call the GoToTraining API (version 1.0.0, 22 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-getgo.com-gototraining-1.0.0-swagger. Use when a task mentions GoToTraining or operations such as getAllOrganisers, getAllTrainings, scheduleTraining.
---

# GoToTraining

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the GoToTraining API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-getgo.com-gototraining-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-getgo.com-gototraining-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.getgo.com/G2T/rest`.
4. Authentication: none declared in the OpenAPI document.

## Operations (22)

- `getAllOrganisers` — `GET /accounts/{accountKey}/organizers`: DEPRECATED: Get Organizers
- `getAllTrainings` — `GET /organizers/{organizerKey}/trainings`: Get Trainings
- `scheduleTraining` — `POST /organizers/{organizerKey}/trainings`: Create Training
- `getTraining` — `GET /organizers/{organizerKey}/trainings/{trainingKey}`: Get Training
- `cancelTraining` — `DELETE /organizers/{organizerKey}/trainings/{trainingKey}`: Delete Training
- `getManageTrainingURL` — `GET /organizers/{organizerKey}/trainings/{trainingKey}/manageUrl`: Get Management URL for Training
- `updateTrainingNameDescription` — `PUT /organizers/{organizerKey}/trainings/{trainingKey}/nameDescription`: Update Training Name and Description
- `getOrganisersForTraining` — `GET /organizers/{organizerKey}/trainings/{trainingKey}/organizers`: Get Training Organizers
- `updateOrganisersForTraining` — `PUT /organizers/{organizerKey}/trainings/{trainingKey}/organizers`: Update Training Organizers
- `getRegistrants` — `GET /organizers/{organizerKey}/trainings/{trainingKey}/registrants`: Get Training Registrants
- `registerForTraining` — `POST /organizers/{organizerKey}/trainings/{trainingKey}/registrants`: Register for Training
- `getRegistrant` — `GET /organizers/{organizerKey}/trainings/{trainingKey}/registrants/{registrantKey}`: Get Registrant
- `cancelRegistration` — `DELETE /organizers/{organizerKey}/trainings/{trainingKey}/registrants/{registrantKey}`: Cancel Registration
- `updateRegistrationSettingsForTraining` — `PUT /organizers/{organizerKey}/trainings/{trainingKey}/registrationSettings`: Update Training Registration Settings
- `getStartUrl` — `GET /organizers/{organizerKey}/trainings/{trainingKey}/startUrl`: Get Start Url
- `updateTrainingTimes` — `PUT /organizers/{organizerKey}/trainings/{trainingKey}/times`: Update Training Times
- `getSessionDetailsForDateRange` — `POST /reports/organizers/{organizerKey}/sessions`: Get Sessions by Date Range
- `getAttendanceDetails` — `GET /reports/organizers/{organizerKey}/sessions/{sessionKey}/attendees`: Get Attendance Details
- `getSessionDetailsForTraining` — `GET /reports/organizers/{organizerKey}/trainings/{trainingKey}`: Get Sessions By Training
- `getRecordingsForTraining` — `GET /trainings/{trainingKey}/recordings`: Get Online Recordings for Training
- `getRecordingDownloadById` — `GET /trainings/{trainingKey}/recordings/{recordingId}`: Get Download for Online Recordings
- `startTraining` — `GET /trainings/{trainingKey}/start`: Start Training

## Verify

Run `bun test` inside `packages/apisguru-apis-getgo.com-gototraining-1.0.0-swagger/`.
