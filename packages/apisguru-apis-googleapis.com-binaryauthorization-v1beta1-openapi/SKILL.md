---
name: apisguru-apis-googleapis-com-binaryauthorization-v1beta1-openapi
description: Call the Binary Authorization API API (version v1beta1, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-binaryauthorization-v1beta1-openapi. Use when a task mentions Binary Authorization API or operations such as binaryauthorization.projects.attestors.validateAttestationOccurrence, binaryauthorization.systempolicy.getPolicy, binaryauthorization.projects.attestors.update.
---

# Binary Authorization API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Binary Authorization API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-binaryauthorization-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-binaryauthorization-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://binaryauthorization.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (9)

- `binaryauthorization.projects.attestors.validateAttestationOccurrence` — `POST /v1beta1/{attestor}:validateAttestationOccurrence`: Returns whether the given Attestation for the given image URI was signed by the given Attestor
- `binaryauthorization.systempolicy.getPolicy` — `GET /v1beta1/{name}`: Gets the current system policy in the specified location.
- `binaryauthorization.projects.attestors.update` — `PUT /v1beta1/{name}`: Updates an attestor.
- `binaryauthorization.projects.attestors.delete` — `DELETE /v1beta1/{name}`: Deletes an attestor.
- `binaryauthorization.projects.attestors.list` — `GET /v1beta1/{parent}/attestors`: Lists attestors.
- `binaryauthorization.projects.attestors.create` — `POST /v1beta1/{parent}/attestors`: Creates an attestor, and returns a copy of the new attestor.
- `binaryauthorization.projects.policy.getIamPolicy` — `GET /v1beta1/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `binaryauthorization.projects.policy.setIamPolicy` — `POST /v1beta1/{resource}:setIamPolicy`: Sets the access control policy on the specified resource.
- `binaryauthorization.projects.policy.testIamPermissions` — `POST /v1beta1/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-binaryauthorization-v1beta1-openapi/`.
