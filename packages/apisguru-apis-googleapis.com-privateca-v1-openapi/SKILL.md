---
name: apisguru-apis-googleapis-com-privateca-v1-openapi
description: Call the Certificate Authority API API (version v1, 25 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-privateca-v1-openapi. Use when a task mentions Certificate Authority API or operations such as privateca.projects.locations.caPools.fetchCaCerts, privateca.projects.locations.operations.get, privateca.projects.locations.operations.delete.
---

# Certificate Authority API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Certificate Authority API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-privateca-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-privateca-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://privateca.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25)

- `privateca.projects.locations.caPools.fetchCaCerts` — `POST /v1/{caPool}:fetchCaCerts`: FetchCaCerts returns the current trust anchor for the CaPool.
- `privateca.projects.locations.operations.get` — `GET /v1/{name}`: Gets the latest state of a long-running operation.
- `privateca.projects.locations.operations.delete` — `DELETE /v1/{name}`: Deletes a long-running operation.
- `privateca.projects.locations.certificateTemplates.patch` — `PATCH /v1/{name}`: Update a CertificateTemplate.
- `privateca.projects.locations.list` — `GET /v1/{name}/locations`: Lists information about the supported locations for this service.
- `privateca.projects.locations.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `privateca.projects.locations.caPools.certificateAuthorities.activate` — `POST /v1/{name}:activate`: Activate a CertificateAuthority that is in state AWAITINGUSERACTIVATION and is of type SUBORDINATE.
- `privateca.projects.locations.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `privateca.projects.locations.caPools.certificateAuthorities.disable` — `POST /v1/{name}:disable`: Disable a CertificateAuthority.
- `privateca.projects.locations.caPools.certificateAuthorities.enable` — `POST /v1/{name}:enable`: Enable a CertificateAuthority.
- `privateca.projects.locations.caPools.certificateAuthorities.fetch` — `GET /v1/{name}:fetch`: Fetch a certificate signing request (CSR) from a CertificateAuthority that is in state…
- `privateca.projects.locations.caPools.certificates.revoke` — `POST /v1/{name}:revoke`: Revoke a Certificate.
- `privateca.projects.locations.caPools.certificateAuthorities.undelete` — `POST /v1/{name}:undelete`: Undelete a CertificateAuthority that has been deleted.
- `privateca.projects.locations.caPools.list` — `GET /v1/{parent}/caPools`: Lists CaPools.
- `privateca.projects.locations.caPools.create` — `POST /v1/{parent}/caPools`: Create a CaPool.
- `privateca.projects.locations.caPools.certificateAuthorities.list` — `GET /v1/{parent}/certificateAuthorities`: Lists CertificateAuthorities.
- `privateca.projects.locations.caPools.certificateAuthorities.create` — `POST /v1/{parent}/certificateAuthorities`: Create a new CertificateAuthority in a given Project and Location.
- `privateca.projects.locations.caPools.certificateAuthorities.certificateRevocationLists.list` — `GET /v1/{parent}/certificateRevocationLists`: Lists CertificateRevocationLists.
- `privateca.projects.locations.certificateTemplates.list` — `GET /v1/{parent}/certificateTemplates`: Lists CertificateTemplates.
- `privateca.projects.locations.certificateTemplates.create` — `POST /v1/{parent}/certificateTemplates`: Create a new CertificateTemplate in a given Project and Location.
- `privateca.projects.locations.caPools.certificates.list` — `GET /v1/{parent}/certificates`: Lists Certificates.
- `privateca.projects.locations.caPools.certificates.create` — `POST /v1/{parent}/certificates`: Create a new Certificate in a given Project, Location from a particular CaPool.
- `privateca.projects.locations.certificateTemplates.getIamPolicy` — `GET /v1/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `privateca.projects.locations.certificateTemplates.setIamPolicy` — `POST /v1/{resource}:setIamPolicy`: Sets the access control policy on the specified resource.
- `privateca.projects.locations.certificateTemplates.testIamPermissions` — `POST /v1/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-privateca-v1-openapi/`.
