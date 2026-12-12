---
name: apisguru-apis-amazonaws-com-cloudsearch-2011-02-01-openapi
description: Call the Amazon CloudSearch API (version 2011-02-01, 44 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-cloudsearch-2011-02-01-openapi. Use when a task mentions Amazon CloudSearch or operations such as GETCreateDomain, POSTCreateDomain, GETDefineIndexField.
---

# Amazon CloudSearch

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon CloudSearch API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-cloudsearch-2011-02-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-cloudsearch-2011-02-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://cloudsearch.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 44 shown)

- `GETCreateDomain` — `GET /#Action=CreateDomain`: Creates a new search domain.
- `POSTCreateDomain` — `POST /#Action=CreateDomain`: Creates a new search domain.
- `GETDefineIndexField` — `GET /#Action=DefineIndexField`: Configures an IndexField for the search domain.
- `POSTDefineIndexField` — `POST /#Action=DefineIndexField`: Configures an IndexField for the search domain.
- `GETDefineRankExpression` — `GET /#Action=DefineRankExpression`: Configures a RankExpression for the search domain.
- `POSTDefineRankExpression` — `POST /#Action=DefineRankExpression`: Configures a RankExpression for the search domain.
- `GETDeleteDomain` — `GET /#Action=DeleteDomain`: Permanently deletes a search domain and all of its data.
- `POSTDeleteDomain` — `POST /#Action=DeleteDomain`: Permanently deletes a search domain and all of its data.
- `GETDeleteIndexField` — `GET /#Action=DeleteIndexField`: Removes an IndexField from the search domain.
- `POSTDeleteIndexField` — `POST /#Action=DeleteIndexField`: Removes an IndexField from the search domain.
- `GETDeleteRankExpression` — `GET /#Action=DeleteRankExpression`: Removes a RankExpression from the search domain.
- `POSTDeleteRankExpression` — `POST /#Action=DeleteRankExpression`: Removes a RankExpression from the search domain.
- `GETDescribeAvailabilityOptions` — `GET /#Action=DescribeAvailabilityOptions`: Gets the availability options configured for a domain.
- `POSTDescribeAvailabilityOptions` — `POST /#Action=DescribeAvailabilityOptions`: Gets the availability options configured for a domain.
- `GETDescribeDefaultSearchField` — `GET /#Action=DescribeDefaultSearchField`: Gets the default search field configured for the search domain.
- `POSTDescribeDefaultSearchField` — `POST /#Action=DescribeDefaultSearchField`: Gets the default search field configured for the search domain.
- `GETDescribeDomains` — `GET /#Action=DescribeDomains`: Gets information about the search domains owned by this account.
- `POSTDescribeDomains` — `POST /#Action=DescribeDomains`: Gets information about the search domains owned by this account.
- `GETDescribeIndexFields` — `GET /#Action=DescribeIndexFields`: Gets information about the index fields configured for the search domain.
- `POSTDescribeIndexFields` — `POST /#Action=DescribeIndexFields`: Gets information about the index fields configured for the search domain.
- `GETDescribeRankExpressions` — `GET /#Action=DescribeRankExpressions`: Gets the rank expressions configured for the search domain.
- `POSTDescribeRankExpressions` — `POST /#Action=DescribeRankExpressions`: Gets the rank expressions configured for the search domain.
- `GETDescribeServiceAccessPolicies` — `GET /#Action=DescribeServiceAccessPolicies`: Gets information about the resource-based policies that control access to the domain's document…
- `POSTDescribeServiceAccessPolicies` — `POST /#Action=DescribeServiceAccessPolicies`: Gets information about the resource-based policies that control access to the domain's document…
- `GETDescribeStemmingOptions` — `GET /#Action=DescribeStemmingOptions`: Gets the stemming dictionary configured for the search domain.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-cloudsearch-2011-02-01-openapi/`.
