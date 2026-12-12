---
name: apisguru-apis-wikipathways-org-1-0-openapi
description: Call the WikiPathways Webservices API (version 1.0, 27 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-wikipathways.org-1.0-openapi. Use when a task mentions WikiPathways Webservices or operations such as POST /createPathway, GET /findInteractions, GET /findPathwaysByLiterature.
---

# WikiPathways Webservices

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the WikiPathways Webservices API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-wikipathways.org-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-wikipathways.org-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://webservice.wikipathways.org`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 27 shown)

- `POST /createPathway`: createPathwayCreate a new pathway on the wiki with the given GPML code.
- `GET /findInteractions`: findInteractionsFind interactions defined in WikiPathways pathways.
- `GET /findPathwaysByLiterature`: findPathwaysByLiterature
- `GET /findPathwaysByText`: findPathwaysByText
- `GET /findPathwaysByXref`: findPathwaysByXref
- `GET /getColoredPathway`: getColoredPathwayGet a colored image version of the pathway.
- `GET /getCurationTagHistory`: getCurationTagHistory
- `GET /getCurationTags`: getCurationTagsGet all curation tags for the given tag name.
- `GET /getCurationTagsByName`: getCurationTagsByNameGet all curation tags for the given tag name.
- `GET /getOntologyTermsByPathway`: getOntologyTermsByPathway
- `GET /getPathway`: getPathway
- `GET /getPathwayAs`: getPathwayAsDownload a pathway in the specified file format.
- `GET /getPathwayHistory`: getPathwayHistoryGet the revision history of a pathway.
- `GET /getPathwayInfo`: getPathwayInfoGet some general info about the pathway, such as the name, species, without…
- `GET /getPathwaysByOntologyTerm`: getPathwaysByOntologyTerm
- `GET /getPathwaysByParentOntologyTerm`: getPathwaysByParentOntologyTerm
- `GET /getRecentChanges`: getRecentChangesGet the recently changed pathways.
- `GET /getUserByOrcid`: getUserByOrcid
- `GET /getXrefList`: getXrefList
- `GET /listOrganisms`: listOrganisms
- `GET /listPathways`: listPathways
- `GET /login`: loginStart a logged in session, using an existing WikiPathways account.
- `GET /removeCurationTag`: removeCurationTagRemove a curation tag from a pathway.
- `GET /removeOntologyTag`: removeOntologyTag
- `GET /saveCurationTag`: saveCurationTag

## Verify

Run `bun test` inside `packages/apisguru-apis-wikipathways.org-1.0-openapi/`.
