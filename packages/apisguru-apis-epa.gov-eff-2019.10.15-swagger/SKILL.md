---
name: apisguru-apis-epa-gov-eff-2019-10-15-swagger
description: Call the U.S. EPA Enforcement and Compliance History Online (ECHO) - Effluent Charting and Reporting API (version 2019.10.15, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-epa.gov-eff-2019.10.15-swagger. Use when a task mentions U.S. EPA Enforcement and Compliance History Online (ECHO) - Effluent Charting and Reporting or operations such as GET /effrestservices.downloadeffluentchart, POST /effrestservices.downloadeffluentchart, GET /effrestservices.geteffluentchart.
---

# U.S. EPA Enforcement and Compliance History Online (ECHO) - Effluent Charting and Reporting

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the U.S. EPA Enforcement and Compliance History Online (ECHO) - Effluent Charting and Reporting API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-epa.gov-eff-2019.10.15-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-epa.gov-eff-2019.10.15-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://echodata.epa.gov/echo`.
4. Authentication: none declared in the OpenAPI document.

## Operations (8)

- `GET /eff_rest_services.download_effluent_chart`: Effluent Charts Download Service
- `POST /eff_rest_services.download_effluent_chart`: Effluent Charts Download Service
- `GET /eff_rest_services.get_effluent_chart`: Detailed Effluent Chart Service
- `POST /eff_rest_services.get_effluent_chart`: Detailed Effluent Chart Service
- `GET /eff_rest_services.get_summary_chart`: Summary Effluent Chart Service
- `POST /eff_rest_services.get_summary_chart`: Summary Effluent Chart Service
- `GET /rest_lookups.cwa_parameters`: ECHO CWA Parameter Lookup Service
- `POST /rest_lookups.cwa_parameters`: ECHO CWA Parameter Lookup Service

## Verify

Run `bun test` inside `packages/apisguru-apis-epa.gov-eff-2019.10.15-swagger/`.
