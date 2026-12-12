---
name: apisguru-apis-personio-de-personnel-1-0-openapi
description: Call the Personnel Data API (version 1.0, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-personio.de-personnel-1.0-openapi. Use when a task mentions Personnel Data or operations such as GET /company/attendances, POST /company/attendances, DELETE /company/attendances/{id}.
---

# Personnel Data

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Personnel Data API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-personio.de-personnel-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-personio.de-personnel-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.personio.de/v1`.
4. Authentication: API key (`auth`).

## Operations (13)

- `GET /company/attendances`: This endpoint is responsible for fetching attendance data for the company employees.
- `POST /company/attendances`: This endpoint is responsible for adding attendance data for the company employees.
- `DELETE /company/attendances/{id}`: This endpoint is responsible for deleting attendance data for the company employees.
- `PATCH /company/attendances/{id}`: This endpoint is responsible for updating attendance data for the company employees.
- `GET /company/employees`: List Employees
- `POST /company/employees`: Create an employee
- `GET /company/employees/{employee_id}`: Show employee by ID
- `GET /company/employees/{employee_id}/profile-picture/{width}`: Show employee profile picture
- `GET /company/time-off-types`: Provides a list of available time-off types, for example 'Paid vacation', 'Parental leave' or…
- `GET /company/time-offs`: This endpoint is responsible for fetching absence data for the company employees.
- `POST /company/time-offs`: This endpoint is responsible for adding absence data for the company employees.
- `GET /company/time-offs/{id}`: Absence Period
- `DELETE /company/time-offs/{id}`: This endpoint is responsible for deleting absence period data for the company employees.

## Verify

Run `bun test` inside `packages/apisguru-apis-personio.de-personnel-1.0-openapi/`.
