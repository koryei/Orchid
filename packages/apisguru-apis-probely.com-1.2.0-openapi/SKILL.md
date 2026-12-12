---
name: apisguru-apis-probely-com-1-2-0-openapi
description: Call the Probely Developers API (version 1.2.0, 147 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-probely.com-1.2.0-openapi. Use when a task mentions Probely Developers or operations such as GET /account/, POST /auth/obtain/, POST /auth/refresh/.
---

# Probely Developers

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Probely Developers API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-probely.com-1.2.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-probely.com-1.2.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.probely.com`.
4. Authentication: HTTP Bearer (`jwtAuth`).

## Operations (25 of 147 shown)

- `GET /account/`: Retrieve account information
- `POST /auth/obtain/`: Authenticate user
- `POST /auth/refresh/`: Replace token with a new one
- `POST /auth/revoke/`: Revoke a token
- `POST /auth/verify/`: Verify a token
- `GET /billing/`: Retrieve billing information
- `PUT /billing/`: Update billing information
- `PATCH /billing/`: Partial update billing information
- `POST /billing/actions/`: Action that should be taken to enable the selected targets
- `POST /billing/estimate/`: Estimate costs of updating a subscription
- `POST /billing/subscribe/`: Update a subscription
- `POST /check/`: Check validity of password reset token
- `POST /enterprise/auth/obtain/`: Enterprise user authentication
- `POST /enterprise/auth/refresh/`: Enterprise token refresh
- `POST /enterprise/auth/revoke/`: Enterprise token revokation
- `POST /enterprise/auth/verify/`: Enterprise token verification
- `GET /events/`: List account events
- `GET /events/{id}/`: Retrieve account event
- `GET /frameworks/`: List frameworks
- `GET /frameworks/{id}/`: Retrieve framework
- `GET /integrations/`: Integrations available and installed in the account
- `GET /integrations/jira-cloud/projects/`: List Jira Projects
- `GET /integrations/jira-cloud/projects/{project_id}/issue_types/`: Retrieve project issue types
- `GET /integrations/jira-cloud/projects/{project_id}/issue_types/{issue_type_id}/priorities/`: Retrieve issue priorities
- `GET /integrations/jira-cloud/projects/{project_id}/issue_types/{issue_type_id}/status/`: Retrieve issue statuses

## Verify

Run `bun test` inside `packages/apisguru-apis-probely.com-1.2.0-openapi/`.
