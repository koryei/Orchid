---
name: apisguru-apis-googleapis-com-gkeonprem-v1-openapi
description: Call the Anthos On-Prem API API (version v1, 30 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-gkeonprem-v1-openapi. Use when a task mentions Anthos On-Prem API or operations such as gkeonprem.projects.locations.vmwareClusters.vmwareNodePools.operations.get, gkeonprem.projects.locations.vmwareClusters.vmwareNodePools.delete, gkeonprem.projects.locations.vmwareClusters.vmwareNodePools.patch.
---

# Anthos On-Prem API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Anthos On-Prem API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-gkeonprem-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-gkeonprem-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://gkeonprem.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 30 shown)

- `gkeonprem.projects.locations.vmwareClusters.vmwareNodePools.operations.get` — `GET /v1/{name}`: Gets the latest state of a long-running operation.
- `gkeonprem.projects.locations.vmwareClusters.vmwareNodePools.delete` — `DELETE /v1/{name}`: Deletes a single VMware node pool.
- `gkeonprem.projects.locations.vmwareClusters.vmwareNodePools.patch` — `PATCH /v1/{name}`: Updates the parameters of a single VMware node pool.
- `gkeonprem.projects.locations.list` — `GET /v1/{name}/locations`: Lists information about the supported locations for this service.
- `gkeonprem.projects.locations.vmwareClusters.vmwareNodePools.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `gkeonprem.projects.locations.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `gkeonprem.projects.locations.vmwareClusters.vmwareNodePools.unenroll` — `DELETE /v1/{name}:unenroll`: Unenrolls a VMware node pool to Anthos On-Prem API
- `gkeonprem.projects.locations.bareMetalAdminClusters.list` — `GET /v1/{parent}/bareMetalAdminClusters`: Lists bare metal admin clusters in a given project and location.
- `gkeonprem.projects.locations.bareMetalAdminClusters.create` — `POST /v1/{parent}/bareMetalAdminClusters`: Creates a new bare metal admin cluster in a given project and location.
- `gkeonprem.projects.locations.bareMetalAdminClusters.enroll` — `POST /v1/{parent}/bareMetalAdminClusters:enroll`: Enrolls an existing bare metal admin cluster to the Anthos On-Prem API within a given project and…
- `gkeonprem.projects.locations.bareMetalAdminClusters.queryVersionConfig` — `POST /v1/{parent}/bareMetalAdminClusters:queryVersionConfig`: Queries the bare metal admin cluster version config.
- `gkeonprem.projects.locations.bareMetalClusters.list` — `GET /v1/{parent}/bareMetalClusters`: Lists bare metal clusters in a given project and location.
- `gkeonprem.projects.locations.bareMetalClusters.create` — `POST /v1/{parent}/bareMetalClusters`: Creates a new bare metal cluster in a given project and location.
- `gkeonprem.projects.locations.bareMetalClusters.enroll` — `POST /v1/{parent}/bareMetalClusters:enroll`: Enrolls an existing bare metal user cluster and its node pools to the Anthos On-Prem API within a…
- `gkeonprem.projects.locations.bareMetalClusters.queryVersionConfig` — `POST /v1/{parent}/bareMetalClusters:queryVersionConfig`: Queries the bare metal user cluster version config.
- `gkeonprem.projects.locations.bareMetalClusters.bareMetalNodePools.list` — `GET /v1/{parent}/bareMetalNodePools`: Lists bare metal node pools in a given project, location and bare metal cluster.
- `gkeonprem.projects.locations.bareMetalClusters.bareMetalNodePools.create` — `POST /v1/{parent}/bareMetalNodePools`: Creates a new bare metal node pool in a given project, location and Bare Metal cluster.
- `gkeonprem.projects.locations.bareMetalClusters.bareMetalNodePools.enroll` — `POST /v1/{parent}/bareMetalNodePools:enroll`: Enrolls an existing bare metal node pool to the Anthos On-Prem API within a given project and…
- `gkeonprem.projects.locations.vmwareAdminClusters.list` — `GET /v1/{parent}/vmwareAdminClusters`: Lists VMware admin clusters in a given project and location.
- `gkeonprem.projects.locations.vmwareAdminClusters.enroll` — `POST /v1/{parent}/vmwareAdminClusters:enroll`: Enrolls an existing VMware admin cluster to the Anthos On-Prem API within a given project and…
- `gkeonprem.projects.locations.vmwareClusters.list` — `GET /v1/{parent}/vmwareClusters`: Lists VMware Clusters in a given project and location.
- `gkeonprem.projects.locations.vmwareClusters.create` — `POST /v1/{parent}/vmwareClusters`: Creates a new VMware user cluster in a given project and location.
- `gkeonprem.projects.locations.vmwareClusters.enroll` — `POST /v1/{parent}/vmwareClusters:enroll`: Enrolls an existing VMware user cluster and its node pools to the Anthos On-Prem API within a…
- `gkeonprem.projects.locations.vmwareClusters.queryVersionConfig` — `POST /v1/{parent}/vmwareClusters:queryVersionConfig`: Queries the VMware user cluster version config.
- `gkeonprem.projects.locations.vmwareClusters.vmwareNodePools.list` — `GET /v1/{parent}/vmwareNodePools`: Lists VMware node pools in a given project, location and VMWare cluster.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-gkeonprem-v1-openapi/`.
