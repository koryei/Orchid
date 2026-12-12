---
name: apisguru-apis-azure-com-servicefabricmesh-2018-07-01-previ-3a3b3
description: Call the SeaBreezeManagementClient API (version 2018-07-01-preview, 21 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-servicefabricmesh-2018-07-01-preview-swagger. Use when a task mentions SeaBreezeManagementClient or Azure Service Fabric Mesh, or asks to list, create, get or delete mesh applications, services, replicas, networks or volumes.
---

# SeaBreezeManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SeaBreezeManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Trigger phrases that point here:

- "List the Service Fabric Mesh operations available in this subscription." → `Operations_List`
- "Show every mesh application in subscription X." → `Application_ListBySubscription`
- "What applications are deployed in resource group `sbz_demo`?" → `Application_ListByResourceGroup`
- "Get the details of the `helloWorldApp` application." → `Application_Get`
- "Deploy or update this mesh application description." → `Application_Create`
- "Delete the `helloWorldApp` application." → `Application_Delete`
- "Which services belong to this application?" → `Service_ListByApplicationName`
- "Get the properties of `helloWorldService`." → `Service_Get`
- "List the replicas of this service, and the running state of replica 0." → `Replica_ListByServiceName`, `Replica_Get`
- "Fetch the container logs of code package `helloWorldCode`, last 50 lines." → `CodePackage_GetContainerLog`
- "List all mesh networks in my subscription or in a resource group." → `Network_ListBySubscription`, `Network_ListByResourceGroup`
- "Create a private network with address prefix `10.0.0.0/22`, or delete it." → `Network_Create`, `Network_Delete`
- "List the volume resources, then get or delete one volume." → `Volume_ListByResourceGroup`, `Volume_Get`, `Volume_Delete`
- "Mount an Azure Files share as a mesh volume." → `Volume_Create`

Do not use it for other Azure services. It only covers the `Microsoft.ServiceFabricMesh` resource provider.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-servicefabricmesh-2018-07-01-preview-swagger/src/client.ts`. Build it with `createClient({ token })` or `new ServiceFabricMeshClient({ tokenProvider })`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-servicefabricmesh-2018-07-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema, for example `application_get` takes `subscriptionId`, `resourceGroupName` and `applicationName`.
3. Base URL: `https://management.azure.com`. The client adds `api-version=2018-07-01-preview` to every request.
4. Authentication: OAuth 2.0 (`azureauth`). Pass a bearer token as `token`, or an async supplier as `tokenProvider`.

```ts
import { createClient } from "@orchid/apisguru-apis-azure.com-servicefabricmesh-2018-07-01-preview-swagger";

const client = createClient({ token: process.env.AZURE_TOKEN });
const operations = await client.listOperations();
```

## Operations (21)

- `Operations_List` — `GET /providers/Microsoft.ServiceFabricMesh/operations`: Lists all of the available operations. SDK: `listOperations()`.
- `Application_ListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/applications`: Gets all the application resources in a given subscription. SDK: `listApplicationsBySubscription()`.
- `Network_ListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/networks`: Gets all the network resources in a given subscription. SDK: `listNetworksBySubscription()`.
- `Volume_ListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/volumes`: Gets all the volume resources in a given subscription. SDK: `listVolumesBySubscription()`.
- `Application_ListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications`: Gets all the application resources in a given resource group. SDK: `listApplicationsByResourceGroup()`.
- `Application_Get` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}`: Gets the application resource. SDK: `getApplication()`.
- `Application_Create` — `PUT` on the same path: Creates or updates an application resource. SDK: `createApplication()`.
- `Application_Delete` — `DELETE` on the same path: Deletes the application resource. SDK: `deleteApplication()`.
- `Service_ListByApplicationName` — `GET .../applications/{applicationName}/services`: Gets services of a given application. SDK: `listServices()`.
- `Service_Get` — `GET .../services/{serviceName}`: Gets the properties of the service. SDK: `getService()`.
- `Replica_ListByServiceName` — `GET .../services/{serviceName}/replicas`: Gets replicas of a given service. SDK: `listReplicas()`.
- `Replica_Get` — `GET .../replicas/{replicaName}`: Gets a specific replica of a given service. SDK: `getReplica()`.
- `CodePackage_GetContainerLog` — `GET .../replicas/{replicaName}/codePackages/{codePackageName}/logs`: Gets the logs for the container. SDK: `getContainerLog()`, optional `tail`.
- `Network_ListByResourceGroup` — `GET .../networks`: Gets all the network resources in a given resource group. SDK: `listNetworksByResourceGroup()`.
- `Network_Get` / `Network_Create` / `Network_Delete` — on `.../networks/{networkName}`: get, create or update, delete a network. SDK: `getNetwork()`, `createNetwork()`, `deleteNetwork()`.
- `Volume_ListByResourceGroup` — `GET .../volumes`: Gets all the volume resources in a given resource group. SDK: `listVolumesByResourceGroup()`.
- `Volume_Get` / `Volume_Create` / `Volume_Delete` — on `.../volumes/{volumeName}`: get, create or update, delete a volume. SDK: `getVolume()`, `createVolume()`, `deleteVolume()`.

Every path above starts with `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh`, unless it is written in full.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-servicefabricmesh-2018-07-01-preview-swagger/`.
