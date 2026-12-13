---
name: apisguru-apis-googleapis-com-domainsrdap-v1-openapi
description: Call the Domains RDAP API API (version v1, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-domainsrdap-v1-openapi. Use when a task mentions Domains RDAP API or operations such as domainsrdap.autnum.get, domainsrdap.domain.get, domainsrdap.getDomains.
---

# Domains RDAP API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Domains RDAP API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-domainsrdap-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-domainsrdap-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://domainsrdap.googleapis.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (10)

- `domainsrdap.autnum.get` — `GET /v1/autnum/{autnumId}`: The RDAP API recognizes this command from the RDAP specification but does not support it.
- `domainsrdap.domain.get` — `GET /v1/domain/{domainName}`: Look up RDAP information for a domain by name.
- `domainsrdap.getDomains` — `GET /v1/domains`: The RDAP API recognizes this command from the RDAP specification but does not support it.
- `domainsrdap.getEntities` — `GET /v1/entities`: The RDAP API recognizes this command from the RDAP specification but does not support it.
- `domainsrdap.entity.get` — `GET /v1/entity/{entityId}`: The RDAP API recognizes this command from the RDAP specification but does not support it.
- `domainsrdap.getHelp` — `GET /v1/help`: Get help information for the RDAP API, including links to documentation.
- `domainsrdap.getIp` — `GET /v1/ip`: The RDAP API recognizes this command from the RDAP specification but does not support it.
- `domainsrdap.ip.get` — `GET /v1/ip/{ipId}/{ipId1}`: The RDAP API recognizes this command from the RDAP specification but does not support it.
- `domainsrdap.nameserver.get` — `GET /v1/nameserver/{nameserverId}`: The RDAP API recognizes this command from the RDAP specification but does not support it.
- `domainsrdap.getNameservers` — `GET /v1/nameservers`: The RDAP API recognizes this command from the RDAP specification but does not support it.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-domainsrdap-v1-openapi/`.
