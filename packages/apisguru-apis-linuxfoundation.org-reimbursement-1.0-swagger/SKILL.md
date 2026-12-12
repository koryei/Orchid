---
name: apisguru-apis-linuxfoundation-org-reimbursement-1-0-swagger
description: Call the Reimbursements API API (version 1.0, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-linuxfoundation.org-reimbursement-1.0-swagger. Use when a task mentions Reimbursements API or operations such as getDoc, expenseAction, healthCheck.
---

# Reimbursements API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Reimbursements API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-linuxfoundation.org-reimbursement-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-linuxfoundation.org-reimbursement-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/v1`.
4. Authentication: API key (`ApiKeyAuth`).

## Operations (7)

- `getDoc` — `GET /api-docs`: Get swagger documentation
- `expenseAction` — `POST /expense/{action}/{reportId}`: Expense Action
- `healthCheck` — `GET /health`: Get API Health Status
- `createReimbursement` — `POST /reimbursement/{projectId}`: Create Reimbursement
- `updateReimbursement` — `PATCH /reimbursement/{projectId}`: Update Reimbursement
- `resetPolicy` — `POST /reset`: Reset Policy
- `tagPolicy` — `POST /tag`: Tag Policy

## Verify

Run `bun test` inside `packages/apisguru-apis-linuxfoundation.org-reimbursement-1.0-swagger/`.
