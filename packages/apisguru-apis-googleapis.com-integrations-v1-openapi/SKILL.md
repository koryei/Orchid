---
name: apisguru-apis-googleapis-com-integrations-v1-openapi
description: Call the Google Application Integration API v1 (40 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-integrations-v1-openapi. Use for integrations, integration versions, executions, suspensions, connections, auth configs, certificates and Salesforce (SFDC) channels in Google Cloud Application Integration.
---

# Application Integration API

<!-- orchid-docs: baseline -->

## When to use this

Use this package when a task involves Google Cloud Application Integration (`integrations.googleapis.com`) and you want a typed client or ready-made MCP tools instead of hand-written HTTP calls.

Trigger phrases that point here:

- "List the integrations in my Google Cloud project" → `listIntegrations` (`GET /v1/{parent}/integrations`).
- "List versions of an integration" or "upload a downloaded integration" → `listIntegrationVersions` (`GET /v1/{parent}/versions`), `uploadIntegrationVersion` (`POST /v1/{parent}/versions:upload`).
- "Run this integration now" or "test the draft version" → `executeIntegration` (`POST /v1/{name}:execute`), `testIntegration` (`POST /v1/{name}:test`).
- "Schedule an integration run" → `scheduleIntegration` (`POST /v1/{name}:schedule`).
- "Cancel a running execution" or "list executions that failed" → `cancelExecution` (`POST /v1/{name}:cancel`), `listExecutions` (`GET /v1/{parent}/executions`).
- "Lift or resolve a suspension" → `liftSuspension` (`POST /v1/{name}:lift`), `resolveSuspension` (`POST /v1/{name}:resolve`), `listSuspensions` (`GET /v1/{parent}/suspensions`).
- "Publish or unpublish an integration version", "take over the edit lock" → `publishIntegrationVersion`, `unpublishIntegrationVersion`, `takeoverEditLock`.
- "Provision or deprovision Application Integration for a project" → `provisionClient` (`POST /v1/{parent}/clients:provision`), `deprovisionClient`, `switchClientEncryption`.
- "Manage SFDC channels or instances" → `listSfdcChannels`, `createSfdcChannel`, `getSfdcChannel`, `patchSfdcChannel`, `deleteSfdcChannel`, `listSfdcInstances`, `createSfdcInstance`.
- "List connections, or the action and entity schemas of a connection" → `listConnections`, `listRuntimeActionSchemas`, `listRuntimeEntitySchemas`.
- "Create an auth config or a certificate" → `createAuthConfig`, `listAuthConfigs`, `createCertificate`, `listCertificates`.

Do not use it for Salesforce's own API or for other Google Cloud services; it only covers the endpoints of this one API document.

## How to use it

1. SDK: `IntegrationsClient` from `packages/apisguru-apis-googleapis.com-integrations-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation as a `(method, path, operationId)` entry.
2. MCP: `MCP_TOOLS` in `.../src/mcp.ts` has one tool per operation with a strict Zod input schema; `MCP_TOOLS_BY_NAME` looks a tool up by name and `callMcpTool(name, args, client)` runs it.
3. Base URL: `https://integrations.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`, `Oauth2c`) with the `cloud-platform` scope. Pass `accessToken`, or `getAccessToken` to refresh it before each request.
5. Errors: a non-2xx response throws `IntegrationsApiError` with `status` and `body`. `429`, `500`, `502`, `503` and `504` are retried.

Path parameters (`{parent}`, `{name}`, `{integrationVersion}`) are the first argument of the SDK method, as plain strings such as `projects/my-project/locations/us-central1`.

## Operations (40)

- `callbackGenerateToken` — `GET /v1/callback:generateToken`
- `connectorPlatformRegionsEnumerate` — `GET /v1/connectorPlatformRegions:enumerate`
- `takeoverEditLock` — `POST /v1/{integrationVersion}:takeoverEditLock`
- `deleteSfdcChannel` / `getSfdcChannel` / `patchSfdcChannel` — `DELETE`, `GET`, `PATCH /v1/{name}`
- `cancelExecution` / `downloadIntegrationVersion` / `executeIntegration` / `liftSuspension` / `publishIntegrationVersion` / `resolveSuspension` / `scheduleIntegration` / `testIntegration` / `unpublishIntegrationVersion` — `POST` or `GET /v1/{name}:<verb>`
- `createAppsScriptProject` / `linkAppsScriptProject` / `listAuthConfigs` / `createAuthConfig` / `listCertificates` / `createCertificate` / `getClientMetadata` / `getClient` / `deprovisionClient` / `provisionClient` / `switchClientEncryption` / `createCloudFunction` / `listConnections` / `listExecutions` / `listIntegrations` / `listRuntimeActionSchemas` / `listRuntimeEntitySchemas` / `listSfdcChannels` / `createSfdcChannel` / `listSfdcInstances` / `createSfdcInstance` / `listSuspensions` / `listIntegrationVersions` / `createIntegrationVersion` / `uploadIntegrationVersion` — under `/v1/{parent}/...`

The README has the full table of method, path and SDK method for each one.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-integrations-v1-openapi/`. The tests use a mock `fetch`, so they need no network and no credentials.
