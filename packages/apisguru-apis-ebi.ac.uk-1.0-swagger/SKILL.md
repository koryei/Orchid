---
name: apisguru-apis-ebi-ac-uk-1-0-swagger
description: Call the CROssBAR Data API API (version 1.0, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ebi.ac.uk-1.0-swagger. Use when a task mentions CROssBAR Data API or operations such as getActivitiesUsingGET, getAssaysUsingGET, getDrugsUsingGET.
---

# CROssBAR Data API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the CROssBAR Data API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ebi.ac.uk-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ebi.ac.uk-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `//www.ebi.ac.uk/Tools/crossbar`.
4. Authentication: none declared in the OpenAPI document.

## Operations (13)

- `getActivitiesUsingGET` — `GET /activities`: Get ChEMBL activities
- `getAssaysUsingGET` — `GET /assays`: Get ChEMBL assays
- `getDrugsUsingGET` — `GET /drugs`: drugs collected from Drugbank
- `getEFOUsingGET` — `GET /efo`: Get EFO diseases data
- `getHpoUsingGET` — `GET /hpo`: Get HPO phenotypes data
- `getIntactUsingGET` — `GET /intact`: Molecular Interactions collected from IntAct
- `getMoleculesUsingGET` — `GET /molecules`: Get ChEMBL molecules
- `getProteinsUsingGET` — `GET /proteins`: Proteins collected from Uniprot for selective tax ids HUMAN(9606), MOUSE(10090), RAT(10116)…
- `getBioassaysUsingGET` — `GET /pubchem/bioassays`: Get pubchem bioassays
- `getBioassaysUsingGET1` — `GET /pubchem/bioassays/sids`: Get pubchem bioassays associated to particular substance ids (sid) & outcome
- `getCompoundsUsingGET` — `GET /pubchem/compounds`: Get pubchem compounds
- `getSubstancesUsingGET` — `GET /pubchem/substances`: Get pubchem substances
- `getTargetsUsingGET` — `GET /targets`: Get ChEMBL targets

## Verify

Run `bun test` inside `packages/apisguru-apis-ebi.ac.uk-1.0-swagger/`.
