---
name: apisguru-apis-googleapis-com-accessapproval-v1-openapi
description: Call the Access Approval API API (version v1, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-accessapproval-v1-openapi. Use when a task mentions Access Approval API or operations such as accessapproval.projects.approvalRequests.get, accessapproval.projects.deleteAccessApprovalSettings, accessapproval.projects.updateAccessApprovalSettings.
---

# Access Approval API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Access Approval API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-accessapproval-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-accessapproval-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://accessapproval.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (7)

- `accessapproval.projects.approvalRequests.get` — `GET /v1/{name}`: Gets an approval request.
- `accessapproval.projects.deleteAccessApprovalSettings` — `DELETE /v1/{name}`: Deletes the settings associated with a project, folder, or organization.
- `accessapproval.projects.updateAccessApprovalSettings` — `PATCH /v1/{name}`: Updates the settings associated with a project, folder, or organization.
- `accessapproval.projects.approvalRequests.approve` — `POST /v1/{name}:approve`: Approves a request and returns the updated ApprovalRequest.
- `accessapproval.projects.approvalRequests.dismiss` — `POST /v1/{name}:dismiss`: Dismisses a request.
- `accessapproval.projects.approvalRequests.invalidate` — `POST /v1/{name}:invalidate`: Invalidates an existing ApprovalRequest.
- `accessapproval.projects.approvalRequests.list` — `GET /v1/{parent}/approvalRequests`: Lists approval requests associated with a project, folder, or organization.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-accessapproval-v1-openapi/`.
