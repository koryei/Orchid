---
name: apisguru-apis-amazonaws-com-serverlessrepo-2017-09-08-openapi
description: Call the AWSServerlessApplicationRepository API (version 2017-09-08, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-serverlessrepo-2017-09-08-openapi. Use when a task mentions AWSServerlessApplicationRepository or operations such as ListApplications, CreateApplication, CreateApplicationVersion.
---

# AWSServerlessApplicationRepository

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWSServerlessApplicationRepository API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-serverlessrepo-2017-09-08-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-serverlessrepo-2017-09-08-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://serverlessrepo.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (14)

- `ListApplications` — `GET /applications`: Lists applications owned by the requester.
- `CreateApplication` — `POST /applications`: Creates an application, optionally including an AWS SAM file to create the first application…
- `CreateApplicationVersion` — `PUT /applications/{applicationId}/versions/{semanticVersion}`: Creates an application version.
- `CreateCloudFormationChangeSet` — `POST /applications/{applicationId}/changesets`: Creates an AWS CloudFormation change set for the given application.
- `CreateCloudFormationTemplate` — `POST /applications/{applicationId}/templates`: Creates an AWS CloudFormation template.
- `GetApplication` — `GET /applications/{applicationId}`: Gets the specified application.
- `DeleteApplication` — `DELETE /applications/{applicationId}`: Deletes the specified application.
- `UpdateApplication` — `PATCH /applications/{applicationId}`: Updates the specified application.
- `GetApplicationPolicy` — `GET /applications/{applicationId}/policy`: Retrieves the policy for the application.
- `PutApplicationPolicy` — `PUT /applications/{applicationId}/policy`: Sets the permission policy for an application.
- `GetCloudFormationTemplate` — `GET /applications/{applicationId}/templates/{templateId}`: Gets the specified AWS CloudFormation template.
- `ListApplicationDependencies` — `GET /applications/{applicationId}/dependencies`: Retrieves the list of applications nested in the containing application.
- `ListApplicationVersions` — `GET /applications/{applicationId}/versions`: Lists versions for the specified application.
- `UnshareApplication` — `POST /applications/{applicationId}/unshare`: Unshares an application from an AWS Organization.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-serverlessrepo-2017-09-08-openapi/`.
