---
name: apisguru-apis-amazonaws-com-cloudfront-2018-06-18-openapi
description: Call the Amazon CloudFront API (version 2018-06-18, 45 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-cloudfront-2018-06-18-openapi. Use when a task mentions Amazon CloudFront or operations such as ListCloudFrontOriginAccessIdentities20180618, CreateCloudFrontOriginAccessIdentity20180618, ListDistributions20180618.
---

# Amazon CloudFront

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon CloudFront API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-cloudfront-2018-06-18-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-cloudfront-2018-06-18-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cloudfront.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 45 shown)

- `ListCloudFrontOriginAccessIdentities20180618` — `GET /2018-06-18/origin-access-identity/cloudfront`: Lists origin access identities.
- `CreateCloudFrontOriginAccessIdentity20180618` — `POST /2018-06-18/origin-access-identity/cloudfront`: Creates a new origin access identity.
- `ListDistributions20180618` — `GET /2018-06-18/distribution`: List distributions.
- `CreateDistribution20180618` — `POST /2018-06-18/distribution`: Creates a new web distribution.
- `CreateDistributionWithTags20180618` — `POST /2018-06-18/distribution#WithTags`: Create a new distribution with tags.
- `ListFieldLevelEncryptionConfigs20180618` — `GET /2018-06-18/field-level-encryption`: List all field-level encryption configurations that have been created in CloudFront for this…
- `CreateFieldLevelEncryptionConfig20180618` — `POST /2018-06-18/field-level-encryption`: Create a new field-level encryption configuration.
- `ListFieldLevelEncryptionProfiles20180618` — `GET /2018-06-18/field-level-encryption-profile`: Request a list of field-level encryption profiles that have been created in CloudFront for this…
- `CreateFieldLevelEncryptionProfile20180618` — `POST /2018-06-18/field-level-encryption-profile`: Create a field-level encryption profile.
- `ListInvalidations20180618` — `GET /2018-06-18/distribution/{DistributionId}/invalidation`: Lists invalidation batches.
- `CreateInvalidation20180618` — `POST /2018-06-18/distribution/{DistributionId}/invalidation`: Create a new invalidation.
- `ListPublicKeys20180618` — `GET /2018-06-18/public-key`: List all public keys that have been added to CloudFront for this account.
- `CreatePublicKey20180618` — `POST /2018-06-18/public-key`: Add a new public key to CloudFront to use, for example, for field-level encryption.
- `ListStreamingDistributions20180618` — `GET /2018-06-18/streaming-distribution`: List streaming distributions.
- `CreateStreamingDistribution20180618` — `POST /2018-06-18/streaming-distribution`: Creates a new RMTP distribution.
- `CreateStreamingDistributionWithTags20180618` — `POST /2018-06-18/streaming-distribution#WithTags`: Create a new streaming distribution with tags.
- `GetCloudFrontOriginAccessIdentity20180618` — `GET /2018-06-18/origin-access-identity/cloudfront/{Id}`: Get the information about an origin access identity.
- `DeleteCloudFrontOriginAccessIdentity20180618` — `DELETE /2018-06-18/origin-access-identity/cloudfront/{Id}`: Delete an origin access identity.
- `GetDistribution20180618` — `GET /2018-06-18/distribution/{Id}`: Get the information about a distribution.
- `DeleteDistribution20180618` — `DELETE /2018-06-18/distribution/{Id}`: Delete a distribution.
- `GetFieldLevelEncryption20180618` — `GET /2018-06-18/field-level-encryption/{Id}`: Get the field-level encryption configuration information.
- `DeleteFieldLevelEncryptionConfig20180618` — `DELETE /2018-06-18/field-level-encryption/{Id}`: Remove a field-level encryption configuration.
- `GetFieldLevelEncryptionProfile20180618` — `GET /2018-06-18/field-level-encryption-profile/{Id}`: Get the field-level encryption profile information.
- `DeleteFieldLevelEncryptionProfile20180618` — `DELETE /2018-06-18/field-level-encryption-profile/{Id}`: Remove a field-level encryption profile.
- `GetPublicKey20180618` — `GET /2018-06-18/public-key/{Id}`: Get the public key information.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-cloudfront-2018-06-18-openapi/`.
