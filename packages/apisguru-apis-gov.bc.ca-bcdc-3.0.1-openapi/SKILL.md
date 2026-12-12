---
name: apisguru-apis-gov-bc-ca-bcdc-3-0-1-openapi
description: Call the BC Data Catalogue API API (version 3.0.1, 22 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-gov.bc.ca-bcdc-3.0.1-openapi. Use when a task mentions BC Data Catalogue API or operations such as GET /action/organizationactivitylist, GET /action/organizationactivitylisthtml, GET /action/organizationautocomplete.
---

# BC Data Catalogue API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the BC Data Catalogue API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-gov.bc.ca-bcdc-3.0.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-gov.bc.ca-bcdc-3.0.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://catalogue.data.gov.bc.ca/api/3`.
4. Authentication: OAuth 2.0 (`githubAccessCode`), API key (`internalApiKey`).

## Operations (22)

- `GET /action/organization_activity_list`: Get the activity stream of an organization
- `GET /action/organization_activity_list_html`: Get the activity stream of an organization, HTML format
- `GET /action/organization_autocomplete`: Get names of organizations that match a query string
- `GET /action/organization_follower_count`: Get number of followers of an organization
- `GET /action/organization_follower_list`: Get users following an organization
- `GET /action/organization_list`: Get names of all organizations
- `GET /action/organization_list_for_user`: Get organizations that a user has a given permission for
- `GET /action/organization_revision_list`: Get organization revisions
- `GET /action/organization_show`: Get details of a specific organization
- `GET /action/package_activity_list`: Get the activity stream of a package (dataset)
- `GET /action/package_activity_list_html`: Get the activity stream of a package (dataset), HTML format
- `GET /action/package_autocomplete`: Find packages (datasets) matching a query
- `GET /action/package_list`: Get a list of all packages (datasets)
- `GET /action/package_relationships_list`: Get package (dataset) relationships
- `GET /action/package_revision_list`: Get list of revisions for a package (dataset)
- `GET /action/package_search`: Find packages (datasets) matching query terms
- `GET /action/package_show`: Get metadata about one specific package (dataset)
- `GET /action/related_list`: Gets items related to a package (dataset)
- `GET /action/resource_search`: Find resources
- `GET /action/resource_show`: Get metadata for a specific resource
- `GET /action/status_show`: Get the site status
- `GET /action/tag_list`: Get a list of tags

## Verify

Run `bun test` inside `packages/apisguru-apis-gov.bc.ca-bcdc-3.0.1-openapi/`.
