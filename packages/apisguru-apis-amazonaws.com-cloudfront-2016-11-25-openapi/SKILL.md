---
name: apisguru-apis-amazonaws-com-cloudfront-2016-11-25-openapi
description: Call the Amazon CloudFront API (version 2016-11-25, 27 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-cloudfront-2016-11-25-openapi. Use when a task mentions Amazon CloudFront or operations such as ListCloudFrontOriginAccessIdentities20161125, CreateCloudFrontOriginAccessIdentity20161125, ListDistributions20161125.
---

# Amazon CloudFront

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon CloudFront API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-cloudfront-2016-11-25-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-cloudfront-2016-11-25-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cloudfront.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 27 shown)

- `ListCloudFrontOriginAccessIdentities20161125` — `GET /2016-11-25/origin-access-identity/cloudfront`: Lists origin access identities.
- `CreateCloudFrontOriginAccessIdentity20161125` — `POST /2016-11-25/origin-access-identity/cloudfront`: Creates a new origin access identity.
- `ListDistributions20161125` — `GET /2016-11-25/distribution`: List distributions.
- `CreateDistribution20161125` — `POST /2016-11-25/distribution`: Creates a new web distribution.
- `CreateDistributionWithTags20161125` — `POST /2016-11-25/distribution#WithTags`: Create a new distribution with tags.
- `ListInvalidations20161125` — `GET /2016-11-25/distribution/{DistributionId}/invalidation`: Lists invalidation batches.
- `CreateInvalidation20161125` — `POST /2016-11-25/distribution/{DistributionId}/invalidation`: Create a new invalidation.
- `ListStreamingDistributions20161125` — `GET /2016-11-25/streaming-distribution`: List streaming distributions.
- `CreateStreamingDistribution20161125` — `POST /2016-11-25/streaming-distribution`: Creates a new RMTP distribution.
- `CreateStreamingDistributionWithTags20161125` — `POST /2016-11-25/streaming-distribution#WithTags`: Create a new streaming distribution with tags.
- `GetCloudFrontOriginAccessIdentity20161125` — `GET /2016-11-25/origin-access-identity/cloudfront/{Id}`: Get the information about an origin access identity.
- `DeleteCloudFrontOriginAccessIdentity20161125` — `DELETE /2016-11-25/origin-access-identity/cloudfront/{Id}`: Delete an origin access identity.
- `GetDistribution20161125` — `GET /2016-11-25/distribution/{Id}`: Get the information about a distribution.
- `DeleteDistribution20161125` — `DELETE /2016-11-25/distribution/{Id}`: Delete a distribution.
- `GetStreamingDistribution20161125` — `GET /2016-11-25/streaming-distribution/{Id}`: Gets information about a specified RTMP distribution, including the distribution configuration.
- `DeleteStreamingDistribution20161125` — `DELETE /2016-11-25/streaming-distribution/{Id}`: Delete a streaming distribution.
- `GetCloudFrontOriginAccessIdentityConfig20161125` — `GET /2016-11-25/origin-access-identity/cloudfront/{Id}/config`: Get the configuration information about an origin access identity.
- `UpdateCloudFrontOriginAccessIdentity20161125` — `PUT /2016-11-25/origin-access-identity/cloudfront/{Id}/config`: Update an origin access identity.
- `GetDistributionConfig20161125` — `GET /2016-11-25/distribution/{Id}/config`: Get the configuration information about a distribution.
- `UpdateDistribution20161125` — `PUT /2016-11-25/distribution/{Id}/config`: Update a distribution.
- `GetInvalidation20161125` — `GET /2016-11-25/distribution/{DistributionId}/invalidation/{Id}`: Get the information about an invalidation.
- `GetStreamingDistributionConfig20161125` — `GET /2016-11-25/streaming-distribution/{Id}/config`: Get the configuration information about a streaming distribution.
- `UpdateStreamingDistribution20161125` — `PUT /2016-11-25/streaming-distribution/{Id}/config`: Update a streaming distribution.
- `ListDistributionsByWebACLId20161125` — `GET /2016-11-25/distributionsByWebACLId/{WebACLId}`: List the distributions that are associated with a specified AWS WAF web ACL.
- `ListTagsForResource20161125` — `GET /2016-11-25/tagging#Resource`: List tags for a CloudFront resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-cloudfront-2016-11-25-openapi/`.
