---
name: apisguru-apis-cycat-org-0-9-swagger
description: Call the CyCAT.org API API (version 0.9, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-cycat.org-0.9-swagger. Use when a task mentions CyCAT.org API or operations such as getchild, getgenerateuuid, getinfo.
---

# CyCAT.org API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the CyCAT.org API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-cycat.org-0.9-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-cycat.org-0.9-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (14)

- `getchild` — `GET /child/{uuid}`: Get child UUID(s) from a specified project or publisher UUID.
- `getgenerateuuid` — `GET /generate/uuid`: Generate an UUID version 4 RFC4122-compliant.
- `getinfo` — `GET /info`: Get information about the CyCAT backend services including status, overall statistics and version.
- `getlistproject` — `GET /list/project/{start}/{end}`: List projects registered in CyCAT by pagination (start,end).
- `getlistpublisher` — `GET /list/publisher/{start}/{end}`: List publishers registered in CyCAT by pagination (start,end).
- `getlookup` — `GET /lookup/{uuid}`: Lookup UUID registered in CyCAT.
- `getnamespacefinduuid` — `GET /namespace/finduuid/{namespace}/{namespaceid}`: Get all known UUID for a given namespace id.
- `getnamespacegetall` — `GET /namespace/getall`: List all known namespaces.
- `getnamespacegetid` — `GET /namespace/getid/{namespace}`: Get all ID from a given namespace.
- `getparent` — `GET /parent/{uuid}`: Get parent UUID(s) from a specified project or item UUID.
- `postpropose` — `POST /propose`: Propose new resource to CyCAT.
- `getrelationshipsexpanded` — `GET /relationships/expanded/{uuid}`: Get relationship(s) UUID from a specified UUID including the relationships meta information.
- `getrelationships` — `GET /relationships/{uuid}`: Get relationship(s) UUID from a specified UUID.
- `getsearch` — `GET /search/{searchquery}`: Full-text search in CyCAT and return matching UUID.

## Verify

Run `bun test` inside `packages/apisguru-apis-cycat.org-0.9-swagger/`.
