---
name: apisguru-apis-apptigent-com-2021-1-01-openapi
description: Call the PowerTools Developer API (version 2021.1.01, 88 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apptigent.com-2021.1.01-openapi. Use when a task mentions PowerTools Developer or operations such as AddToCollection, CsvToJson, CalculateAbsolute.
---

# PowerTools Developer

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the PowerTools Developer API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apptigent.com-2021.1.01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apptigent.com-2021.1.01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://connect.apptigent.com/api/utilities`.
4. Authentication: API key (`apiKeyHeader`).

## Operations (25 of 88 shown)

- `AddToCollection` — `POST /AddToCollection`: Collections - Add to collection
- `CsvToJson` — `POST /CSVtoJSON`: Data - CSV to JSON
- `CalculateAbsolute` — `POST /CalculateAbsolute`: Math - Calculate Absolute
- `CalculateAddition` — `POST /CalculateAddition`: Math - Calculate Addition
- `CalculateAverage` — `POST /CalculateAverage`: Math - Calculate average
- `CalculateCosine` — `POST /CalculateCosine`: Math - Calculate Cosine
- `CalculateDivision` — `POST /CalculateDivision`: Math - Calculate Division
- `CalculateLogarithm` — `POST /CalculateLogarithm`: Math - Calculate Logarithm
- `CalculateMedian` — `POST /CalculateMedian`: Math - Calculate median
- `CalculateMinMax` — `POST /CalculateMinMax`: Math - Calculate minimum or maximum
- `CalculateModulo` — `POST /CalculateModulo`: Math - Calculate Modulo
- `CalculateMultiplication` — `POST /CalculateMultiplication`: Math - Calculate Multiplication
- `CalculateNthRoot` — `POST /CalculateNthRoot`: Math - Calculate Nth Root
- `CalculatePower` — `POST /CalculatePower`: Math - Calculate power
- `CalculateSine` — `POST /CalculateSine`: Math - Calculate Sine
- `CalculateSquareRoot` — `POST /CalculateSquareRoot`: Math - Calculate Square Root
- `CalculateSubtraction` — `POST /CalculateSubtraction`: Math - Calculate Subtraction
- `CalculateSum` — `POST /CalculateSum`: Math - Calculate sum
- `CalculateTangent` — `POST /CalculateTangent`: Math - Calculate Tangent
- `CalculateVariance` — `POST /CalculateVariance`: Math - Calculate variance
- `CollectionContainsNumber` — `POST /CollectionContainsNumber`: Collections - Contains number
- `CollectionContainsString` — `POST /CollectionContainsString`: Collections - Contains string
- `CollectionEndsWithString` — `POST /CollectionEndsWithString`: Collections - Ends with string
- `CollectionStartsWithString` — `POST /CollectionStartsWithString`: Collections - Starts with string
- `CollectionToJSON` — `POST /CollectionToJSON`: Collections - Collection to JSON

## Verify

Run `bun test` inside `packages/apisguru-apis-apptigent.com-2021.1.01-openapi/`.
