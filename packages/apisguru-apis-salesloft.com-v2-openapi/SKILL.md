---
name: apisguru-apis-salesloft-com-v2-openapi
description: Call the SalesLoft Platform API (version v2, 121 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-salesloft.com-v2-openapi. Use when a task mentions SalesLoft Platform or operations such as GET /v2/accountstages.json, GET /v2/accountstages/{id}.json, GET /v2/accounttiers.json.
---

# SalesLoft Platform

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SalesLoft Platform API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-salesloft.com-v2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-salesloft.com-v2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.salesloft.com`.
4. Authentication: OAuth 2.0 (`OAuth2`).

## Operations (25 of 121 shown)

- `GET /v2/account_stages.json`: List account stages
- `GET /v2/account_stages/{id}.json`: Fetch an account stage
- `GET /v2/account_tiers.json`: List Account Tiers
- `GET /v2/account_tiers/{id}.json`: Fetch an account tier
- `POST /v2/account_upserts.json`: Upsert an account
- `GET /v2/accounts.json`: List accounts
- `POST /v2/accounts.json`: Create an account
- `GET /v2/accounts/{id}.json`: Fetch an account
- `PUT /v2/accounts/{id}.json`: Update an existing Account
- `DELETE /v2/accounts/{id}.json`: Delete an account
- `GET /v2/action_details/call_instructions.json`: List call instructions
- `GET /v2/action_details/call_instructions/{id}.json`: Fetch a call instructions
- `GET /v2/actions.json`: List actions
- `GET /v2/actions/{id}.json`: Fetch an action
- `POST /v2/activities.json`: Create an activity
- `GET /v2/activities/calls.json`: List calls
- `POST /v2/activities/calls.json`: Create a call
- `GET /v2/activities/calls/{id}.json`: Fetch a call
- `GET /v2/activities/emails.json`: List emails
- `GET /v2/activities/emails/{id}.json`: Fetch an email
- `GET /v2/activity_histories`: List Past Activities
- `GET /v2/bulk_jobs`: List bulk jobs
- `POST /v2/bulk_jobs`: Create a bulk job
- `GET /v2/bulk_jobs/{bulk_jobs_id}/job_data`: List job data for a bulk job
- `POST /v2/bulk_jobs/{bulk_jobs_id}/job_data`: Create job data for a bulk job

## Verify

Run `bun test` inside `packages/apisguru-apis-salesloft.com-v2-openapi/`.
