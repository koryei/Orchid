---
name: apisguru-apis-lgtm-com-v1-0-openapi
description: Call the LGTM API specification API (version v1.0, 29 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-lgtm.com-v1.0-openapi. Use when a task mentions LGTM API specification or operations such as getVersion, getAnalysis, getAlerts.
---

# LGTM API specification

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the LGTM API specification API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-lgtm.com-v1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-lgtm.com-v1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://lgtm.com/api/v1.0`.
4. Authentication: HTTP Bearer (`access-token`).

## Operations (25 of 29 shown)

- `getVersion` — `GET /`: Version information
- `getAnalysis` — `GET /analyses/{analysis-id}`: Get analysis summary
- `getAlerts` — `GET /analyses/{analysis-id}/alerts`: Get detailed alert information
- `requestAnalysis` — `POST /analyses/{project-id}`: Run analysis of a specific commit
- `getAnalysisForCommit` — `GET /analyses/{project-id}/commits/{commit-id}`: Get analysis summary for a specific commit
- `requestReview` — `POST /codereviews/{project-id}`: Run code review for a patch
- `getCodeReview` — `GET /codereviews/{review-id}`: Get results of code review
- `getIssue` — `GET /issues/{project-id}/{alert-key}`: Get detailed alert information for an issue
- `getSpec` — `GET /openapi`: API specification
- `getOperation` — `GET /operations/{operation-id}`: Get operation status
- `getProjects` — `GET /projects`: List projects
- `addProject` — `POST /projects`: Add a project to LGTM
- `getProject` — `GET /projects/{project-id}`: Get project by numeric identifier
- `deleteProject` — `DELETE /projects/{project-id}`: Delete project by numeric identifier
- `getProjectConfig` — `GET /projects/{project-id}/settings/analysis-configuration`: Get configuration for a project identified by numeric identifier
- `setProjectConfig` — `PUT /projects/{project-id}/settings/analysis-configuration`: Set the administrator configuration for a project identified by numeric identifier
- `getProjectByUrlIdentifier` — `GET /projects/{provider}/{org}/{name}`: Get project by URL identifier
- `createQueryJob` — `POST /queryjobs`: Run a CodeQL query on one or more projects
- `getQueryJob` — `GET /queryjobs/{queryjob-id}`: Get the status of a query job
- `getQueryJobResultsOverview` — `GET /queryjobs/{queryjob-id}/results`: Provide a summary of results for the projects in the query job
- `getQueryJobResultsForProject` — `GET /queryjobs/{queryjob-id}/results/{project-id}`: Fetch the results of a query job for a specific project
- `uploadPart` — `PUT /snapshots/uploads/{session-id}`: Upload snapshot
- `completeUpload` — `POST /snapshots/uploads/{session-id}`: Complete snapshot upload session
- `abortUpload` — `DELETE /snapshots/uploads/{session-id}`: Abort database upload process
- `getSnapshot` — `GET /snapshots/{project-id}/{language}`: Download a snapshot

## Verify

Run `bun test` inside `packages/apisguru-apis-lgtm.com-v1.0-openapi/`.
