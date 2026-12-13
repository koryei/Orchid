---
name: apisguru-apis-epa-gov-sdw-2019-10-15-swagger
description: Call the U.S. EPA Enforcement and Compliance History Online (ECHO) - Safe Drinking Water Act API (version 2019.10.15, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-epa.gov-sdw-2019.10.15-swagger. Use when a task mentions U.S. EPA Enforcement and Compliance History Online (ECHO) - Safe Drinking Water Act or operations such as GET /sdwrestservices.getdownload, POST /sdwrestservices.getdownload, GET /sdwrestservices.getqid.
---

# U.S. EPA Enforcement and Compliance History Online (ECHO) - Safe Drinking Water Act

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the U.S. EPA Enforcement and Compliance History Online (ECHO) - Safe Drinking Water Act API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-epa.gov-sdw-2019.10.15-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-epa.gov-sdw-2019.10.15-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://echodata.epa.gov/echo`.
4. Authentication: none declared in the OpenAPI document.

## Operations (8)

- `GET /sdw_rest_services.get_download`: Safe Drinking Water Act (SDWA) Download Data Service
- `POST /sdw_rest_services.get_download`: Safe Drinking Water Act (SDWA) Download Data Service
- `GET /sdw_rest_services.get_qid`: Safe Drinking Water Act (SDWA) Paginated Results Service
- `POST /sdw_rest_services.get_qid`: Safe Drinking Water Act (SDWA) Paginated Results Service
- `GET /sdw_rest_services.get_systems`: Safe Drinking Water Act (SDWA) Systems Search Service
- `POST /sdw_rest_services.get_systems`: Safe Drinking Water Act (SDWA) Systems Search Service
- `GET /sdw_rest_services.metadata`: Safe Drinking Water Act (SDWA) Metadata Service
- `POST /sdw_rest_services.metadata`: Safe Drinking Water Act (SDWA) Metadata Service

## Verify

Run `bun test` inside `packages/apisguru-apis-epa.gov-sdw-2019.10.15-swagger/`.
