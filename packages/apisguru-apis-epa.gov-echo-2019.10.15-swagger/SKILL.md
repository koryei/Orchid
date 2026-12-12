---
name: apisguru-apis-epa-gov-echo-2019-10-15-swagger
description: Call the U.S. EPA Enforcement and Compliance History Online (ECHO) - All Data API (version 2019.10.15, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-epa.gov-echo-2019.10.15-swagger. Use when a task mentions U.S. EPA Enforcement and Compliance History Online (ECHO) - All Data or operations such as GET /echorestservices.getdownload, POST /echorestservices.getdownload, GET /echorestservices.getfacilities.
---

# U.S. EPA Enforcement and Compliance History Online (ECHO) - All Data

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the U.S. EPA Enforcement and Compliance History Online (ECHO) - All Data API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-epa.gov-echo-2019.10.15-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-epa.gov-echo-2019.10.15-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://echodata.epa.gov/echo`.
4. Authentication: none declared in the OpenAPI document.

## Operations (16)

- `GET /echo_rest_services.get_download`: Combined ECHO Download Data Service
- `POST /echo_rest_services.get_download`: Combined ECHO Download Data Service
- `GET /echo_rest_services.get_facilities`: Combined ECHO Facility Search Service
- `POST /echo_rest_services.get_facilities`: Combined ECHO Facility Search Service
- `GET /echo_rest_services.get_facility_info`: Combined ECHO Facility Enhanced Search Service
- `POST /echo_rest_services.get_facility_info`: Combined ECHO Facility Enhanced Search Service
- `GET /echo_rest_services.get_geojson`: Combined ECHO GeoJSON Service
- `POST /echo_rest_services.get_geojson`: Combined ECHO GeoJSON Service
- `GET /echo_rest_services.get_info_clusters`: Combined ECHO Info Clusters Service
- `POST /echo_rest_services.get_info_clusters`: Combined ECHO Info Clusters Service
- `GET /echo_rest_services.get_map`: Combined ECHO Map Service
- `POST /echo_rest_services.get_map`: Combined ECHO Map Service
- `GET /echo_rest_services.get_qid`: Combined ECHO Paginated Results Service
- `POST /echo_rest_services.get_qid`: Combined ECHO Paginated Results Service
- `GET /echo_rest_services.metadata`: Combined ECHO Metadata Service
- `POST /echo_rest_services.metadata`: Combined ECHO Metadata Service

## Verify

Run `bun test` inside `packages/apisguru-apis-epa.gov-echo-2019.10.15-swagger/`.
