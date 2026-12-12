---
name: apisguru-apis-noosh-com-1-0-openapi
description: Call the Noosh API application API (version 1.0, 102 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-noosh.com-1.0-openapi. Use when a task mentions Noosh API application or operations such as getFileTags, getFiles, uploadFile.
---

# Noosh API application

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Noosh API application API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-noosh.com-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-noosh.com-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://example.com:80/v1`.
4. Authentication: HTTP Basic (`HTTPBASIC`).

## Operations (25 of 102 shown)

- `getFileTags` — `GET /1.1/workgroups/{workgroup_id}/projects/{project_id}/fileTags`: List Tags from Workgroup and Project.
- `getFiles` — `GET /1.1/workgroups/{workgroup_id}/projects/{project_id}/files`: List Files from Project. Works for Regular and Remote Files
- `uploadFile` — `POST /1.1/workgroups/{workgroup_id}/projects/{project_id}/files`: Upload File to Project. A multipart/form-data request with a name "file"
- `getFile` — `GET /1.1/workgroups/{workgroup_id}/projects/{project_id}/files/{file_id}`: Get File from Project. Works for Regular and Remote Files
- `getSpec` — `GET /1.1/workgroups/{workgroup_id}/projects/{project_id}/specs/{spec_id}`: List a specific spec of project Level
- `putSpec` — `PUT /1.1/workgroups/{workgroup_id}/projects/{project_id}/specs/{spec_id}`: Update a specific Spec
- `postTeamMemberOfProject` — `POST /1.1/workgroups/{workgroup_id}/projects/{project_id}/teammembers`: Invite a team member or all the members of team template for the specific project.
- `getSpecTypeFields` — `GET /1.1/workgroups/{workgroup_id}/specTypes/{spec_type_id}/specTypeFields`: Get Spec Type Fields
- `getCountryList` — `GET /v1/countries`: List all countries
- `getWorkgroupList` — `GET /v1/workgroups`: List the workgroups
- `getAutomaticInvitationList` — `GET /v1/workgroups/{workgroup_id}/automaticInvitations`: List current user's automatic invitations info
- `getBillingRecipients` — `GET /v1/workgroups/{workgroup_id}/billingRecipients`: List Billing Recipients
- `getBuyOrderListOfWorkgroup` — `GET /v1/workgroups/{workgroup_id}/buyOrders`: List the buy orders of workgroup
- `getBuyOrderOfWorkgroup` — `GET /v1/workgroups/{workgroup_id}/buyOrders/{order_id}`: Get a specific buy order of workgroup
- `getClientWorkgroupList` — `GET /v1/workgroups/{workgroup_id}/clientWorkgroups`: List client workgroups
- `getSpecificClientWorkgroup` — `GET /v1/workgroups/{workgroup_id}/clientWorkgroups/{client_workgroup_id}`: Get a specific client workgroups
- `getProjectCategoryListOfClient` — `GET /v1/workgroups/{workgroup_id}/clientWorkgroups/{client_workgroup_id}/projectCategory`: List the project categories of client side
- `getProjectHomeUserFieldListOfClient` — `GET /v1/workgroups/{workgroup_id}/clientWorkgroups/{client_workgroup_id}/projectHomeUserFields`: List projec home user fields of client workgroup
- `getProjectStatusOfClient` — `GET /v1/workgroups/{workgroup_id}/clientWorkgroups/{client_workgroup_id}/projectStatus`: List the project status of client
- `getContactList` — `GET /v1/workgroups/{workgroup_id}/contacts`: List the contacts
- `getContactUserInfo` — `GET /v1/workgroups/{workgroup_id}/contacts/{user_id}`: Contact Info
- `getWgTaskStatusListOfWorkgroup` — `GET /v1/workgroups/{workgroup_id}/customTaskStatus`: Get custom task status of workgroup level
- `getCustomTaskTypesOfWg` — `GET /v1/workgroups/{workgroup_id}/customTaskTypes`: Get custom task types of workgroup level
- `getDeactivationReasonList` — `GET /v1/workgroups/{workgroup_id}/deactivationReasons`: List all deactivation reasons
- `TaskPriorityList` — `GET /v1/workgroups/{workgroup_id}/defaultTaskPriority`: Get default task priority list

## Verify

Run `bun test` inside `packages/apisguru-apis-noosh.com-1.0-openapi/`.
