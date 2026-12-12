---
name: apisguru-apis-googleapis-com-integrations-v1-openapi
description: Call the Application Integration API API (version v1, 40 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-integrations-v1-openapi. Use when a task mentions Application Integration API or operations such as integrations.callback.generateToken, integrations.connectorPlatformRegions.enumerate, integrations.projects.locations.products.integrations.versions.takeoverEditLock.
---

# Application Integration API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Application Integration API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-integrations-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-integrations-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://integrations.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 40 shown)

- `integrations.callback.generateToken` — `GET /v1/callback:generateToken`: Receives the auth code and auth config id to combine that with the client id and secret to…
- `integrations.connectorPlatformRegions.enumerate` — `GET /v1/connectorPlatformRegions:enumerate`: Enumerates the regions for which Connector Platform is provisioned.
- `integrations.projects.locations.products.integrations.versions.takeoverEditLock` — `POST /v1/{integrationVersion}:takeoverEditLock`: Clears the lockedby and lockedattimestampin the DRAFT version of this integration.
- `integrations.projects.locations.sfdcInstances.sfdcChannels.get` — `GET /v1/{name}`: Gets an sfdc channel.
- `integrations.projects.locations.sfdcInstances.sfdcChannels.delete` — `DELETE /v1/{name}`: Deletes an sfdc channel.
- `integrations.projects.locations.sfdcInstances.sfdcChannels.patch` — `PATCH /v1/{name}`: Updates an sfdc channel.
- `integrations.projects.locations.products.integrations.executions.cancel` — `POST /v1/{name}:cancel`: Cancellation of an execution
- `integrations.projects.locations.products.integrations.versions.download` — `GET /v1/{name}:download`: Downloads an integration.
- `integrations.projects.locations.products.integrations.execute` — `POST /v1/{name}:execute`: Executes integrations synchronously by passing the trigger id in the request body.
- `integrations.projects.locations.products.integrations.executions.suspensions.lift` — `POST /v1/{name}:lift`: Lifts suspension for advanced suspension task.
- `integrations.projects.locations.products.integrations.versions.publish` — `POST /v1/{name}:publish`: This RPC throws an exception if the integration is in ARCHIVED or ACTIVE state.
- `integrations.projects.locations.products.integrations.executions.suspensions.resolve` — `POST /v1/{name}:resolve`: Resolves (lifts/rejects) any number of suspensions.
- `integrations.projects.locations.products.integrations.schedule` — `POST /v1/{name}:schedule`: Schedules an integration for execution by passing the trigger id and the scheduled time in the…
- `integrations.projects.locations.products.integrations.test` — `POST /v1/{name}:test`: Execute the integration in draft state
- `integrations.projects.locations.products.integrations.versions.unpublish` — `POST /v1/{name}:unpublish`: Sets the status of the ACTIVE integration to SNAPSHOT with a new tag "PREVIOUSLYPUBLISHED" after…
- `integrations.projects.locations.appsScriptProjects.create` — `POST /v1/{parent}/appsScriptProjects`: Creates an Apps Script project.
- `integrations.projects.locations.appsScriptProjects.link` — `POST /v1/{parent}/appsScriptProjects:link`: Links a existing Apps Script project.
- `integrations.projects.locations.products.authConfigs.list` — `GET /v1/{parent}/authConfigs`: Lists all auth configs that match the filter.
- `integrations.projects.locations.products.authConfigs.create` — `POST /v1/{parent}/authConfigs`: Creates an auth config record.
- `integrations.projects.locations.products.certificates.list` — `GET /v1/{parent}/certificates`: List all the certificates that match the filter.
- `integrations.projects.locations.products.certificates.create` — `POST /v1/{parent}/certificates`: Creates a new certificate.
- `integrations.projects.getClientmetadata` — `GET /v1/{parent}/clientmetadata`: Gets the metadata info for the requested client
- `integrations.projects.locations.getClients` — `GET /v1/{parent}/clients`: Gets the client configuration for the given project and location resource name
- `integrations.projects.locations.clients.deprovision` — `POST /v1/{parent}/clients:deprovision`: Perform the deprovisioning steps to disable a user GCP project to use IP and purge all related…
- `integrations.projects.locations.clients.provision` — `POST /v1/{parent}/clients:provision`: Perform the provisioning steps to enable a user GCP project to use IP.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-integrations-v1-openapi/`.
