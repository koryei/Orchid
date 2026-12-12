---
name: apisguru-apis-googleapis-com-datacatalog-v1beta1-openapi
description: Call the Google Cloud Data Catalog API API (version v1beta1, 23 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-datacatalog-v1beta1-openapi. Use when a task mentions Google Cloud Data Catalog API or operations such as datacatalog.catalog.search, datacatalog.entries.lookup, datacatalog.projects.locations.taxonomies.policyTags.get.
---

# Google Cloud Data Catalog API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Cloud Data Catalog API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-datacatalog-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-datacatalog-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://datacatalog.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (23)

- `datacatalog.catalog.search` — `POST /v1beta1/catalog:search`: Searches Data Catalog for multiple resources like entries, tags that match a query.
- `datacatalog.entries.lookup` — `GET /v1beta1/entries:lookup`: Get an entry by target resource name.
- `datacatalog.projects.locations.taxonomies.policyTags.get` — `GET /v1beta1/{name}`: Gets a policy tag.
- `datacatalog.projects.locations.taxonomies.policyTags.delete` — `DELETE /v1beta1/{name}`: Deletes a policy tag.
- `datacatalog.projects.locations.taxonomies.policyTags.patch` — `PATCH /v1beta1/{name}`: Updates a policy tag.
- `datacatalog.projects.locations.tagTemplates.fields.enumValues.rename` — `POST /v1beta1/{name}:rename`: Renames an enum value in a tag template.
- `datacatalog.projects.locations.entryGroups.entries.list` — `GET /v1beta1/{parent}/entries`: Lists entries.
- `datacatalog.projects.locations.entryGroups.entries.create` — `POST /v1beta1/{parent}/entries`: Creates an entry.
- `datacatalog.projects.locations.entryGroups.list` — `GET /v1beta1/{parent}/entryGroups`: Lists entry groups.
- `datacatalog.projects.locations.entryGroups.create` — `POST /v1beta1/{parent}/entryGroups`: A maximum of 10,000 entry groups may be created per organization across all locations.
- `datacatalog.projects.locations.tagTemplates.fields.create` — `POST /v1beta1/{parent}/fields`: Creates a field in a tag template.
- `datacatalog.projects.locations.taxonomies.policyTags.list` — `GET /v1beta1/{parent}/policyTags`: Lists all policy tags in a taxonomy.
- `datacatalog.projects.locations.taxonomies.policyTags.create` — `POST /v1beta1/{parent}/policyTags`: Creates a policy tag in the specified taxonomy.
- `datacatalog.projects.locations.tagTemplates.create` — `POST /v1beta1/{parent}/tagTemplates`: Creates a tag template.
- `datacatalog.projects.locations.entryGroups.tags.list` — `GET /v1beta1/{parent}/tags`: Lists tags assigned to an Entry.
- `datacatalog.projects.locations.entryGroups.tags.create` — `POST /v1beta1/{parent}/tags`: Creates a tag on an Entry.
- `datacatalog.projects.locations.taxonomies.list` — `GET /v1beta1/{parent}/taxonomies`: Lists all taxonomies in a project in a particular location that the caller has permission to view.
- `datacatalog.projects.locations.taxonomies.create` — `POST /v1beta1/{parent}/taxonomies`: Creates a taxonomy in the specified project.
- `datacatalog.projects.locations.taxonomies.export` — `GET /v1beta1/{parent}/taxonomies:export`: Exports all taxonomies and their policy tags in a project.
- `datacatalog.projects.locations.taxonomies.import` — `POST /v1beta1/{parent}/taxonomies:import`: Imports all taxonomies and their policy tags to a project as new taxonomies.
- `datacatalog.projects.locations.taxonomies.policyTags.getIamPolicy` — `POST /v1beta1/{resource}:getIamPolicy`: Gets the IAM policy for a taxonomy or a policy tag.
- `datacatalog.projects.locations.taxonomies.policyTags.setIamPolicy` — `POST /v1beta1/{resource}:setIamPolicy`: Sets the IAM policy for a taxonomy or a policy tag.
- `datacatalog.projects.locations.taxonomies.policyTags.testIamPermissions` — `POST /v1beta1/{resource}:testIamPermissions`: Returns the permissions that a caller has on the specified taxonomy or policy tag.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-datacatalog-v1beta1-openapi/`.
