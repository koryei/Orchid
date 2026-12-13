# Application Integration API

<!-- orchid-docs: polished -->

A TypeScript SDK and an MCP server for the Google Application Integration API (version v1), generated from the OpenAPI document `specs/valid/apisguru-apis-googleapis.com-integrations-v1-openapi.json`.

Application Integration is Google Cloud's service for connecting applications. This package covers its REST API: integrations and their versions, executions, suspensions, connections, auth configs, certificates and Salesforce (SFDC) channels.

| | |
|---|---|
| **Package** | `apisguru-apis-googleapis.com-integrations-v1-openapi` |
| **API version** | v1 |
| **Operations** | 40 |
| **Base URL** | `https://integrations.googleapis.com/` |
| **Authentication** | OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`) |

## Quick start

```ts
import {
  IntegrationsClient,
  IntegrationsApiError,
  SDK_ENDPOINTS,
} from "@factory/apisguru-apis-googleapis.com-integrations-v1-openapi";

// An OAuth 2.0 access token with the cloud-platform scope.
const client = new IntegrationsClient({ accessToken: "<your access token>" });

// No parameters needed for this operation.
const regions = await client.connectorPlatformRegionsEnumerate();

// Path placeholders become the first argument; query options come after.
const executions = await client.listExecutions("projects/my-project/locations/us-central1", {
  pageSize: 10,
});

console.log(SDK_ENDPOINTS.length, regions, executions);

try {
  await client.getSfdcChannel("projects/my-project/locations/us-central1/sfdcInstances/i/sfdcChannels/c");
} catch (error) {
  if (error instanceof IntegrationsApiError) {
    console.error(error.status, error.body);
  }
}
```

The same operations are available as MCP tools (MCP, the Model Context Protocol, is a standard way for AI assistants to call tools):

```ts
import { MCP_TOOLS_BY_NAME, callMcpTool } from "@factory/apisguru-apis-googleapis.com-integrations-v1-openapi";

const tool = MCP_TOOLS_BY_NAME.get("list_integrations");
const result = await callMcpTool("list_integrations", { parent: "projects/my-project/locations/us-central1" }, client);
```

## What is in this package

- `src/client.ts` — the SDK. It exports `IntegrationsClient`, `IntegrationsApiError`, `SDK_ENDPOINTS` (one entry per operation) and `buildUrl` (the path and query builder). It uses only web standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and `AbortController`. It has no runtime dependencies.
- `src/mcp.ts` — the MCP server. It exports `MCP_TOOLS` (one tool per operation), `MCP_TOOLS_BY_NAME`, `callMcpTool` and the `McpTool` type. Each tool has a strict Zod input schema and a handler that calls the SDK. `zod` is the only dependency, and only this file uses it.
- `src/index.ts` — re-exports the public names from both files.
- `test/sdk.test.ts` — tests that run the SDK, the URL builder and the MCP handlers against a mock `fetch`, so no network or credentials are needed.

## Authentication

Both security schemes in the OpenAPI document ask for the same scope, `https://www.googleapis.com/auth/cloud-platform`. The client sends the token as `Authorization: Bearer <token>`.

Pass a static token with `accessToken`, or pass `getAccessToken` (an async function) and it is called before every request — useful when tokens expire. You can also set `baseUrl`, extra `headers`, a custom `fetch`, `maxRetries`, `baseDelayMs` or `timeoutMs` in the constructor options.

## Operations (40)

| Method | Path | SDK method | What it does |
|---|---|---|---|
| `GET` | `/v1/callback:generateToken` | `callbackGenerateToken` | Exchanges an auth code for access tokens. |
| `GET` | `/v1/connectorPlatformRegions:enumerate` | `connectorPlatformRegionsEnumerate` | Lists the regions where Connector Platform is provisioned. |
| `POST` | `/v1/{integrationVersion}:takeoverEditLock` | `takeoverEditLock` | Takes over the draft edit lock of an integration version. |
| `DELETE` | `/v1/{name}` | `deleteSfdcChannel` | Deletes an SFDC channel. |
| `GET` | `/v1/{name}` | `getSfdcChannel` | Gets an SFDC channel. |
| `PATCH` | `/v1/{name}` | `patchSfdcChannel` | Updates an SFDC channel. |
| `POST` | `/v1/{name}:cancel` | `cancelExecution` | Cancels an execution. |
| `GET` | `/v1/{name}:download` | `downloadIntegrationVersion` | Downloads an integration version as JSON or YAML content. |
| `POST` | `/v1/{name}:execute` | `executeIntegration` | Runs an integration synchronously. |
| `POST` | `/v1/{name}:lift` | `liftSuspension` | Lifts a suspension. |
| `POST` | `/v1/{name}:publish` | `publishIntegrationVersion` | Publishes an integration version. |
| `POST` | `/v1/{name}:resolve` | `resolveSuspension` | Resolves suspensions of an execution. |
| `POST` | `/v1/{name}:schedule` | `scheduleIntegration` | Schedules an execution at a given time. |
| `POST` | `/v1/{name}:test` | `testIntegration` | Runs a draft integration for testing. |
| `POST` | `/v1/{name}:unpublish` | `unpublishIntegrationVersion` | Snapshots an active version. |
| `POST` | `/v1/{parent}/appsScriptProjects` | `createAppsScriptProject` | Creates an Apps Script project. |
| `POST` | `/v1/{parent}/appsScriptProjects:link` | `linkAppsScriptProject` | Links an existing Apps Script project. |
| `GET` | `/v1/{parent}/authConfigs` | `listAuthConfigs` | Lists auth configs. |
| `POST` | `/v1/{parent}/authConfigs` | `createAuthConfig` | Creates an auth config. |
| `GET` | `/v1/{parent}/certificates` | `listCertificates` | Lists certificates. |
| `POST` | `/v1/{parent}/certificates` | `createCertificate` | Creates a certificate. |
| `GET` | `/v1/{parent}/clientmetadata` | `getClientMetadata` | Gets metadata for a client project. |
| `GET` | `/v1/{parent}/clients` | `getClient` | Gets the client configuration. |
| `POST` | `/v1/{parent}/clients:deprovision` | `deprovisionClient` | Disables and purges a client project. |
| `POST` | `/v1/{parent}/clients:provision` | `provisionClient` | Provisions a project for Application Integration. |
| `POST` | `/v1/{parent}/clients:switch` | `switchClientEncryption` | Switches client encryption from GMEK to CMEK. |
| `POST` | `/v1/{parent}/cloudFunctions` | `createCloudFunction` | Creates a Cloud Function project. |
| `GET` | `/v1/{parent}/connections` | `listConnections` | Lists connections. |
| `GET` | `/v1/{parent}/executions` | `listExecutions` | Lists integration executions. |
| `GET` | `/v1/{parent}/integrations` | `listIntegrations` | Lists integrations. |
| `GET` | `/v1/{parent}/runtimeActionSchemas` | `listRuntimeActionSchemas` | Lists action input and output schemas. |
| `GET` | `/v1/{parent}/runtimeEntitySchemas` | `listRuntimeEntitySchemas` | Lists entity property schemas. |
| `GET` | `/v1/{parent}/sfdcChannels` | `listSfdcChannels` | Lists SFDC channels. |
| `POST` | `/v1/{parent}/sfdcChannels` | `createSfdcChannel` | Creates an SFDC channel. |
| `GET` | `/v1/{parent}/sfdcInstances` | `listSfdcInstances` | Lists SFDC instances. |
| `POST` | `/v1/{parent}/sfdcInstances` | `createSfdcInstance` | Creates an SFDC instance. |
| `GET` | `/v1/{parent}/suspensions` | `listSuspensions` | Lists the suspensions of an execution. |
| `GET` | `/v1/{parent}/versions` | `listIntegrationVersions` | Lists integration versions. |
| `POST` | `/v1/{parent}/versions` | `createIntegrationVersion` | Creates an integration with a draft version. |
| `POST` | `/v1/{parent}/versions:upload` | `uploadIntegrationVersion` | Uploads an integration version. |

Several operations share a path (for example `/v1/{name}`), so match on the HTTP method as well as the path. `SDK_ENDPOINTS` lists every pair.

## Errors, retries and timeouts

- Any non-2xx response or transport failure throws `IntegrationsApiError`, which carries `status`, the parsed `body`, and `retryAfterMs` when the server sent a `Retry-After` header.
- The client retries `429`, `500`, `502`, `503` and `504` responses, twice by default (`maxRetries`), waiting 50 ms times the attempt number (`baseDelayMs`) or the server's hint, whichever applies.
- Each attempt is aborted after 15 seconds (`timeoutMs`) using `AbortController`.
- Path values are escaped one segment at a time. Values containing `..`, a backslash or `://`, and header values containing CR or LF, are rejected before anything is sent. The final URL must stay on the configured origin.

## Check it yourself

From this folder, run `bun test`. Run `npm run typecheck` to check the types with `tsc --noEmit`.

See also [`SKILL.md`](SKILL.md) (a short guide for AI assistants) and the [package catalog](../../CATALOG.md).
