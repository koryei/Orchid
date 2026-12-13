---
name: apisguru-apis-apideck-com-ats-10-0-0-openapi
description: Call the ATS API API (version 10.0.0, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apideck.com-ats-10.0.0-openapi. Use when a task mentions ATS API or operations such as applicantsAll, applicantsAdd, applicantsOne.
---

# ATS API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ATS API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apideck.com-ats-10.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apideck.com-ats-10.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://unify.apideck.com`.
4. Authentication: API key (`apiKey`).

## Operations (12)

- `applicantsAll` — `GET /ats/applicants`: List Applicants
- `applicantsAdd` — `POST /ats/applicants`: Create Applicant
- `applicantsOne` — `GET /ats/applicants/{id}`: Get Applicant
- `applicantsDelete` — `DELETE /ats/applicants/{id}`: Delete Applicant
- `applicantsUpdate` — `PATCH /ats/applicants/{id}`: Update Applicant
- `applicationsAll` — `GET /ats/applications`: List Applications
- `applicationsAdd` — `POST /ats/applications`: Create Application
- `applicationsOne` — `GET /ats/applications/{id}`: Get Application
- `applicationsDelete` — `DELETE /ats/applications/{id}`: Delete Application
- `applicationsUpdate` — `PATCH /ats/applications/{id}`: Update Application
- `jobsAll` — `GET /ats/jobs`: List Jobs
- `jobsOne` — `GET /ats/jobs/{id}`: Get Job

## Verify

Run `bun test` inside `packages/apisguru-apis-apideck.com-ats-10.0.0-openapi/`.
