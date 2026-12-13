---
name: apisguru-apis-figshare-com-2-0-0-openapi
description: Call the Figshare API API (version 2.0.0, 136 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-figshare.com-2.0.0-openapi. Use when a task mentions Figshare API or operations such as privateaccount, privatearticleslist, privatearticlecreate.
---

# Figshare API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Figshare API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-figshare.com-2.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-figshare.com-2.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.figshare.com/v2`.
4. Authentication: OAuth 2.0 (`OAuth2`).

## Operations (25 of 136 shown)

- `privateaccount` — `GET /account`: Private Account information
- `privatearticleslist` — `GET /account/articles`: Private Articles
- `privatearticlecreate` — `POST /account/articles`: Create new Article
- `accountarticlereport` — `GET /account/articles/export`: Account Article Report
- `accountarticlereportgenerate` — `POST /account/articles/export`: Initiate a new Report
- `privatearticlessearch` — `POST /account/articles/search`: Private Articles search
- `privatearticledetails` — `GET /account/articles/{article_id}`: Article details
- `privatearticleupdate` — `PUT /account/articles/{article_id}`: Update article
- `privatearticledelete` — `DELETE /account/articles/{article_id}`: Delete article
- `privatearticleauthorslist` — `GET /account/articles/{article_id}/authors`: List article authors
- `privatearticleauthorsreplace` — `PUT /account/articles/{article_id}/authors`: Replace article authors
- `privatearticleauthorsadd` — `POST /account/articles/{article_id}/authors`: Add article authors
- `privatearticleauthordelete` — `DELETE /account/articles/{article_id}/authors/{author_id}`: Delete article author
- `privatearticlecategorieslist` — `GET /account/articles/{article_id}/categories`: List article categories
- `privatearticlecategoriesreplace` — `PUT /account/articles/{article_id}/categories`: Replace article categories
- `privatearticlecategoriesadd` — `POST /account/articles/{article_id}/categories`: Add article categories
- `privatearticlecategorydelete` — `DELETE /account/articles/{article_id}/categories/{category_id}`: Delete article category
- `privatearticleconfidentialitydetails` — `GET /account/articles/{article_id}/confidentiality`: Article confidentiality details
- `privatearticleconfidentialityupdate` — `PUT /account/articles/{article_id}/confidentiality`: Update article confidentiality
- `privatearticleconfidentialitydelete` — `DELETE /account/articles/{article_id}/confidentiality`: Delete article confidentiality
- `privatearticleembargodetails` — `GET /account/articles/{article_id}/embargo`: Article Embargo Details
- `privatearticleembargoupdate` — `PUT /account/articles/{article_id}/embargo`: Update Article Embargo
- `privatearticleembargodelete` — `DELETE /account/articles/{article_id}/embargo`: Delete Article Embargo
- `privatearticlefileslist` — `GET /account/articles/{article_id}/files`: List article files
- `privatearticleuploadinitiate` — `POST /account/articles/{article_id}/files`: Initiate Upload

## Verify

Run `bun test` inside `packages/apisguru-apis-figshare.com-2.0.0-openapi/`.
