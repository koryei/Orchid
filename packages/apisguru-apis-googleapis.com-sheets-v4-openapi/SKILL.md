---
name: apisguru-apis-googleapis-com-sheets-v4-openapi
description: Call the Google Sheets API API (version v4, 17 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-sheets-v4-openapi. Use when a task mentions Google Sheets API or operations such as sheets.spreadsheets.create, sheets.spreadsheets.get, sheets.spreadsheets.developerMetadata.get.
---

# Google Sheets API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Sheets API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-sheets-v4-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-sheets-v4-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://sheets.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (17)

- `sheets.spreadsheets.create` — `POST /v4/spreadsheets`: Creates a spreadsheet, returning the newly created spreadsheet.
- `sheets.spreadsheets.get` — `GET /v4/spreadsheets/{spreadsheetId}`: Returns the spreadsheet at the given ID.
- `sheets.spreadsheets.developerMetadata.get` — `GET /v4/spreadsheets/{spreadsheetId}/developerMetadata/{metadataId}`: Returns the developer metadata with the specified ID.
- `sheets.spreadsheets.developerMetadata.search` — `POST /v4/spreadsheets/{spreadsheetId}/developerMetadata:search`: Returns all developer metadata matching the specified DataFilter.
- `sheets.spreadsheets.sheets.copyTo` — `POST /v4/spreadsheets/{spreadsheetId}/sheets/{sheetId}:copyTo`: Copies a single sheet from a spreadsheet to another spreadsheet.
- `sheets.spreadsheets.values.get` — `GET /v4/spreadsheets/{spreadsheetId}/values/{range}`: Returns a range of values from a spreadsheet.
- `sheets.spreadsheets.values.update` — `PUT /v4/spreadsheets/{spreadsheetId}/values/{range}`: Sets values in a range of a spreadsheet.
- `sheets.spreadsheets.values.append` — `POST /v4/spreadsheets/{spreadsheetId}/values/{range}:append`: Appends values to a spreadsheet.
- `sheets.spreadsheets.values.clear` — `POST /v4/spreadsheets/{spreadsheetId}/values/{range}:clear`: Clears values from a spreadsheet.
- `sheets.spreadsheets.values.batchClear` — `POST /v4/spreadsheets/{spreadsheetId}/values:batchClear`: Clears one or more ranges of values from a spreadsheet.
- `sheets.spreadsheets.values.batchClearByDataFilter` — `POST /v4/spreadsheets/{spreadsheetId}/values:batchClearByDataFilter`: Clears one or more ranges of values from a spreadsheet.
- `sheets.spreadsheets.values.batchGet` — `GET /v4/spreadsheets/{spreadsheetId}/values:batchGet`: Returns one or more ranges of values from a spreadsheet.
- `sheets.spreadsheets.values.batchGetByDataFilter` — `POST /v4/spreadsheets/{spreadsheetId}/values:batchGetByDataFilter`: Returns one or more ranges of values that match the specified data filters.
- `sheets.spreadsheets.values.batchUpdate` — `POST /v4/spreadsheets/{spreadsheetId}/values:batchUpdate`: Sets values in one or more ranges of a spreadsheet.
- `sheets.spreadsheets.values.batchUpdateByDataFilter` — `POST /v4/spreadsheets/{spreadsheetId}/values:batchUpdateByDataFilter`: Sets values in one or more ranges of a spreadsheet.
- `sheets.spreadsheets.batchUpdate` — `POST /v4/spreadsheets/{spreadsheetId}:batchUpdate`: Applies one or more updates to the spreadsheet.
- `sheets.spreadsheets.getByDataFilter` — `POST /v4/spreadsheets/{spreadsheetId}:getByDataFilter`: Returns the spreadsheet at the given ID.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-sheets-v4-openapi/`.
