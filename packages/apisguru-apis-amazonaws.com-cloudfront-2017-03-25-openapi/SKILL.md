---
name: apisguru-apis-amazonaws-com-cloudfront-2017-03-25-openapi
description: Call the Amazon CloudFront API (version 2017-03-25, 28 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-cloudfront-2017-03-25-openapi. Use when a task mentions Amazon CloudFront or operations such as ListCloudFrontOriginAccessIdentities20170325, CreateCloudFrontOriginAccessIdentity20170325, ListDistributions20170325.
---

# Amazon CloudFront

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon CloudFront API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-cloudfront-2017-03-25-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-cloudfront-2017-03-25-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cloudfront.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 28 shown)

- `ListCloudFrontOriginAccessIdentities20170325` — `GET /2017-03-25/origin-access-identity/cloudfront`: Lists origin access identities.
- `CreateCloudFrontOriginAccessIdentity20170325` — `POST /2017-03-25/origin-access-identity/cloudfront`: Creates a new origin access identity.
- `ListDistributions20170325` — `GET /2017-03-25/distribution`: List distributions.
- `CreateDistribution20170325` — `POST /2017-03-25/distribution`: Creates a new web distribution.
- `CreateDistributionWithTags20170325` — `POST /2017-03-25/distribution#WithTags`: Create a new distribution with tags.
- `ListInvalidations20170325` — `GET /2017-03-25/distribution/{DistributionId}/invalidation`: Lists invalidation batches.
- `CreateInvalidation20170325` — `POST /2017-03-25/distribution/{DistributionId}/invalidation`: Create a new invalidation.
- `ListStreamingDistributions20170325` — `GET /2017-03-25/streaming-distribution`: List streaming distributions.
- `CreateStreamingDistribution20170325` — `POST /2017-03-25/streaming-distribution`: Creates a new RMTP distribution.
- `CreateStreamingDistributionWithTags20170325` — `POST /2017-03-25/streaming-distribution#WithTags`: Create a new streaming distribution with tags.
- `GetCloudFrontOriginAccessIdentity20170325` — `GET /2017-03-25/origin-access-identity/cloudfront/{Id}`: Get the information about an origin access identity.
- `DeleteCloudFrontOriginAccessIdentity20170325` — `DELETE /2017-03-25/origin-access-identity/cloudfront/{Id}`: Delete an origin access identity.
- `GetDistribution20170325` — `GET /2017-03-25/distribution/{Id}`: Get the information about a distribution.
- `DeleteDistribution20170325` — `DELETE /2017-03-25/distribution/{Id}`: Delete a distribution.
- `DeleteServiceLinkedRole20170325` — `DELETE /2017-03-25/service-linked-role/{RoleName}`
- `GetStreamingDistribution20170325` — `GET /2017-03-25/streaming-distribution/{Id}`: Gets information about a specified RTMP distribution, including the distribution configuration.
- `DeleteStreamingDistribution20170325` — `DELETE /2017-03-25/streaming-distribution/{Id}`: Delete a streaming distribution.
- `GetCloudFrontOriginAccessIdentityConfig20170325` — `GET /2017-03-25/origin-access-identity/cloudfront/{Id}/config`: Get the configuration information about an origin access identity.
- `UpdateCloudFrontOriginAccessIdentity20170325` — `PUT /2017-03-25/origin-access-identity/cloudfront/{Id}/config`: Update an origin access identity.
- `GetDistributionConfig20170325` — `GET /2017-03-25/distribution/{Id}/config`: Get the configuration information about a distribution.
- `UpdateDistribution20170325` — `PUT /2017-03-25/distribution/{Id}/config`: Updates the configuration for a web distribution.
- `GetInvalidation20170325` — `GET /2017-03-25/distribution/{DistributionId}/invalidation/{Id}`: Get the information about an invalidation.
- `GetStreamingDistributionConfig20170325` — `GET /2017-03-25/streaming-distribution/{Id}/config`: Get the configuration information about a streaming distribution.
- `UpdateStreamingDistribution20170325` — `PUT /2017-03-25/streaming-distribution/{Id}/config`: Update a streaming distribution.
- `ListDistributionsByWebACLId20170325` — `GET /2017-03-25/distributionsByWebACLId/{WebACLId}`: List the distributions that are associated with a specified AWS WAF web ACL.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-cloudfront-2017-03-25-openapi/`.
