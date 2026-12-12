---
name: apisguru-apis-googleapis-com-storage-v1-openapi
description: Call the Cloud Storage JSON API API (version v1, 76 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-storage-v1-openapi. Use when a task mentions Cloud Storage JSON API or operations such as storage.buckets.list, storage.buckets.insert, storage.buckets.get.
---

# Cloud Storage JSON API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Storage JSON API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-storage-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-storage-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://storage.googleapis.com/storage/v1`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 76 shown)

- `storage.buckets.list` — `GET /b`: Retrieves a list of buckets for a given project.
- `storage.buckets.insert` — `POST /b`: Creates a new bucket.
- `storage.buckets.get` — `GET /b/{bucket}`: Returns metadata for the specified bucket.
- `storage.buckets.update` — `PUT /b/{bucket}`: Updates a bucket.
- `storage.buckets.delete` — `DELETE /b/{bucket}`: Permanently deletes an empty bucket.
- `storage.buckets.patch` — `PATCH /b/{bucket}`: Patches a bucket.
- `storage.bucketAccessControls.list` — `GET /b/{bucket}/acl`: Retrieves ACL entries on the specified bucket.
- `storage.bucketAccessControls.insert` — `POST /b/{bucket}/acl`: Creates a new ACL entry on the specified bucket.
- `storage.bucketAccessControls.get` — `GET /b/{bucket}/acl/{entity}`: Returns the ACL entry for the specified entity on the specified bucket.
- `storage.bucketAccessControls.update` — `PUT /b/{bucket}/acl/{entity}`: Updates an ACL entry on the specified bucket.
- `storage.bucketAccessControls.delete` — `DELETE /b/{bucket}/acl/{entity}`: Permanently deletes the ACL entry for the specified entity on the specified bucket.
- `storage.bucketAccessControls.patch` — `PATCH /b/{bucket}/acl/{entity}`: Patches an ACL entry on the specified bucket.
- `storage.anywhereCaches.list` — `GET /b/{bucket}/anywhereCaches`: Returns a list of Anywhere Cache instances of the bucket matching the criteria.
- `storage.anywhereCaches.insert` — `POST /b/{bucket}/anywhereCaches`: Creates an Anywhere Cache instance.
- `storage.anywhereCaches.get` — `GET /b/{bucket}/anywhereCaches/{anywhereCacheId}`: Returns the metadata of an Anywhere Cache instance.
- `storage.anywhereCaches.update` — `PATCH /b/{bucket}/anywhereCaches/{anywhereCacheId}`: Updates the config(ttl and admissionPolicy) of an Anywhere Cache instance.
- `storage.anywhereCaches.disable` — `POST /b/{bucket}/anywhereCaches/{anywhereCacheId}/disable`: Disables an Anywhere Cache instance.
- `storage.anywhereCaches.pause` — `POST /b/{bucket}/anywhereCaches/{anywhereCacheId}/pause`: Pauses an Anywhere Cache instance.
- `storage.anywhereCaches.resume` — `POST /b/{bucket}/anywhereCaches/{anywhereCacheId}/resume`: Resumes a paused or disabled Anywhere Cache instance.
- `storage.defaultObjectAccessControls.list` — `GET /b/{bucket}/defaultObjectAcl`: Retrieves default object ACL entries on the specified bucket.
- `storage.defaultObjectAccessControls.insert` — `POST /b/{bucket}/defaultObjectAcl`: Creates a new default object ACL entry on the specified bucket.
- `storage.defaultObjectAccessControls.get` — `GET /b/{bucket}/defaultObjectAcl/{entity}`: Returns the default object ACL entry for the specified entity on the specified bucket.
- `storage.defaultObjectAccessControls.update` — `PUT /b/{bucket}/defaultObjectAcl/{entity}`: Updates a default object ACL entry on the specified bucket.
- `storage.defaultObjectAccessControls.delete` — `DELETE /b/{bucket}/defaultObjectAcl/{entity}`: Permanently deletes the default object ACL entry for the specified entity on the specified bucket.
- `storage.defaultObjectAccessControls.patch` — `PATCH /b/{bucket}/defaultObjectAcl/{entity}`: Patches a default object ACL entry on the specified bucket.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-storage-v1-openapi/`.
