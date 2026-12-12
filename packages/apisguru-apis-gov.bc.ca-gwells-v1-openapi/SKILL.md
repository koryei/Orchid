---
name: apisguru-apis-gov-bc-ca-gwells-v1-openapi
description: Call the Groundwater Wells, Aquifers and Registry API API (version v1, 24 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-gov.bc.ca-gwells-v1-openapi. Use when a task mentions Groundwater Wells, Aquifers and Registry API or operations such as aquifer-codesdemandlist, aquifer-codesmaterialslist, aquifer-codesproductivitylist.
---

# Groundwater Wells, Aquifers and Registry API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Groundwater Wells, Aquifers and Registry API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-gov.bc.ca-gwells-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-gov.bc.ca-gwells-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apps.nrs.gov.bc.ca/gwells/api/v1/`.
4. Authentication: API key (`Bearer`).

## Operations (24)

- `aquifer-codesdemandlist` — `GET /aquifer-codes/demand/`: return a list of aquifer demand codes
- `aquifer-codesmaterialslist` — `GET /aquifer-codes/materials/`: return a list of aquifer material codes
- `aquifer-codesproductivitylist` — `GET /aquifer-codes/productivity/`: return a list of aquifer productivity codes
- `aquifer-codesquality-concernslist` — `GET /aquifer-codes/quality-concerns/`: return a list of quality concern codes
- `aquifer-codessubtypeslist` — `GET /aquifer-codes/subtypes/`: return a list of aquifer subtype codes
- `aquifer-codesvulnerabilitylist` — `GET /aquifer-codes/vulnerability/`: return a list of aquifer vulnerability codes
- `aquifer-codeswater-uselist` — `GET /aquifer-codes/water-use/`: return a list of water use codes
- `aquiferslist` — `GET /aquifers/`: return a list of aquifers
- `aquifersnameslist` — `GET /aquifers/names/`: List all aquifers in a simplified format
- `aquifersread` — `GET /aquifers/{aquifer_id}/`: return details of aquifers
- `aquifersfileslist` — `GET /aquifers/{aquifer_id}/files`: list files found for the aquifer identified in the uri
- `citiesdrillerslist` — `GET /cities/drillers/`: returns a list of cities with a qualified, registered operator (driller or installer)
- `citiesinstallerslist` — `GET /cities/installers/`: returns a list of cities with a qualified, registered operator (driller or installer)
- `configlist` — `GET /config`: serves general configuration
- `drillerslist` — `GET /drillers/`: Returns a list of all person records
- `drillersnameslist` — `GET /drillers/names/`: Search for a person in the Register
- `drillersfileslist` — `GET /drillers/{person_guid}/files/`: list files found for the aquifer identified in the uri
- `keycloaklist` — `GET /keycloak`: serves keycloak config
- `submissionsoptionslist` — `GET /submissions/options/`: Options required for submitting activity report forms
- `surveyslist` — `GET /surveys/`: returns a list of active surveys
- `wellslist` — `GET /wells/`: returns a list of wells
- `wellstagslist` — `GET /wells/tags/`: seach for wells by tag or owner
- `wellsfileslist` — `GET /wells/{tag}/files`: list files found for the well identified in the uri
- `wellsread` — `GET /wells/{well_tag_number}`: Return well detail.

## Verify

Run `bun test` inside `packages/apisguru-apis-gov.bc.ca-gwells-v1-openapi/`.
