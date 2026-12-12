---
name: apisguru-apis-dataatwork-org-1-0-swagger
description: Call the Open Skills API API (version 1.0, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-dataatwork.org-1.0-swagger. Use when a task mentions Open Skills API or operations such as GET /jobs, GET /jobs/autocomplete, GET /jobs/normalize.
---

# Open Skills API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Open Skills API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-dataatwork.org-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-dataatwork.org-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://api.dataatwork.org/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (13)

- `GET /jobs`: Job Titles and Descriptions
- `GET /jobs/autocomplete`: Job Title Autocomplete
- `GET /jobs/normalize`: Job Title Normalization
- `GET /jobs/unusual_titles`: Unusual Job Titles
- `GET /jobs/{id}`: Job Title and Description
- `GET /jobs/{id}/related_jobs`: Jobs Associated with a Job
- `GET /jobs/{id}/related_skills`: Skills Associated with a Job
- `GET /skills`: Skill Names and Descriptions
- `GET /skills/autocomplete`: Skill Name Autocomplete
- `GET /skills/normalize`: Skill Name Normalization
- `GET /skills/{id}`: Skill Name and Description
- `GET /skills/{id}/related_jobs`: Jobs Associated with a Skill
- `GET /skills/{id}/related_skills`: Skills Associated with a Skill

## Verify

Run `bun test` inside `packages/apisguru-apis-dataatwork.org-1.0-swagger/`.
