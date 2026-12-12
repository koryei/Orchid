---
name: apisguru-apis-apptigent-com-2021-1-01-openapi
description: Call the PowerTools Developer API (version 2021.1.01, 88 operations) from TypeScript or through MCP tools using the Orchid package apisguru-apis-apptigent.com-2021.1.01-openapi. Use when a task mentions PowerTools Developer, or needs text, collection, math, date, currency, image, audio or file utilities such as calculating a sum, converting a CSV string to JSON, changing letter case or generating a QR code.
---

# PowerTools Developer

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the PowerTools Developer API and want a typed client or ready-made MCP tools instead of writing HTTP calls by hand. It is a toolbox of small utility endpoints: each call takes a value in and gives a value back.

Use it when the task asks for any of these:

- Math: "calculate the sum of these numbers", "what is the average", "round this value", "raise 5 to the power 4", "standard deviation of this series", "generate a random number between 1 and 100".
- Unit conversion: "convert 10 Celsius to Fahrenheit", "how many feet is 0.5 meters", "convert this angle to radians", "convert 100 USD to EUR".
- Collections (arrays of strings): "add an item to this list", "sort these strings", "filter this list by keyword", "split this list in two", "does this list contain the word cow".
- Data conversions: "turn this CSV into JSON", "turn this JSON array into a CSV or an HTML table", "convert this XML to JSON", "query this JSON with JSONPath".
- Text: "change this text to upper case", "Base64 encode this string", "hash this text with SHA256", "remove leading and trailing spaces", "translate this sentence into German", "validate this email address", "shorten this URL".
- Date and time: "what is the difference between these two dates", "format this date as yyyy-MM-dd", "what time is it in Tokyo".
- Files and media: "convert this image to PNG", "crop, rotate or watermark this image", "turn this text into speech", "transcribe this audio file", "make a QR code for this URL", "save this text as a TXT file".

Skip it when the task needs a real API for a specific service (for example a GitHub client) rather than a general utility.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apptigent.com-2021.1.01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id). Methods are camelCase, for example `calculateSum` or `convertCase`.
2. MCP: the tools live in `packages/apisguru-apis-apptigent.com-2021.1.01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema. Tool names are snake_case, for example `calculate_sum` or `convert_case`.
3. Base URL: `https://connect.apptigent.com/api/utilities`.
4. Authentication: API key (`apiKeyHeader`), sent as the `X-IBM-Client-Id` header. Create a client with `new PowerToolsClient({ clientId: "..." })`.
5. Every operation is `POST`. JSON endpoints send a JSON body; image, audio and file uploads send multipart form data.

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

The full list is in `SDK_ENDPOINTS` in `src/client.ts` and in `MCP_TOOLS` in `src/mcp.ts`.

## What to expect back

- Most endpoints return a JSON envelope, for example `{ result: 6 }` from `calculate_sum`, or `{ data: ["a", "b"] }` from `split_string`.
- Image, speech and QR code endpoints return raw bytes (`Uint8Array`). MCP tool handlers return them as text with `byteLength` and `base64`.
- A failed call throws `ApiError` with the HTTP `status` and parsed `body`. MCP handlers return `isError: true` and a text message instead of throwing.
- `429`, `502`, `503` and `504` responses are retried. Other errors are not.

## Verify

Run `bun test` inside `packages/apisguru-apis-apptigent.com-2021.1.01-openapi/`.
