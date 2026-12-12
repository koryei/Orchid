---
name: apisguru-apis-onsched-com-setup-v1-openapi
description: Call the OnSched Setup API API (version v1, 138 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-onsched.com-setup-v1-openapi. Use when a task mentions OnSched Setup API or operations such as GET /setup/v1/appointments, GET /setup/v1/appointments/{id}, PUT /setup/v1/appointments/{id}/reassign/resource/{resourceId}.
---

# OnSched Setup API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the OnSched Setup API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-onsched.com-setup-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-onsched.com-setup-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://sandbox-api.onsched.com/`.
4. Authentication: OAuth 2.0 (`oauth2`).

## Operations (25 of 138 shown)

- `GET /setup/v1/appointments`: List Appointments
- `GET /setup/v1/appointments/{id}`: Get Appointment
- `PUT /setup/v1/appointments/{id}/reassign/resource/{resourceId}`: Reassign Appointment
- `GET /setup/v1/businessusers`: List Users
- `POST /setup/v1/businessusers`: Create User
- `GET /setup/v1/businessusers/permissions`: List User Permissions
- `GET /setup/v1/businessusers/{email}/companies`: List User Companies
- `GET /setup/v1/businessusers/{id}`: Get User
- `PUT /setup/v1/businessusers/{id}`: Update User
- `DELETE /setup/v1/businessusers/{id}`: Delete User
- `GET /setup/v1/calendars`: List Calendars
- `POST /setup/v1/calendars`: DEPRECATING: Create
- `PUT /setup/v1/calendars/block/{id}`: Update Calendar Block
- `DELETE /setup/v1/calendars/block/{id}`: Delete Calendar Block
- `GET /setup/v1/calendars/blocks/{id}`: Get Calendar Block
- `GET /setup/v1/calendars/{id}`: Get Calendar
- `PUT /setup/v1/calendars/{id}`: Update Calendar
- `DELETE /setup/v1/calendars/{id}`: Delete Calendar
- `POST /setup/v1/calendars/{id}/block`: Create Calendar Block
- `GET /setup/v1/calendars/{id}/blocks`: List Calendar Blocks
- `PUT /setup/v1/calendars/{id}/recover`: Recover Calendar
- `GET /setup/v1/calendars/{id}/services`: List Calendar Services
- `GET /setup/v1/companies`: Get Company
- `PUT /setup/v1/companies`: Update Company
- `POST /setup/v1/companies`: Create Company

## Verify

Run `bun test` inside `packages/apisguru-apis-onsched.com-setup-v1-openapi/`.
