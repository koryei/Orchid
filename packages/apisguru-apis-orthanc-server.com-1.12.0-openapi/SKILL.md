---
name: apisguru-apis-orthanc-server-com-1-12-0-openapi
description: Call the Orthanc API API (version 1.12.0, 291 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-orthanc-server.com-1.12.0-openapi. Use when a task mentions Orthanc API or operations such as GET /changes, DELETE /changes, GET /exports.
---

# Orthanc API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Orthanc API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-orthanc-server.com-1.12.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-orthanc-server.com-1.12.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://demo.orthanc-server.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 291 shown)

- `GET /changes`: List changes
- `DELETE /changes`: Clear changes
- `GET /exports`: List exports
- `DELETE /exports`: Clear exports
- `GET /instances`: List the available instances
- `POST /instances`: Upload DICOM instances
- `GET /instances/{id}`: Get information about some instance
- `DELETE /instances/{id}`: Delete some instance
- `POST /instances/{id}/anonymize`: Anonymize instance
- `GET /instances/{id}/attachments`: List attachments
- `GET /instances/{id}/attachments/{name}`: List operations on attachments
- `PUT /instances/{id}/attachments/{name}`: Set attachment
- `DELETE /instances/{id}/attachments/{name}`: Delete attachment
- `POST /instances/{id}/attachments/{name}/compress`: Compress attachment
- `GET /instances/{id}/attachments/{name}/compressed-data`: Get attachment (no decompression)
- `GET /instances/{id}/attachments/{name}/compressed-md5`: Get MD5 of attachment on disk
- `GET /instances/{id}/attachments/{name}/compressed-size`: Get size of attachment on disk
- `GET /instances/{id}/attachments/{name}/data`: Get attachment
- `GET /instances/{id}/attachments/{name}/info`: Get info about the attachment
- `GET /instances/{id}/attachments/{name}/is-compressed`: Is attachment compressed?
- `GET /instances/{id}/attachments/{name}/md5`: Get MD5 of attachment
- `GET /instances/{id}/attachments/{name}/size`: Get size of attachment
- `POST /instances/{id}/attachments/{name}/uncompress`: Uncompress attachment
- `POST /instances/{id}/attachments/{name}/verify-md5`: Verify attachment
- `GET /instances/{id}/content`: Get raw tag

## Verify

Run `bun test` inside `packages/apisguru-apis-orthanc-server.com-1.12.0-openapi/`.
