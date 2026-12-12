---
name: apisguru-apis-googleapis-com-servicebroker-v1beta1-openapi
description: Call the Service Broker API (version v1beta1, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-servicebroker-v1beta1-openapi. Use when a task mentions Service Broker or operations such as servicebroker.projects.brokers.v2.serviceinstances.servicebindings.get, servicebroker.projects.brokers.v2.serviceinstances.servicebindings.delete, servicebroker.projects.brokers.v2.serviceinstances.patch.
---

# Service Broker

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Service Broker API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-servicebroker-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-servicebroker-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://servicebroker.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (14)

- `servicebroker.projects.brokers.v2.serviceinstances.servicebindings.get` — `GET /v1beta1/{name}`: GetBinding returns the binding information.
- `servicebroker.projects.brokers.v2.serviceinstances.servicebindings.delete` — `DELETE /v1beta1/{name}`: Unbinds from a service instance.
- `servicebroker.projects.brokers.v2.serviceinstances.patch` — `PATCH /v1beta1/{name}`: Updates an existing service instance.
- `servicebroker.projects.brokers.v2.serviceinstances.servicebindings.getLastoperation` — `GET /v1beta1/{name}/last_operation`: Returns the state of the last operation for the binding.
- `servicebroker.projects.brokers.instances.bindings.list` — `GET /v1beta1/{parent}/bindings`: Lists all the bindings in the instance.
- `servicebroker.projects.brokers.list` — `GET /v1beta1/{parent}/brokers`: ListBrokers lists brokers.
- `servicebroker.projects.brokers.create` — `POST /v1beta1/{parent}/brokers`: CreateBroker creates a Broker.
- `servicebroker.projects.brokers.instances.list` — `GET /v1beta1/{parent}/instances`: Lists all the instances in the brokers This API is an extension and not part of the OSB spec.
- `servicebroker.projects.brokers.v2.serviceinstances.servicebindings.create` — `PUT /v1beta1/{parent}/service_bindings/{binding_id}`: CreateBinding generates a service binding to an existing service instance.
- `servicebroker.projects.brokers.v2.catalog.list` — `GET /v1beta1/{parent}/v2/catalog`: Lists all the Services registered with this broker for consumption for given service registry…
- `servicebroker.projects.brokers.v2.serviceinstances.create` — `PUT /v1beta1/{parent}/v2/service_instances/{instance_id}`: Provisions a service instance.
- `servicebroker.getIamPolicy` — `GET /v1beta1/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `servicebroker.setIamPolicy` — `POST /v1beta1/{resource}:setIamPolicy`: Sets the access control policy on the specified resource.
- `servicebroker.testIamPermissions` — `POST /v1beta1/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-servicebroker-v1beta1-openapi/`.
