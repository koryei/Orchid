---
name: apisguru-apis-api-gov-uk-vehicle-enquiry-1-1-0-openapi
description: Call the Vehicle Enquiry API API (version 1.1.0, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-api.gov.uk-vehicle-enquiry-1.1.0-openapi. Use when a task mentions Vehicle Enquiry API or operations such as getVehicleDetailsByRegistrationNumber.
---

# Vehicle Enquiry API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Vehicle Enquiry API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-api.gov.uk-vehicle-enquiry-1.1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-api.gov.uk-vehicle-enquiry-1.1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://driver-vehicle-licensing.api.gov.uk/vehicle-enquiry`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `getVehicleDetailsByRegistrationNumber` — `POST /v1/vehicles`: Get vehicle details by registration number

## Verify

Run `bun test` inside `packages/apisguru-apis-api.gov.uk-vehicle-enquiry-1.1.0-openapi/`.
