---
name: apisguru-apis-googleapis-com-discoveryengine-v1beta-openapi
description: Call the Google Discovery Engine API (version v1beta, 34 operations) from TypeScript or through MCP tools using the Orchid package apisguru-apis-googleapis.com-discoveryengine-v1beta-openapi. Use when a task mentions Discovery Engine, site search, typeahead suggestions, document search, or operations such as discoveryengine.projects.locations.dataStores.completeQuery, discoveryengine.projects.locations.dataStores.servingConfigs.search, discoveryengine.projects.locations.dataStores.branches.documents.import.
---

# Discovery Engine API

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the Google Discovery Engine API and want a typed client or ready-made MCP tools instead of writing HTTP calls by hand.

Typical trigger phrases:

- "Suggest search terms as the user types" or "autocomplete the query" → `complete_query` (`GET /v1beta/{dataStore}:completeQuery`).
- "Search the data store" or "run a query against the serving config" → `search` (`POST /v1beta/{servingConfig}:search`).
- "Recommend documents for this user event" → `recommend` (`POST /v1beta/{servingConfig}:recommend`).
- "Import, purge or list documents" → `import_documents`, `purge_documents`, `list_documents` (under `/v1beta/{parent}/documents`).
- "Create a data store, engine or schema" → `create_data_store`, `create_engine`, `create_schema` (`POST /v1beta/{parent}/dataStores`, `/engines`, `/schemas`).
- "Add, list or delete target sites for site search" → `create_target_site`, `list_target_sites`, `delete_target_site` (`/v1beta/{parent}/targetSites`, `/v1beta/{name}`).
- "Check domain verification", "recrawl these URIs", "turn advanced site search on or off" → `fetch_domain_verification_status`, `recrawl_uris`, `enable_advanced_site_search`, `disable_advanced_site_search`.
- "Log a user event" or "write a single event" → `write_user_event`, `collect_user_event`, `import_user_events`.
- "Has my long-running operation finished?" → `get_operation`, `list_operations` (`GET /v1beta/{name}`, `GET /v1beta/{name}/operations`).

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-discoveryengine-v1beta-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id), and `DiscoveryEngineClient` (or `createClient`) exposes one method per operation.
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-discoveryengine-v1beta-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema, and `createMcpServer(client)` returns a server with `listTools()` and `callTool(name, input)`.
3. Base URL: `https://discoveryengine.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`, `Oauth2c`). Pass `accessToken` for a bearer token, or `apiKey` for the `X-Goog-Api-Key` header.
5. Resource names are long paths such as `projects/{project}/locations/{location}/collections/{collection}/dataStores/{data_store}`. Pass them unchanged; the client encodes each segment and rejects `..`, `.` and control characters.

```ts
import { createClient } from "apisguru-apis-googleapis.com-discoveryengine-v1beta-openapi";

const client = createClient({ accessToken: "YOUR_ACCESS_TOKEN" });
const servingConfig = "projects/p/locations/global/collections/c/dataStores/d/servingConfigs/default_search";
const results = await client.search(servingConfig, { query: "orchid" });
```

## Operations (25 of 34 shown)

- `discoveryengine.projects.locations.dataStores.completeQuery` — `GET /v1beta/{dataStore}:completeQuery`: Completes the specified user input with keyword suggestions.
- `discoveryengine.projects.operations.get` — `GET /v1beta/{name}`: Gets the latest state of a long-running operation.
- `discoveryengine.projects.locations.dataStores.siteSearchEngine.targetSites.delete` — `DELETE /v1beta/{name}`: Deletes a TargetSite.
- `discoveryengine.projects.locations.dataStores.siteSearchEngine.targetSites.patch` — `PATCH /v1beta/{name}`: Updates a TargetSite.
- `discoveryengine.projects.operations.list` — `GET /v1beta/{name}/operations`: Lists operations that match the specified filter in the request.
- `discoveryengine.projects.locations.dataStores.conversations.converse` — `POST /v1beta/{name}:converse`: Converses a conversation.
- `discoveryengine.projects.locations.dataStores.conversations.list` — `GET /v1beta/{parent}/conversations`: Lists all Conversations by their parent DataStore.
- `discoveryengine.projects.locations.dataStores.conversations.create` — `POST /v1beta/{parent}/conversations`: Creates a Conversation.
- `discoveryengine.projects.locations.dataStores.list` — `GET /v1beta/{parent}/dataStores`: Lists all the DataStores associated with the project.
- `discoveryengine.projects.locations.dataStores.create` — `POST /v1beta/{parent}/dataStores`: Creates a DataStore.
- `discoveryengine.projects.locations.dataStores.branches.documents.list` — `GET /v1beta/{parent}/documents`: Gets a list of Documents.
- `discoveryengine.projects.locations.dataStores.branches.documents.create` — `POST /v1beta/{parent}/documents`: Creates a Document.
- `discoveryengine.projects.locations.dataStores.branches.documents.import` — `POST /v1beta/{parent}/documents:import`: Bulk import of multiple Documents.
- `discoveryengine.projects.locations.dataStores.branches.documents.purge` — `POST /v1beta/{parent}/documents:purge`: Permanently deletes all selected Documents in a branch.
- `discoveryengine.projects.locations.collections.engines.list` — `GET /v1beta/{parent}/engines`: Lists all the Engines associated with the project.
- `discoveryengine.projects.locations.collections.engines.create` — `POST /v1beta/{parent}/engines`: Creates a Engine.
- `discoveryengine.projects.locations.dataStores.schemas.list` — `GET /v1beta/{parent}/schemas`: Gets a list of Schemas.
- `discoveryengine.projects.locations.dataStores.schemas.create` — `POST /v1beta/{parent}/schemas`: Creates a Schema.
- `discoveryengine.projects.locations.dataStores.servingConfigs.list` — `GET /v1beta/{parent}/servingConfigs`: Lists all ServingConfigs linked to this dataStore.
- `discoveryengine.projects.locations.dataStores.suggestionDenyListEntries.import` — `POST /v1beta/{parent}/suggestionDenyListEntries:import`: Imports all SuggestionDenyListEntry for a DataStore.
- `discoveryengine.projects.locations.dataStores.suggestionDenyListEntries.purge` — `POST /v1beta/{parent}/suggestionDenyListEntries:purge`: Permanently deletes all SuggestionDenyListEntry for a DataStore.
- `discoveryengine.projects.locations.dataStores.siteSearchEngine.targetSites.list` — `GET /v1beta/{parent}/targetSites`: Gets a list of TargetSites.
- `discoveryengine.projects.locations.dataStores.siteSearchEngine.targetSites.create` — `POST /v1beta/{parent}/targetSites`: Creates a TargetSite.
- `discoveryengine.projects.locations.dataStores.siteSearchEngine.targetSites.batchCreate` — `POST /v1beta/{parent}/targetSites:batchCreate`: Creates TargetSite in a batch.
- `discoveryengine.projects.locations.dataStores.userEvents.collect` — `GET /v1beta/{parent}/userEvents:collect`: Writes a single user event from the browser.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-discoveryengine-v1beta-openapi/`.
