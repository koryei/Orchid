---
name: apisguru-apis-e-conomic-com-v20-0-0-openapi
description: Call the Visma e-conomic OpenAPI API (version v20.0.0, 98 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-e-conomic.com-v20.0.0-openapi. Use when a task mentions Visma e-conomic OpenAPI or operations such as GetAllActivities, UpdateActivity, CreateActivity.
---

# Visma e-conomic OpenAPI

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Visma e-conomic OpenAPI API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-e-conomic.com-v20.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-e-conomic.com-v20.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apis.e-conomic.com/api/v20.0.0/`.
4. Authentication: API key (`X-AgreementGrantToken`), API key (`X-AppSecretToken`).

## Operations (25 of 98 shown)

- `GetAllActivities` — `GET /activities`: Retrieve all Activities
- `UpdateActivity` — `PUT /activities`: Update a single Activity
- `CreateActivity` — `POST /activities`: Create a single Activity
- `GetAllowedActivities` — `GET /activities/allowed`: Retrieve allowed activities
- `GetNumberOfActivities` — `GET /activities/count`: Retrieve the number of Activities
- `GetPageOfActivities` — `GET /activities/paged`: Retrieve a page of Activities
- `GetActivityById` — `GET /activities/{number}`: Retrieve single Activity
- `GetAllActivityGroups` — `GET /activitygroups`: Retrieve all Activity Groups
- `CreateActivityGroup` — `POST /activitygroups`: Create a single Activity Group
- `GetNumberOfActivityGroups` — `GET /activitygroups/count`: Retrieve the number of Activity Groups
- `GetPageOfActivityGroups` — `GET /activitygroups/paged`: Retrieve a page of Activity Groups
- `GetActivityGroupById` — `GET /activitygroups/{number}`: Retrieve single Activity Group
- `GetAllCostTypeGroups` — `GET /costtypegroups`: Retrieve all Cost Type Groups
- `GetNumberOfCostTypeGroups` — `GET /costtypegroups/count`: Retrieve the number of Cost Type Groups
- `GetPageOfCostTypeGroups` — `GET /costtypegroups/paged`: Retrieve a page of Cost Type Groups
- `GetCostTypeGroupById` — `GET /costtypegroups/{number}`: Retrieve single Cost Type Group
- `GetAllCostTypes` — `GET /costtypes`: Retrieve all Cost Types
- `GetNumberOfCostTypes` — `GET /costtypes/count`: Retrieve the number of Cost Types
- `GetPageOfCostTypes` — `GET /costtypes/paged`: Retrieve a page of Cost Types
- `GetCostTypeById` — `GET /costtypes/{number}`: Retrieve single Cost Type
- `GetAllEmployeeGroups` — `GET /employeegroups`: Retrieve all Employee groups
- `UpdateEmployeeGroup` — `PUT /employeegroups`: Update a single Employee group
- `CreateEmployeeGroup` — `POST /employeegroups`: Create a single Employee group
- `GetNumberOfEmployeeGroups` — `GET /employeegroups/count`: Retrieve the number of Employee groups
- `GetPageOfEmployeeGroups` — `GET /employeegroups/paged`: Retrieve a page of Employee groups

## Verify

Run `bun test` inside `packages/apisguru-apis-e-conomic.com-v20.0.0-openapi/`.
