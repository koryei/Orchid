---
name: apisguru-apis-osisoft-com-1-11-1-5383-swagger
description: Call the PI Web API 2018 SP1 Swagger Spec API (version 1.11.1.5383, 413 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-osisoft.com-1.11.1.5383-swagger. Use when a task mentions PI Web API 2018 SP1 Swagger Spec or operations such as HomeGet, AnalysisGetByPath, AnalysisGetAnalysesQuery.
---

# PI Web API 2018 SP1 Swagger Spec

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the PI Web API 2018 SP1 Swagger Spec API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-osisoft.com-1.11.1.5383-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-osisoft.com-1.11.1.5383-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://devdata.osisoft.com/piwebapi`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 413 shown)

- `HomeGet` — `GET /`: Get top level links for this PI System Web API instance.
- `AnalysisGetByPath` — `GET /analyses`: Retrieve an Analysis by path.
- `AnalysisGetAnalysesQuery` — `GET /analyses/search`: Retrieve analyses based on the specified conditions. By default, returns all analyses.
- `AnalysisGet` — `GET /analyses/{webId}`: Retrieve an Analysis.
- `AnalysisDelete` — `DELETE /analyses/{webId}`: Delete an Analysis.
- `AnalysisUpdate` — `PATCH /analyses/{webId}`: Update an Analysis.
- `AnalysisGetCategories` — `GET /analyses/{webId}/categories`: Get an Analysis' categories.
- `AnalysisGetSecurity` — `GET /analyses/{webId}/security`: Get the security information of the specified security item associated with the Analysis for a…
- `AnalysisGetSecurityEntries` — `GET /analyses/{webId}/securityentries`: Retrieve the security entries associated with the analysis based on the specified criteria. By…
- `AnalysisCreateSecurityEntry` — `POST /analyses/{webId}/securityentries`: Create a security entry owned by the analysis.
- `AnalysisGetSecurityEntryByName` — `GET /analyses/{webId}/securityentries/{name}`: Retrieve the security entry associated with the analysis with the specified name.
- `AnalysisUpdateSecurityEntry` — `PUT /analyses/{webId}/securityentries/{name}`: Update a security entry owned by the analysis.
- `AnalysisDeleteSecurityEntry` — `DELETE /analyses/{webId}/securityentries/{name}`: Delete a security entry owned by the analysis.
- `AnalysisCategoryGetByPath` — `GET /analysiscategories`: Retrieve an analysis category by path.
- `AnalysisCategoryGet` — `GET /analysiscategories/{webId}`: Retrieve an analysis category.
- `AnalysisCategoryDelete` — `DELETE /analysiscategories/{webId}`: Delete an analysis category.
- `AnalysisCategoryUpdate` — `PATCH /analysiscategories/{webId}`: Update an analysis category by replacing items in its definition.
- `AnalysisCategoryGetSecurity` — `GET /analysiscategories/{webId}/security`: Get the security information of the specified security item associated with the analysis category…
- `AnalysisCategoryGetSecurityEntries` — `GET /analysiscategories/{webId}/securityentries`: Retrieve the security entries associated with the analysis category based on the specified…
- `AnalysisCategoryCreateSecurityEntry` — `POST /analysiscategories/{webId}/securityentries`: Create a security entry owned by the analysis category.
- `AnalysisCategoryGetSecurityEntryByName` — `GET /analysiscategories/{webId}/securityentries/{name}`: Retrieve the security entry associated with the analysis category with the specified name.
- `AnalysisCategoryUpdateSecurityEntry` — `PUT /analysiscategories/{webId}/securityentries/{name}`: Update a security entry owned by the analysis category.
- `AnalysisCategoryDeleteSecurityEntry` — `DELETE /analysiscategories/{webId}/securityentries/{name}`: Delete a security entry owned by the analysis category.
- `AnalysisRulePlugInGetByPath` — `GET /analysisruleplugins`: Retrieve an Analysis Rule Plug-in by path.
- `AnalysisRulePlugInGet` — `GET /analysisruleplugins/{webId}`: Retrieve an Analysis Rule Plug-in.

## Verify

Run `bun test` inside `packages/apisguru-apis-osisoft.com-1.11.1.5383-swagger/`.
