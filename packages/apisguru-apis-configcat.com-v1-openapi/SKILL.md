---
name: apisguru-apis-configcat-com-v1-openapi
description: Call the ConfigCat Public Management API API (version v1, 63 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-configcat.com-v1-openapi. Use when a task mentions ConfigCat Public Management API or operations such as POST /v1/code-references, POST /v1/code-references/delete-reports, get-config.
---

# ConfigCat Public Management API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ConfigCat Public Management API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-configcat.com-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-configcat.com-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.configcat.com`.
4. Authentication: HTTP Basic (`Basic`).

## Operations (25 of 63 shown)

- `POST /v1/code-references`
- `POST /v1/code-references/delete-reports`
- `get-config` — `GET /v1/configs/{configId}`: Get Config
- `update-config` — `PUT /v1/configs/{configId}`: Update Config
- `delete-config` — `DELETE /v1/configs/{configId}`: Delete Config
- `get-deleted-settings` — `GET /v1/configs/{configId}/deleted-settings`: List Deleted Settings
- `get-sdk-keys` — `GET /v1/configs/{configId}/environments/{environmentId}`: Get SDK Key
- `get-setting-values` — `GET /v1/configs/{configId}/environments/{environmentId}/values`: Get values
- `post-setting-values` — `POST /v1/configs/{configId}/environments/{environmentId}/values`: Post values
- `get-settings` — `GET /v1/configs/{configId}/settings`: List Flags
- `create-setting` — `POST /v1/configs/{configId}/settings`: Create Flag
- `get-environment` — `GET /v1/environments/{environmentId}`: Get Environment
- `update-environment` — `PUT /v1/environments/{environmentId}`: Update Environment
- `delete-environment` — `DELETE /v1/environments/{environmentId}`: Delete Environment
- `add-or-update-integration-link` — `POST /v1/environments/{environmentId}/settings/{settingId}/integrationLinks/{integrationLinkType}/{key}`: Add or update Integration link
- `delete-integration-link` — `DELETE /v1/environments/{environmentId}/settings/{settingId}/integrationLinks/{integrationLinkType}/{key}`: Delete Integration link
- `get-setting-value` — `GET /v1/environments/{environmentId}/settings/{settingId}/value`: Get value
- `replace-setting-value` — `PUT /v1/environments/{environmentId}/settings/{settingId}/value`: Replace value
- `update-setting-value` — `PATCH /v1/environments/{environmentId}/settings/{settingId}/value`: Update value
- `get-integration-link-details` — `GET /v1/integrationLink/{integrationLinkType}/{key}/details`: Get Integration link
- `POST /v1/jira/Connect`
- `jira-add-or-update-integration-link` — `POST /v1/jira/environments/{environmentId}/settings/{settingId}/integrationLinks/{key}`
- `get-me` — `GET /v1/me`: Get authenticated user details
- `get-organizations` — `GET /v1/organizations`: List Organizations
- `get-organization-auditlogs` — `GET /v1/organizations/{organizationId}/auditlogs`: List Audit log items for Organization

## Verify

Run `bun test` inside `packages/apisguru-apis-configcat.com-v1-openapi/`.
