---
name: apisguru-apis-snyk-io-1-0-0-openapi
description: Call the Snyk API API (version 1.0.0, 103 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-snyk.io-1.0.0-openapi. Use when a task mentions Snyk API or operations such as Get group level audit logs, List all members in a group, Add a member to an organization within a group.
---

# Snyk API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Snyk API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-snyk.io-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-snyk.io-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.snyk.io/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 103 shown)

- `Get group level audit logs` — `POST /group/{groupId}/audit`: Get group level audit logs
- `List all members in a group` — `GET /group/{groupId}/members`: List all members in a group
- `Add a member to an organization within a group` — `POST /group/{groupId}/org/{orgId}/members`: Add a member to an organization within a group
- `List all organizations in a group` — `GET /group/{groupId}/orgs`: List all organizations in a group
- `List all roles in a group` — `GET /group/{groupId}/roles`: List all roles in a group
- `View group settings` — `GET /group/{groupId}/settings`: View group settings
- `Update group settings` — `PUT /group/{groupId}/settings`: Update group settings
- `List all tags in a group` — `GET /group/{groupId}/tags`: List all tags in a group
- `Delete tag from group` — `POST /group/{groupId}/tags/delete`: Delete tag from group
- `Monitor Dep Graph` — `POST /monitor/dep-graph`: Monitor Dep Graph
- `Create a new organization` — `POST /org`: Create a new organization
- `Remove organization` — `DELETE /org/{orgId}`: Remove organization
- `Get organization level audit logs` — `POST /org/{orgId}/audit`: Get organization level audit logs
- `List all dependencies` — `POST /org/{orgId}/dependencies`: List all dependencies
- `Get an organization's entitlement value` — `GET /org/{orgId}/entitlement/{entitlementKey}`: Get an organization's entitlement value
- `List all entitlements` — `GET /org/{orgId}/entitlements`: List all entitlements
- `List` — `GET /org/{orgId}/integrations`: List
- `Add new integration` — `POST /org/{orgId}/integrations`: Add new integration
- `Update existing integration` — `PUT /org/{orgId}/integrations/{integrationId}`: Update existing integration
- `Delete credentials` — `DELETE /org/{orgId}/integrations/{integrationId}/authentication`: Delete credentials
- `Provision new broker token` — `POST /org/{orgId}/integrations/{integrationId}/authentication/provision-token`: Provision new broker token
- `Switch between broker tokens` — `POST /org/{orgId}/integrations/{integrationId}/authentication/switch-token`: Switch between broker tokens
- `Clone an integration (with settings and credentials)` — `POST /org/{orgId}/integrations/{integrationId}/clone`: Clone an integration (with settings and credentials)
- `Import targets` — `POST /org/{orgId}/integrations/{integrationId}/import`: Import targets
- `Get import job details` — `GET /org/{orgId}/integrations/{integrationId}/import/{jobId}`: Get import job details

## Verify

Run `bun test` inside `packages/apisguru-apis-snyk.io-1.0.0-openapi/`.
