---
name: apisguru-apis-amazonaws-com-amplifybackend-2020-08-11-openapi
description: Call the AmplifyBackend API (version 2020-08-11, 31 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-amplifybackend-2020-08-11-openapi. Use when a task mentions AmplifyBackend or operations such as CloneBackend, CreateBackend, CreateBackendAPI.
---

# AmplifyBackend

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AmplifyBackend API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-amplifybackend-2020-08-11-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-amplifybackend-2020-08-11-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://amplifybackend.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 31 shown)

- `CloneBackend` — `POST /backend/{appId}/environments/{backendEnvironmentName}/clone`: This operation clones an existing backend.
- `CreateBackend` — `POST /backend`: This operation creates a backend for an Amplify app.
- `CreateBackendAPI` — `POST /backend/{appId}/api`: Creates a new backend API resource.
- `CreateBackendAuth` — `POST /backend/{appId}/auth`: Creates a new backend authentication resource.
- `CreateBackendConfig` — `POST /backend/{appId}/config`: Creates a config object for a backend.
- `CreateBackendStorage` — `POST /backend/{appId}/storage`: Creates a backend storage resource.
- `CreateToken` — `POST /backend/{appId}/challenge`: Generates a one-time challenge code to authenticate a user into your Amplify Admin UI.
- `DeleteBackend` — `POST /backend/{appId}/environments/{backendEnvironmentName}/remove`: Removes an existing environment from your Amplify project.
- `DeleteBackendAPI` — `POST /backend/{appId}/api/{backendEnvironmentName}/remove`: Deletes an existing backend API resource.
- `DeleteBackendAuth` — `POST /backend/{appId}/auth/{backendEnvironmentName}/remove`: Deletes an existing backend authentication resource.
- `DeleteBackendStorage` — `POST /backend/{appId}/storage/{backendEnvironmentName}/remove`: Removes the specified backend storage resource.
- `DeleteToken` — `POST /backend/{appId}/challenge/{sessionId}/remove`: Deletes the challenge token based on the given appId and sessionId.
- `GenerateBackendAPIModels` — `POST /backend/{appId}/api/{backendEnvironmentName}/generateModels`: Generates a model schema for an existing backend API resource.
- `GetBackend` — `POST /backend/{appId}/details`: Provides project-level details for your Amplify UI project.
- `GetBackendAPI` — `POST /backend/{appId}/api/{backendEnvironmentName}/details`: Gets the details for a backend API.
- `GetBackendAPIModels` — `POST /backend/{appId}/api/{backendEnvironmentName}/getModels`: Gets a model introspection schema for an existing backend API resource.
- `GetBackendAuth` — `POST /backend/{appId}/auth/{backendEnvironmentName}/details`: Gets a backend auth details.
- `GetBackendJob` — `GET /backend/{appId}/job/{backendEnvironmentName}/{jobId}`: Returns information about a specific job.
- `UpdateBackendJob` — `POST /backend/{appId}/job/{backendEnvironmentName}/{jobId}`: Updates a specific job.
- `GetBackendStorage` — `POST /backend/{appId}/storage/{backendEnvironmentName}/details`: Gets details for a backend storage resource.
- `GetToken` — `GET /backend/{appId}/challenge/{sessionId}`: Gets the challenge token based on the given appId and sessionId.
- `ImportBackendAuth` — `POST /backend/{appId}/auth/{backendEnvironmentName}/import`: Imports an existing backend authentication resource.
- `ImportBackendStorage` — `POST /backend/{appId}/storage/{backendEnvironmentName}/import`: Imports an existing backend storage resource.
- `ListBackendJobs` — `POST /backend/{appId}/job/{backendEnvironmentName}`: Lists the jobs for the backend of an Amplify app.
- `ListS3Buckets` — `POST /s3Buckets`: The list of S3 buckets in your account.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-amplifybackend-2020-08-11-openapi/`.
