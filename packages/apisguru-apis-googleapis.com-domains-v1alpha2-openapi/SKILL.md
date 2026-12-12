---
name: apisguru-apis-googleapis-com-domains-v1alpha2-openapi
description: Call the Cloud Domains API API (version v1alpha2, 22 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-domains-v1alpha2-openapi. Use when a task mentions Cloud Domains API or operations such as domains.projects.locations.registrations.retrieveImportableDomains, domains.projects.locations.registrations.retrieveRegisterParameters, domains.projects.locations.registrations.retrieveTransferParameters.
---

# Cloud Domains API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Domains API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-domains-v1alpha2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-domains-v1alpha2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://domains.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (22)

- `domains.projects.locations.registrations.retrieveImportableDomains` — `GET /v1alpha2/{location}/registrations:retrieveImportableDomains`: Deprecated: For more information, see Cloud Domains feature…
- `domains.projects.locations.registrations.retrieveRegisterParameters` — `GET /v1alpha2/{location}/registrations:retrieveRegisterParameters`: Gets parameters needed to register a new domain name, including price and up-to-date availability.
- `domains.projects.locations.registrations.retrieveTransferParameters` — `GET /v1alpha2/{location}/registrations:retrieveTransferParameters`: Deprecated: For more information, see Cloud Domains feature…
- `domains.projects.locations.registrations.searchDomains` — `GET /v1alpha2/{location}/registrations:searchDomains`: Searches for available domain names similar to the provided query.
- `domains.projects.locations.registrations.get` — `GET /v1alpha2/{name}`: Gets the details of a Registration resource.
- `domains.projects.locations.registrations.delete` — `DELETE /v1alpha2/{name}`: Deletes a Registration resource.
- `domains.projects.locations.registrations.patch` — `PATCH /v1alpha2/{name}`: Updates select fields of a Registration resource, notably labels.
- `domains.projects.locations.list` — `GET /v1alpha2/{name}/locations`: Lists information about the supported locations for this service.
- `domains.projects.locations.operations.list` — `GET /v1alpha2/{name}/operations`: Lists operations that match the specified filter in the request.
- `domains.projects.locations.registrations.export` — `POST /v1alpha2/{name}:export`: Deprecated: For more information, see Cloud Domains feature…
- `domains.projects.locations.registrations.list` — `GET /v1alpha2/{parent}/registrations`: Lists the Registration resources in a project.
- `domains.projects.locations.registrations.import` — `POST /v1alpha2/{parent}/registrations:import`: Deprecated: For more information, see Cloud Domains feature…
- `domains.projects.locations.registrations.register` — `POST /v1alpha2/{parent}/registrations:register`: Registers a new domain name and creates a corresponding Registration resource.
- `domains.projects.locations.registrations.transfer` — `POST /v1alpha2/{parent}/registrations:transfer`: Deprecated: For more information, see Cloud Domains feature…
- `domains.projects.locations.registrations.configureContactSettings` — `POST /v1alpha2/{registration}:configureContactSettings`: Updates a Registration's contact settings.
- `domains.projects.locations.registrations.configureDnsSettings` — `POST /v1alpha2/{registration}:configureDnsSettings`: Updates a Registration's DNS settings.
- `domains.projects.locations.registrations.configureManagementSettings` — `POST /v1alpha2/{registration}:configureManagementSettings`: Updates a Registration's management settings.
- `domains.projects.locations.registrations.resetAuthorizationCode` — `POST /v1alpha2/{registration}:resetAuthorizationCode`: Resets the authorization code of the Registration to a new random string.
- `domains.projects.locations.registrations.retrieveAuthorizationCode` — `GET /v1alpha2/{registration}:retrieveAuthorizationCode`: Gets the authorization code of the Registration for the purpose of transferring the domain to…
- `domains.projects.locations.registrations.getIamPolicy` — `GET /v1alpha2/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `domains.projects.locations.registrations.setIamPolicy` — `POST /v1alpha2/{resource}:setIamPolicy`: Sets the access control policy on the specified resource.
- `domains.projects.locations.registrations.testIamPermissions` — `POST /v1alpha2/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-domains-v1alpha2-openapi/`.
