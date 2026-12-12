---
name: apisguru-apis-amazonaws-com-appmesh-2019-01-25-openapi
description: Call the AWS App Mesh API (version 2019-01-25, 38 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-appmesh-2019-01-25-openapi. Use when a task mentions AWS App Mesh or operations such as ListGatewayRoutes, CreateGatewayRoute, ListMeshes.
---

# AWS App Mesh

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS App Mesh API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-appmesh-2019-01-25-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-appmesh-2019-01-25-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://appmesh.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 38 shown)

- `ListGatewayRoutes` — `GET /v20190125/meshes/{meshName}/virtualGateway/{virtualGatewayName}/gatewayRoutes`: Returns a list of existing gateway routes that are associated to a virtual gateway.
- `CreateGatewayRoute` — `PUT /v20190125/meshes/{meshName}/virtualGateway/{virtualGatewayName}/gatewayRoutes`: Creates a gateway route.
- `ListMeshes` — `GET /v20190125/meshes`: Returns a list of existing service meshes.
- `CreateMesh` — `PUT /v20190125/meshes`: Creates a service mesh.
- `ListRoutes` — `GET /v20190125/meshes/{meshName}/virtualRouter/{virtualRouterName}/routes`: Returns a list of existing routes in a service mesh.
- `CreateRoute` — `PUT /v20190125/meshes/{meshName}/virtualRouter/{virtualRouterName}/routes`: Creates a route that is associated with a virtual router.
- `ListVirtualGateways` — `GET /v20190125/meshes/{meshName}/virtualGateways`: Returns a list of existing virtual gateways in a service mesh.
- `CreateVirtualGateway` — `PUT /v20190125/meshes/{meshName}/virtualGateways`: Creates a virtual gateway.
- `ListVirtualNodes` — `GET /v20190125/meshes/{meshName}/virtualNodes`: Returns a list of existing virtual nodes.
- `CreateVirtualNode` — `PUT /v20190125/meshes/{meshName}/virtualNodes`: Creates a virtual node within a service mesh.
- `ListVirtualRouters` — `GET /v20190125/meshes/{meshName}/virtualRouters`: Returns a list of existing virtual routers in a service mesh.
- `CreateVirtualRouter` — `PUT /v20190125/meshes/{meshName}/virtualRouters`: Creates a virtual router within a service mesh.
- `ListVirtualServices` — `GET /v20190125/meshes/{meshName}/virtualServices`: Returns a list of existing virtual services in a service mesh.
- `CreateVirtualService` — `PUT /v20190125/meshes/{meshName}/virtualServices`: Creates a virtual service within a service mesh.
- `DescribeGatewayRoute` — `GET /v20190125/meshes/{meshName}/virtualGateway/{virtualGatewayName}/gatewayRoutes/{gatewayRouteName}`: Describes an existing gateway route.
- `UpdateGatewayRoute` — `PUT /v20190125/meshes/{meshName}/virtualGateway/{virtualGatewayName}/gatewayRoutes/{gatewayRouteName}`: Updates an existing gateway route that is associated to a specified virtual gateway in a service…
- `DeleteGatewayRoute` — `DELETE /v20190125/meshes/{meshName}/virtualGateway/{virtualGatewayName}/gatewayRoutes/{gatewayRouteName}`: Deletes an existing gateway route.
- `DescribeMesh` — `GET /v20190125/meshes/{meshName}`: Describes an existing service mesh.
- `UpdateMesh` — `PUT /v20190125/meshes/{meshName}`: Updates an existing service mesh.
- `DeleteMesh` — `DELETE /v20190125/meshes/{meshName}`: Deletes an existing service mesh.
- `DescribeRoute` — `GET /v20190125/meshes/{meshName}/virtualRouter/{virtualRouterName}/routes/{routeName}`: Describes an existing route.
- `UpdateRoute` — `PUT /v20190125/meshes/{meshName}/virtualRouter/{virtualRouterName}/routes/{routeName}`: Updates an existing route for a specified service mesh and virtual router.
- `DeleteRoute` — `DELETE /v20190125/meshes/{meshName}/virtualRouter/{virtualRouterName}/routes/{routeName}`: Deletes an existing route.
- `DescribeVirtualGateway` — `GET /v20190125/meshes/{meshName}/virtualGateways/{virtualGatewayName}`: Describes an existing virtual gateway.
- `UpdateVirtualGateway` — `PUT /v20190125/meshes/{meshName}/virtualGateways/{virtualGatewayName}`: Updates an existing virtual gateway in a specified service mesh.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-appmesh-2019-01-25-openapi/`.
