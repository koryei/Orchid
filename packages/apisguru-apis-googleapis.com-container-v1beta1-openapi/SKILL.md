---
name: apisguru-apis-googleapis-com-container-v1beta1-openapi
description: Call the Kubernetes Engine API API (version v1beta1, 62 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-container-v1beta1-openapi. Use when a task mentions Kubernetes Engine API or operations such as container.projects.zones.clusters.list, container.projects.zones.clusters.create, container.projects.zones.clusters.get.
---

# Kubernetes Engine API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Kubernetes Engine API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-container-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-container-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://container.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 62 shown)

- `container.projects.zones.clusters.list` — `GET /v1beta1/projects/{projectId}/zones/{zone}/clusters`: Lists all clusters owned by a project in either the specified zone or all zones.
- `container.projects.zones.clusters.create` — `POST /v1beta1/projects/{projectId}/zones/{zone}/clusters`: Creates a cluster, consisting of the specified number and type of Google Compute Engine instances.
- `container.projects.zones.clusters.get` — `GET /v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}`: Gets the details for a specific cluster.
- `container.projects.zones.clusters.update` — `PUT /v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}`: Updates the settings for a specific cluster.
- `container.projects.zones.clusters.delete` — `DELETE /v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}`: Deletes the cluster, including the Kubernetes endpoint and all worker nodes.
- `container.projects.zones.clusters.addons` — `POST /v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}/addons`: Sets the addons for a specific cluster.
- `container.projects.zones.clusters.legacyAbac` — `POST /v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}/legacyAbac`: Enables or disables the ABAC authorization mechanism on a cluster.
- `container.projects.zones.clusters.locations` — `POST /v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}/locations`: Sets the locations for a specific cluster.
- `container.projects.zones.clusters.logging` — `POST /v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}/logging`: Sets the logging service for a specific cluster.
- `container.projects.zones.clusters.master` — `POST /v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}/master`: Updates the master for a specific cluster.
- `container.projects.zones.clusters.monitoring` — `POST /v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}/monitoring`: Sets the monitoring service for a specific cluster.
- `container.projects.zones.clusters.nodePools.list` — `GET /v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}/nodePools`: Lists the node pools for a cluster.
- `container.projects.zones.clusters.nodePools.create` — `POST /v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}/nodePools`: Creates a node pool for a cluster.
- `container.projects.zones.clusters.nodePools.get` — `GET /v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}/nodePools/{nodePoolId}`: Retrieves the requested node pool.
- `container.projects.zones.clusters.nodePools.delete` — `DELETE /v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}/nodePools/{nodePoolId}`: Deletes a node pool from a cluster.
- `container.projects.zones.clusters.nodePools.autoscaling` — `POST /v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}/nodePools/{nodePoolId}/autoscaling`: Sets the autoscaling settings of a specific node pool.
- `container.projects.zones.clusters.nodePools.setManagement` — `POST /v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}/nodePools/{nodePoolId}/setManagement`: Sets the NodeManagement options for a node pool.
- `container.projects.zones.clusters.nodePools.setSize` — `POST /v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}/nodePools/{nodePoolId}/setSize`: SetNodePoolSizeRequest sets the size of a node pool.
- `container.projects.zones.clusters.nodePools.update` — `POST /v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}/nodePools/{nodePoolId}/update`: Updates the version and/or image type of a specific node pool.
- `container.projects.zones.clusters.nodePools.rollback` — `POST /v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}/nodePools/{nodePoolId}:rollback`: Rolls back a previously Aborted or Failed NodePool upgrade.
- `container.projects.zones.clusters.resourceLabels` — `POST /v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}/resourceLabels`: Sets labels on a cluster.
- `container.projects.zones.clusters.completeIpRotation` — `POST /v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}:completeIpRotation`: Completes master IP rotation.
- `container.projects.zones.clusters.setMaintenancePolicy` — `POST /v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}:setMaintenancePolicy`: Sets the maintenance policy for a cluster.
- `container.projects.zones.clusters.setMasterAuth` — `POST /v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}:setMasterAuth`: Sets master auth materials.
- `container.projects.zones.clusters.setNetworkPolicy` — `POST /v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}:setNetworkPolicy`: Enables or disables Network Policy for a cluster.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-container-v1beta1-openapi/`.
