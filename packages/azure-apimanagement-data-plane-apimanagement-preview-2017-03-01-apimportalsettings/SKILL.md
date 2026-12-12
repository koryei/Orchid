---
name: azure-apimanagement-data-plane-apimanagement-preview-2017-bc5d8
description: Call the ApiManagementClient API (version 2017-03-01, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimportalsettings. Use when a task mentions ApiManagementClient or operations such as SignInSettingsGet, SignInSettingsCreateOrUpdate, SignInSettingsUpdate.
---

# ApiManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApiManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimportalsettings/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimportalsettings/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `{apimBaseUrl}`.
4. Authentication: API key (`apimkey`).

## Operations (9)

- `SignInSettingsGet` — `GET /portalsettings/signin`: Get Sign-In settings.
- `SignInSettingsCreateOrUpdate` — `PUT /portalsettings/signin`: Create or Update Sign-In settings.
- `SignInSettingsUpdate` — `PATCH /portalsettings/signin`: Update Sign-In settings.
- `SignUpSettingsGet` — `GET /portalsettings/signup`: Get Sign-Up settings.
- `SignUpSettingsCreateOrUpdate` — `PUT /portalsettings/signup`: Create or Update Sign-Up settings.
- `SignUpSettingsUpdate` — `PATCH /portalsettings/signup`: Update Sign-Up settings.
- `DelegationSettingsGet` — `GET /portalsettings/delegation`: Get Delegation settings.
- `DelegationSettingsCreateOrUpdate` — `PUT /portalsettings/delegation`: Create or Update Delegation settings.
- `DelegationSettingsUpdate` — `PATCH /portalsettings/delegation`: Update Delegation settings.

## Verify

Run `bun test` inside `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimportalsettings/`.
