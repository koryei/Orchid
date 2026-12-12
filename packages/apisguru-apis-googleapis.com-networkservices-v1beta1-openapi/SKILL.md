---
name: apisguru-apis-googleapis-com-networkservices-v1beta1-openapi
description: Call the Network Services API API (version v1beta1, 31 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-networkservices-v1beta1-openapi. Use when a task mentions Network Services API or operations such as networkservices.projects.locations.tlsRoutes.get, networkservices.projects.locations.tlsRoutes.delete, networkservices.projects.locations.tlsRoutes.patch.
---

# Network Services API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Network Services API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-networkservices-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-networkservices-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://networkservices.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 31 shown)

- `networkservices.projects.locations.tlsRoutes.get` — `GET /v1beta1/{name}`: Gets details of a single TlsRoute.
- `networkservices.projects.locations.tlsRoutes.delete` — `DELETE /v1beta1/{name}`: Deletes a single TlsRoute.
- `networkservices.projects.locations.tlsRoutes.patch` — `PATCH /v1beta1/{name}`: Updates the parameters of a single TlsRoute.
- `networkservices.projects.locations.list` — `GET /v1beta1/{name}/locations`: Lists information about the supported locations for this service.
- `networkservices.projects.locations.operations.list` — `GET /v1beta1/{name}/operations`: Lists operations that match the specified filter in the request.
- `networkservices.projects.locations.operations.cancel` — `POST /v1beta1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `networkservices.projects.locations.endpointPolicies.list` — `GET /v1beta1/{parent}/endpointPolicies`: Lists EndpointPolicies in a given project and location.
- `networkservices.projects.locations.endpointPolicies.create` — `POST /v1beta1/{parent}/endpointPolicies`: Creates a new EndpointPolicy in a given project and location.
- `networkservices.projects.locations.gateways.list` — `GET /v1beta1/{parent}/gateways`: Lists Gateways in a given project and location.
- `networkservices.projects.locations.gateways.create` — `POST /v1beta1/{parent}/gateways`: Creates a new Gateway in a given project and location.
- `networkservices.projects.locations.grpcRoutes.list` — `GET /v1beta1/{parent}/grpcRoutes`: Lists GrpcRoutes in a given project and location.
- `networkservices.projects.locations.grpcRoutes.create` — `POST /v1beta1/{parent}/grpcRoutes`: Creates a new GrpcRoute in a given project and location.
- `networkservices.projects.locations.httpRoutes.list` — `GET /v1beta1/{parent}/httpRoutes`: Lists HttpRoute in a given project and location.
- `networkservices.projects.locations.httpRoutes.create` — `POST /v1beta1/{parent}/httpRoutes`: Creates a new HttpRoute in a given project and location.
- `networkservices.projects.locations.lbRouteExtensions.list` — `GET /v1beta1/{parent}/lbRouteExtensions`: Lists LbRouteExtension resources in a given project and location.
- `networkservices.projects.locations.lbRouteExtensions.create` — `POST /v1beta1/{parent}/lbRouteExtensions`: Creates a new LbRouteExtension resource in a given project and location.
- `networkservices.projects.locations.lbTrafficExtensions.list` — `GET /v1beta1/{parent}/lbTrafficExtensions`: Lists LbTrafficExtension resources in a given project and location.
- `networkservices.projects.locations.lbTrafficExtensions.create` — `POST /v1beta1/{parent}/lbTrafficExtensions`: Creates a new LbTrafficExtension resource in a given project and location.
- `networkservices.projects.locations.meshes.list` — `GET /v1beta1/{parent}/meshes`: Lists Meshes in a given project and location.
- `networkservices.projects.locations.meshes.create` — `POST /v1beta1/{parent}/meshes`: Creates a new Mesh in a given project and location.
- `networkservices.projects.locations.serviceBindings.list` — `GET /v1beta1/{parent}/serviceBindings`: Lists ServiceBinding in a given project and location.
- `networkservices.projects.locations.serviceBindings.create` — `POST /v1beta1/{parent}/serviceBindings`: Creates a new ServiceBinding in a given project and location.
- `networkservices.projects.locations.serviceLbPolicies.list` — `GET /v1beta1/{parent}/serviceLbPolicies`: Lists ServiceLbPolicies in a given project and location.
- `networkservices.projects.locations.serviceLbPolicies.create` — `POST /v1beta1/{parent}/serviceLbPolicies`: Creates a new ServiceLbPolicy in a given project and location.
- `networkservices.projects.locations.tcpRoutes.list` — `GET /v1beta1/{parent}/tcpRoutes`: Lists TcpRoute in a given project and location.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-networkservices-v1beta1-openapi/`.
