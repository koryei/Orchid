---
name: apisguru-apis-azure-com-security-advancedthreatprotections-ad586
description: Call the Security Center API (version 2017-08-01-preview, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-security-advancedthreatprotectionsettings-2017-08-01-preview-swagg. Use when a task mentions Security Center or operations such as AdvancedThreatProtectionGet, AdvancedThreatProtectionCreate.
---

# Security Center

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Security Center API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-security-advancedthreatprotectionsettings-2017-08-01-preview-swagg/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-security-advancedthreatprotectionsettings-2017-08-01-preview-swagg/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (2)

- `AdvancedThreatProtectionGet` — `GET /{resourceId}/providers/Microsoft.Security/advancedThreatProtectionSettings/{settingName}`: Gets the Advanced Threat Protection settings for the specified resource.
- `AdvancedThreatProtectionCreate` — `PUT /{resourceId}/providers/Microsoft.Security/advancedThreatProtectionSettings/{settingName}`: Creates or updates the Advanced Threat Protection settings on a specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-security-advancedthreatprotectionsettings-2017-08-01-preview-swagg/`.
