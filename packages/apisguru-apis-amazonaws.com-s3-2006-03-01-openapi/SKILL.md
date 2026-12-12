---
name: apisguru-apis-amazonaws-com-s3-2006-03-01-openapi
description: Call the Amazon Simple Storage Service API (version 2006-03-01, 97 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-s3-2006-03-01-openapi. Use when a task mentions Amazon Simple Storage Service or operations such as ListParts, CompleteMultipartUpload, AbortMultipartUpload.
---

# Amazon Simple Storage Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Simple Storage Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-s3-2006-03-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-s3-2006-03-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://s3{dash-or-dot}{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 97 shown)

- `ListParts` — `GET /{Bucket}/{Key}#uploadId`: Lists the parts that have been uploaded for a specific multipart upload.
- `CompleteMultipartUpload` — `POST /{Bucket}/{Key}#uploadId`: Completes a multipart upload by assembling previously uploaded parts.
- `AbortMultipartUpload` — `DELETE /{Bucket}/{Key}#uploadId`: This action aborts a multipart upload.
- `CopyObject` — `PUT /{Bucket}/{Key}#x-amz-copy-source`: Creates a copy of an object that is already stored in Amazon S3.
- `ListObjects` — `GET /{Bucket}`: Returns some or all (up to 1,000) of the objects in a bucket.
- `CreateBucket` — `PUT /{Bucket}`: Creates a new S3 bucket.
- `DeleteBucket` — `DELETE /{Bucket}`: Deletes the S3 bucket.
- `HeadBucket` — `HEAD /{Bucket}`: This action is useful to determine if a bucket exists and you have permission to access it.
- `CreateMultipartUpload` — `POST /{Bucket}/{Key}#uploads`: This action initiates a multipart upload and returns an upload ID.
- `GetBucketAnalyticsConfiguration` — `GET /{Bucket}#analytics&id`: This implementation of the GET action returns an analytics configuration (identified by the…
- `PutBucketAnalyticsConfiguration` — `PUT /{Bucket}#analytics&id`: Sets an analytics configuration for the bucket (specified by the analytics configuration ID).
- `DeleteBucketAnalyticsConfiguration` — `DELETE /{Bucket}#analytics&id`: Deletes an analytics configuration for the bucket (specified by the analytics configuration ID).
- `GetBucketCors` — `GET /{Bucket}#cors`: Returns the Cross-Origin Resource Sharing (CORS) configuration information set for the bucket.
- `PutBucketCors` — `PUT /{Bucket}#cors`: Sets the cors configuration for your bucket.
- `DeleteBucketCors` — `DELETE /{Bucket}#cors`: Deletes the cors configuration information set for the bucket.
- `GetBucketEncryption` — `GET /{Bucket}#encryption`: Returns the default encryption configuration for an Amazon S3 bucket.
- `PutBucketEncryption` — `PUT /{Bucket}#encryption`: This action uses the encryption subresource to configure default encryption and Amazon S3 Bucket…
- `DeleteBucketEncryption` — `DELETE /{Bucket}#encryption`: This implementation of the DELETE action resets the default encryption for the bucket as…
- `GetBucketIntelligentTieringConfiguration` — `GET /{Bucket}#intelligent-tiering&id`: Gets the S3 Intelligent-Tiering configuration from the specified bucket.
- `PutBucketIntelligentTieringConfiguration` — `PUT /{Bucket}#intelligent-tiering&id`: Puts a S3 Intelligent-Tiering configuration to the specified bucket.
- `DeleteBucketIntelligentTieringConfiguration` — `DELETE /{Bucket}#intelligent-tiering&id`: Deletes the S3 Intelligent-Tiering configuration from the specified bucket.
- `GetBucketInventoryConfiguration` — `GET /{Bucket}#inventory&id`: Returns an inventory configuration (identified by the inventory configuration ID) from the bucket.
- `PutBucketInventoryConfiguration` — `PUT /{Bucket}#inventory&id`: This implementation of the PUT action adds an inventory configuration (identified by the inventory…
- `DeleteBucketInventoryConfiguration` — `DELETE /{Bucket}#inventory&id`: Deletes an inventory configuration (identified by the inventory ID) from the bucket.
- `GetBucketLifecycleConfiguration` — `GET /{Bucket}#lifecycle`: Bucket lifecycle configuration now supports specifying a lifecycle rule using an object key name…

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-s3-2006-03-01-openapi/`.
