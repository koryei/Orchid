---
name: apisguru-apis-azure-com-servicefabric-5-6-swagger
description: Call the Service Fabric Client APIs API (version 5.6., 113 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-servicefabric-5.6-swagger. Use when a task mentions Service Fabric Client APIs or operations such as GetAadMetadata, GetClusterHealth, GetClusterHealthUsingPolicy.
---

# Service Fabric Client APIs

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Service Fabric Client APIs API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-servicefabric-5.6-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-servicefabric-5.6-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://azure.local:19080`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 113 shown)

- `GetAadMetadata` — `GET /$/GetAadMetadata`: Gets the Azure Active Directory metadata used for secured connection to cluster.
- `GetClusterHealth` — `GET /$/GetClusterHealth`: Gets the health of a Service Fabric cluster.
- `GetClusterHealthUsingPolicy` — `POST /$/GetClusterHealth`: Gets the health of a Service Fabric cluster using the specified policy.
- `GetClusterHealthChunk` — `GET /$/GetClusterHealthChunk`: Gets the health of a Service Fabric cluster using health chunks.
- `GetClusterHealthChunkUsingPolicyAndAdvancedFilters` — `POST /$/GetClusterHealthChunk`: Gets the health of a Service Fabric cluster using health chunks.
- `GetClusterManifest` — `GET /$/GetClusterManifest`: Get the Service Fabric cluster manifest.
- `GetProvisionedFabricCodeVersionInfoList` — `GET /$/GetProvisionedCodeVersions`: Gets a list of fabric code versions that are provisioned in a Service Fabric cluster.
- `GetProvisionedFabricConfigVersionInfoList` — `GET /$/GetProvisionedConfigVersions`: Gets a list of fabric config versions that are provisioned in a Service Fabric cluster.
- `GetClusterUpgradeProgress` — `GET /$/GetUpgradeProgress`: Gets the progress of the current cluster upgrade.
- `InvokeInfrastructureCommand` — `POST /$/InvokeInfrastructureCommand`: Invokes an administrative command on the given Infrastructure Service instance.
- `InvokeInfrastructureQuery` — `GET /$/InvokeInfrastructureQuery`: Invokes a read-only query on the given infrastructure service instance.
- `RecoverAllPartitions` — `POST /$/RecoverAllPartitions`: Indicates to the Service Fabric cluster that it should attempt to recover any services (including…
- `RecoverSystemPartitions` — `POST /$/RecoverSystemPartitions`: Indicates to the Service Fabric cluster that it should attempt to recover the system services…
- `ReportClusterHealth` — `POST /$/ReportClusterHealth`: Sends a health report on the Service Fabric cluster.
- `GetApplicationTypeInfoList` — `GET /ApplicationTypes`: Gets the list of application types in the Service Fabric cluster.
- `ProvisionApplicationType` — `POST /ApplicationTypes/$/Provision`: Provisions or registers a Service Fabric application type with the cluster.
- `GetApplicationTypeInfoListByName` — `GET /ApplicationTypes/{applicationTypeName}`: Gets the list of application types in the Service Fabric cluster matching exactly the specified…
- `GetApplicationManifest` — `GET /ApplicationTypes/{applicationTypeName}/$/GetApplicationManifest`: Gets the manifest describing an application type.
- `GetServiceManifest` — `GET /ApplicationTypes/{applicationTypeName}/$/GetServiceManifest`: Gets the manifest describing a service type.
- `GetServiceTypeInfoList` — `GET /ApplicationTypes/{applicationTypeName}/$/GetServiceTypes`: Gets the list containing the information about service types that are supported by a provisioned…
- `UnprovisionApplicationType` — `POST /ApplicationTypes/{applicationTypeName}/$/Unprovision`: Removes or unregisters a Service Fabric application type from the cluster.
- `GetApplicationInfoList` — `GET /Applications`: Gets the list of applications created in the Service Fabric cluster that match filters specified…
- `CreateApplication` — `POST /Applications/$/Create`: Creates a Service Fabric application.
- `GetApplicationInfo` — `GET /Applications/{applicationId}`: Gets information about a Service Fabric application.
- `DeleteApplication` — `POST /Applications/{applicationId}/$/Delete`: Deletes an existing Service Fabric application.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-servicefabric-5.6-swagger/`.
