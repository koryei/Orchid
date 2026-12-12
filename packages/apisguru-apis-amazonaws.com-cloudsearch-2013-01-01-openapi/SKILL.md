---
name: apisguru-apis-amazonaws-com-cloudsearch-2013-01-01-openapi
description: Call the Amazon CloudSearch API (version 2013-01-01, 52 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-cloudsearch-2013-01-01-openapi. Use when a task mentions Amazon CloudSearch or operations such as GETBuildSuggesters, POSTBuildSuggesters, GETCreateDomain.
---

# Amazon CloudSearch

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon CloudSearch API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-cloudsearch-2013-01-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-cloudsearch-2013-01-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://cloudsearch.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 52 shown)

- `GETBuildSuggesters` — `GET /#Action=BuildSuggesters`: Indexes the search suggestions.
- `POSTBuildSuggesters` — `POST /#Action=BuildSuggesters`: Indexes the search suggestions.
- `GETCreateDomain` — `GET /#Action=CreateDomain`: Creates a new search domain.
- `POSTCreateDomain` — `POST /#Action=CreateDomain`: Creates a new search domain.
- `GETDefineAnalysisScheme` — `GET /#Action=DefineAnalysisScheme`: Configures an analysis scheme that can be applied to a text or text-array field to define…
- `POSTDefineAnalysisScheme` — `POST /#Action=DefineAnalysisScheme`: Configures an analysis scheme that can be applied to a text or text-array field to define…
- `GETDefineExpression` — `GET /#Action=DefineExpression`: Configures an Expression for the search domain.
- `POSTDefineExpression` — `POST /#Action=DefineExpression`: Configures an Expression for the search domain.
- `GETDefineIndexField` — `GET /#Action=DefineIndexField`: Configures an IndexField for the search domain.
- `POSTDefineIndexField` — `POST /#Action=DefineIndexField`: Configures an IndexField for the search domain.
- `GETDefineSuggester` — `GET /#Action=DefineSuggester`: Configures a suggester for a domain.
- `POSTDefineSuggester` — `POST /#Action=DefineSuggester`: Configures a suggester for a domain.
- `GETDeleteAnalysisScheme` — `GET /#Action=DeleteAnalysisScheme`: Deletes an analysis scheme.
- `POSTDeleteAnalysisScheme` — `POST /#Action=DeleteAnalysisScheme`: Deletes an analysis scheme.
- `GETDeleteDomain` — `GET /#Action=DeleteDomain`: Permanently deletes a search domain and all of its data.
- `POSTDeleteDomain` — `POST /#Action=DeleteDomain`: Permanently deletes a search domain and all of its data.
- `GETDeleteExpression` — `GET /#Action=DeleteExpression`: Removes an Expression from the search domain.
- `POSTDeleteExpression` — `POST /#Action=DeleteExpression`: Removes an Expression from the search domain.
- `GETDeleteIndexField` — `GET /#Action=DeleteIndexField`: Removes an IndexField from the search domain.
- `POSTDeleteIndexField` — `POST /#Action=DeleteIndexField`: Removes an IndexField from the search domain.
- `GETDeleteSuggester` — `GET /#Action=DeleteSuggester`: Deletes a suggester.
- `POSTDeleteSuggester` — `POST /#Action=DeleteSuggester`: Deletes a suggester.
- `GETDescribeAnalysisSchemes` — `GET /#Action=DescribeAnalysisSchemes`: Gets the analysis schemes configured for a domain.
- `POSTDescribeAnalysisSchemes` — `POST /#Action=DescribeAnalysisSchemes`: Gets the analysis schemes configured for a domain.
- `GETDescribeAvailabilityOptions` — `GET /#Action=DescribeAvailabilityOptions`: Gets the availability options configured for a domain.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-cloudsearch-2013-01-01-openapi/`.
