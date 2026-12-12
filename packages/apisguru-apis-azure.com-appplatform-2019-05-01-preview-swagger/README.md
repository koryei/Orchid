# AppPlatformManagementClient

<!-- orchid-docs: polished -->

> REST API for Azure Spring Cloud

This package is a TypeScript client for the Azure Spring Cloud management API (the Azure App Platform resource provider), plus a Model Context Protocol (MCP) server that exposes the same operations as tools for AI assistants. It covers every operation in the OpenAPI document, 33 in total.

| | |
|---|---|
| **Package** | `@orchid/apisguru-apis-azure.com-appplatform-2019-05-01-preview-swagger` |
| **API version** | 2019-05-01-preview |
| **Operations** | 33 |
| **Base URL** | `https://management.azure.com` |
| **Authentication** | OAuth 2.0, `azure_auth` scheme (`user_impersonation` scope) |

## Quick start

```ts
import { createClient } from "@orchid/apisguru-apis-azure.com-appplatform-2019-05-01-preview-swagger";

const client = createClient({
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  // A string, or a function that is called once per request (useful for refresh).
  accessToken: () => process.env.AZURE_ACCESS_TOKEN ?? "",
});

// GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring
const services = await client.servicesList({
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "myResourceGroup",
});

for (const service of services.value ?? []) {
  console.log(service.name, service.properties?.provisioningState);
}
```

`createClient` is a thin wrapper around `new OrchidClient(options)`. Every operation method takes a parameter object (the path values), an optional body for create and update calls, and an optional `RequestOptions` with `signal` and `apiVersion`.

```ts
import { OrchidClient, ApiError } from "@orchid/apisguru-apis-azure.com-appplatform-2019-05-01-preview-swagger";

const client = new OrchidClient({ subscriptionId: "00000000-0000-0000-0000-000000000000" });
try {
  const app = await client.appsGet(
    { subscriptionId: "00000000-0000-0000-0000-000000000000", resourceGroupName: "myResourceGroup", serviceName: "myservice", appName: "myapp" },
    { syncStatus: "true" }
  );
  console.log(app.properties?.url);
} catch (error) {
  if (error instanceof ApiError) {
    console.error(error.status, error.body);
  }
}
```

## What is in this package

- `src/client.ts` — the SDK. It is built only on web standards (`fetch`, `URL`, `Headers`, `AbortController`) and has no runtime dependencies. It exports `OrchidClient`, `createClient`, `ApiError`, `SDK_ENDPOINTS` (one entry per operation) and the TypeScript types for every request and response payload.
- `src/mcp.ts` — the MCP server. It exports `MCP_TOOLS` (one tool per operation, each with a strict Zod input schema and a handler wired to the SDK), `MCP_SERVER`, `createMcpTools` and `createMcpServer`. Zod is the only runtime dependency of this file.
- `src/secure.ts` and `src/safety.ts` — optional hardening. `HardenedClient` adds SSRF, path-traversal, prototype-pollution and header-injection checks, `singleFlightToken` coalesces concurrent OAuth refreshes, and `safeCallTool` limits and redacts MCP input and output.
- `src/index.ts` — re-exports all of the above.
- `test/sdk.test.ts` — mock-HTTP tests for the SDK methods, the MCP tool handlers, retries, aborts and input validation.

## Authentication

The API uses OAuth 2.0 with the `azure_auth` security scheme (implicit flow, `user_impersonation` scope). This package does not obtain tokens. Pass a bearer token as `accessToken`, or pass a function that returns one; the function is called once per request, so it can refresh an expiring token. Requests without a token are still sent, so the API can answer with its own 401 error.

Every request includes the `api-version` query parameter (`2019-05-01-preview` by default) and an `Accept: application/json` header. Create and update calls send a JSON body with `Content-Type: application/json`.

## Retries and timeouts

Each request has a 15 second timeout and is abandoned through an `AbortController`. Responses with status 429, 502, 503 or 504, and network failures, are retried twice by default. A `Retry-After` header on a 429 or 503 response is honoured, capped at 2 seconds. Other 4xx responses are not retried. Every non-2xx response, and a 2xx response whose body is not valid JSON, throws an `ApiError` with `status` and `body` fields. The defaults are configurable through `timeoutMs`, `maxRetries` and `baseDelayMs`.

## Operations (33)

| Method | Path | Operation | What it does |
|---|---|---|---|
| `GET` | `/providers/Microsoft.AppPlatform/operations` | `OperationsList` | Lists all of the available REST API operations of the Microsoft.AppPlatform provider. |
| `GET` | `/subscriptions/{subscriptionId}/providers/Microsoft.AppPlatform/Spring` | `ServicesListBySubscription` | Handles requests to list all resources in a subscription. |
| `POST` | `/subscriptions/{subscriptionId}/providers/Microsoft.AppPlatform/locations/{location}/checkNameAvailability` | `ServicesCheckNameAvailability` | Checks that the resource name is valid and is not already in use. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring` | `ServicesList` | Handles requests to list all resources in a resource group. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}` | `ServicesGet` | Get a Service and its properties. |
| `PUT` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}` | `ServicesCreateOrUpdate` | Create a new Service or update an exiting Service. |
| `DELETE` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}` | `ServicesDelete` | Operation to delete a Service. |
| `PATCH` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}` | `ServicesUpdate` | Operation to update an exiting Service. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/apps` | `AppsList` | Handles requests to list all resources in a Service. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/apps/{appName}` | `AppsGet` | Get an App and its properties. |
| `PUT` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/apps/{appName}` | `AppsCreateOrUpdate` | Create a new App or update an exiting App. |
| `DELETE` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/apps/{appName}` | `AppsDelete` | Operation to delete an App. |
| `PATCH` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/apps/{appName}` | `AppsUpdate` | Operation to update an exiting App. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/apps/{appName}/bindings` | `BindingsList` | Handles requests to list all resources in an App. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/apps/{appName}/bindings/{bindingName}` | `BindingsGet` | Get a Binding and its properties. |
| `PUT` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/apps/{appName}/bindings/{bindingName}` | `BindingsCreateOrUpdate` | Create a new Binding or update an exiting Binding. |
| `DELETE` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/apps/{appName}/bindings/{bindingName}` | `BindingsDelete` | Operation to delete a Binding. |
| `PATCH` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/apps/{appName}/bindings/{bindingName}` | `BindingsUpdate` | Operation to update an exiting Binding. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/apps/{appName}/deployments` | `DeploymentsList` | Handles requests to list all resources in an App. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/apps/{appName}/deployments/{deploymentName}` | `DeploymentsGet` | Get a Deployment and its properties. |
| `PUT` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/apps/{appName}/deployments/{deploymentName}` | `DeploymentsCreateOrUpdate` | Create a new Deployment or update an exiting Deployment. |
| `DELETE` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/apps/{appName}/deployments/{deploymentName}` | `DeploymentsDelete` | Operation to delete a Deployment. |
| `PATCH` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/apps/{appName}/deployments/{deploymentName}` | `DeploymentsUpdate` | Operation to update an exiting Deployment. |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/apps/{appName}/deployments/{deploymentName}/getLogFileUrl` | `DeploymentsGetLogFileUrl` | Get deployment log file URL |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/apps/{appName}/deployments/{deploymentName}/restart` | `DeploymentsRestart` | Restart the deployment. |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/apps/{appName}/deployments/{deploymentName}/start` | `DeploymentsStart` | Start the deployment. |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/apps/{appName}/deployments/{deploymentName}/stop` | `DeploymentsStop` | Stop the deployment. |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/apps/{appName}/getResourceUploadUrl` | `AppsGetResourceUploadUrl` | Get an resource upload URL for an App, which may be artifacts or source archive. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/deployments` | `DeploymentsListClusterAllDeployments` | List deployments for a certain service |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/disableTestEndpoint` | `ServicesDisableTestEndpoint` | Disable the test endpoint of a Service. |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/enableTestEndpoint` | `ServicesEnableTestEndpoint` | Enable the test endpoint of a Service. |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/listTestKeys` | `ServicesListTestKeys` | List test keys for a Service. |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/regenerateTestKey` | `ServicesRegenerateTestKey` | Regenerate a test key for a Service. |

## MCP tools

`MCP_TOOLS` has one tool per operation, named in snake case after the operation (for example `services_get`, `apps_create_or_update`, `deployments_restart`). Each tool has a strict Zod schema: unknown keys are rejected, and path values such as `serviceName` are length-checked and pattern-checked. Create and update tools take the resource body under a named key (`service`, `app`, `binding` or `deployment`). `MCP_SERVER.callTool(name, input)` returns a text result, or `isError: true` with the HTTP status when the API call fails.

## Check it yourself

From this folder, run `bun test`. The same checks run for every package before Orchid accepts it: strict type checking, zero failed or skipped tests, and full endpoint parity between the OpenAPI document, the SDK and the MCP tools.

See also: [`SKILL.md`](SKILL.md) (a short guide written for AI assistants) and the [package catalog](../../CATALOG.md).
