---
name: apisguru-apis-apicurio-local-registry-2-4-x-openapi
description: Call the Apicurio Registry API v2 API (version 2.4.x, 65 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apicurio.local-registry-2.4.x-openapi. Use when a task mentions Apicurio Registry API v2 or operations such as listArtifactTypes, listConfigProperties, getConfigProperty.
---

# Apicurio Registry API v2

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Apicurio Registry API v2 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apicurio.local-registry-2.4.x-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apicurio.local-registry-2.4.x-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://apicurio.local`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 65 shown)

- `listArtifactTypes` — `GET /admin/artifactTypes`: List artifact types
- `listConfigProperties` — `GET /admin/config/properties`: List all configuration properties
- `getConfigProperty` — `GET /admin/config/properties/{propertyName}`: Get configuration property value
- `updateConfigProperty` — `PUT /admin/config/properties/{propertyName}`: Update a configuration property
- `resetConfigProperty` — `DELETE /admin/config/properties/{propertyName}`: Reset a configuration property
- `exportData` — `GET /admin/export`: Export registry data
- `importData` — `POST /admin/import`: Import registry data
- `listLogConfigurations` — `GET /admin/loggers`: List logging configurations
- `getLogConfiguration` — `GET /admin/loggers/{logger}`: Get a single logger configuration
- `setLogConfiguration` — `PUT /admin/loggers/{logger}`: Set a logger's configuration
- `removeLogConfiguration` — `DELETE /admin/loggers/{logger}`: Removes logger configuration
- `listRoleMappings` — `GET /admin/roleMappings`: List all role mappings
- `createRoleMapping` — `POST /admin/roleMappings`: Create a new role mapping
- `getRoleMapping` — `GET /admin/roleMappings/{principalId}`: Return a single role mapping
- `updateRoleMapping` — `PUT /admin/roleMappings/{principalId}`: Update a role mapping
- `deleteRoleMapping` — `DELETE /admin/roleMappings/{principalId}`: Delete a role mapping
- `listGlobalRules` — `GET /admin/rules`: List global rules
- `createGlobalRule` — `POST /admin/rules`: Create global rule
- `deleteAllGlobalRules` — `DELETE /admin/rules`: Delete all global rules
- `getGlobalRuleConfig` — `GET /admin/rules/{rule}`: Get global rule configuration
- `updateGlobalRuleConfig` — `PUT /admin/rules/{rule}`: Update global rule configuration
- `deleteGlobalRule` — `DELETE /admin/rules/{rule}`: Delete global rule
- `listGroups` — `GET /groups`: List groups
- `createGroup` — `POST /groups`: Create a new group
- `getGroupById` — `GET /groups/{groupId}`: Get a group by the specified ID.

## Verify

Run `bun test` inside `packages/apisguru-apis-apicurio.local-registry-2.4.x-openapi/`.
