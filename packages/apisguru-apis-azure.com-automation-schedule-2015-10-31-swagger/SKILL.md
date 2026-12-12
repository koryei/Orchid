---
name: apisguru-apis-azure-com-automation-schedule-2015-10-31-swagger
description: Call the AutomationManagement API (version 2015-10-31, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-automation-schedule-2015-10-31-swagger. Use when a task mentions AutomationManagement or operations such as ScheduleListByAutomationAccount, ScheduleGet, ScheduleCreateOrUpdate.
---

# AutomationManagement

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AutomationManagement API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-automation-schedule-2015-10-31-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-automation-schedule-2015-10-31-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (5)

- `ScheduleListByAutomationAccount` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/schedules`: Retrieve a list of schedules.
- `ScheduleGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/schedules/{scheduleName}`: Retrieve the schedule identified by schedule name.
- `ScheduleCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/schedules/{scheduleName}`: Create a schedule.
- `ScheduleDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/schedules/{scheduleName}`: Delete the schedule identified by schedule name.
- `ScheduleUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/schedules/{scheduleName}`: Update the schedule identified by schedule name.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-automation-schedule-2015-10-31-swagger/`.
