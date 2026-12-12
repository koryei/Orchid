---
name: apisguru-apis-amazonaws-com-clouddirectory-2016-05-10-openapi
description: Call the Amazon CloudDirectory API (version 2016-05-10, 65 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-clouddirectory-2016-05-10-openapi. Use when a task mentions Amazon CloudDirectory or operations such as AddFacetToObject, ApplySchema, AttachObject.
---

# Amazon CloudDirectory

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon CloudDirectory API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-clouddirectory-2016-05-10-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-clouddirectory-2016-05-10-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://clouddirectory.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 65 shown)

- `AddFacetToObject` — `PUT /amazonclouddirectory/2017-01-11/object/facets#x-amz-data-partition`: Adds a new Facet to an object.
- `ApplySchema` — `PUT /amazonclouddirectory/2017-01-11/schema/apply#x-amz-data-partition`: Copies the input published schema, at the specified version, into the Directory with the same name…
- `AttachObject` — `PUT /amazonclouddirectory/2017-01-11/object/attach#x-amz-data-partition`: Attaches an existing object to another object.
- `AttachPolicy` — `PUT /amazonclouddirectory/2017-01-11/policy/attach#x-amz-data-partition`: Attaches a policy object to a regular object.
- `AttachToIndex` — `PUT /amazonclouddirectory/2017-01-11/index/attach#x-amz-data-partition`: Attaches the specified object to the specified index.
- `AttachTypedLink` — `PUT /amazonclouddirectory/2017-01-11/typedlink/attach#x-amz-data-partition`: Attaches a typed link to a specified source and target object.
- `BatchRead` — `POST /amazonclouddirectory/2017-01-11/batchread#x-amz-data-partition`: Performs all the read operations in a batch.
- `BatchWrite` — `PUT /amazonclouddirectory/2017-01-11/batchwrite#x-amz-data-partition`: Performs all the write operations in a batch.
- `CreateDirectory` — `PUT /amazonclouddirectory/2017-01-11/directory/create#x-amz-data-partition`: Creates a Directory by copying the published schema into the directory.
- `CreateFacet` — `PUT /amazonclouddirectory/2017-01-11/facet/create#x-amz-data-partition`: Creates a new Facet in a schema.
- `CreateIndex` — `PUT /amazonclouddirectory/2017-01-11/index#x-amz-data-partition`: Creates an index object.
- `CreateObject` — `PUT /amazonclouddirectory/2017-01-11/object#x-amz-data-partition`: Creates an object in a Directory .
- `CreateSchema` — `PUT /amazonclouddirectory/2017-01-11/schema/create`: Creates a new schema in a development state.
- `CreateTypedLinkFacet` — `PUT /amazonclouddirectory/2017-01-11/typedlink/facet/create#x-amz-data-partition`: Creates a TypedLinkFacet .
- `DeleteDirectory` — `PUT /amazonclouddirectory/2017-01-11/directory#x-amz-data-partition`: Deletes a directory.
- `DeleteFacet` — `PUT /amazonclouddirectory/2017-01-11/facet/delete#x-amz-data-partition`: Deletes a given Facet .
- `DeleteObject` — `PUT /amazonclouddirectory/2017-01-11/object/delete#x-amz-data-partition`: Deletes an object and its associated attributes.
- `DeleteSchema` — `PUT /amazonclouddirectory/2017-01-11/schema#x-amz-data-partition`: Deletes a given schema.
- `DeleteTypedLinkFacet` — `PUT /amazonclouddirectory/2017-01-11/typedlink/facet/delete#x-amz-data-partition`: Deletes a TypedLinkFacet .
- `DetachFromIndex` — `PUT /amazonclouddirectory/2017-01-11/index/detach#x-amz-data-partition`: Detaches the specified object from the specified index.
- `DetachObject` — `PUT /amazonclouddirectory/2017-01-11/object/detach#x-amz-data-partition`: Detaches a given object from the parent object.
- `DetachPolicy` — `PUT /amazonclouddirectory/2017-01-11/policy/detach#x-amz-data-partition`: Detaches a policy from an object.
- `DetachTypedLink` — `PUT /amazonclouddirectory/2017-01-11/typedlink/detach#x-amz-data-partition`: Detaches a typed link from a specified source and target object.
- `DisableDirectory` — `PUT /amazonclouddirectory/2017-01-11/directory/disable#x-amz-data-partition`: Disables the specified directory.
- `EnableDirectory` — `PUT /amazonclouddirectory/2017-01-11/directory/enable#x-amz-data-partition`: Enables the specified directory.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-clouddirectory-2016-05-10-openapi/`.
