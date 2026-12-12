---
name: azure-apimanagement-data-plane-apimanagement-preview-2017-5867d
description: Call the ApiManagementClient API (version 2017-03-01, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimtenant. Use when a task mentions ApiManagementClient or operations such as TenantAccessGet, TenantAccessUpdate, TenantAccessRegeneratePrimaryKey.
---

# ApiManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApiManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimtenant/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimtenant/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `{apimBaseUrl}`.
4. Authentication: API key (`apimkey`).

## Operations (11)

- `TenantAccessGet` — `GET /tenant/{accessName}`: Get tenant access information details.
- `TenantAccessUpdate` — `PATCH /tenant/{accessName}`: Update tenant access information details.
- `TenantAccessRegeneratePrimaryKey` — `POST /tenant/{accessName}/regeneratePrimaryKey`: Regenerate primary access key.
- `TenantAccessRegenerateSecondaryKey` — `POST /tenant/{accessName}/regenerateSecondaryKey`: Regenerate secondary access key.
- `TenantAccessGitGet` — `GET /tenant/{accessName}/git`: Gets the Git access configuration for the tenant.
- `TenantAccessGitRegeneratePrimaryKey` — `POST /tenant/{accessName}/git/regeneratePrimaryKey`: Regenerate primary access key for GIT.
- `TenantAccessGitRegenerateSecondaryKey` — `POST /tenant/{accessName}/git/regenerateSecondaryKey`: Regenerate secondary access key for GIT.
- `TenantConfigurationDeploy` — `POST /tenant/{configurationName}/deploy`: This operation applies changes from the specified Git branch to the configuration database.
- `TenantConfigurationSave` — `POST /tenant/{configurationName}/save`: This operation creates a commit with the current configuration snapshot to the specified branch in…
- `TenantConfigurationValidate` — `POST /tenant/{configurationName}/validate`: This operation validates the changes in the specified Git branch.
- `TenantConfigurationGetSyncState` — `GET /tenant/{configurationName}/syncState`: Gets the status of the most recent synchronization between the configuration database and the Git…

## Verify

Run `bun test` inside `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimtenant/`.
