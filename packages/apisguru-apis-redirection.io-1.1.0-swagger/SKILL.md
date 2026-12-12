---
name: apisguru-apis-redirection-io-1-1-0-swagger
description: Call the redirection.io API (version 1.1.0, 89 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-redirection.io-1.1.0-swagger. Use when a task mentions redirection.io or operations such as postAgentFlushAggregateRequestCollection, POST /agent-flush-requests, postInstanceCollection.
---

# redirection.io

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the redirection.io API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-redirection.io-1.1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-redirection.io-1.1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.redirection.io`.
4. Authentication: API key (`apiKey`).

## Operations (25 of 89 shown)

- `postAgentFlushAggregateRequestCollection` — `POST /agent-flush-aggregate-requests`: Creates a AgentFlushAggregateRequest resource.
- `POST /agent-flush-requests`: Creates a AgentFlushRequest resource.
- `postInstanceCollection` — `POST /agent-instance-updates`: Creates a Instance resource.
- `putInstanceItem` — `PUT /agent-instance-updates/{id}`: Replaces the Instance resource.
- `agent-legacy-complexRuleCollection` — `GET /agent-rule-complexes`: Retrieves the collection of Rule resources.
- `agent-legacy-straightRuleCollection` — `GET /agent-rule-straights`: Retrieves the collection of Rule resources.
- `agentRuleCollection` — `GET /agent-rules`: Retrieves the collection of Rule resources.
- `getAggregateLogCollection` — `GET /aggregate-logs`: Retrieves the collection of AggregateLog resources.
- `getAggregateLogItem` — `GET /aggregate-logs/{id}`: Retrieves a AggregateLog resource.
- `getCrawlUrlCollection` — `GET /crawl-urls`: Retrieves the collection of CrawlUrl resources.
- `getCrawlUrlItem` — `GET /crawl-urls/{id}`: Retrieves a CrawlUrl resource.
- `getCrawlCollection` — `GET /crawls`: Retrieves the collection of Crawl resources.
- `postCrawlCollection` — `POST /crawls`: Creates a Crawl resource.
- `getCrawlItem` — `GET /crawls/{id}`: Retrieves a Crawl resource.
- `cancelCrawlItem` — `POST /crawls/{id}/cancel`: Creates a Crawl resource.
- `postExplainUrlCollection` — `POST /explain-urls`: Creates a ExplainUrl resource.
- `getExplainUrlItem` — `GET /explain-urls/{id}`: Retrieves a ExplainUrl resource.
- `exportRuleCollection` — `GET /export-rules`: Retrieves the collection of Rule resources.
- `postImpactRuleChangeCollection` — `POST /impact-rule-changes`: Creates a ImpactRuleChange resource.
- `getImpactRuleChangeItem` — `GET /impact-rule-changes/{id}`: Retrieves a ImpactRuleChange resource.
- `postImpactSmartListCollection` — `POST /impact-smart-lists`: Creates a ImpactSmartList resource.
- `getImpactSmartListItem` — `GET /impact-smart-lists/{id}`: Retrieves a ImpactSmartList resource.
- `getImportCollection` — `GET /imports`: Retrieves the collection of Import resources.
- `postImportCollection` — `POST /imports`: Creates a Import resource.
- `getImportItem` — `GET /imports/{id}`: Retrieves a Import resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-redirection.io-1.1.0-swagger/`.
