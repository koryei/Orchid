---
name: apisguru-apis-epa-gov-air-2019-10-15-swagger
description: Call the U.S. EPA Enforcement and Compliance History Online (ECHO) - Clean Air Act API (version 2019.10.15, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-epa.gov-air-2019.10.15-swagger. Use when a task mentions U.S. EPA Enforcement and Compliance History Online (ECHO) - Clean Air Act or operations such as GET /airrestservices.getdownload, POST /airrestservices.getdownload, GET /airrestservices.getfacilities.
---

# U.S. EPA Enforcement and Compliance History Online (ECHO) - Clean Air Act

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the U.S. EPA Enforcement and Compliance History Online (ECHO) - Clean Air Act API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-epa.gov-air-2019.10.15-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-epa.gov-air-2019.10.15-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://echodata.epa.gov/echo`.
4. Authentication: none declared in the OpenAPI document.

## Operations (16)

- `GET /air_rest_services.get_download`: Clean Air Act Download Data Service
- `POST /air_rest_services.get_download`: Clean Air Act Download Data Service
- `GET /air_rest_services.get_facilities`: Clean Air Act Facility Search
- `POST /air_rest_services.get_facilities`: Clean Air Act Facility Search
- `GET /air_rest_services.get_facility_info`: Clean Air Act Facility Enhanced Search
- `POST /air_rest_services.get_facility_info`: Clean Air Act Facility Enhanced Search
- `GET /air_rest_services.get_geojson`: Clean Air Act GeoJSON Service
- `POST /air_rest_services.get_geojson`: Clean Air Act GeoJSON Service
- `GET /air_rest_services.get_info_clusters`: Clean Air Act Info Clusters Service
- `POST /air_rest_services.get_info_clusters`: Clean Air Act Info Clusters Service
- `GET /air_rest_services.get_map`: Clean Air Act Map Service
- `POST /air_rest_services.get_map`: Clean Air Act Map Service
- `GET /air_rest_services.get_qid`: Clean Air Act Search by Query ID
- `POST /air_rest_services.get_qid`: Clean Air Act Search by Query ID
- `GET /air_rest_services.metadata`: Clean Air Act Metadata Service
- `POST /air_rest_services.metadata`: Clean Air Act Metadata Service

## Verify

Run `bun test` inside `packages/apisguru-apis-epa.gov-air-2019.10.15-swagger/`.
