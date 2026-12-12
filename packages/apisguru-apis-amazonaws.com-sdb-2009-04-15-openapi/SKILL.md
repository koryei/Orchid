---
name: apisguru-apis-amazonaws-com-sdb-2009-04-15-openapi
description: Call the Amazon SimpleDB API (version 2009-04-15, 20 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-sdb-2009-04-15-openapi. Use when a task mentions Amazon SimpleDB or operations such as GETBatchDeleteAttributes, POSTBatchDeleteAttributes, GETBatchPutAttributes.
---

# Amazon SimpleDB

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon SimpleDB API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-sdb-2009-04-15-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-sdb-2009-04-15-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://sdb.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (20)

- `GETBatchDeleteAttributes` — `GET /#Action=BatchDeleteAttributes`: Performs multiple DeleteAttributes operations in a single call, which reduces round trips and…
- `POSTBatchDeleteAttributes` — `POST /#Action=BatchDeleteAttributes`: Performs multiple DeleteAttributes operations in a single call, which reduces round trips and…
- `GETBatchPutAttributes` — `GET /#Action=BatchPutAttributes`: The BatchPutAttributes operation creates or replaces attributes within one or more items.
- `POSTBatchPutAttributes` — `POST /#Action=BatchPutAttributes`: The BatchPutAttributes operation creates or replaces attributes within one or more items.
- `GETCreateDomain` — `GET /#Action=CreateDomain`: The CreateDomain operation creates a new domain.
- `POSTCreateDomain` — `POST /#Action=CreateDomain`: The CreateDomain operation creates a new domain.
- `GETDeleteAttributes` — `GET /#Action=DeleteAttributes`: Deletes one or more attributes associated with an item.
- `POSTDeleteAttributes` — `POST /#Action=DeleteAttributes`: Deletes one or more attributes associated with an item.
- `GETDeleteDomain` — `GET /#Action=DeleteDomain`: The DeleteDomain operation deletes a domain.
- `POSTDeleteDomain` — `POST /#Action=DeleteDomain`: The DeleteDomain operation deletes a domain.
- `GETDomainMetadata` — `GET /#Action=DomainMetadata`: Returns information about the domain, including when the domain was created, the number of items…
- `POSTDomainMetadata` — `POST /#Action=DomainMetadata`: Returns information about the domain, including when the domain was created, the number of items…
- `GETGetAttributes` — `GET /#Action=GetAttributes`: Returns all of the attributes associated with the specified item.
- `POSTGetAttributes` — `POST /#Action=GetAttributes`: Returns all of the attributes associated with the specified item.
- `GETListDomains` — `GET /#Action=ListDomains`: The ListDomains operation lists all domains associated with the Access Key ID.
- `POSTListDomains` — `POST /#Action=ListDomains`: The ListDomains operation lists all domains associated with the Access Key ID.
- `GETPutAttributes` — `GET /#Action=PutAttributes`: The PutAttributes operation creates or replaces attributes in an item.
- `POSTPutAttributes` — `POST /#Action=PutAttributes`: The PutAttributes operation creates or replaces attributes in an item.
- `GETSelect` — `GET /#Action=Select`: The Select operation returns a set of attributes for ItemNames that match the select expression.
- `POSTSelect` — `POST /#Action=Select`: The Select operation returns a set of attributes for ItemNames that match the select expression.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-sdb-2009-04-15-openapi/`.
