---
name: apisguru-apis-appveyor-com-1-0-0-swagger
description: Call the AppVeyor REST API API (version 1.0.0, 53 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-appveyor.com-1.0.0-swagger. Use when a task mentions AppVeyor REST API or operations such as encryptValue, getBuildArtifacts, getBuildArtifact.
---

# AppVeyor REST API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AppVeyor REST API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-appveyor.com-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-appveyor.com-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://ci.appveyor.com/api`.
4. Authentication: API key (`apiToken`).

## Operations (25 of 53 shown)

- `encryptValue` — `POST /account/encrypt`: Encrypt a value for use in StoredValue.
- `getBuildArtifacts` — `GET /buildjobs/{jobId}/artifacts`: Get build artifacts
- `getBuildArtifact` — `GET /buildjobs/{jobId}/artifacts/{artifactFileName}`: Download build artifact
- `getBuildLog` — `GET /buildjobs/{jobId}/log`: Download build log
- `reRunBuild` — `PUT /builds`: Re-run build
- `startBuild` — `POST /builds`: Start build of branch most recent commit
- `cancelBuild` — `DELETE /builds/{accountName}/{projectSlug}/{buildVersion}`: Cancel build
- `getCollaborators` — `GET /collaborators`: Get collaborators
- `updateCollaborator` — `PUT /collaborators`: Update collaborator
- `getCollaborator` — `GET /collaborators/{userId}`: Get collaborator
- `deleteCollaborator` — `DELETE /collaborators/{userId}`: Delete collaborator
- `startDeployment` — `POST /deployments`: Start deployment
- `cancelDeployment` — `PUT /deployments/stop`: Cancel deployment
- `getDeployment` — `GET /deployments/{deploymentId}`: Get deployment
- `getEnvironments` — `GET /environments`: Get environments
- `updateEnvironment` — `PUT /environments`: Update environment
- `addEnvironment` — `POST /environments`: Add environment
- `deleteEnvironment` — `DELETE /environments/{deploymentEnvironmentId}`: Delete environment
- `getEnvironmentDeployments` — `GET /environments/{deploymentEnvironmentId}/deployments`: Get environment deployments
- `getEnvironmentSettings` — `GET /environments/{deploymentEnvironmentId}/settings`: Get environment settings
- `getProjects` — `GET /projects`: Get projects
- `updateProject` — `PUT /projects`: Update project
- `addProject` — `POST /projects`: Add project
- `getPublicProjectStatusBadge` — `GET /projects/status/{badgeRepoProvider}/{repoAccountName}/{repoSlug}`: Get status badge image for a project with a public repository
- `getProjectStatusBadge` — `GET /projects/status/{statusBadgeId}`: Get project status badge image

## Verify

Run `bun test` inside `packages/apisguru-apis-appveyor.com-1.0.0-swagger/`.
