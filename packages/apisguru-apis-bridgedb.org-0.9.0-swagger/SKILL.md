---
name: apisguru-apis-bridgedb-org-0-9-0-swagger
description: Call the bridgedb webservices API (version 0.9.0, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-bridgedb.org-0.9.0-swagger. Use when a task mentions bridgedb webservices or operations such as GET /{organism}/attributeSearch/{query}, GET /{organism}/attributeSet, GET /{organism}/attributes/{systemCode}/{identifier}.
---

# bridgedb webservices

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the bridgedb webservices API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-bridgedb.org-0.9.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-bridgedb.org-0.9.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://webservice.bridgedb.org`.
4. Authentication: none declared in the OpenAPI document.

## Operations (13)

- `GET /{organism}/attributeSearch/{query}`: Returns a list of xrefs and associated attributes that contain the query string for a given…
- `GET /{organism}/attributeSet`: Returns the supported attributes to the given Organism.
- `GET /{organism}/attributes/{systemCode}/{identifier}`: Returns the attributes for a given identifier, data source, organism.
- `GET /{organism}/isFreeSearchSupported`: Returns true or false based on whether or not /{organism}/search/{query} is supported for a given…
- `GET /{organism}/isMappingSupported/{sourceSystemCode}/{targetSystemCode}`: Returns true or false based on whether or not /{organism}/xrefs/{systemCode}/{identifier} would…
- `GET /{organism}/properties`: Returns the list of properties available for a given organism
- `GET /{organism}/search/{query}`: Returns a list of xrefs with identifiers that contain the query string for a given organism.
- `GET /{organism}/sourceDataSources`: Returns a list of data sources available as xref sources for a given organism.
- `GET /{organism}/targetDataSources`: Returns a list of data sources available as xref targets for a given organism.
- `GET /{organism}/xrefExists/{systemCode}/{identifier}`: Returns true or false based on whether or not an xref exists in the database given an identifier…
- `GET /{organism}/xrefs/{systemCode}/{identifier}`: Returns a list of xrefs that map to a given identifier, data source, and organism.
- `POST /{organism}/xrefsBatch`: Returns a list of xrefs, per identifier, that maps to a given list of identifiers an data source…
- `POST /{organism}/xrefsBatch/{systemCode}`: Returns a list of xrefs, that maps to a given list of identifiers to a given data source and…

## Verify

Run `bun test` inside `packages/apisguru-apis-bridgedb.org-0.9.0-swagger/`.
