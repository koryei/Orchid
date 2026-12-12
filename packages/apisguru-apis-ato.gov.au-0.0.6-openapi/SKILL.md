---
name: apisguru-apis-ato-gov-au-0-0-6-openapi
description: Call the Business Registries API (version 0.0.6, 74 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ato.gov.au-0.0.6-openapi. Use when a task mentions Business Registries or operations such as GET /business-names, GET /classifications/address-types, GET /classifications/business-name-lifecycle-states.
---

# Business Registries

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Business Registries API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ato.gov.au-0.0.6-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ato.gov.au-0.0.6-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `//api.abr.ato.gov.au/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 74 shown)

- `GET /business-names`: Retrieve a list of business names
- `GET /classifications/address-types`: Retrieve a list of address types
- `GET /classifications/business-name-lifecycle-states`: Retrieve a list of business name lifecycle states
- `GET /classifications/electronic-address-types`: Retrieve a list of electronic address types
- `GET /classifications/genders`: Retrieve a list of genders
- `GET /classifications/legal-entity-types`: Retrieve a list of legal entity types
- `GET /classifications/license-lifecycle-states`: Retrieve a list of license lifecycle states
- `GET /classifications/license-types`: Retrieve a list of license types
- `GET /classifications/name-directions`: Retrieve a list of name directions
- `GET /classifications/name-prefixes`: Retrieve a list of name prefixes
- `GET /classifications/name-types`: Retrieve a list of name types
- `GET /classifications/registered-identifier-types`: Retrieve a list of registered identifier types
- `GET /classifications/roles`: Retrieve a list of roles
- `GET /individuals`: Retrieve a list of individuals
- `POST /individuals`: Create an individual
- `GET /individuals/{partyId}`: Retrieve an individual
- `PUT /individuals/{partyId}`: Update an individual
- `DELETE /individuals/{partyId}`: Delete an individual
- `GET /individuals/{partyId}/addresses`: Retrieve a list of addresses
- `POST /individuals/{partyId}/addresses`: Create an address
- `GET /individuals/{partyId}/addresses/{addressId}`: Retrieve an address
- `PUT /individuals/{partyId}/addresses/{addressId}`: Update an address
- `DELETE /individuals/{partyId}/addresses/{addressId}`: Delete an address
- `GET /individuals/{partyId}/business-names`: Retrieve a list of business names
- `POST /individuals/{partyId}/business-names`: Create a business name

## Verify

Run `bun test` inside `packages/apisguru-apis-ato.gov.au-0.0.6-openapi/`.
