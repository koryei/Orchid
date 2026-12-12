---
name: apisguru-apis-googleapis-com-datacatalog-v1-openapi
description: Call the Google Cloud Data Catalog API API (version v1, 32 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-datacatalog-v1-openapi. Use when a task mentions Google Cloud Data Catalog API or operations such as datacatalog.catalog.search, datacatalog.entries.lookup, datacatalog.projects.locations.taxonomies.policyTags.get.
---

# Google Cloud Data Catalog API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Cloud Data Catalog API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-datacatalog-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-datacatalog-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://datacatalog.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 32 shown)

- `datacatalog.catalog.search` — `POST /v1/catalog:search`: Searches Data Catalog for multiple resources like entries and tags that match a query.
- `datacatalog.entries.lookup` — `GET /v1/entries:lookup`: Gets an entry by its target resource name.
- `datacatalog.projects.locations.taxonomies.policyTags.get` — `GET /v1/{name}`: Gets a policy tag.
- `datacatalog.projects.locations.taxonomies.policyTags.delete` — `DELETE /v1/{name}`: Deletes a policy tag together with the following: All of its descendant policy tags, if any…
- `datacatalog.projects.locations.taxonomies.policyTags.patch` — `PATCH /v1/{name}`: Updates a policy tag, including its display name, description, and parent policy tag.
- `datacatalog.projects.locations.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `datacatalog.projects.locations.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `datacatalog.projects.locations.entryGroups.entries.modifyEntryContacts` — `POST /v1/{name}:modifyEntryContacts`: Modifies contacts, part of the business context of an Entry.
- `datacatalog.projects.locations.entryGroups.entries.modifyEntryOverview` — `POST /v1/{name}:modifyEntryOverview`: Modifies entry overview, part of the business context of an Entry.
- `datacatalog.projects.locations.tagTemplates.fields.enumValues.rename` — `POST /v1/{name}:rename`: Renames an enum value in a tag template.
- `datacatalog.projects.locations.taxonomies.replace` — `POST /v1/{name}:replace`: Replaces (updates) a taxonomy and all its policy tags.
- `datacatalog.projects.locations.entryGroups.entries.star` — `POST /v1/{name}:star`: Marks an Entry as starred by the current user.
- `datacatalog.projects.locations.entryGroups.entries.unstar` — `POST /v1/{name}:unstar`: Marks an Entry as NOT starred by the current user.
- `datacatalog.projects.locations.entryGroups.entries.list` — `GET /v1/{parent}/entries`: Lists entries.
- `datacatalog.projects.locations.entryGroups.entries.create` — `POST /v1/{parent}/entries`: Creates an entry.
- `datacatalog.projects.locations.entryGroups.entries.import` — `POST /v1/{parent}/entries:import`: Imports entries from a source, such as data previously dumped into a Cloud Storage bucket, into…
- `datacatalog.projects.locations.entryGroups.list` — `GET /v1/{parent}/entryGroups`: Lists entry groups.
- `datacatalog.projects.locations.entryGroups.create` — `POST /v1/{parent}/entryGroups`: Creates an entry group.
- `datacatalog.projects.locations.tagTemplates.fields.create` — `POST /v1/{parent}/fields`: Creates a field in a tag template.
- `datacatalog.projects.locations.taxonomies.policyTags.list` — `GET /v1/{parent}/policyTags`: Lists all policy tags in a taxonomy.
- `datacatalog.projects.locations.taxonomies.policyTags.create` — `POST /v1/{parent}/policyTags`: Creates a policy tag in a taxonomy.
- `datacatalog.projects.locations.tagTemplates.create` — `POST /v1/{parent}/tagTemplates`: Creates a tag template.
- `datacatalog.projects.locations.entryGroups.tags.list` — `GET /v1/{parent}/tags`: Lists tags assigned to an Entry.
- `datacatalog.projects.locations.entryGroups.tags.create` — `POST /v1/{parent}/tags`: Creates a tag and assigns it to: An Entry if the method name is…
- `datacatalog.projects.locations.entryGroups.entries.tags.reconcile` — `POST /v1/{parent}/tags:reconcile`: ReconcileTags creates or updates a list of tags on the entry.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-datacatalog-v1-openapi/`.
