---
name: apisguru-apis-letmc-com-diary-v3-diary-openapi
description: Call the agentOS API V3, Diary Call Group API (version v3-diary, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-letmc.com-diary-v3-diary-openapi. Use when a task mentions agentOS API V3, Diary Call Group or operations such as DiaryControllerGetAllocations, DiaryControllerGetAppointment, DiaryControllerPutAppointment.
---

# agentOS API V3, Diary Call Group

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the agentOS API V3, Diary Call Group API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-letmc.com-diary-v3-diary-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-letmc.com-diary-v3-diary-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://live-api.letmc.com`.
4. Authentication: API key (`apiKey`), HTTP Basic (`basic`).

## Operations (13)

- `DiaryControllerGetAllocations` — `GET /v3/diary/{shortName}/allocations`: Get a list of all available allocations for a date + 7 days for a specified appointment type
- `DiaryControllerGetAppointment` — `GET /v3/diary/{shortName}/appointment`: Get an appointment by ID
- `DiaryControllerPutAppointment` — `PUT /v3/diary/{shortName}/appointment`: Update an existing appointment using its unique identifier
- `DiaryControllerPostAppointment` — `POST /v3/diary/{shortName}/appointment`: Post an appointment into a valid diary allocation
- `DiaryControllerDeleteAppointment` — `DELETE /v3/diary/{shortName}/appointment`: Delete an existing appointment using its unique identifier
- `DiaryControllerAddFeedback` — `POST /v3/diary/{shortName}/appointment/feedback`: Submit appointment feedback
- `DiaryControllerCancelAppointment` — `PATCH /v3/diary/{shortName}/appointment/{appointmentID}/cancel`: Cancel an existing appointment using its unique identifier
- `DiaryControllerGetAppointmentsBetweenDates` — `GET /v3/diary/{shortName}/appointmentsbetweendates`: A collection of diary appointments linked to a company filtered between specific dates and by…
- `DiaryControllerGetAppointmentTypes` — `GET /v3/diary/{shortName}/appointmenttypes`: A collection of all diary appointment types
- `CompanyControllerGetBranches` — `GET /v3/diary/{shortName}/company/branches`: All branches defined for a company
- `GET /v3/diary/{shortName}/company/branches/{branchID}`: Get a specific branch given its unique Object ID (OID)
- `DiaryControllerGetRecurringAppointments` — `GET /v3/diary/{shortName}/recurringappointment`: Retrieves all recurring appointments:-
- `DiaryControllerSearchGuest` — `GET /v3/diary/{shortname}/{branchID}/guest/search`: Match Guest Parameters with existing applicants

## Verify

Run `bun test` inside `packages/apisguru-apis-letmc.com-diary-v3-diary-openapi/`.
