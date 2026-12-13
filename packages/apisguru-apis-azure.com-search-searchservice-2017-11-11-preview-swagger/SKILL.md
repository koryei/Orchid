---
name: apisguru-apis-azure-com-search-searchservice-2017-11-11-pr-3ecde
description: Call the SearchServiceClient API (version 2017-11-11-Preview, 31 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-search-searchservice-2017-11-11-preview-swagger. Use when a task mentions SearchServiceClient or operations such as DataSourcesList, DataSourcesCreate, DataSourcesGet.
---

# SearchServiceClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SearchServiceClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-search-searchservice-2017-11-11-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-search-searchservice-2017-11-11-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 31 shown)

- `DataSourcesList` — `GET /datasources`: Lists all datasources available for an Azure Search service.
- `DataSourcesCreate` — `POST /datasources`: Creates a new Azure Search datasource.
- `DataSourcesGet` — `GET /datasources('{dataSourceName}')`: Retrieves a datasource definition from Azure Search.
- `DataSourcesCreateOrUpdate` — `PUT /datasources('{dataSourceName}')`: Creates a new Azure Search datasource or updates a datasource if it already exists.
- `DataSourcesDelete` — `DELETE /datasources('{dataSourceName}')`: Deletes an Azure Search datasource.
- `IndexersList` — `GET /indexers`: Lists all indexers available for an Azure Search service.
- `IndexersCreate` — `POST /indexers`: Creates a new Azure Search indexer.
- `IndexersGet` — `GET /indexers('{indexerName}')`: Retrieves an indexer definition from Azure Search.
- `IndexersCreateOrUpdate` — `PUT /indexers('{indexerName}')`: Creates a new Azure Search indexer or updates an indexer if it already exists.
- `IndexersDelete` — `DELETE /indexers('{indexerName}')`: Deletes an Azure Search indexer.
- `IndexersReset` — `POST /indexers('{indexerName}')/search.reset`: Resets the change tracking state associated with an Azure Search indexer.
- `IndexersRun` — `POST /indexers('{indexerName}')/search.run`: Runs an Azure Search indexer on-demand.
- `IndexersGetStatus` — `GET /indexers('{indexerName}')/search.status`: Returns the current status and execution history of an indexer.
- `IndexesList` — `GET /indexes`: Lists all indexes available for an Azure Search service.
- `IndexesCreate` — `POST /indexes`: Creates a new Azure Search index.
- `IndexesGet` — `GET /indexes('{indexName}')`: Retrieves an index definition from Azure Search.
- `IndexesCreateOrUpdate` — `PUT /indexes('{indexName}')`: Creates a new Azure Search index or updates an index if it already exists.
- `IndexesDelete` — `DELETE /indexes('{indexName}')`: Deletes an Azure Search index and all the documents it contains.
- `IndexesAnalyze` — `POST /indexes('{indexName}')/search.analyze`: Shows how an analyzer breaks text into tokens.
- `IndexesGetStatistics` — `GET /indexes('{indexName}')/search.stats`: Returns statistics for the given index, including a document count and storage usage.
- `GetServiceStatistics` — `GET /servicestats`: Gets service level statistics for an Azure Search service.
- `SkillsetsList` — `GET /skillsets`: List all cognitive skillsets in an Azure Search service.
- `SkillsetsCreate` — `POST /skillsets`: Creates a new cognitive skillset in an Azure Search service.
- `SkillsetsGet` — `GET /skillsets('{skillsetName}')`: Retrieves a cognitive skillset in an Azure Search service.
- `SkillsetsCreateOrUpdate` — `PUT /skillsets('{skillsetName}')`: Creates a new cognitive skillset in an Azure Search service or updates the skillset if it already…

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-search-searchservice-2017-11-11-preview-swagger/`.
