---
name: apisguru-apis-azure-com-migrate-2018-02-02-swagger
description: Call the Azure Migrate API (version 2018-02-02, 24 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-migrate-2018-02-02-swagger. Use when a task mentions Azure Migrate or operations such as OperationsList, AssessmentOptionsGet, LocationCheckNameAvailability.
---

# Azure Migrate

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure Migrate API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-migrate-2018-02-02-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-migrate-2018-02-02-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (24)

- `OperationsList` — `GET /providers/Microsoft.Migrate/operations`: Get list of operations supported in the API.
- `AssessmentOptionsGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Migrate/locations/{locationName}/assessmentOptions`: Get the assessment options.
- `LocationCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Migrate/locations/{locationName}/checkNameAvailability`: Checks whether the project name is available in the specified region.
- `ProjectsListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Migrate/projects`: Get all projects.
- `AssessmentsListByProject` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/projects/{projectName}/assessments`: Get all assessments created in the project.
- `GroupsListByProject` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/projects/{projectName}/groups`: Get all groups
- `GroupsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/projects/{projectName}/groups/{groupName}`: Get a specific group.
- `GroupsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/projects/{projectName}/groups/{groupName}`: Create a new group with specified settings. If group with the name provided already exists, then…
- `GroupsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/projects/{projectName}/groups/{groupName}`: Delete the group
- `AssessmentsListByGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/projects/{projectName}/groups/{groupName}/assessments`: Get all assessments created for the specified group.
- `AssessmentsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/projects/{projectName}/groups/{groupName}/assessments/{assessmentName}`: Get an assessment.
- `AssessmentsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/projects/{projectName}/groups/{groupName}/assessments/{assessmentName}`: Create or Update assessment.
- `AssessmentsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/projects/{projectName}/groups/{groupName}/assessments/{assessmentName}`: Deletes an assessment from the project.
- `AssessedMachinesListByAssessment` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/projects/{projectName}/groups/{groupName}/assessments/{assessmentName}/assessedMachines`: Get assessed machines for assessment.
- `AssessedMachinesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/projects/{projectName}/groups/{groupName}/assessments/{assessmentName}/assessedMachines/{assessedMachineName}`: Get an assessed machine.
- `AssessmentsGetReportDownloadUrl` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/projects/{projectName}/groups/{groupName}/assessments/{assessmentName}/downloadUrl`: Get download URL for the assessment report.
- `MachinesListByProject` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/projects/{projectName}/machines`: Get all machines in the project
- `MachinesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/projects/{projectName}/machines/{machineName}`: Get a specific machine.
- `ProjectsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Migrate/projects`: Get all projects.
- `ProjectsGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Migrate/projects/{projectName}`: Get the specified project.
- `ProjectsCreate` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Migrate/projects/{projectName}`: Create or update project.
- `ProjectsDelete` — `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Migrate/projects/{projectName}`: Delete the project
- `ProjectsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Migrate/projects/{projectName}`: Update project.
- `ProjectsGetKeys` — `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Migrate/projects/{projectName}/keys`: Get shared keys for the project.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-migrate-2018-02-02-swagger/`.
