---
name: apisguru-apis-amazonaws-com-amplify-2017-07-25-openapi
description: Call the AWS Amplify API (version 2017-07-25, 37 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-amplify-2017-07-25-openapi. Use when a task mentions AWS Amplify or operations such as ListApps, CreateApp, ListBackendEnvironments.
---

# AWS Amplify

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Amplify API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-amplify-2017-07-25-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-amplify-2017-07-25-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://amplify.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 37 shown)

- `ListApps` — `GET /apps`: Returns a list of the existing Amplify apps.
- `CreateApp` — `POST /apps`: Creates a new Amplify app.
- `ListBackendEnvironments` — `GET /apps/{appId}/backendenvironments`: Lists the backend environments for an Amplify app.
- `CreateBackendEnvironment` — `POST /apps/{appId}/backendenvironments`: Creates a new backend environment for an Amplify app.
- `ListBranches` — `GET /apps/{appId}/branches`: Lists the branches of an Amplify app.
- `CreateBranch` — `POST /apps/{appId}/branches`: Creates a new branch for an Amplify app.
- `CreateDeployment` — `POST /apps/{appId}/branches/{branchName}/deployments`: Creates a deployment for a manually deployed Amplify app.
- `ListDomainAssociations` — `GET /apps/{appId}/domains`: Returns the domain associations for an Amplify app.
- `CreateDomainAssociation` — `POST /apps/{appId}/domains`: Creates a new domain association for an Amplify app.
- `ListWebhooks` — `GET /apps/{appId}/webhooks`: Returns a list of webhooks for an Amplify app.
- `CreateWebhook` — `POST /apps/{appId}/webhooks`: Creates a new webhook on an Amplify app.
- `GetApp` — `GET /apps/{appId}`: Returns an existing Amplify app by appID.
- `UpdateApp` — `POST /apps/{appId}`: Updates an existing Amplify app.
- `DeleteApp` — `DELETE /apps/{appId}`: Deletes an existing Amplify app specified by an app ID.
- `GetBackendEnvironment` — `GET /apps/{appId}/backendenvironments/{environmentName}`: Returns a backend environment for an Amplify app.
- `DeleteBackendEnvironment` — `DELETE /apps/{appId}/backendenvironments/{environmentName}`: Deletes a backend environment for an Amplify app.
- `GetBranch` — `GET /apps/{appId}/branches/{branchName}`: Returns a branch for an Amplify app.
- `UpdateBranch` — `POST /apps/{appId}/branches/{branchName}`: Updates a branch for an Amplify app.
- `DeleteBranch` — `DELETE /apps/{appId}/branches/{branchName}`: Deletes a branch for an Amplify app.
- `GetDomainAssociation` — `GET /apps/{appId}/domains/{domainName}`: Returns the domain information for an Amplify app.
- `UpdateDomainAssociation` — `POST /apps/{appId}/domains/{domainName}`: Creates a new domain association for an Amplify app.
- `DeleteDomainAssociation` — `DELETE /apps/{appId}/domains/{domainName}`: Deletes a domain association for an Amplify app.
- `GetJob` — `GET /apps/{appId}/branches/{branchName}/jobs/{jobId}`: Returns a job for a branch of an Amplify app.
- `DeleteJob` — `DELETE /apps/{appId}/branches/{branchName}/jobs/{jobId}`: Deletes a job for a branch of an Amplify app.
- `GetWebhook` — `GET /webhooks/{webhookId}`: Returns the webhook information that corresponds to a specified webhook ID.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-amplify-2017-07-25-openapi/`.
