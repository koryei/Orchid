---
name: apisguru-apis-googleapis-com-sasportal-v1alpha1-openapi
description: Call the SAS Portal API API (version v1alpha1, 24 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-sasportal-v1alpha1-openapi. Use when a task mentions SAS Portal API or operations such as sasportal.customers.list, sasportal.customers.listGcpProjectDeployments, sasportal.customers.listLegacyOrganizations.
---

# SAS Portal API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SAS Portal API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-sasportal-v1alpha1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-sasportal-v1alpha1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://sasportal.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (24)

- `sasportal.customers.list` — `GET /v1alpha1/customers`: Returns a list of requested customers.
- `sasportal.customers.listGcpProjectDeployments` — `GET /v1alpha1/customers:listGcpProjectDeployments`: Returns a list of SAS deployments associated with current GCP project.
- `sasportal.customers.listLegacyOrganizations` — `GET /v1alpha1/customers:listLegacyOrganizations`: Returns a list of legacy organizations.
- `sasportal.customers.migrateOrganization` — `POST /v1alpha1/customers:migrateOrganization`: Migrates a SAS organization to the cloud.
- `sasportal.customers.provisionDeployment` — `POST /v1alpha1/customers:provisionDeployment`: Creates a new SAS deployment through the GCP workflow.
- `sasportal.customers.setupSasAnalytics` — `POST /v1alpha1/customers:setupSasAnalytics`: Setups the a GCP Project to receive SAS Analytics messages via GCP Pub/Sub with a subscription to…
- `sasportal.installer.generateSecret` — `POST /v1alpha1/installer:generateSecret`: Generates a secret to be used with the ValidateInstaller.
- `sasportal.installer.validate` — `POST /v1alpha1/installer:validate`: Validates the identity of a Certified Professional Installer (CPI).
- `sasportal.policies.get` — `POST /v1alpha1/policies:get`: Gets the access control policy for a resource.
- `sasportal.policies.set` — `POST /v1alpha1/policies:set`: Sets the access control policy on the specified resource.
- `sasportal.policies.test` — `POST /v1alpha1/policies:test`: Returns permissions that a caller has on the specified resource.
- `sasportal.nodes.nodes.get` — `GET /v1alpha1/{name}`: Returns a requested node.
- `sasportal.nodes.nodes.delete` — `DELETE /v1alpha1/{name}`: Deletes a node.
- `sasportal.nodes.nodes.patch` — `PATCH /v1alpha1/{name}`: Updates an existing node.
- `sasportal.nodes.nodes.move` — `POST /v1alpha1/{name}:move`: Moves a node under another node or customer.
- `sasportal.nodes.devices.signDevice` — `POST /v1alpha1/{name}:signDevice`: Signs a device.
- `sasportal.nodes.devices.updateSigned` — `PATCH /v1alpha1/{name}:updateSigned`: Updates a signed device.
- `sasportal.nodes.nodes.deployments.list` — `GET /v1alpha1/{parent}/deployments`: Lists deployments.
- `sasportal.nodes.nodes.deployments.create` — `POST /v1alpha1/{parent}/deployments`: Creates a new deployment.
- `sasportal.nodes.nodes.devices.list` — `GET /v1alpha1/{parent}/devices`: Lists devices under a node or customer.
- `sasportal.nodes.nodes.devices.create` — `POST /v1alpha1/{parent}/devices`: Creates a device under a node or customer.
- `sasportal.nodes.nodes.devices.createSigned` — `POST /v1alpha1/{parent}/devices:createSigned`: Creates a signed device under a node or customer.
- `sasportal.nodes.nodes.nodes.list` — `GET /v1alpha1/{parent}/nodes`: Lists nodes.
- `sasportal.nodes.nodes.nodes.create` — `POST /v1alpha1/{parent}/nodes`: Creates a new node.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-sasportal-v1alpha1-openapi/`.
