---
name: apisguru-apis-osf-io-2-0-openapi
description: Call the OSF APIv2 Documentation API (version 2.0, 156 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-osf.io-2.0-openapi. Use when a task mentions OSF APIv2 Documentation or operations such as baseread, logsactions, addonslist.
---

# OSF APIv2 Documentation

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the OSF APIv2 Documentation API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-osf.io-2.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-osf.io-2.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.test.osf.io/v2`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 156 shown)

- `baseread` — `GET /`: Root
- `logsactions` — `GET /actions/`: Actions
- `addonslist` — `GET /addons/`: List all addons
- `citationsstyleslist` — `GET /citations/styles/`: List all citation styles
- `citationsstylesread` — `GET /citations/styles/{style_id}/`: Retrieve a citation style
- `collectionslist` — `GET /collections/`: List all Collections
- `collectionscreate` — `POST /collections/`: Create a Collection
- `collectionsdetail` — `GET /collections/{collection_id}/`: Retrieve a Collection
- `collectionsdelete` — `DELETE /collections/{collection_id}/`: Delete a Collection
- `collectionsmetadataregistrationslist` — `GET /collections/{collection_id}/collected_metadata/`: Retrieve a list of collected metadata for a collection
- `collectionsaddmetadata` — `POST /collections/{collection_id}/collected_metadata/`: Add Metadata or Subjects to a Entity in a Collection
- `collectionsmetadataregistrationsdetail` — `GET /collections/{collection_id}/collected_metadata/{cgm_id}`: Retrieve Specific Metadata for a Collection
- `collectionsmetadatadetail` — `POST /collections/{collection_id}/collected_metadata/{cgm_id}`: Add Metadata or Subjects to an Entity in a Collection
- `collectionsmetadatadelete` — `DELETE /collections/{collection_id}/collected_metadata/{cgm_id}`: Delete Collection Metadata from entitiy
- `collectionsmetadatasubjectsrelationships` — `GET /collections/{collection_id}/collected_metadata/{cgm_id}/relationships/subjects/`: Retrieve subject metadata for a specific piece of metadata in a collection
- `collectionsmetadatasubjectsrelationshipsupdate` — `POST /collections/{collection_id}/collected_metadata/{cgm_id}/relationships/subjects/`: Update subjects for a specific piece of metadata in a collection
- `collectionscollectedmetadata` — `GET /collections/{collection_id}/collected_metadata/{cgm_id}/subjects/`: Retrieve subject data for a specific piece of metadata info for a collection
- `collectionslinkednodeslist` — `GET /collections/{collection_id}/linked_nodes`: List All Linked Nodes for a Collection
- `collectionslinkednodesrelationshipscreate` — `GET /collections/{collection_id}/linked_nodes/relationships/`: Give a Sparse List of Node Ids
- `collectionslinkednodesrelationships` — `POST /collections/{collection_id}/linked_nodes/relationships/`: Link Nodes to Collection
- `collectionslinkednodesrelationshipsdelete` — `DELETE /collections/{collection_id}/linked_nodes/relationships/`: Remove Nodes From Collection
- `collectionslinkedpreprintslist` — `GET /collections/{collection_id}/linked_preprints/`: List All Linked Preprints for a Collection
- `collectionslinkedregistrationslist` — `GET /collections/{collection_id}/linked_registrations/`: List All Linked Registrations for a Collection
- `collectionslinkedregistrationsrelationshipscreate` — `GET /collections/{collection_id}/linked_registrations/relationships/`: Give a Sparse List of Registrations Ids
- `collectionslinkedregistrationsrelationships` — `POST /collections/{collection_id}/linked_registrations/relationships/`: Link Registrations to Collection

## Verify

Run `bun test` inside `packages/apisguru-apis-osf.io-2.0-openapi/`.
