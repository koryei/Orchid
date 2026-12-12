---
name: apisguru-apis-epa-gov-case-1-0-0-swagger
description: Call the U.S. EPA Enforcement and Compliance History Online (ECHO) - Enforcement Case Search API (version 1.0.0, 22 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-epa.gov-case-1.0.0-swagger. Use when a task mentions U.S. EPA Enforcement and Compliance History Online (ECHO) - Enforcement Case Search or operations such as GET /caserestservices.getcaseinfo, POST /caserestservices.getcaseinfo, GET /caserestservices.getcasereport.
---

# U.S. EPA Enforcement and Compliance History Online (ECHO) - Enforcement Case Search

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the U.S. EPA Enforcement and Compliance History Online (ECHO) - Enforcement Case Search API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-epa.gov-case-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-epa.gov-case-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://echodata.epa.gov/echo`.
4. Authentication: none declared in the OpenAPI document.

## Operations (22)

- `GET /case_rest_services.get_case_info`: Enforcement Case Search (new version)
- `POST /case_rest_services.get_case_info`: Enforcement Case Search (new version)
- `GET /case_rest_services.get_case_report`: Enforcement Case Summary Report Search
- `POST /case_rest_services.get_case_report`: Enforcement Case Summary Report Search
- `GET /case_rest_services.get_cases`: Enforcement Case Search
- `POST /case_rest_services.get_cases`: Enforcement Case Search
- `GET /case_rest_services.get_cases_from_facility`: Placeholder
- `POST /case_rest_services.get_cases_from_facility`: Placeholder
- `GET /case_rest_services.get_crcase_report`: Enforcement Criminal Case Summary Report Search
- `POST /case_rest_services.get_crcase_report`: Enforcement Criminal Case Summary Report Search
- `GET /case_rest_services.get_download`: Enforcement Case Download Data Service
- `POST /case_rest_services.get_download`: Enforcement Case Download Data Service
- `GET /case_rest_services.get_facilities_from_case`: Placeholder
- `POST /case_rest_services.get_facilities_from_case`: Placeholder
- `GET /case_rest_services.get_map`: Enforcement Case Map Service
- `POST /case_rest_services.get_map`: Enforcement Case Map Service
- `GET /case_rest_services.get_qid`: Enforcement Case Paginated Results Service
- `POST /case_rest_services.get_qid`: Enforcement Case Paginated Results Service
- `GET /case_rest_services.metadata`: Enforcement Case Metadata Service
- `POST /case_rest_services.metadata`: Enforcement Case Metadata Service
- `GET /rest_lookups.icis_law_sections`: ECHO ICIS Law Sections Lookup Service
- `POST /rest_lookups.icis_law_sections`: ECHO ICIS Law Sections Lookup Service

## Verify

Run `bun test` inside `packages/apisguru-apis-epa.gov-case-1.0.0-swagger/`.
