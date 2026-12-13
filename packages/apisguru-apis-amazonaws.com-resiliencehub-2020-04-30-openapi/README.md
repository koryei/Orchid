# AWS Resilience Hub

<!-- orchid-docs: polished -->

A small, typed client for the AWS Resilience Hub API (version 2020-04-30), plus a Model Context Protocol (MCP) server that exposes the same operations as tools for AI assistants. Both are built from the public OpenAPI document `specs/valid/apisguru-apis-amazonaws.com-resiliencehub-2020-04-30-openapi.json`, and every operation in that document has exactly one SDK method and one MCP tool.

| | |
|---|---|
| **Package** | `@orchid/apisguru-apis-amazonaws.com-resiliencehub-2020-04-30-openapi` |
| **API version** | 2020-04-30 |
| **Operations** | 54 |
| **Base URL** | `https://resiliencehub.<region>.amazonaws.com` (default region `us-east-1`) |
| **Authentication** | AWS Signature Version 4, sent in the `Authorization` header |

## What is in this package

- `src/client.ts` - the SDK. It uses only web standards (`fetch`, `URL`, `Headers`, `AbortController`) and has no runtime dependencies.
- `src/mcp.ts` - the MCP server. It uses `zod` to validate tool input; `zod` is the only dependency in `package.json`.
- `src/index.ts` - re-exports both.
- `test/sdk.test.ts` - tests for the SDK and the MCP tool handlers, run with `bun test`.

The SDK exports `ResilienceHubClient`, `createClient`, `SDK_ENDPOINTS`, `ResilienceHubApiError`, `DEFAULT_BASE_URL` and `DEFAULT_REGION`, plus the types `ResilienceHubClientConfig`, `RequestOptions`, `JsonObject`, `EndpointSpec` and `SdkEndpoint`. The MCP server exports `MCP_SERVER`, `MCP_TOOLS`, `createMcpServer` and `createMcpTools`.

## Quick start

```ts
import {
  ResilienceHubApiError,
  createClient,
} from "@orchid/apisguru-apis-amazonaws.com-resiliencehub-2020-04-30-openapi";

// One client for one AWS region. The default region is us-east-1.
const client = createClient({ region: "eu-west-1" });

// GET operations take a query object. Every field is optional.
const apps = await client.listApps({ maxResults: 10 });
console.log(apps);

// POST operations take a JSON request body.
const created = await client.createApp({ name: "payments-app" });
console.log(created);

// Operations with a path parameter take it as the first argument.
const appArn = "arn:aws:resiliencehub:eu-west-1:123456789012:app/abc123";
const tags = await client.listTagsForResource(appArn);
console.log(tags);

try {
  await client.describeApp({ appArn });
} catch (error) {
  if (error instanceof ResilienceHubApiError) {
    console.error(error.status, error.body);
  }
}
```

An ARN (Amazon Resource Name) is the string AWS uses to identify a resource, for example `arn:aws:resiliencehub:eu-west-1:123456789012:app/abc123`.

## How methods are shaped

| Kind of operation | Call shape | Example |
|---|---|---|
| POST operation | `method(body, options?)` | `client.createApp({ name: "payments-app" })` |
| GET operation | `method(query?, options?)` | `client.listApps({ maxResults: 10 })` |
| Read a resource's tags | `listTagsForResource(resourceArn, options?)` | `client.listTagsForResource(appArn)` |
| Add tags to a resource | `tagResource(resourceArn, body, options?)` | `client.tagResource(appArn, { tags: { env: "prod" } })` |
| Remove tags from a resource | `untagResource(resourceArn, tagKeys, options?)` | `client.untagResource(appArn, ["env"])` |

`options` is `{ headers?: Record<string, string>; signal?: AbortSignal }`, so you can add headers or cancel one call.

## Client configuration

`createClient(config)` and `new ResilienceHubClient(config)` accept the same fields.

| Field | Default | Purpose |
|---|---|---|
| `region` | `"us-east-1"` | Region used to build the base URL. |
| `baseUrl` | `https://resiliencehub.<region>.amazonaws.com` | Override the endpoint, for example for a test double. |
| `headers` | `Content-Type` and `Accept` set to `application/json` | Extra headers sent with every request. |
| `fetch` | `globalThis.fetch` | Replace the HTTP implementation, as the tests do. |
| `timeoutMs` | `15000` | Timeout for each attempt, enforced with `AbortController`. |
| `maxRetries` | `2` | Retries after a retryable failure. |
| `baseDelayMs` | `50` | Base delay for exponential backoff. |
| `signal` | none | Cancels all calls made by this client. |

The package does not sign requests. The API expects AWS Signature Version 4 in the `Authorization` header (the OpenAPI document calls this the `hmac` API key scheme), so supply a signed header through `headers`, or point `baseUrl` at a proxy that signs for you.

## Operations

The SDK and the MCP server cover all 54 operations. These are the ones you are most likely to reach for.

| Method | Path | Operation | What it does |
|---|---|---|---|
| `POST` | `/create-app` | `CreateApp` | Creates a Resilience Hub application. |
| `POST` | `/describe-app` | `DescribeApp` | Describes one Resilience Hub application. |
| `GET` | `/list-apps` | `ListApps` | Lists your Resilience Hub applications. |
| `POST` | `/update-app` | `UpdateApp` | Updates an application. |
| `POST` | `/delete-app` | `DeleteApp` | Deletes an application. This cannot be undone. |
| `POST` | `/import-resources-to-draft-app-version` | `ImportResourcesToDraftAppVersion` | Imports resources into the draft application version from input sources. |
| `POST` | `/describe-draft-app-version-resources-import-status` | `DescribeDraftAppVersionResourcesImportStatus` | Describes the status of importing resources into an application version. |
| `POST` | `/publish-app-version` | `PublishAppVersion` | Publishes a new version of an application. |
| `POST` | `/start-app-assessment` | `StartAppAssessment` | Creates a new application assessment. |
| `POST` | `/describe-app-assessment` | `DescribeAppAssessment` | Describes one assessment. |
| `GET` | `/list-app-assessments` | `ListAppAssessments` | Lists the assessments for an application. |
| `POST` | `/list-alarm-recommendations` | `ListAlarmRecommendations` | Lists the alarm recommendations for an application. |
| `POST` | `/list-sop-recommendations` | `ListSopRecommendations` | Lists the standard operating procedure (SOP) recommendations. |
| `GET` | `/list-resiliency-policies` | `ListResiliencyPolicies` | Lists the resiliency policies. |
| `GET` | `/tags/{resourceArn}` | `ListTagsForResource` | Lists the tags for a resource. |
| `POST` | `/tags/{resourceArn}` | `TagResource` | Applies one or more tags to a resource. |
| `DELETE` | `/tags/{resourceArn}#tagKeys` | `UntagResource` | Removes one or more tags from a resource. |

`SDK_ENDPOINTS` in `src/client.ts` lists all 54 entries as `{ method, path, operationId }`.

## MCP tools

`MCP_TOOLS` has one tool per operation, and `MCP_SERVER` is a ready server built from the default client. Tool names are the operation identifiers in snake case: `CreateApp` becomes `create_app`, and `ListApps` becomes `list_apps`.

Each tool has a strict input schema, so unknown fields are rejected:

- POST tools accept `{ body: object }`.
- GET tools accept `{ query: object }`.
- `tag_resource` accepts `{ resourceArn: string, body: object }`.
- `untag_resource` accepts `{ resourceArn: string, tagKeys: string[] }`.

A handler returns `{ content: [{ type: "text", text }] }`. On a validation error or an API error it also sets `isError: true`, and an HTTP failure is prefixed with its status code, for example `403: HTTP 403 for TagResource`.

To use another region, build your own server with `createMcpServer(createClient({ region: "eu-west-1" }))`, then call a tool with `server.callTool("list_apps", { query: { maxResults: 5 } })`.

## Errors, retries and timeouts

- A non-2xx response throws `ResilienceHubApiError` with `status` and the parsed `body`.
- The client retries HTTP 429, 500, 502, 503 and 504, and bodies whose `__type` starts with `ThrottlingException` or `InternalServerException`.
- A `Retry-After` header is honoured (capped at 2 seconds); otherwise the delay doubles from `baseDelayMs` on each attempt.
- Non-retryable errors such as a 404 are thrown after the first attempt.
- Each attempt has its own timeout. Pass `signal` to `createClient` or to a single call to cancel it.
- Only `http` and `https` base URLs are accepted, and each request path is resolved against the base URL's origin, so a crafted path cannot redirect a request to another host (an SSRF guard).

## Check it yourself

From this folder, `bun test` runs the test suite and `bun run typecheck` runs `tsc --noEmit`.

See also: [`SKILL.md`](SKILL.md) (a short guide written for AI assistants) and the [package catalog](../../CATALOG.md).
