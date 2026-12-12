---
name: apisguru-apis-azure-com-appplatform-2019-05-01-preview-swagger
description: Call the Azure Spring Cloud management API (AppPlatformManagementClient, version 2019-05-01-preview, 33 operations) from TypeScript or through MCP tools, using the zero-dependency Orchid package apisguru-apis-azure.com-appplatform-2019-05-01-preview-swagger. Use when a task mentions Azure Spring Cloud, Microsoft.AppPlatform, or operations such as ServicesList, AppsGet, DeploymentsRestart or ServicesListTestKeys.
---

# AppPlatformManagementClient

<!-- orchid-docs: polished -->

## When to use this

Use this package when a task needs to read or change Azure Spring Cloud resources (the `Microsoft.AppPlatform` resource provider) and you want typed, dependency-free TypeScript calls or ready-made MCP tools instead of hand-written HTTP requests.

Concrete triggers, all backed by real operations in this package:

- "List my Azure Spring Cloud services in subscription X" or "in resource group X" — `ServicesListBySubscription`, `ServicesList`.
- "Get / create / update / delete a Spring service called `myservice`" — `ServicesGet`, `ServicesCreateOrUpdate`, `ServicesUpdate`, `ServicesDelete`.
- "Is the name `myservice` available in eastus?" — `ServicesCheckNameAvailability`.
- "List the apps in a service" or "get app `myapp`, including its sync status" — `AppsList`, `AppsGet` (optional `syncStatus` query).
- "Create or delete an app" and "get a resource upload URL for an app" — `AppsCreateOrUpdate`, `AppsUpdate`, `AppsDelete`, `AppsGetResourceUploadUrl`.
- "Show the service bindings of an app" or "bind my app to a database" — `BindingsList`, `BindingsGet`, `BindingsCreateOrUpdate`, `BindingsUpdate`, `BindingsDelete`.
- "List the deployments of an app (version 1.0)" or "list every deployment in a service" — `DeploymentsList`, `DeploymentsListClusterAllDeployments` (both accept a repeated `version` query).
- "Restart / start / stop a deployment", "get the deployment log file URL" — `DeploymentsRestart`, `DeploymentsStart`, `DeploymentsStop`, `DeploymentsGetLogFileUrl`.
- "Get the test keys of a service", "enable or disable the test endpoint", "regenerate the primary test key" — `ServicesListTestKeys`, `ServicesEnableTestEndpoint`, `ServicesDisableTestEndpoint`, `ServicesRegenerateTestKey`.
- "Which operations does the AppPlatform provider support?" — `OperationsList`.

## How to use it

1. SDK: `src/client.ts` exports `OrchidClient`, the `createClient` factory, `ApiError` and `SDK_ENDPOINTS`, which lists every operation as (method, path, operation id).
2. MCP: `src/mcp.ts` exports `MCP_TOOLS` and `MCP_SERVER`. There is one tool per operation, with a strict Zod input schema and a handler wired to the SDK.
3. Hardening (optional): `HardenedClient`, `singleFlightToken` and `safeCallTool` from `src/secure.ts` add input checks and token-refresh coalescing.
4. Base URL: `https://management.azure.com`. Every request carries the `api-version=2019-05-01-preview` query parameter unless overridden.
5. Authentication: OAuth 2.0 (`azure_auth`, `user_impersonation` scope). The package does not fetch tokens; pass `accessToken` as a string or as a function that returns one.

```ts
import { createClient } from "@orchid/apisguru-apis-azure.com-appplatform-2019-05-01-preview-swagger";

const client = createClient({
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  accessToken: () => process.env.AZURE_ACCESS_TOKEN ?? "",
});
const keys = await client.servicesListTestKeys({
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "myResourceGroup",
  serviceName: "myservice",
});
console.log(keys.primaryTestEndpoint);
```

## Operations (33)

Every operation is listed in full in [`README.md`](README.md#operations-33). The groups are: provider operations, services, apps, bindings, deployments, and the test-endpoint and test-key calls.

## Errors and retries

Non-2xx responses throw `ApiError` (`status`, `body`). Status 429, 502, 503 and 504 are retried twice by default, honouring `Retry-After` up to 2 seconds; other 4xx responses are not retried. Each attempt times out after 15 seconds and can be cancelled with a `signal` in `RequestOptions`.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-appplatform-2019-05-01-preview-swagger/`.
