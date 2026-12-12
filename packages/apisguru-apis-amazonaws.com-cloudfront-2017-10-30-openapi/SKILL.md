---
name: apisguru-apis-amazonaws-com-cloudfront-2017-10-30-openapi
description: Call the Amazon CloudFront API (version 2017-10-30, 45 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-cloudfront-2017-10-30-openapi. Use when a task mentions Amazon CloudFront or operations such as ListCloudFrontOriginAccessIdentities20171030, CreateCloudFrontOriginAccessIdentity20171030, ListDistributions20171030.
---

# Amazon CloudFront

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon CloudFront API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-cloudfront-2017-10-30-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-cloudfront-2017-10-30-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cloudfront.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 45 shown)

- `ListCloudFrontOriginAccessIdentities20171030` — `GET /2017-10-30/origin-access-identity/cloudfront`: Lists origin access identities.
- `CreateCloudFrontOriginAccessIdentity20171030` — `POST /2017-10-30/origin-access-identity/cloudfront`: Creates a new origin access identity.
- `ListDistributions20171030` — `GET /2017-10-30/distribution`: List distributions.
- `CreateDistribution20171030` — `POST /2017-10-30/distribution`: Creates a new web distribution.
- `CreateDistributionWithTags20171030` — `POST /2017-10-30/distribution#WithTags`: Create a new distribution with tags.
- `ListFieldLevelEncryptionConfigs20171030` — `GET /2017-10-30/field-level-encryption`: List all field-level encryption configurations that have been created in CloudFront for this…
- `CreateFieldLevelEncryptionConfig20171030` — `POST /2017-10-30/field-level-encryption`: Create a new field-level encryption configuration.
- `ListFieldLevelEncryptionProfiles20171030` — `GET /2017-10-30/field-level-encryption-profile`: Request a list of field-level encryption profiles that have been created in CloudFront for this…
- `CreateFieldLevelEncryptionProfile20171030` — `POST /2017-10-30/field-level-encryption-profile`: Create a field-level encryption profile.
- `ListInvalidations20171030` — `GET /2017-10-30/distribution/{DistributionId}/invalidation`: Lists invalidation batches.
- `CreateInvalidation20171030` — `POST /2017-10-30/distribution/{DistributionId}/invalidation`: Create a new invalidation.
- `ListPublicKeys20171030` — `GET /2017-10-30/public-key`: List all public keys that have been added to CloudFront for this account.
- `CreatePublicKey20171030` — `POST /2017-10-30/public-key`: Add a new public key to CloudFront to use, for example, for field-level encryption.
- `ListStreamingDistributions20171030` — `GET /2017-10-30/streaming-distribution`: List streaming distributions.
- `CreateStreamingDistribution20171030` — `POST /2017-10-30/streaming-distribution`: Creates a new RMTP distribution.
- `CreateStreamingDistributionWithTags20171030` — `POST /2017-10-30/streaming-distribution#WithTags`: Create a new streaming distribution with tags.
- `GetCloudFrontOriginAccessIdentity20171030` — `GET /2017-10-30/origin-access-identity/cloudfront/{Id}`: Get the information about an origin access identity.
- `DeleteCloudFrontOriginAccessIdentity20171030` — `DELETE /2017-10-30/origin-access-identity/cloudfront/{Id}`: Delete an origin access identity.
- `GetDistribution20171030` — `GET /2017-10-30/distribution/{Id}`: Get the information about a distribution.
- `DeleteDistribution20171030` — `DELETE /2017-10-30/distribution/{Id}`: Delete a distribution.
- `GetFieldLevelEncryption20171030` — `GET /2017-10-30/field-level-encryption/{Id}`: Get the field-level encryption configuration information.
- `DeleteFieldLevelEncryptionConfig20171030` — `DELETE /2017-10-30/field-level-encryption/{Id}`: Remove a field-level encryption configuration.
- `GetFieldLevelEncryptionProfile20171030` — `GET /2017-10-30/field-level-encryption-profile/{Id}`: Get the field-level encryption profile information.
- `DeleteFieldLevelEncryptionProfile20171030` — `DELETE /2017-10-30/field-level-encryption-profile/{Id}`: Remove a field-level encryption profile.
- `GetPublicKey20171030` — `GET /2017-10-30/public-key/{Id}`: Get the public key information.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-cloudfront-2017-10-30-openapi/`.
