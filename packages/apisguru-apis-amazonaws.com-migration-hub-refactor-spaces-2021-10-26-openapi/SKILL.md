---
name: apisguru-apis-amazonaws-com-migration-hub-refactor-spaces-19f3a
description: Call the AWS Migration Hub Refactor Spaces API (version 2021-10-26, 24 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-migration-hub-refactor-spaces-2021-10-26-openapi. Use when a task mentions AWS Migration Hub Refactor Spaces or operations such as ListApplications, CreateApplication, ListEnvironments.
---

# AWS Migration Hub Refactor Spaces

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Migration Hub Refactor Spaces API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-migration-hub-refactor-spaces-2021-10-26-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-migration-hub-refactor-spaces-2021-10-26-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://refactor-spaces.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (24)

- `ListApplications` — `GET /environments/{EnvironmentIdentifier}/applications`: Lists all the Amazon Web Services Migration Hub Refactor Spaces applications within an environment.
- `CreateApplication` — `POST /environments/{EnvironmentIdentifier}/applications`: Creates an Amazon Web Services Migration Hub Refactor Spaces application.
- `ListEnvironments` — `GET /environments`: Lists Amazon Web Services Migration Hub Refactor Spaces environments owned by a caller account or…
- `CreateEnvironment` — `POST /environments`: Creates an Amazon Web Services Migration Hub Refactor Spaces environment.
- `ListRoutes` — `GET /environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}/routes`: Lists all the Amazon Web Services Migration Hub Refactor Spaces routes within an application.
- `CreateRoute` — `POST /environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}/routes`: Creates an Amazon Web Services Migration Hub Refactor Spaces route.
- `ListServices` — `GET /environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}/services`: Lists all the Amazon Web Services Migration Hub Refactor Spaces services within an application.
- `CreateService` — `POST /environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}/services`: Creates an Amazon Web Services Migration Hub Refactor Spaces service.
- `GetApplication` — `GET /environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}`: Gets an Amazon Web Services Migration Hub Refactor Spaces application.
- `DeleteApplication` — `DELETE /environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}`: Deletes an Amazon Web Services Migration Hub Refactor Spaces application.
- `GetEnvironment` — `GET /environments/{EnvironmentIdentifier}`: Gets an Amazon Web Services Migration Hub Refactor Spaces environment.
- `DeleteEnvironment` — `DELETE /environments/{EnvironmentIdentifier}`: Deletes an Amazon Web Services Migration Hub Refactor Spaces environment.
- `GetResourcePolicy` — `GET /resourcepolicy/{Identifier}`: Gets the resource-based permission policy that is set for the given environment.
- `DeleteResourcePolicy` — `DELETE /resourcepolicy/{Identifier}`: Deletes the resource policy set for the environment.
- `GetRoute` — `GET /environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}/routes/{RouteIdentifier}`: Gets an Amazon Web Services Migration Hub Refactor Spaces route.
- `DeleteRoute` — `DELETE /environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}/routes/{RouteIdentifier}`: Deletes an Amazon Web Services Migration Hub Refactor Spaces route.
- `UpdateRoute` — `PATCH /environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}/routes/{RouteIdentifier}`: Updates an Amazon Web Services Migration Hub Refactor Spaces route.
- `GetService` — `GET /environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}/services/{ServiceIdentifier}`: Gets an Amazon Web Services Migration Hub Refactor Spaces service.
- `DeleteService` — `DELETE /environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}/services/{ServiceIdentifier}`: Deletes an Amazon Web Services Migration Hub Refactor Spaces service.
- `ListEnvironmentVpcs` — `GET /environments/{EnvironmentIdentifier}/vpcs`: Lists all Amazon Web Services Migration Hub Refactor Spaces service virtual private clouds (VPCs)…
- `ListTagsForResource` — `GET /tags/{ResourceArn}`: Lists the tags of a resource.
- `TagResource` — `POST /tags/{ResourceArn}`: Removes the tags of a given resource.
- `PutResourcePolicy` — `PUT /resourcepolicy`: Attaches a resource-based permission policy to the Amazon Web Services Migration Hub Refactor…
- `UntagResource` — `DELETE /tags/{ResourceArn}#tagKeys`: Adds to or modifies the tags of the given resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-migration-hub-refactor-spaces-2021-10-26-openapi/`.
