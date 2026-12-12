---
name: apisguru-apis-azure-com-security-workspacesettings-2017-08-6efb5
description: Call the Security Center API (version 2017-08-01-preview, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-security-workspacesettings-2017-08-01-preview-swagger. Use when a task mentions Security Center or operations such as WorkspaceSettingsList, WorkspaceSettingsGet, WorkspaceSettingsCreate.
---

# Security Center

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Security Center API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-security-workspacesettings-2017-08-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-security-workspacesettings-2017-08-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (5)

- `WorkspaceSettingsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings`: Settings about where we should store your security data and logs.
- `WorkspaceSettingsGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}`: Settings about where we should store your security data and logs.
- `WorkspaceSettingsCreate` — `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}`: creating settings about where we should store your security data and logs
- `WorkspaceSettingsDelete` — `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}`: Deletes the custom workspace settings for this subscription.
- `WorkspaceSettingsUpdate` — `PATCH /subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}`: Settings about where we should store your security data and logs

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-security-workspacesettings-2017-08-01-preview-swagger/`.
