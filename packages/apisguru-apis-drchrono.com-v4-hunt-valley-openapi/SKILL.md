---
name: apisguru-apis-drchrono-com-v4-hunt-valley-openapi
description: Call the API API (version v4 (Hunt Valley), 263 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-drchrono.com-v4-hunt-valley-openapi. Use when a task mentions API or operations such as allergieslist, allergiescreate, allergiesread.
---

# API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-drchrono.com-v4-hunt-valley-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-drchrono.com-v4-hunt-valley-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://app.drchrono.com`.
4. Authentication: OAuth 2.0 (`drchronooauth2`).

## Operations (25 of 263 shown)

- `allergieslist` — `GET /api/allergies`: Retrieve or search patient allergies
- `allergiescreate` — `POST /api/allergies`: Create patient allergy
- `allergiesread` — `GET /api/allergies/{id}`: Retrieve an existing patient allergy
- `allergiesupdate` — `PUT /api/allergies/{id}`: Update an existing patient allergy
- `allergiespartialupdate` — `PATCH /api/allergies/{id}`: Update an existing patient allergy
- `amendmentslist` — `GET /api/amendments`: Retrieve or search patient amendments.
- `amendmentscreate` — `POST /api/amendments`: Create patient amendments to a patient's clinical records
- `amendmentsread` — `GET /api/amendments/{id}`: Retrieve an existing patient amendment, you can only interact with amendments created by your API…
- `amendmentsupdate` — `PUT /api/amendments/{id}`: Update an existing patient amendment, you can only interact with amendments created by your API…
- `amendmentsdelete` — `DELETE /api/amendments/{id}`: Delete an existing patient amendment, you can only interact with amendments created by your API…
- `amendmentspartialupdate` — `PATCH /api/amendments/{id}`: Update an existing patient amendment, you can only interact with amendments created by your API…
- `appointmentprofileslist` — `GET /api/appointment_profiles`: Retrieve or search appointment profiles for a doctor's calendar
- `appointmentprofilescreate` — `POST /api/appointment_profiles`: Create appointment profiles for a doctor's calendar
- `appointmentprofilesread` — `GET /api/appointment_profiles/{id}`: Retrieve an existing appointment profile
- `appointmentprofilesupdate` — `PUT /api/appointment_profiles/{id}`: Update an existing appointment profile
- `appointmentprofilesdelete` — `DELETE /api/appointment_profiles/{id}`: Delete an existing appointment profile
- `appointmentprofilespartialupdate` — `PATCH /api/appointment_profiles/{id}`: Update an existing appointment profile
- `appointmenttemplateslist` — `GET /api/appointment_templates`: Retrieve or search appointment templates for a doctor's calendar
- `appointmenttemplatescreate` — `POST /api/appointment_templates`: Create appointment templates for a doctor's calendar
- `appointmenttemplatesread` — `GET /api/appointment_templates/{id}`: Retrieve an existing appointment template
- `appointmenttemplatesupdate` — `PUT /api/appointment_templates/{id}`: Update an existing appointment template
- `appointmenttemplatesdelete` — `DELETE /api/appointment_templates/{id}`: Delete an existing appointment template
- `appointmenttemplatespartialupdate` — `PATCH /api/appointment_templates/{id}`: Update an existing appointment template
- `appointmentslist` — `GET /api/appointments`: Retrieve or search appointment or breaks.
- `appointmentscreate` — `POST /api/appointments`: Create a new appointment or break on doctor's calendar

## Verify

Run `bun test` inside `packages/apisguru-apis-drchrono.com-v4-hunt-valley-openapi/`.
