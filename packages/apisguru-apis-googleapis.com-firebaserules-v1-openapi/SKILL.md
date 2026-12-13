---
name: apisguru-apis-googleapis-com-firebaserules-v1-openapi
description: Call the Firebase Rules API API (version v1, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-firebaserules-v1-openapi. Use when a task mentions Firebase Rules API or operations such as firebaserules.projects.rulesets.get, firebaserules.projects.rulesets.delete, firebaserules.projects.releases.patch.
---

# Firebase Rules API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Firebase Rules API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-firebaserules-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-firebaserules-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://firebaserules.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (9)

- `firebaserules.projects.rulesets.get` — `GET /v1/{name}`: Get a Ruleset by name including the full Source contents.
- `firebaserules.projects.rulesets.delete` — `DELETE /v1/{name}`: Delete a Ruleset by resource name.
- `firebaserules.projects.releases.patch` — `PATCH /v1/{name}`: Update a Release via PATCH.
- `firebaserules.projects.releases.list` — `GET /v1/{name}/releases`: List the Release values for a project.
- `firebaserules.projects.releases.create` — `POST /v1/{name}/releases`: Create a Release.
- `firebaserules.projects.rulesets.list` — `GET /v1/{name}/rulesets`: List Ruleset metadata only and optionally filter the results by Ruleset name.
- `firebaserules.projects.rulesets.create` — `POST /v1/{name}/rulesets`: Create a Ruleset from Source.
- `firebaserules.projects.releases.getExecutable` — `GET /v1/{name}:getExecutable`: Get the Release executable to use when enforcing rules.
- `firebaserules.projects.test` — `POST /v1/{name}:test`: Test Source for syntactic and semantic correctness.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-firebaserules-v1-openapi/`.
