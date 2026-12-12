---
name: apisguru-apis-amazonaws-com-appfabric-2023-05-19-openapi
description: Call the AppFabric API (version 2023-05-19, 26 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-appfabric-2023-05-19-openapi. Use when a task mentions AppFabric or operations such as BatchGetUserAccessTasks, ConnectAppAuthorization, ListAppAuthorizations.
---

# AppFabric

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AppFabric API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-appfabric-2023-05-19-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-appfabric-2023-05-19-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://appfabric.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 26 shown)

- `BatchGetUserAccessTasks` — `POST /useraccess/batchget`: Gets user access details in a batch request.
- `ConnectAppAuthorization` — `POST /appbundles/{appBundleIdentifier}/appauthorizations/{appAuthorizationIdentifier}/connect`: Establishes a connection between Amazon Web Services AppFabric and an application, which allows…
- `ListAppAuthorizations` — `GET /appbundles/{appBundleIdentifier}/appauthorizations`: Returns a list of all app authorizations configured for an app bundle.
- `CreateAppAuthorization` — `POST /appbundles/{appBundleIdentifier}/appauthorizations`: Creates an app authorization within an app bundle, which allows AppFabric to connect to an…
- `ListAppBundles` — `GET /appbundles`: Returns a list of app bundles.
- `CreateAppBundle` — `POST /appbundles`: Creates an app bundle to collect data from an application using AppFabric.
- `ListIngestions` — `GET /appbundles/{appBundleIdentifier}/ingestions`: Returns a list of all ingestions configured for an app bundle.
- `CreateIngestion` — `POST /appbundles/{appBundleIdentifier}/ingestions`: Creates a data ingestion for an application.
- `ListIngestionDestinations` — `GET /appbundles/{appBundleIdentifier}/ingestions/{ingestionIdentifier}/ingestiondestinations`: Returns a list of all ingestion destinations configured for an ingestion.
- `CreateIngestionDestination` — `POST /appbundles/{appBundleIdentifier}/ingestions/{ingestionIdentifier}/ingestiondestinations`: Creates an ingestion destination, which specifies how an application's ingested data is processed…
- `GetAppAuthorization` — `GET /appbundles/{appBundleIdentifier}/appauthorizations/{appAuthorizationIdentifier}`: Returns information about an app authorization.
- `DeleteAppAuthorization` — `DELETE /appbundles/{appBundleIdentifier}/appauthorizations/{appAuthorizationIdentifier}`: Deletes an app authorization.
- `UpdateAppAuthorization` — `PATCH /appbundles/{appBundleIdentifier}/appauthorizations/{appAuthorizationIdentifier}`: Updates an app authorization within an app bundle, which allows AppFabric to connect to an…
- `GetAppBundle` — `GET /appbundles/{appBundleIdentifier}`: Returns information about an app bundle.
- `DeleteAppBundle` — `DELETE /appbundles/{appBundleIdentifier}`: Deletes an app bundle.
- `GetIngestion` — `GET /appbundles/{appBundleIdentifier}/ingestions/{ingestionIdentifier}`: Returns information about an ingestion.
- `DeleteIngestion` — `DELETE /appbundles/{appBundleIdentifier}/ingestions/{ingestionIdentifier}`: Deletes an ingestion.
- `GetIngestionDestination` — `GET /appbundles/{appBundleIdentifier}/ingestions/{ingestionIdentifier}/ingestiondestinations/{ingestionDestinationIdentifier}`: Returns information about an ingestion destination.
- `DeleteIngestionDestination` — `DELETE /appbundles/{appBundleIdentifier}/ingestions/{ingestionIdentifier}/ingestiondestinations/{ingestionDestinationIdentifier}`: Deletes an ingestion destination.
- `UpdateIngestionDestination` — `PATCH /appbundles/{appBundleIdentifier}/ingestions/{ingestionIdentifier}/ingestiondestinations/{ingestionDestinationIdentifier}`: Updates an ingestion destination, which specifies how an application's ingested data is processed…
- `ListTagsForResource` — `GET /tags/{resourceArn}`: Returns a list of tags for a resource.
- `TagResource` — `POST /tags/{resourceArn}`: Assigns one or more tags (key-value pairs) to the specified resource.
- `StartIngestion` — `POST /appbundles/{appBundleIdentifier}/ingestions/{ingestionIdentifier}/start`: Starts (enables) an ingestion, which collects data from an application.
- `StartUserAccessTasks` — `POST /useraccess/start`: Starts the tasks to search user access status for a specific email address.
- `StopIngestion` — `POST /appbundles/{appBundleIdentifier}/ingestions/{ingestionIdentifier}/stop`: Stops (disables) an ingestion.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-appfabric-2023-05-19-openapi/`.
