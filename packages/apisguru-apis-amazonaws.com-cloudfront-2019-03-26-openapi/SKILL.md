---
name: apisguru-apis-amazonaws-com-cloudfront-2019-03-26-openapi
description: Call the Amazon CloudFront API (version 2019-03-26, 45 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-cloudfront-2019-03-26-openapi. Use when a task mentions Amazon CloudFront or operations such as ListCloudFrontOriginAccessIdentities20190326, CreateCloudFrontOriginAccessIdentity20190326, ListDistributions20190326.
---

# Amazon CloudFront

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon CloudFront API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-cloudfront-2019-03-26-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-cloudfront-2019-03-26-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cloudfront.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 45 shown)

- `ListCloudFrontOriginAccessIdentities20190326` — `GET /2019-03-26/origin-access-identity/cloudfront`: Lists origin access identities.
- `CreateCloudFrontOriginAccessIdentity20190326` — `POST /2019-03-26/origin-access-identity/cloudfront`: Creates a new origin access identity.
- `ListDistributions20190326` — `GET /2019-03-26/distribution`: List CloudFront distributions.
- `CreateDistribution20190326` — `POST /2019-03-26/distribution`: Creates a new web distribution.
- `CreateDistributionWithTags20190326` — `POST /2019-03-26/distribution#WithTags`: Create a new distribution with tags.
- `ListFieldLevelEncryptionConfigs20190326` — `GET /2019-03-26/field-level-encryption`: List all field-level encryption configurations that have been created in CloudFront for this…
- `CreateFieldLevelEncryptionConfig20190326` — `POST /2019-03-26/field-level-encryption`: Create a new field-level encryption configuration.
- `ListFieldLevelEncryptionProfiles20190326` — `GET /2019-03-26/field-level-encryption-profile`: Request a list of field-level encryption profiles that have been created in CloudFront for this…
- `CreateFieldLevelEncryptionProfile20190326` — `POST /2019-03-26/field-level-encryption-profile`: Create a field-level encryption profile.
- `ListInvalidations20190326` — `GET /2019-03-26/distribution/{DistributionId}/invalidation`: Lists invalidation batches.
- `CreateInvalidation20190326` — `POST /2019-03-26/distribution/{DistributionId}/invalidation`: Create a new invalidation.
- `ListPublicKeys20190326` — `GET /2019-03-26/public-key`: List all public keys that have been added to CloudFront for this account.
- `CreatePublicKey20190326` — `POST /2019-03-26/public-key`: Add a new public key to CloudFront to use, for example, for field-level encryption.
- `ListStreamingDistributions20190326` — `GET /2019-03-26/streaming-distribution`: List streaming distributions.
- `CreateStreamingDistribution20190326` — `POST /2019-03-26/streaming-distribution`: Creates a new RTMP distribution.
- `CreateStreamingDistributionWithTags20190326` — `POST /2019-03-26/streaming-distribution#WithTags`: Create a new streaming distribution with tags.
- `GetCloudFrontOriginAccessIdentity20190326` — `GET /2019-03-26/origin-access-identity/cloudfront/{Id}`: Get the information about an origin access identity.
- `DeleteCloudFrontOriginAccessIdentity20190326` — `DELETE /2019-03-26/origin-access-identity/cloudfront/{Id}`: Delete an origin access identity.
- `GetDistribution20190326` — `GET /2019-03-26/distribution/{Id}`: Get the information about a distribution.
- `DeleteDistribution20190326` — `DELETE /2019-03-26/distribution/{Id}`: Delete a distribution.
- `GetFieldLevelEncryption20190326` — `GET /2019-03-26/field-level-encryption/{Id}`: Get the field-level encryption configuration information.
- `DeleteFieldLevelEncryptionConfig20190326` — `DELETE /2019-03-26/field-level-encryption/{Id}`: Remove a field-level encryption configuration.
- `GetFieldLevelEncryptionProfile20190326` — `GET /2019-03-26/field-level-encryption-profile/{Id}`: Get the field-level encryption profile information.
- `DeleteFieldLevelEncryptionProfile20190326` — `DELETE /2019-03-26/field-level-encryption-profile/{Id}`: Remove a field-level encryption profile.
- `GetPublicKey20190326` — `GET /2019-03-26/public-key/{Id}`: Get the public key information.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-cloudfront-2019-03-26-openapi/`.
