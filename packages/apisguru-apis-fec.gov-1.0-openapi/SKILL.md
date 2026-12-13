---
name: apisguru-apis-fec-gov-1-0-openapi
description: Call the OpenFEC API (version 1.0, 92 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-fec.gov-1.0-openapi. Use when a task mentions OpenFEC or operations such as GET /audit-case/, GET /audit-category/, GET /audit-primary-category/.
---

# OpenFEC

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the OpenFEC API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-fec.gov-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-fec.gov-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/v1`.
4. Authentication: API key (`ApiKeyHeaderAuth`), API key (`ApiKeyQueryAuth`), API key (`apiKey`).

## Operations (25 of 92 shown)

- `GET /audit-case/`: This endpoint contains Final Audit Reports approved by the Commission since inception.
- `GET /audit-category/`: This lists the options for the categories and subcategories available in the /audit-search/…
- `GET /audit-primary-category/`: This lists the options for the primary categories available in the /audit-search/ endpoint.
- `GET /calendar-dates/`: Combines the election and reporting dates with Commission meetings, conferences, outreach…
- `GET /calendar-dates/export/`: Returns CSV or ICS for downloading directly into calendar applications like Google, Outlook or…
- `GET /candidate/{candidate_id}/`: This endpoint is useful for finding detailed information about a particular candidate.
- `GET /candidate/{candidate_id}/committees/`: This endpoint is useful for finding detailed information about a particular committee or filer.
- `GET /candidate/{candidate_id}/committees/history/`: Explore a filer's characteristics over time.
- `GET /candidate/{candidate_id}/committees/history/{cycle}/`: Explore a filer's characteristics over time.
- `GET /candidate/{candidate_id}/filings/`: All official records and reports filed by or delivered to the FEC.
- `GET /candidate/{candidate_id}/history/`: Find out a candidate's characteristics over time.
- `GET /candidate/{candidate_id}/history/{cycle}/`: Find out a candidate's characteristics over time.
- `GET /candidate/{candidate_id}/totals/`: This endpoint provides information about a committee's Form 3, Form 3X, or Form 3P financial…
- `GET /candidates/`: Fetch basic information about candidates, and use parameters to filter results to the candidates…
- `GET /candidates/search/`: Fetch basic information about candidates and their principal committees.
- `GET /candidates/totals/`: Aggregated candidate receipts and disbursements grouped by cycle.
- `GET /candidates/totals/aggregates/`: Candidate total receipts and disbursements aggregated by aggregateby.
- `GET /candidates/totals/by_office/`: Aggregated candidate receipts and disbursements grouped by office by cycle.
- `GET /candidates/totals/by_office/by_party/`: Aggregated candidate receipts and disbursements grouped by office by party by cycle.
- `GET /committee/{committee_id}/`: This endpoint is useful for finding detailed information about a particular committee or filer.
- `GET /committee/{committee_id}/candidates/`: This endpoint is useful for finding detailed information about a particular candidate.
- `GET /committee/{committee_id}/candidates/history/`: Find out a candidate's characteristics over time.
- `GET /committee/{committee_id}/candidates/history/{cycle}/`: Find out a candidate's characteristics over time.
- `GET /committee/{committee_id}/filings/`: All official records and reports filed by or delivered to the FEC.
- `GET /committee/{committee_id}/history/`: Explore a filer's characteristics over time.

## Verify

Run `bun test` inside `packages/apisguru-apis-fec.gov-1.0-openapi/`.
