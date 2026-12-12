---
name: apisguru-apis-presalytics-io-ooxml-0-1-0-openapi
description: Call the OOXML Automation API (version 0.1.0, 148 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-presalytics.io-ooxml-0.1.0-openapi. Use when a task mentions OOXML Automation or operations such as chartaxesgetid, chartaxisdatatypesget, chartaxisdatatypestypeidgettypeid.
---

# OOXML Automation

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the OOXML Automation API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-presalytics.io-ooxml-0.1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-presalytics.io-ooxml-0.1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.presalytics.io/ooxml-automation`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 148 shown)

- `chartaxesgetid` — `GET /Charts/Axes/{id}`: Axes: Get by Id
- `chartaxisdatatypesget` — `GET /Charts/AxisDataTypes`: AxisDataTypes: List All Possible Types
- `chartaxisdatatypestypeidgettypeid` — `GET /Charts/AxisDataTypes/TypeId/{type_id}`: AxisDataTypes: Get By Type Id
- `chartaxisdatatypesgetid` — `GET /Charts/AxisDataTypes/{id}`: AxisDataTypes: Get by Id
- `chartchartdatagetid` — `GET /Charts/ChartData/{id}`: ChartData: Get by Id
- `chartschartschartupdategetid` — `GET /Charts/ChartUpdate/{id}`: Charts: Get Chart Data
- `chartschartschartupdateputid` — `PUT /Charts/ChartUpdate/{id}`: Charts: Update Chart Data
- `chartschartschildobjectsgetid` — `GET /Charts/ChildObjects/{id}`: Charts: Get Dependent Objects Tree
- `chartcolumncollectionsgetid` — `GET /Charts/ColumnCollections/{id}`: ColumnCollections: Get by Id
- `chartcolumnsgetid` — `GET /Charts/Columns/{id}`: Columns: Get by Id
- `chartdatapointsgetid` — `GET /Charts/DataPoints/{id}`: DataPoints: Get by Id
- `chartschartsdetailsgetid` — `GET /Charts/Details/{id}`: Charts: Get Details
- `chartschartsopenofficexmlgetidupdated` — `GET /Charts/OpenOfficeXml/{id}`: Charts: Get Underlying Xml
- `chartschartsopenofficexmlputid` — `PUT /Charts/OpenOfficeXml/{id}`: Charts: Modify Underlying Xml
- `chartplottypeget` — `GET /Charts/PlotType`: PlotType: List All Possible Types
- `chartplottypetypeidgettypeid` — `GET /Charts/PlotType/TypeId/{type_id}`: PlotType: Get By Type Id
- `chartplottypegetid` — `GET /Charts/PlotType/{id}`: PlotType: Get by Id
- `chartrowcolget` — `GET /Charts/RowCol`: RowCol: List All Possible Types
- `chartrowcoltypeidgettypeid` — `GET /Charts/RowCol/TypeId/{type_id}`: RowCol: Get By Type Id
- `chartrowcolgetid` — `GET /Charts/RowCol/{id}`: RowCol: Get by Id
- `chartrowcollectionsgetid` — `GET /Charts/RowCollections/{id}`: RowCollections: Get by Id
- `chartrownameformattypesget` — `GET /Charts/RowNameFormatTypes`: RowNameFormatTypes: List All Possible Types
- `chartrownameformattypestypeidgettypeid` — `GET /Charts/RowNameFormatTypes/TypeId/{type_id}`: RowNameFormatTypes: Get By Type Id
- `chartrownameformattypesgetid` — `GET /Charts/RowNameFormatTypes/{id}`: RowNameFormatTypes: Get by Id
- `chartrowsgetid` — `GET /Charts/Rows/{id}`: Rows: Get by Id

## Verify

Run `bun test` inside `packages/apisguru-apis-presalytics.io-ooxml-0.1.0-openapi/`.
