---
name: apisguru-apis-redhat-local-patchman-engine-v1-15-3-openapi
description: Call the Patchman-engine API API (version v1.15.3, 21 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-redhat.local-patchman-engine-v1.15.3-openapi. Use when a task mentions Patchman-engine API or operations such as listAdvisories, detailAdvisory, listAdvisorySystems.
---

# Patchman-engine API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Patchman-engine API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-redhat.local-patchman-engine-v1.15.3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-redhat.local-patchman-engine-v1.15.3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://redhat.local`.
4. Authentication: API key (`RhIdentity`).

## Operations (21)

- `listAdvisories` — `GET /api/patch/v1/advisories`: Show me all applicable advisories for all my systems
- `detailAdvisory` — `GET /api/patch/v1/advisories/{advisory_id}`: Show me details an advisory by given advisory name
- `listAdvisorySystems` — `GET /api/patch/v1/advisories/{advisory_id}/systems`: Show me systems on which the given advisory is applicable
- `exportAdvisories` — `GET /api/patch/v1/export/advisories`: Export applicable advisories for all my systems
- `exportAdvisorySystems` — `GET /api/patch/v1/export/advisories/{advisory_id}/systems`: Export systems for my account
- `exportPackages` — `GET /api/patch/v1/export/packages`: Show me all installed packages across my systems
- `exportPackageSystems` — `GET /api/patch/v1/export/packages/{package_name}/systems`: Show me all my systems which have a package installed
- `exportSystems` — `GET /api/patch/v1/export/systems`: Export systems for my account
- `exportSystemAdvisories` — `GET /api/patch/v1/export/systems/{inventory_id}/advisories`: Export applicable advisories for all my systems
- `exportSystemPackages` — `GET /api/patch/v1/export/systems/{inventory_id}/packages`: Show me details about a system packages by given inventory id
- `listPackages` — `GET /api/patch/v1/packages/`: Show me all installed packages across my systems
- `LatestPackage` — `GET /api/patch/v1/packages/{package_name}`: Show me metadata of selected package
- `packageSystems` — `GET /api/patch/v1/packages/{package_name}/systems`: Show me all my systems which have a package installed
- `packageVersions` — `GET /api/patch/v1/packages/{package_name}/versions`: Show me all package versions installed on some system
- `listSystems` — `GET /api/patch/v1/systems`: Show me all my systems
- `detailSystem` — `GET /api/patch/v1/systems/{inventory_id}`: Show me details about a system by given inventory id
- `deletesystem` — `DELETE /api/patch/v1/systems/{inventory_id}`: Delete system by inventory id
- `listSystemAdvisories` — `GET /api/patch/v1/systems/{inventory_id}/advisories`: Show me advisories for a system by given inventory id
- `systemPackages` — `GET /api/patch/v1/systems/{inventory_id}/packages`: Show me details about a system packages by given inventory id
- `viewAdvisoriesSystems` — `POST /api/patch/v1/views/advisories/systems`: View advisory-system pairs for selected systems and advisories
- `viewSystemsAdvisories` — `POST /api/patch/v1/views/systems/advisories`: View system-advisory pairs for selected systems and advisories

## Verify

Run `bun test` inside `packages/apisguru-apis-redhat.local-patchman-engine-v1.15.3-openapi/`.
