# Azure Media Services (streaming service)

<!-- orchid-docs: polished -->

A TypeScript client for the streaming part of Azure Media Services: Live Events,
their Live Outputs and Streaming Endpoints.

| | |
|---|---|
| **Package** | `@orchid/apisguru-apis-azure.com-mediaservices-streamingservice-2018-07-01-swagger` |
| **API version** | 2018-07-01 |
| **Operations** | 20 |
| **Base URL** | `https://management.azure.com` |
| **Authentication** | OAuth 2.0 (`azure_auth`, Azure Active Directory) |

## What is in this package

Orchid generated this package from the OpenAPI document
`specs/valid/apisguru-apis-azure.com-mediaservices-streamingservice-2018-07-01-swagger.json`.
An OpenAPI document is a machine-readable description of a web API. The package
gives you two ways to call the API:

- `src/client.ts` — a TypeScript SDK (software development kit, a library you
  call from code). It has no runtime dependencies and uses only web standards:
  `fetch`, `URL`, `Headers` and `AbortController`. It exports `OrchidClient`,
  the `createClient` factory, `SDK_ENDPOINTS` (one entry per operation),
  `ApiError`, `DEFAULT_BASE_URL`, `DEFAULT_API_VERSION` and the request and
  response types.
- `src/mcp.ts` — a Model Context Protocol (MCP) server, which lets an AI
  assistant call the API as tools. It exports `MCP_TOOLS` (one tool per
  operation, each with a strict Zod input schema), `MCP_SERVER`,
  `createMcpTools` and `createMcpServer`.
- `src/index.ts` — re-exports both.
- `test/sdk.test.ts` — mock-HTTP tests for the SDK methods and the MCP handlers.

## Quick start

```ts
import {
  ApiError,
  OrchidClient,
  type AccountScope,
} from "@orchid/apisguru-apis-azure.com-mediaservices-streamingservice-2018-07-01-swagger";

// Get a token from Azure Active Directory first (OAuth 2.0, user_impersonation).
const client = new OrchidClient({ accessToken: process.env.AZURE_ACCESS_TOKEN });

const scope: AccountScope = {
  subscriptionId: "0a6ec948-5a62-437d-b9df-934dc7c1b722",
  resourceGroupName: "mediaresources",
  accountName: "slitestmedia10",
};

try {
  const events = await client.liveEventsList(scope);
  for (const event of events.value ?? []) {
    console.log(event.name, event.properties?.resourceState);
  }
} catch (error) {
  if (error instanceof ApiError) {
    console.error(error.status, error.body);
  }
}
```

Every call takes a scope object with the three path parameters shared by all
operations: `subscriptionId`, `resourceGroupName` and `accountName`. Calls that
address one resource add `liveEventName`, `liveOutputName` or
`streamingEndpointName`.

## Operations (20)

The Operation id is the OpenAPI operation id, which is also the `operationId`
in `SDK_ENDPOINTS`. The SDK method is its camel case form: `LiveEvents_List`
becomes `liveEventsList`.

### Live Events

| Method | Path | Operation | SDK method |
|---|---|---|---|
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/liveEvents` | `LiveEvents_List` | `liveEventsList` |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/liveEvents/{liveEventName}` | `LiveEvents_Get` | `liveEventsGet` |
| `PUT` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/liveEvents/{liveEventName}` | `LiveEvents_Create` | `liveEventsCreate` |
| `PATCH` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/liveEvents/{liveEventName}` | `LiveEvents_Update` | `liveEventsUpdate` |
| `DELETE` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/liveEvents/{liveEventName}` | `LiveEvents_Delete` | `liveEventsDelete` |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/liveEvents/{liveEventName}/start` | `LiveEvents_Start` | `liveEventsStart` |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/liveEvents/{liveEventName}/stop` | `LiveEvents_Stop` | `liveEventsStop` |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/liveEvents/{liveEventName}/reset` | `LiveEvents_Reset` | `liveEventsReset` |

### Live Outputs

A Live Output is where a running Live Event writes its result.

| Method | Path | Operation | SDK method |
|---|---|---|---|
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/liveEvents/{liveEventName}/liveOutputs` | `LiveOutputs_List` | `liveOutputsList` |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/liveEvents/{liveEventName}/liveOutputs/{liveOutputName}` | `LiveOutputs_Get` | `liveOutputsGet` |
| `PUT` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/liveEvents/{liveEventName}/liveOutputs/{liveOutputName}` | `LiveOutputs_Create` | `liveOutputsCreate` |
| `DELETE` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/liveEvents/{liveEventName}/liveOutputs/{liveOutputName}` | `LiveOutputs_Delete` | `liveOutputsDelete` |

### Streaming Endpoints

A Streaming Endpoint is the delivery service that players connect to.

| Method | Path | Operation | SDK method |
|---|---|---|---|
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/streamingEndpoints` | `StreamingEndpoints_List` | `streamingEndpointsList` |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/streamingEndpoints/{streamingEndpointName}` | `StreamingEndpoints_Get` | `streamingEndpointsGet` |
| `PUT` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/streamingEndpoints/{streamingEndpointName}` | `StreamingEndpoints_Create` | `streamingEndpointsCreate` |
| `PATCH` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/streamingEndpoints/{streamingEndpointName}` | `StreamingEndpoints_Update` | `streamingEndpointsUpdate` |
| `DELETE` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/streamingEndpoints/{streamingEndpointName}` | `StreamingEndpoints_Delete` | `streamingEndpointsDelete` |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/streamingEndpoints/{streamingEndpointName}/scale` | `StreamingEndpoints_Scale` | `streamingEndpointsScale` |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/streamingEndpoints/{streamingEndpointName}/start` | `StreamingEndpoints_Start` | `streamingEndpointsStart` |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/streamingEndpoints/{streamingEndpointName}/stop` | `StreamingEndpoints_Stop` | `streamingEndpointsStop` |

Create, update, stop and scale take a JSON body too: a `LiveEvent`, a
`LiveOutput`, a `LiveEventActionInput` (`{ removeOutputsOnStop }`) or a
`StreamingEntityScaleUnit` (`{ scaleUnit }`). The two create methods also accept
`autoStart`, which sets the `autoStart` query parameter.

## Errors, retries and timeouts

- A non-2xx response throws `ApiError`, with `status` and the parsed `body`.
- The client retries `429`, `502`, `503` and `504` responses and network
  failures, twice by default (`maxRetries`). It honours a `Retry-After` header,
  capped at 2 seconds.
- Each attempt times out after 30 seconds by default (`timeoutMs`).
- `buildUrl` refuses any URL that is not `http` or `https`, or that leaves the
  base URL's origin, which blocks server-side request forgery (SSRF).
- Pass `{ signal }` as per-call options to cancel a request with an
  `AbortSignal`.

## MCP tools

`MCP_TOOLS` mirrors the 20 operations as tools named after them in snake case,
for example `live_events_list`, `live_events_start` and
`streaming_endpoints_scale`. Each tool validates its input with a strict Zod
schema and returns `{ content: [{ type: "text", text }] }`. Invalid input and
API failures come back with `isError: true` instead of throwing.

## Check it yourself

From this folder, run the tests with `bun test`. The same checks run for every
package before Orchid accepts it.

See also: [`SKILL.md`](SKILL.md) (a short guide for AI assistants) and the
[package catalog](../../CATALOG.md).
