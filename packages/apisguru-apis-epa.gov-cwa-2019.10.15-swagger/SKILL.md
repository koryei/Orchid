---
name: apisguru-apis-epa-gov-cwa-2019-10-15-swagger
description: Call the U.S. EPA Enforcement and Compliance History Online (ECHO) - Clean Water Act (CWA) Rest Services API (version 2019.10.15, 36 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-epa.gov-cwa-2019.10.15-swagger. Use when a task mentions U.S. EPA Enforcement and Compliance History Online (ECHO) - Clean Water Act (CWA) Rest Services or operations such as GET /cwarestservices.getdownload, POST /cwarestservices.getdownload, GET /cwarestservices.getfacilities.
---

# U.S. EPA Enforcement and Compliance History Online (ECHO) - Clean Water Act (CWA) Rest Services

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the U.S. EPA Enforcement and Compliance History Online (ECHO) - Clean Water Act (CWA) Rest Services API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-epa.gov-cwa-2019.10.15-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-epa.gov-cwa-2019.10.15-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://echodata.epa.gov/echo`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 36 shown)

- `GET /cwa_rest_services.get_download`: Clean Water Act (CWA) Download Data Service
- `POST /cwa_rest_services.get_download`: Clean Water Act (CWA) Download Data Service
- `GET /cwa_rest_services.get_facilities`: Clean Water Act (CWA) Facility Search Service
- `POST /cwa_rest_services.get_facilities`: Clean Water Act (CWA) Facility Search Service
- `GET /cwa_rest_services.get_facility_info`: Clean Water Act (CWA) Facility Enhanced Search Service
- `POST /cwa_rest_services.get_facility_info`: Clean Water Act (CWA) Facility Enhanced Search Service
- `GET /cwa_rest_services.get_geojson`: Clean Water Act (CWA) GeoJSON Service
- `POST /cwa_rest_services.get_geojson`: Clean Water Act (CWA) GeoJSON Service
- `GET /cwa_rest_services.get_info_clusters`: Clean Water Act (CWA) Info Clusters Service
- `POST /cwa_rest_services.get_info_clusters`: Clean Water Act (CWA) Info Clusters Service
- `GET /cwa_rest_services.get_map`: Clean Water Act (CWA) Map Service
- `POST /cwa_rest_services.get_map`: Clean Water Act (CWA) Map Service
- `GET /cwa_rest_services.get_qid`: Clean Water Act (CWA) Paginated Results Service
- `POST /cwa_rest_services.get_qid`: Clean Water Act (CWA) Paginated Results Service
- `GET /cwa_rest_services.metadata`: Clean Water Act (CWA) Metadata Service
- `POST /cwa_rest_services.metadata`: Clean Water Act (CWA) Metadata Service
- `GET /rest_lookups.bp_tribes`: ECHO BP Tribes Lookup Service
- `POST /rest_lookups.bp_tribes`: ECHO BP Tribes Lookup Service
- `GET /rest_lookups.cwa_parameters`: ECHO CWA Parameter Lookup Service
- `POST /rest_lookups.cwa_parameters`: ECHO CWA Parameter Lookup Service
- `GET /rest_lookups.cwa_pollutants`: ECHO CWA Pollutants Lookup Service
- `POST /rest_lookups.cwa_pollutants`: ECHO CWA Pollutants Lookup Service
- `GET /rest_lookups.federal_agencies`: ECHO Federal Agency Lookup Service
- `POST /rest_lookups.federal_agencies`: ECHO Federal Agency Lookup Service
- `GET /rest_lookups.icis_inspection_types`: ECHO ICIS NPDES Inspection Types Lookup Service

## Verify

Run `bun test` inside `packages/apisguru-apis-epa.gov-cwa-2019.10.15-swagger/`.
