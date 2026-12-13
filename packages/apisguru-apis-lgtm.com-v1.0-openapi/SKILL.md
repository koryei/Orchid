---
name: apisguru-apis-lgtm-com-v1-0-openapi
description: Call the LGTM API specification API (version v1.0, 29 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-lgtm.com-v1.0-openapi. Use when a task mentions LGTM API specification or operations such as getVersion, getAnalysis, getAlerts.
---

# LGTM API specification

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the LGTM API specification API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Reach for it when a request sounds like one of these:

- "What version of the LGTM API is running?" or "Show me the OpenAPI specification" → `getVersion`, `getSpec`.
- "List my LGTM projects", "Find the project `g/apache/commons-io`", "Delete project 42" → `getProjects`, `getProjectByUrlIdentifier`, `getProject`, `deleteProject`.
- "Add this repository to LGTM", "Change the analysis configuration of a project" → `addProject`, `getProjectConfig`, `setProjectConfig`.
- "Summarize the latest analysis of commit `latest`", "Download the alerts of analysis …" → `getAnalysisForCommit`, `getAnalysis`, `getAlerts`.
- "Analyze this commit", "Review this patch", "Fetch the review results" → `requestAnalysis`, `requestReview`, `getCodeReview`.
- "Run this CodeQL query on these projects", "Fetch the query results for project 3" → `createQueryJob`, `getQueryJob`, `getQueryJobResultsOverview`, `getQueryJobResultsForProject`.
- "Download the database snapshot", "Upload an externally built database" → `getSnapshot`, `initSnapshotUpload`, `uploadPart`, `completeUpload`, `abortUpload`.
- "Is LGTM healthy?", "Which metrics are available?", "Show the values of metric `active-users`" → `getHealth`, `getMetrics`, `getMetric`.
- "Is the long-running task done yet?" → `getOperation`.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-lgtm.com-v1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id); `LgtmClient` and `createClient` call them.
2. MCP: the tools live in `packages/apisguru-apis-lgtm.com-v1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema; tool names use underscores, for example `get_projects`.
3. Base URL: `https://lgtm.com/api/v1.0`.
4. Authentication: HTTP Bearer (`access-token`), passed as `new LgtmClient({ token })`.

## Operations (29)

- `getVersion` — `GET /`: Version information
- `getSpec` — `GET /openapi`: API specification
- `getAnalysis` — `GET /analyses/{analysis-id}`: Get analysis summary
- `getAlerts` — `GET /analyses/{analysis-id}/alerts`: Get detailed alert information
- `requestAnalysis` — `POST /analyses/{project-id}`: Run analysis of a specific commit
- `getAnalysisForCommit` — `GET /analyses/{project-id}/commits/{commit-id}`: Get analysis summary for a specific commit
- `requestReview` — `POST /codereviews/{project-id}`: Run code review for a patch
- `getCodeReview` — `GET /codereviews/{review-id}`: Get results of code review
- `getIssue` — `GET /issues/{project-id}/{alert-key}`: Get detailed alert information for an issue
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
- `initSnapshotUpload` — `POST /snapshots/{project-id}/{language}`: Start snapshot upload session
- `getHealth` — `GET /system/health`: Get a summary of the application's health
- `getMetrics` — `GET /system/metrics`: Get the identifiers and descriptions of the usage metrics
- `getMetric` — `GET /system/metrics/{metric-id}`: Get the computed values of the specified metric

## Things to watch

- `getSnapshot` returns the `Location` header of the redirect, not the database itself.
- `uploadPart` returns nothing; the MCP tool reports `{ uploaded: true }`.
- `getAlerts` asks for SARIF by default (`Accept: application/sarif+json`).
- Path values are URL-encoded for you, so an alert key such as `+ja0cf6+84AGgat15W1jooeMfUY=` is passed as-is.
- Failed calls throw `ApiError`, which carries `status` and `body`.

## Verify

Run `bun test` inside `packages/apisguru-apis-lgtm.com-v1.0-openapi/`.
