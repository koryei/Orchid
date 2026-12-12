---
name: apisguru-apis-azure-com-automation-webhook-2015-10-31-swagger
description: Call the AutomationManagementClient API (version 2015-10-31, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-automation-webhook-2015-10-31-swagger. Use when a task mentions AutomationManagementClient or operations such as WebhookListByAutomationAccount, WebhookGenerateUri, WebhookGet.
---

# AutomationManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AutomationManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-automation-webhook-2015-10-31-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-automation-webhook-2015-10-31-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `WebhookListByAutomationAccount` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/webhooks`: Retrieve a list of webhooks.
- `WebhookGenerateUri` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/webhooks/generateUri`: Generates a Uri for use in creating a webhook.
- `WebhookGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/webhooks/{webhookName}`: Retrieve the webhook identified by webhook name.
- `WebhookCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/webhooks/{webhookName}`: Create the webhook identified by webhook name.
- `WebhookDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/webhooks/{webhookName}`: Delete the webhook by name.
- `WebhookUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/webhooks/{webhookName}`: Update the webhook identified by webhook name.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-automation-webhook-2015-10-31-swagger/`.
