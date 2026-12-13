---
name: apisguru-apis-googleapis-com-beyondcorp-v1alpha-openapi
description: Call the BeyondCorp API API (version v1alpha, 35 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-beyondcorp-v1alpha-openapi. Use when a task mentions BeyondCorp API or operations such as beyondcorp.projects.locations.appConnectors.reportStatus, beyondcorp.projects.locations.appConnectors.resolveInstanceConfig, beyondcorp.projects.locations.connectors.reportStatus.
---

# BeyondCorp API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the BeyondCorp API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-beyondcorp-v1alpha-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-beyondcorp-v1alpha-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://beyondcorp.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 35 shown)

- `beyondcorp.projects.locations.appConnectors.reportStatus` — `POST /v1alpha/{appConnector}:reportStatus`: Report status for a given connector.
- `beyondcorp.projects.locations.appConnectors.resolveInstanceConfig` — `GET /v1alpha/{appConnector}:resolveInstanceConfig`: Gets instance configuration for a given AppConnector.
- `beyondcorp.projects.locations.connectors.reportStatus` — `POST /v1alpha/{connector}:reportStatus`: Report status for a given connector.
- `beyondcorp.projects.locations.connectors.resolveInstanceConfig` — `GET /v1alpha/{connector}:resolveInstanceConfig`: Gets instance configuration for a given connector.
- `beyondcorp.projects.locations.insights.configuredInsight` — `GET /v1alpha/{insight}:configuredInsight`: Gets the value for a selected particular insight based on the provided filters.
- `beyondcorp.projects.locations.operations.get` — `GET /v1alpha/{name}`: Gets the latest state of a long-running operation.
- `beyondcorp.projects.locations.operations.delete` — `DELETE /v1alpha/{name}`: Deletes a long-running operation.
- `beyondcorp.projects.locations.connectors.patch` — `PATCH /v1alpha/{name}`: Updates the parameters of a single Connector.
- `beyondcorp.projects.locations.list` — `GET /v1alpha/{name}/locations`: Lists information about the supported locations for this service.
- `beyondcorp.projects.locations.operations.list` — `GET /v1alpha/{name}/operations`: Lists operations that match the specified filter in the request.
- `beyondcorp.projects.locations.operations.cancel` — `POST /v1alpha/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `beyondcorp.projects.locations.appConnections.list` — `GET /v1alpha/{parent}/appConnections`: Lists AppConnections in a given project and location.
- `beyondcorp.projects.locations.appConnections.create` — `POST /v1alpha/{parent}/appConnections`: Creates a new AppConnection in a given project and location.
- `beyondcorp.projects.locations.appConnections.resolve` — `GET /v1alpha/{parent}/appConnections:resolve`: Resolves AppConnections details for a given AppConnector.
- `beyondcorp.projects.locations.appConnectors.list` — `GET /v1alpha/{parent}/appConnectors`: Lists AppConnectors in a given project and location.
- `beyondcorp.projects.locations.appConnectors.create` — `POST /v1alpha/{parent}/appConnectors`: Creates a new AppConnector in a given project and location.
- `beyondcorp.projects.locations.appGateways.list` — `GET /v1alpha/{parent}/appGateways`: Lists AppGateways in a given project and location.
- `beyondcorp.projects.locations.appGateways.create` — `POST /v1alpha/{parent}/appGateways`: Creates a new AppGateway in a given project and location.
- `beyondcorp.organizations.locations.global.partnerTenants.browserDlpRules.list` — `GET /v1alpha/{parent}/browserDlpRules`: Lists BrowserDlpRules for PartnerTenant in a given organization.
- `beyondcorp.organizations.locations.global.partnerTenants.browserDlpRules.create` — `POST /v1alpha/{parent}/browserDlpRules`: Creates a new BrowserDlpRule in a given organization and PartnerTenant.
- `beyondcorp.projects.locations.connections.list` — `GET /v1alpha/{parent}/connections`: Lists Connections in a given project and location.
- `beyondcorp.projects.locations.connections.create` — `POST /v1alpha/{parent}/connections`: Creates a new Connection in a given project and location.
- `beyondcorp.projects.locations.connections.resolve` — `GET /v1alpha/{parent}/connections:resolve`: Resolves connections details for a given connector.
- `beyondcorp.projects.locations.connectors.list` — `GET /v1alpha/{parent}/connectors`: Lists Connectors in a given project and location.
- `beyondcorp.projects.locations.connectors.create` — `POST /v1alpha/{parent}/connectors`: Creates a new Connector in a given project and location.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-beyondcorp-v1alpha-openapi/`.
