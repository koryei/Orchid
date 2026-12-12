---
name: apisguru-apis-azure-com-servicefabric-1-0-0-swagger
description: Call the ServiceFabricClient API (version 1.0.0, 77 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-servicefabric-1.0.0-swagger. Use when a task mentions ServiceFabricClient or operations such as ClusterHealthsGet, ClusterManifestsGet, ClusterLoadInformationsGet.
---

# ServiceFabricClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ServiceFabricClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-servicefabric-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-servicefabric-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local:19080`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 77 shown)

- `ClusterHealthsGet` — `GET /$/GetClusterHealth`: Get cluster healths
- `ClusterManifestsGet` — `GET /$/GetClusterManifest`: Get cluster manifests
- `ClusterLoadInformationsGet` — `GET /$/GetLoadInformation`: Get cluster load informations
- `UpgradeProgressesGet` — `GET /$/GetUpgradeProgress`: Get upgrade progresses
- `ClusterUpgradesResume` — `POST /$/MoveToNextUpgradeDomain`: Resume cluster upgrades
- `ClusterPackagesRegister` — `POST /$/Provision`: Register cluster packages
- `ClusterHealthsSend` — `POST /$/ReportClusterHealth`: Report cluster healths
- `ClusterUpgradesRollback` — `POST /$/RollbackUpgrade`: Rollback cluster upgrades
- `ClusterPackagesUnregister` — `POST /$/Unprovision`: Unregister cluster packages
- `ClusterUpgradesUpdate` — `POST /$/UpdateUpgrade`: Update cluster upgrades
- `ClusterUpgradesStart` — `POST /$/Upgrade`: Start cluster upgrades
- `ApplicationTypesList` — `GET /ApplicationTypes`: List application types
- `ApplicationTypesRegister` — `POST /ApplicationTypes/$/Provision`: Register application types
- `ApplicationTypesGet` — `GET /ApplicationTypes/{applicationTypeName}`: Get application types
- `ApplicationManifestsGet` — `GET /ApplicationTypes/{applicationTypeName}/$/GetApplicationManifest`: Get application manifests
- `ServiceManifestsGet` — `GET /ApplicationTypes/{applicationTypeName}/$/GetServiceManifest`: Get service manifests
- `ServiceTypesGet` — `GET /ApplicationTypes/{applicationTypeName}/$/GetServiceTypes`: Get service types
- `ApplicationTypesUnregister` — `POST /ApplicationTypes/{applicationTypeName}/$/Unprovision`: Unregister application types
- `ApplicationsList` — `GET /Applications`: List applications
- `ApplicationsCreate` — `POST /Applications/$/Create`: Create applications
- `ApplicationsGet` — `GET /Applications/{applicationName}`: Get applications
- `ApplicationsRemove` — `POST /Applications/{applicationName}/$/Delete`: Remove applications
- `ApplicationHealthsGet` — `GET /Applications/{applicationName}/$/GetHealth`: Get application healths
- `ServiceGroupFromTemplatesCreate` — `POST /Applications/{applicationName}/$/GetServiceGroups/$/CreateServiceGroupFromTemplate`: Create service group from templates
- `ServiceGroupsRemove` — `POST /Applications/{applicationName}/$/GetServiceGroups/{serviceName}/$/Delete`: Remove service groups

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-servicefabric-1.0.0-swagger/`.
