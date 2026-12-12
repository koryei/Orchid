---
name: apisguru-apis-math-tools-1-5-openapi
description: Call the Numbers API API (version 1.5, 26 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-math.tools-1.5-openapi. Use when a task mentions Numbers API or operations such as GET /numbers/base, GET /numbers/base/binary, GET /numbers/base/hex.
---

# Numbers API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Numbers API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-math.tools-1.5-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-math.tools-1.5-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.math.tools`.
4. Authentication: API key (`X-Mathtools-Api-Secret`).

## Operations (25 of 26 shown)

- `GET /numbers/base`: Convert a given number from one base to another base
- `GET /numbers/base/binary`: Convert a given number to binary
- `GET /numbers/base/hex`: Convert a given number to hexadecimal
- `GET /numbers/base/octal`: Convert a given number to octal
- `GET /numbers/cardinal`: Get the cardinal of the given number
- `GET /numbers/currency`: Spells out the number as a currency
- `GET /numbers/fact`: Get a random fact about a number
- `GET /numbers/is-cube`: Checks whether a given number is a cube number or not.
- `GET /numbers/is-palindrome`: Checks whether a given number is a palindrome number or not.
- `GET /numbers/is-square`: Checks whether a given number is a square number or not.
- `GET /numbers/is-triangle`: Checks whether a given number is a triangle number or not.
- `GET /numbers/nod`: Get the number of the day for current day
- `GET /numbers/numeral/chinese`: Convert base 10 representation of a given number to chinese numeral.
- `GET /numbers/numeral/egyptian`: Convert base 10 representation of a given number to egyptian numeral.
- `GET /numbers/numeral/roman`: Convert base 10 representation of a given number to roman numeral.
- `GET /numbers/ordinal`: Get the ordinal of the given number
- `GET /numbers/pi`: Get digits of pi (Ï€)
- `GET /numbers/prime/factors`: Get the prime factors of a given number.
- `GET /numbers/prime/is-fermat-prime`: Checks whether a given number is a known fermat prime number or not.
- `GET /numbers/prime/is-fibonacci-prime`: Checks whether a given number is a known fibonacci prime number or not.
- `GET /numbers/prime/is-mersenne-prime`: Checks whether a given number is a known mersenne prime number or not.
- `GET /numbers/prime/is-partition-prime`: Checks whether a given number is a known partition prime number or not.
- `GET /numbers/prime/is-pell-prime`: Checks whether a given number is a known pell prime number or not.
- `GET /numbers/prime/is-perfect`: Checks whether a given number is a perfect number or not.
- `GET /numbers/prime/is-prime`: Checks whether a given number is a known prime number or not.

## Verify

Run `bun test` inside `packages/apisguru-apis-math.tools-1.5-openapi/`.
