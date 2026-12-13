---
name: apisguru-apis-icons8-com-1-0-0-openapi
description: Call the Use a New Version(https://icons8.github.io/icons8-docs/) Instead API (version 1.0.0, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-icons8.com-1.0.0-openapi. Use when a task mentions Use a New Version(https://icons8.github.io/icons8-docs/) Instead or operations such as Categories, By Category, Latest.
---

# Use a New Version(https://icons8.github.io/icons8-docs/) Instead

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Use a New Version(https://icons8.github.io/icons8-docs/) Instead API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-icons8.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-icons8.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.icons8.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (8)

- `Categories` — `GET /api/iconsets/v3/categories?platform={platform}&language={language}`: Categories
- `By Category` — `GET /api/iconsets/v3/category?category={category}&subcategory={subcategory}&amount={amount}&offset={offset}&platform={platform}&language={language}`: By Category
- `Latest` — `GET /api/iconsets/v3/latest?term={term}&amount={amount}&offset={offset}&platform={platform}&language={language}`: Latest
- `By Keyword v3` — `GET /api/iconsets/v3/search?term={term}&amount={amount}&offset={offset}&platform={platform}&language={language}&exact_amount={exact_amount}`: By Keyword v3
- `Totals` — `GET /api/iconsets/v3/total?since={since}`: Totals
- `By Keyword v4` — `GET /api/iconsets/v4/search?term={term}&amount={amount}&offset={offset}&platform={platform}&language={language}&exact_amount={exact_amount}`: By Keyword v4
- `From a Collection` — `POST /api/task/web-font/collection`: From a Collection
- `From Separate Icons` — `POST /api/task/web-font/icons`: From Separate Icons

## Verify

Run `bun test` inside `packages/apisguru-apis-icons8.com-1.0.0-openapi/`.
