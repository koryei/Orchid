---
name: apisguru-apis-googleapis-com-securitycenter-v1-openapi
description: Call the Security Command Center API API (version v1, 34 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-securitycenter-v1-openapi. Use when a task mentions Security Command Center API or operations such as securitycenter.projects.securityHealthAnalyticsSettings.effectiveCustomModules.get, securitycenter.projects.securityHealthAnalyticsSettings.customModules.delete, securitycenter.projects.sources.findings.externalSystems.patch.
---

# Security Command Center API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Security Command Center API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-securitycenter-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-securitycenter-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://securitycenter.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 34 shown)

- `securitycenter.projects.securityHealthAnalyticsSettings.effectiveCustomModules.get` — `GET /v1/{name}`: Retrieves an EffectiveSecurityHealthAnalyticsCustomModule.
- `securitycenter.projects.securityHealthAnalyticsSettings.customModules.delete` — `DELETE /v1/{name}`: Deletes the specified SecurityHealthAnalyticsCustomModule and all of its descendants in the CRM…
- `securitycenter.projects.sources.findings.externalSystems.patch` — `PATCH /v1/{name}`: Updates external system.
- `securitycenter.organizations.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `securitycenter.projects.sources.findings.setMute` — `POST /v1/{name}:setMute`: Updates the mute state of a finding.
- `securitycenter.projects.sources.findings.setState` — `POST /v1/{name}:setState`: Updates the state of a finding.
- `securitycenter.projects.assets.list` — `GET /v1/{parent}/assets`: Lists an organization's assets.
- `securitycenter.projects.assets.group` — `POST /v1/{parent}/assets:group`: Filters an organization's assets and groups them by their specified properties.
- `securitycenter.organizations.assets.runDiscovery` — `POST /v1/{parent}/assets:runDiscovery`: Runs asset discovery.
- `securitycenter.organizations.simulations.valuedResources.attackPaths.list` — `GET /v1/{parent}/attackPaths`: Lists the attack paths for a set of simulation results or valued resources and filter.
- `securitycenter.projects.bigQueryExports.list` — `GET /v1/{parent}/bigQueryExports`: Lists BigQuery exports.
- `securitycenter.projects.bigQueryExports.create` — `POST /v1/{parent}/bigQueryExports`: Creates a BigQuery export.
- `securitycenter.projects.securityHealthAnalyticsSettings.customModules.list` — `GET /v1/{parent}/customModules`: Returns a list of all SecurityHealthAnalyticsCustomModules for the given parent.
- `securitycenter.projects.securityHealthAnalyticsSettings.customModules.create` — `POST /v1/{parent}/customModules`: Creates a resident SecurityHealthAnalyticsCustomModule at the scope of the given CRM parent, and…
- `securitycenter.projects.securityHealthAnalyticsSettings.customModules.listDescendant` — `GET /v1/{parent}/customModules:listDescendant`: Returns a list of all resident SecurityHealthAnalyticsCustomModules under the given CRM parent and…
- `securitycenter.projects.securityHealthAnalyticsSettings.customModules.simulate` — `POST /v1/{parent}/customModules:simulate`: Simulates a given SecurityHealthAnalyticsCustomModule and Resource.
- `securitycenter.projects.securityHealthAnalyticsSettings.effectiveCustomModules.list` — `GET /v1/{parent}/effectiveCustomModules`: Returns a list of all EffectiveSecurityHealthAnalyticsCustomModules for the given parent.
- `securitycenter.projects.sources.findings.list` — `GET /v1/{parent}/findings`: Lists an organization or source's findings.
- `securitycenter.organizations.sources.findings.create` — `POST /v1/{parent}/findings`: Creates a finding.
- `securitycenter.projects.findings.bulkMute` — `POST /v1/{parent}/findings:bulkMute`: Kicks off an LRO to bulk mute findings for a parent based on a filter.
- `securitycenter.projects.sources.findings.group` — `POST /v1/{parent}/findings:group`: Filters an organization or source's findings and groups them by their specified properties.
- `securitycenter.projects.muteConfigs.list` — `GET /v1/{parent}/muteConfigs`: Lists mute configs.
- `securitycenter.projects.muteConfigs.create` — `POST /v1/{parent}/muteConfigs`: Creates a mute config.
- `securitycenter.projects.notificationConfigs.list` — `GET /v1/{parent}/notificationConfigs`: Lists notification configs.
- `securitycenter.projects.notificationConfigs.create` — `POST /v1/{parent}/notificationConfigs`: Creates a notification config.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-securitycenter-v1-openapi/`.
