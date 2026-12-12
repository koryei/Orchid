---
name: apisguru-apis-parliament-uk-bills-v1-openapi
description: Call the Bills API API (version v1, 19 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-parliament.uk-bills-v1-openapi. Use when a task mentions Bills API or operations such as GET /api/v1/BillTypes, GetBills, GetBill.
---

# Bills API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Bills API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-parliament.uk-bills-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-parliament.uk-bills-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://bills-api.parliament.uk`.
4. Authentication: none declared in the OpenAPI document.

## Operations (19)

- `GET /api/v1/BillTypes`: Returns a list of Bill types.
- `GetBills` — `GET /api/v1/Bills`: Returns a list of Bills.
- `GetBill` — `GET /api/v1/Bills/{billId}`: Return a Bill.
- `GetNewsArticles` — `GET /api/v1/Bills/{billId}/NewsArticles`: Returns a list of news articles for a Bill.
- `GetBillPublication` — `GET /api/v1/Bills/{billId}/Publications`: Return a list of Bill publications.
- `GET /api/v1/Bills/{billId}/Stages`: Returns all Bill stages.
- `GetBillStageDetails` — `GET /api/v1/Bills/{billId}/Stages/{billStageId}`: Returns a Bill stage.
- `GetAmendments` — `GET /api/v1/Bills/{billId}/Stages/{billStageId}/Amendments`: Returns a list of amendments.
- `GetAmendment` — `GET /api/v1/Bills/{billId}/Stages/{billStageId}/Amendments/{amendmentId}`: Returns an amendment.
- `GET /api/v1/Bills/{billId}/Stages/{stageId}/Publications`: Return a list of Bill stage publications.
- `GET /api/v1/PublicationTypes`: Returns a list of publication types.
- `GET /api/v1/Publications/{publicationId}/Documents/{documentId}`: Return information on a document.
- `GET /api/v1/Publications/{publicationId}/Documents/{documentId}/Download`: Return a document.
- `GET /api/v1/Rss/Bills/{id}.rss`: Returns an Rss feed of a certain Bill.
- `GET /api/v1/Rss/allbills.rss`: Returns an Rss feed of all Bills.
- `GET /api/v1/Rss/privatebills.rss`: Returns an Rss feed of private Bills.
- `GET /api/v1/Rss/publicbills.rss`: Returns an Rss feed of public Bills.
- `GetSittings` — `GET /api/v1/Sittings`: Returns a list of Sittings.
- `GET /api/v1/Stages`: Returns a list of Bill stages.

## Verify

Run `bun test` inside `packages/apisguru-apis-parliament.uk-bills-v1-openapi/`.
