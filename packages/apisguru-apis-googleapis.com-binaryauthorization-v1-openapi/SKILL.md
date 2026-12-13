---
name: apisguru-apis-googleapis-com-binaryauthorization-v1-openapi
description: Call the Binary Authorization API API (version v1, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-binaryauthorization-v1-openapi. Use when a task mentions Binary Authorization API or operations such as binaryauthorization.projects.attestors.validateAttestationOccurrence, binaryauthorization.systempolicy.getPolicy, binaryauthorization.projects.platforms.policies.replacePlatformPolicy.
---

# Binary Authorization API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Binary Authorization API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-binaryauthorization-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-binaryauthorization-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://binaryauthorization.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (12)

- `binaryauthorization.projects.attestors.validateAttestationOccurrence` — `POST /v1/{attestor}:validateAttestationOccurrence`: Returns whether the given Attestation for the given image URI was signed by the given Attestor
- `binaryauthorization.systempolicy.getPolicy` — `GET /v1/{name}`: Gets the current system policy in the specified location.
- `binaryauthorization.projects.platforms.policies.replacePlatformPolicy` — `PUT /v1/{name}`: Replaces a platform policy.
- `binaryauthorization.projects.platforms.policies.delete` — `DELETE /v1/{name}`: Deletes a platform policy.
- `binaryauthorization.projects.platforms.gke.policies.evaluate` — `POST /v1/{name}:evaluate`: Evaluates a Kubernetes object versus a GKE platform policy.
- `binaryauthorization.projects.attestors.list` — `GET /v1/{parent}/attestors`: Lists attestors.
- `binaryauthorization.projects.attestors.create` — `POST /v1/{parent}/attestors`: Creates an attestor, and returns a copy of the new attestor.
- `binaryauthorization.projects.platforms.policies.list` — `GET /v1/{parent}/policies`: Lists platform policies owned by a project in the specified platform.
- `binaryauthorization.projects.platforms.policies.create` — `POST /v1/{parent}/policies`: Creates a platform policy, and returns a copy of it.
- `binaryauthorization.projects.policy.getIamPolicy` — `GET /v1/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `binaryauthorization.projects.policy.setIamPolicy` — `POST /v1/{resource}:setIamPolicy`: Sets the access control policy on the specified resource.
- `binaryauthorization.projects.policy.testIamPermissions` — `POST /v1/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-binaryauthorization-v1-openapi/`.
