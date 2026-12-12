---
name: apisguru-apis-azure-com-servicefabric-6-4-0-36-swagger
description: Call the Service Fabric Client APIs API (version 6.4.0.36, 227 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-servicefabric-6.4.0.36-swagger. Use when a task mentions Service Fabric Client APIs or operations such as CancelRepairTask, CreateRepairTask, DeleteRepairTask.
---

# Service Fabric Client APIs

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Service Fabric Client APIs API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-servicefabric-6.4.0.36-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-servicefabric-6.4.0.36-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://azure.local:19080`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 227 shown)

- `CancelRepairTask` — `POST /$/CancelRepairTask`: Requests the cancellation of the given repair task.
- `CreateRepairTask` — `POST /$/CreateRepairTask`: Creates a new repair task.
- `DeleteRepairTask` — `POST /$/DeleteRepairTask`: Deletes a completed repair task.
- `ForceApproveRepairTask` — `POST /$/ForceApproveRepairTask`: Forces the approval of the given repair task.
- `GetAadMetadata` — `GET /$/GetAadMetadata`: Gets the Azure Active Directory metadata used for secured connection to cluster.
- `GetClusterConfiguration` — `GET /$/GetClusterConfiguration`: Get the Service Fabric standalone cluster configuration.
- `GetClusterConfigurationUpgradeStatus` — `GET /$/GetClusterConfigurationUpgradeStatus`: Get the cluster configuration upgrade status of a Service Fabric standalone cluster.
- `GetClusterHealth` — `GET /$/GetClusterHealth`: Gets the health of a Service Fabric cluster.
- `GetClusterHealthUsingPolicy` — `POST /$/GetClusterHealth`: Gets the health of a Service Fabric cluster using the specified policy.
- `GetClusterHealthChunk` — `GET /$/GetClusterHealthChunk`: Gets the health of a Service Fabric cluster using health chunks.
- `GetClusterHealthChunkUsingPolicyAndAdvancedFilters` — `POST /$/GetClusterHealthChunk`: Gets the health of a Service Fabric cluster using health chunks.
- `GetClusterManifest` — `GET /$/GetClusterManifest`: Get the Service Fabric cluster manifest.
- `GetClusterVersion` — `GET /$/GetClusterVersion`: Get the current Service Fabric cluster version.
- `GetProvisionedFabricCodeVersionInfoList` — `GET /$/GetProvisionedCodeVersions`: Gets a list of fabric code versions that are provisioned in a Service Fabric cluster.
- `GetProvisionedFabricConfigVersionInfoList` — `GET /$/GetProvisionedConfigVersions`: Gets a list of fabric config versions that are provisioned in a Service Fabric cluster.
- `GetRepairTaskList` — `GET /$/GetRepairTaskList`: Gets a list of repair tasks matching the given filters.
- `GetUpgradeOrchestrationServiceState` — `GET /$/GetUpgradeOrchestrationServiceState`: Get the service state of Service Fabric Upgrade Orchestration Service.
- `GetClusterUpgradeProgress` — `GET /$/GetUpgradeProgress`: Gets the progress of the current cluster upgrade.
- `InvokeInfrastructureCommand` — `POST /$/InvokeInfrastructureCommand`: Invokes an administrative command on the given Infrastructure Service instance.
- `InvokeInfrastructureQuery` — `GET /$/InvokeInfrastructureQuery`: Invokes a read-only query on the given infrastructure service instance.
- `ResumeClusterUpgrade` — `POST /$/MoveToNextUpgradeDomain`: Make the cluster upgrade move on to the next upgrade domain.
- `ProvisionCluster` — `POST /$/Provision`: Provision the code or configuration packages of a Service Fabric cluster.
- `RecoverAllPartitions` — `POST /$/RecoverAllPartitions`: Indicates to the Service Fabric cluster that it should attempt to recover any services (including…
- `RecoverSystemPartitions` — `POST /$/RecoverSystemPartitions`: Indicates to the Service Fabric cluster that it should attempt to recover the system services that…
- `ReportClusterHealth` — `POST /$/ReportClusterHealth`: Sends a health report on the Service Fabric cluster.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-servicefabric-6.4.0.36-swagger/`.
