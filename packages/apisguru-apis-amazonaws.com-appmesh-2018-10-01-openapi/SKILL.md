---
name: apisguru-apis-amazonaws-com-appmesh-2018-10-01-openapi
description: Call the AWS App Mesh API (version 2018-10-01, 19 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-appmesh-2018-10-01-openapi. Use when a task mentions AWS App Mesh or operations such as ListMeshes, CreateMesh, ListRoutes.
---

# AWS App Mesh

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS App Mesh API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-appmesh-2018-10-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-appmesh-2018-10-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://appmesh.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (19)

- `ListMeshes` — `GET /meshes`: Returns a list of existing service meshes.
- `CreateMesh` — `PUT /meshes`: Creates a new service mesh.
- `ListRoutes` — `GET /meshes/{meshName}/virtualRouter/{virtualRouterName}/routes`: Returns a list of existing routes in a service mesh.
- `CreateRoute` — `PUT /meshes/{meshName}/virtualRouter/{virtualRouterName}/routes`: Creates a new route that is associated with a virtual router.
- `ListVirtualNodes` — `GET /meshes/{meshName}/virtualNodes`: Returns a list of existing virtual nodes.
- `CreateVirtualNode` — `PUT /meshes/{meshName}/virtualNodes`: Creates a new virtual node within a service mesh.
- `ListVirtualRouters` — `GET /meshes/{meshName}/virtualRouters`: Returns a list of existing virtual routers in a service mesh.
- `CreateVirtualRouter` — `PUT /meshes/{meshName}/virtualRouters`: Creates a new virtual router within a service mesh.
- `DescribeMesh` — `GET /meshes/{meshName}`: Describes an existing service mesh.
- `DeleteMesh` — `DELETE /meshes/{meshName}`: Deletes an existing service mesh.
- `DescribeRoute` — `GET /meshes/{meshName}/virtualRouter/{virtualRouterName}/routes/{routeName}`: Describes an existing route.
- `UpdateRoute` — `PUT /meshes/{meshName}/virtualRouter/{virtualRouterName}/routes/{routeName}`: Updates an existing route for a specified service mesh and virtual router.
- `DeleteRoute` — `DELETE /meshes/{meshName}/virtualRouter/{virtualRouterName}/routes/{routeName}`: Deletes an existing route.
- `DescribeVirtualNode` — `GET /meshes/{meshName}/virtualNodes/{virtualNodeName}`: Describes an existing virtual node.
- `UpdateVirtualNode` — `PUT /meshes/{meshName}/virtualNodes/{virtualNodeName}`: Updates an existing virtual node in a specified service mesh.
- `DeleteVirtualNode` — `DELETE /meshes/{meshName}/virtualNodes/{virtualNodeName}`: Deletes an existing virtual node.
- `DescribeVirtualRouter` — `GET /meshes/{meshName}/virtualRouters/{virtualRouterName}`: Describes an existing virtual router.
- `UpdateVirtualRouter` — `PUT /meshes/{meshName}/virtualRouters/{virtualRouterName}`: Updates an existing virtual router in a specified service mesh.
- `DeleteVirtualRouter` — `DELETE /meshes/{meshName}/virtualRouters/{virtualRouterName}`: Deletes an existing virtual router.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-appmesh-2018-10-01-openapi/`.
