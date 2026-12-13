---
name: apisguru-apis-epa-gov-rcra-2019-10-15-swagger
description: Call the U.S. EPA Enforcement and Compliance History Online (ECHO) - Resource Conservation and Recovery Act API (version 2019.10.15, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-epa.gov-rcra-2019.10.15-swagger. Use when a task mentions U.S. EPA Enforcement and Compliance History Online (ECHO) - Resource Conservation and Recovery Act or operations such as GET /rcrarestservices.getdownload, POST /rcrarestservices.getdownload, GET /rcrarestservices.getfacilities.
---

# U.S. EPA Enforcement and Compliance History Online (ECHO) - Resource Conservation and Recovery Act

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the U.S. EPA Enforcement and Compliance History Online (ECHO) - Resource Conservation and Recovery Act API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-epa.gov-rcra-2019.10.15-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-epa.gov-rcra-2019.10.15-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://echodata.epa.gov/echo`.
4. Authentication: none declared in the OpenAPI document.

## Operations (16)

- `GET /rcra_rest_services.get_download`: Resource Conservation and Recovery Act (RCRA) Download Data Service
- `POST /rcra_rest_services.get_download`: Resource Conservation and Recovery Act (RCRA) Download Data Service
- `GET /rcra_rest_services.get_facilities`: Resource Conservation and Recovery Act (RCRA) Facility Search Service
- `POST /rcra_rest_services.get_facilities`: Resource Conservation and Recovery Act (RCRA) Facility Search Service
- `GET /rcra_rest_services.get_facility_info`: Resource Conservation and Recovery Act (RCRA) Facility Enhanced Search Service
- `POST /rcra_rest_services.get_facility_info`: Resource Conservation and Recovery Act (RCRA) Facility Enhanced Search Service
- `GET /rcra_rest_services.get_geojson`: Resource Conservation and Recovery Act (RCRA) GeoJSON Service
- `POST /rcra_rest_services.get_geojson`: Resource Conservation and Recovery Act (RCRA) GeoJSON Service
- `GET /rcra_rest_services.get_info_clusters`: Resource Conservation and Recovery Act (RCRA) Info Clusters Service
- `POST /rcra_rest_services.get_info_clusters`: Resource Conservation and Recovery Act (RCRA) Info Clusters Service
- `GET /rcra_rest_services.get_map`: Resource Conservation and Recovery Act (RCRA) Map Service
- `POST /rcra_rest_services.get_map`: Resource Conservation and Recovery Act (RCRA) Map Service
- `GET /rcra_rest_services.get_qid`: Resource Conservation and Recovery Act (RCRA) Paginated Results Service
- `POST /rcra_rest_services.get_qid`: Resource Conservation and Recovery Act (RCRA) Paginated Results Service
- `GET /rcra_rest_services.metadata`: Resource Conservation and Recovery Act (RCRA) Metadata Service
- `POST /rcra_rest_services.metadata`: Resource Conservation and Recovery Act (RCRA) Metadata Service

## Verify

Run `bun test` inside `packages/apisguru-apis-epa.gov-rcra-2019.10.15-swagger/`.
