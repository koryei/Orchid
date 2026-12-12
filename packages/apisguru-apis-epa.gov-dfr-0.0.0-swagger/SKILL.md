---
name: apisguru-apis-epa-gov-dfr-0-0-0-swagger
description: Call the U.S. EPA Enforcement and Compliance History Online (ECHO) - Detailed Facility Report (DFR) API (version 0.0.0, 94 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-epa.gov-dfr-0.0.0-swagger. Use when a task mentions U.S. EPA Enforcement and Compliance History Online (ECHO) - Detailed Facility Report (DFR) or operations such as GET /dfrrestservices.air3yrdownload, POST /dfrrestservices.air3yrdownload, GET /dfrrestservices.cwa3yreffluentdownload.
---

# U.S. EPA Enforcement and Compliance History Online (ECHO) - Detailed Facility Report (DFR)

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the U.S. EPA Enforcement and Compliance History Online (ECHO) - Detailed Facility Report (DFR) API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-epa.gov-dfr-0.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-epa.gov-dfr-0.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://echodata.epa.gov/echo`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 94 shown)

- `GET /dfr_rest_services.air_3_yr_download`: Downloads the complete Air Compliance History Section of the DFR
- `POST /dfr_rest_services.air_3_yr_download`: Downloads the complete Air Compliance History Section of the DFR
- `GET /dfr_rest_services.cwa_3_yr_effluent_download`: Downloads NPDES Effluent Violation Information by month and quarter.
- `POST /dfr_rest_services.cwa_3_yr_effluent_download`: Downloads NPDES Effluent Violation Information by month and quarter.
- `GET /dfr_rest_services.cwa_3_yr_sepscs_download`: Downloads NPDES Compliance Schedule, Permit Schedule and Single Event Violation Information by…
- `POST /dfr_rest_services.cwa_3_yr_sepscs_download`: Downloads NPDES Compliance Schedule, Permit Schedule and Single Event Violation Information by…
- `GET /dfr_rest_services.get_air_compliance`: Detailed Facility Report Air Compliance Report Service
- `POST /dfr_rest_services.get_air_compliance`: Detailed Facility Report Air Compliance Report Service
- `GET /dfr_rest_services.get_air_quality`: Detailed Facility Report Air Quality Report Service
- `POST /dfr_rest_services.get_air_quality`: Detailed Facility Report Air Quality Report Service
- `GET /dfr_rest_services.get_aws_docs`: Placeholder
- `POST /dfr_rest_services.get_aws_docs`: Placeholder
- `GET /dfr_rest_services.get_case_formal_actions`: Displays Cases related to the Facility
- `POST /dfr_rest_services.get_case_formal_actions`: Displays Cases related to the Facility
- `GET /dfr_rest_services.get_compliance_history`: Detailed Facility Report 5 Year Compliance Monitoring History Service
- `POST /dfr_rest_services.get_compliance_history`: Detailed Facility Report 5 Year Compliance Monitoring History Service
- `GET /dfr_rest_services.get_compliance_summary`: Detailed Facility Report Compliance Summary Service
- `POST /dfr_rest_services.get_compliance_summary`: Detailed Facility Report Compliance Summary Service
- `GET /dfr_rest_services.get_csv`: Downloads a spectific section of the DFR in CSV Format
- `POST /dfr_rest_services.get_csv`: Downloads a spectific section of the DFR in CSV Format
- `GET /dfr_rest_services.get_cwa_3yr_compliance`: Detailed Facility Report 3 Year CWA Facility-Level Status Service
- `POST /dfr_rest_services.get_cwa_3yr_compliance`: Detailed Facility Report 3 Year CWA Facility-Level Status Service
- `GET /dfr_rest_services.get_cwa_3yr_d80d90_counts`: Displays monlthly and quarterly counts of D80 and D90 Effluent Non Reporting Violations Related to…
- `POST /dfr_rest_services.get_cwa_3yr_d80d90_counts`: Displays monlthly and quarterly counts of D80 and D90 Effluent Non Reporting Violations Related to…
- `GET /dfr_rest_services.get_cwa_cs_compliance`: Detailed Facility Report CWA CSV Compliance Service

## Verify

Run `bun test` inside `packages/apisguru-apis-epa.gov-dfr-0.0.0-swagger/`.
