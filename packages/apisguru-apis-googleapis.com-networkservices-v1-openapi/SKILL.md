---
name: apisguru-apis-googleapis-com-networkservices-v1-openapi
description: Call the Network Services API (version v1, 31 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-networkservices-v1-openapi. Use when a task mentions Network Services API, TlsRoute, TcpRoute, HttpRoute, GrpcRoute, Mesh, Gateway, EndpointPolicy, ServiceBinding, ServiceLbPolicy, LbRouteExtension, LbTrafficExtension, or operations such as networkservices.projects.locations.tlsRoutes.get, networkservices.projects.locations.meshes.list and networkservices.projects.locations.serviceLbPolicies.getIamPolicy.
---

# Network Services API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Cloud Network Services API (version v1) and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Typical trigger phrases, mapped to the operations behind them:

- "Get / delete / update a TLS route" → `tls_routes_get`, `tls_routes_delete`, `tls_routes_patch` (`GET`, `DELETE`, `PATCH /v1/{name}`).
- "List or create TLS, TCP, HTTP or gRPC routes" → `tls_routes_list`, `tls_routes_create`, `tcp_routes_list`, `tcp_routes_create`, `http_routes_list`, `http_routes_create`, `grpc_routes_list`, `grpc_routes_create` (`/v1/{parent}/...`).
- "List or create meshes" → `meshes_list`, `meshes_create`.
- "List or create gateways" → `gateways_list`, `gateways_create`.
- "List or create endpoint policies" → `endpoint_policies_list`, `endpoint_policies_create`.
- "List or create service bindings" → `service_bindings_list`, `service_bindings_create`.
- "List or create service load balancing policies" → `service_lb_policies_list`, `service_lb_policies_create`.
- "List or create route / traffic extensions" → `lb_route_extensions_list`, `lb_route_extensions_create`, `lb_traffic_extensions_list`, `lb_traffic_extensions_create`.
- "List locations or operations, or cancel an operation" → `locations_list`, `operations_list`, `operations_cancel`.
- "Read, set or test IAM permissions on a resource" → `iam_policy_get`, `iam_policy_set`, `iam_permissions_test`.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-networkservices-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id); `NetworkServicesClient` has one method per operation.
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-networkservices-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema, and `callMcpTool(name, args, client)` runs one by name.
3. Base URL: `https://networkservices.googleapis.com`. Pass `token`, `getToken` or custom `headers` to the client for authentication.
4. Authentication: OAuth 2.0 (`Oauth2` implicit flow, `Oauth2c` authorization-code flow), scope `https://www.googleapis.com/auth/cloud-platform`.

## Operations (31)

Resource names look like `projects/{project}/locations/{location}/tlsRoutes/{route}`; the OpenAPI document uses `{name}`, `{parent}`, `{resource}` placeholders for them.

- `GET /v1/{name}`: Gets details of a single TlsRoute.
- `DELETE /v1/{name}`: Deletes a single TlsRoute.
- `PATCH /v1/{name}`: Updates the parameters of a single TlsRoute.
- `GET /v1/{name}/locations`: Lists information about the supported locations for this service.
- `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `GET /v1/{parent}/endpointPolicies`: Lists EndpointPolicies in a given project and location.
- `POST /v1/{parent}/endpointPolicies`: Creates a new EndpointPolicy in a given project and location.
- `GET /v1/{parent}/gateways`: Lists Gateways in a given project and location.
- `POST /v1/{parent}/gateways`: Creates a new Gateway in a given project and location.
- `GET /v1/{parent}/grpcRoutes`: Lists GrpcRoutes in a given project and location.
- `POST /v1/{parent}/grpcRoutes`: Creates a new GrpcRoute in a given project and location.
- `GET /v1/{parent}/httpRoutes`: Lists HttpRoute in a given project and location.
- `POST /v1/{parent}/httpRoutes`: Creates a new HttpRoute in a given project and location.
- `GET /v1/{parent}/lbRouteExtensions`: Lists LbRouteExtension resources in a given project and location.
- `POST /v1/{parent}/lbRouteExtensions`: Creates a new LbRouteExtension resource in a given project and location.
- `GET /v1/{parent}/lbTrafficExtensions`: Lists LbTrafficExtension resources in a given project and location.
- `POST /v1/{parent}/lbTrafficExtensions`: Creates a new LbTrafficExtension resource in a given project and location.
- `GET /v1/{parent}/meshes`: Lists Meshes in a given project and location.
- `POST /v1/{parent}/meshes`: Creates a new Mesh in a given project and location.
- `GET /v1/{parent}/serviceBindings`: Lists ServiceBinding in a given project and location.
- `POST /v1/{parent}/serviceBindings`: Creates a new ServiceBinding in a given project and location.
- `GET /v1/{parent}/serviceLbPolicies`: Lists ServiceLbPolicies in a given project and location.
- `POST /v1/{parent}/serviceLbPolicies`: Creates a new ServiceLbPolicy in a given project and location.
- `GET /v1/{parent}/tcpRoutes`: Lists TcpRoute in a given project and location.
- `POST /v1/{parent}/tcpRoutes`: Creates a new TcpRoute in a given project and location.
- `GET /v1/{parent}/tlsRoutes`: Lists TlsRoute in a given project and location.
- `POST /v1/{parent}/tlsRoutes`: Creates a new TlsRoute in a given project and location.
- `GET /v1/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `POST /v1/{resource}:setIamPolicy`: Sets the access control policy on the specified resource.
- `POST /v1/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-networkservices-v1-openapi/`.
