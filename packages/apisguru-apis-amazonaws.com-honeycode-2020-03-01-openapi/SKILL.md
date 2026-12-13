---
name: apisguru-apis-amazonaws-com-honeycode-2020-03-01-openapi
description: Call the Amazon Honeycode API (version 2020-03-01, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-honeycode-2020-03-01-openapi. Use when a task mentions Amazon Honeycode or operations such as BatchCreateTableRows, BatchDeleteTableRows, BatchUpdateTableRows.
---

# Amazon Honeycode

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Honeycode API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-honeycode-2020-03-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-honeycode-2020-03-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://honeycode.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (15)

- `BatchCreateTableRows` — `POST /workbooks/{workbookId}/tables/{tableId}/rows/batchcreate`: The BatchCreateTableRows API allows you to create one or more rows at the end of a table in a…
- `BatchDeleteTableRows` — `POST /workbooks/{workbookId}/tables/{tableId}/rows/batchdelete`: The BatchDeleteTableRows API allows you to delete one or more rows from a table in a workbook.
- `BatchUpdateTableRows` — `POST /workbooks/{workbookId}/tables/{tableId}/rows/batchupdate`: The BatchUpdateTableRows API allows you to update one or more rows in a table in a workbook.
- `BatchUpsertTableRows` — `POST /workbooks/{workbookId}/tables/{tableId}/rows/batchupsert`: The BatchUpsertTableRows API allows you to upsert one or more rows in a table.
- `DescribeTableDataImportJob` — `GET /workbooks/{workbookId}/tables/{tableId}/import/{jobId}`: The DescribeTableDataImportJob API allows you to retrieve the status and details of a table data…
- `GetScreenData` — `POST /screendata`: The GetScreenData API allows retrieval of data from a screen in a Honeycode app.
- `InvokeScreenAutomation` — `POST /workbooks/{workbookId}/apps/{appId}/screens/{screenId}/automations/{automationId}`: The InvokeScreenAutomation API allows invoking an action defined in a screen in a Honeycode app.
- `ListTableColumns` — `GET /workbooks/{workbookId}/tables/{tableId}/columns`: The ListTableColumns API allows you to retrieve a list of all the columns in a table in a workbook.
- `ListTableRows` — `POST /workbooks/{workbookId}/tables/{tableId}/rows/list`: The ListTableRows API allows you to retrieve a list of all the rows in a table in a workbook.
- `ListTables` — `GET /workbooks/{workbookId}/tables`: The ListTables API allows you to retrieve a list of all the tables in a workbook.
- `ListTagsForResource` — `GET /tags/{resourceArn}`: The ListTagsForResource API allows you to return a resource's tags.
- `TagResource` — `POST /tags/{resourceArn}`: The TagResource API allows you to add tags to an ARN-able resource.
- `QueryTableRows` — `POST /workbooks/{workbookId}/tables/{tableId}/rows/query`: The QueryTableRows API allows you to use a filter formula to query for specific rows in a table.
- `StartTableDataImportJob` — `POST /workbooks/{workbookId}/tables/{tableId}/import`: The StartTableDataImportJob API allows you to start an import job on a table.
- `UntagResource` — `DELETE /tags/{resourceArn}#tagKeys`: The UntagResource API allows you to removes tags from an ARN-able resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-honeycode-2020-03-01-openapi/`.
