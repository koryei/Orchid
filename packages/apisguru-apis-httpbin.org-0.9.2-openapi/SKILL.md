---
name: apisguru-apis-httpbin-org-0-9-2-openapi
description: Call the httpbin.org API (version 0.9.2, 78 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-httpbin.org-0.9.2-openapi. Use when a task mentions httpbin.org or operations such as GET /absolute-redirect/{n}, GET /anything, PUT /anything.
---

# httpbin.org

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the httpbin.org API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-httpbin.org-0.9.2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-httpbin.org-0.9.2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://httpbin.org`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 78 shown)

- `GET /absolute-redirect/{n}`: Absolutely 302 Redirects n times.
- `GET /anything`: Returns anything passed in request data.
- `PUT /anything`: Returns anything passed in request data.
- `POST /anything`: Returns anything passed in request data.
- `DELETE /anything`: Returns anything passed in request data.
- `PATCH /anything`: Returns anything passed in request data.
- `TRACE /anything`: Returns anything passed in request data.
- `GET /anything/{anything}`: Returns anything passed in request data.
- `PUT /anything/{anything}`: Returns anything passed in request data.
- `POST /anything/{anything}`: Returns anything passed in request data.
- `DELETE /anything/{anything}`: Returns anything passed in request data.
- `PATCH /anything/{anything}`: Returns anything passed in request data.
- `TRACE /anything/{anything}`: Returns anything passed in request data.
- `GET /base64/{value}`: Decodes base64url-encoded string.
- `GET /basic-auth/{user}/{passwd}`: Prompts the user for authorization using HTTP Basic Auth.
- `GET /bearer`: Prompts the user for authorization using bearer authentication.
- `GET /brotli`: Returns Brotli-encoded data.
- `GET /bytes/{n}`: Returns n random bytes generated with given seed
- `GET /cache`: Returns a 304 if an If-Modified-Since header or If-None-Match is present. Returns the same as a…
- `GET /cache/{value}`: Sets a Cache-Control header for n seconds.
- `GET /cookies`: Returns cookie data.
- `GET /cookies/delete`: Deletes cookie(s) as provided by the query string and redirects to cookie list.
- `GET /cookies/set`: Sets cookie(s) as provided by the query string and redirects to cookie list.
- `GET /cookies/set/{name}/{value}`: Sets a cookie and redirects to cookie list.
- `GET /deflate`: Returns Deflate-encoded data.

## Verify

Run `bun test` inside `packages/apisguru-apis-httpbin.org-0.9.2-openapi/`.
