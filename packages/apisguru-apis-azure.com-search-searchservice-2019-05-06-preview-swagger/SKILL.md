---
name: apisguru-apis-azure-com-search-searchservice-2019-05-06-pr-054b9
description: Call the SearchServiceClient API (version 2019-05-06-Preview, 31 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-search-searchservice-2019-05-06-preview-swagger. Use when a task mentions SearchServiceClient or operations such as DataSourcesList, DataSourcesCreate, DataSourcesGet.
---

# SearchServiceClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SearchServiceClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-search-searchservice-2019-05-06-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-search-searchservice-2019-05-06-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 31 shown)

- `DataSourcesList` — `GET /datasources`: Lists all datasources available for a search service.
- `DataSourcesCreate` — `POST /datasources`: Creates a new datasource.
- `DataSourcesGet` — `GET /datasources('{dataSourceName}')`: Retrieves a datasource definition.
- `DataSourcesCreateOrUpdate` — `PUT /datasources('{dataSourceName}')`: Creates a new datasource or updates a datasource if it already exists.
- `DataSourcesDelete` — `DELETE /datasources('{dataSourceName}')`: Deletes a datasource.
- `IndexersList` — `GET /indexers`: Lists all indexers available for a search service.
- `IndexersCreate` — `POST /indexers`: Creates a new indexer.
- `IndexersGet` — `GET /indexers('{indexerName}')`: Retrieves an indexer definition.
- `IndexersCreateOrUpdate` — `PUT /indexers('{indexerName}')`: Creates a new indexer or updates an indexer if it already exists.
- `IndexersDelete` — `DELETE /indexers('{indexerName}')`: Deletes an indexer.
- `IndexersReset` — `POST /indexers('{indexerName}')/search.reset`: Resets the change tracking state associated with an indexer.
- `IndexersRun` — `POST /indexers('{indexerName}')/search.run`: Runs an indexer on-demand.
- `IndexersGetStatus` — `GET /indexers('{indexerName}')/search.status`: Returns the current status and execution history of an indexer.
- `IndexesList` — `GET /indexes`: Lists all indexes available for a search service.
- `IndexesCreate` — `POST /indexes`: Creates a new search index.
- `IndexesGet` — `GET /indexes('{indexName}')`: Retrieves an index definition.
- `IndexesCreateOrUpdate` — `PUT /indexes('{indexName}')`: Creates a new search index or updates an index if it already exists.
- `IndexesDelete` — `DELETE /indexes('{indexName}')`: Deletes a search index and all the documents it contains.
- `IndexesAnalyze` — `POST /indexes('{indexName}')/search.analyze`: Shows how an analyzer breaks text into tokens.
- `IndexesGetStatistics` — `GET /indexes('{indexName}')/search.stats`: Returns statistics for the given index, including a document count and storage usage.
- `GetServiceStatistics` — `GET /servicestats`: Gets service level statistics for a search service.
- `SkillsetsList` — `GET /skillsets`: List all skillsets in a search service.
- `SkillsetsCreate` — `POST /skillsets`: Creates a new skillset in a search service.
- `SkillsetsGet` — `GET /skillsets('{skillsetName}')`: Retrieves a skillset in a search service.
- `SkillsetsCreateOrUpdate` — `PUT /skillsets('{skillsetName}')`: Creates a new skillset in a search service or updates the skillset if it already exists.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-search-searchservice-2019-05-06-preview-swagger/`.
