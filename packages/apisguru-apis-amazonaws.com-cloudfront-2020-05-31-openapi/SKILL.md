---
name: apisguru-apis-amazonaws-com-cloudfront-2020-05-31-openapi
description: Call the Amazon CloudFront API (version 2020-05-31, 106 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-cloudfront-2020-05-31-openapi. Use when a task mentions Amazon CloudFront or operations such as AssociateAlias20200531, CopyDistribution20200531, ListCachePolicies20200531.
---

# Amazon CloudFront

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon CloudFront API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-cloudfront-2020-05-31-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-cloudfront-2020-05-31-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cloudfront.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 106 shown)

- `AssociateAlias20200531` — `PUT /2020-05-31/distribution/{TargetDistributionId}/associate-alias#Alias`: Associates an alias (also known as a CNAME or an alternate domain name) with a CloudFront…
- `CopyDistribution20200531` — `POST /2020-05-31/distribution/{PrimaryDistributionId}/copy`: Creates a staging distribution using the configuration of the provided primary distribution.
- `ListCachePolicies20200531` — `GET /2020-05-31/cache-policy`: Gets a list of cache policies.
- `CreateCachePolicy20200531` — `POST /2020-05-31/cache-policy`: Creates a cache policy.
- `ListCloudFrontOriginAccessIdentities20200531` — `GET /2020-05-31/origin-access-identity/cloudfront`: Lists origin access identities.
- `CreateCloudFrontOriginAccessIdentity20200531` — `POST /2020-05-31/origin-access-identity/cloudfront`: Creates a new origin access identity.
- `ListContinuousDeploymentPolicies20200531` — `GET /2020-05-31/continuous-deployment-policy`: Gets a list of the continuous deployment policies in your Amazon Web Services account.
- `CreateContinuousDeploymentPolicy20200531` — `POST /2020-05-31/continuous-deployment-policy`: Creates a continuous deployment policy that distributes traffic for a custom domain name to two…
- `ListDistributions20200531` — `GET /2020-05-31/distribution`: List CloudFront distributions.
- `CreateDistribution20200531` — `POST /2020-05-31/distribution`: Creates a CloudFront distribution.
- `CreateDistributionWithTags20200531` — `POST /2020-05-31/distribution#WithTags`: Create a new distribution with tags.
- `ListFieldLevelEncryptionConfigs20200531` — `GET /2020-05-31/field-level-encryption`: List all field-level encryption configurations that have been created in CloudFront for this…
- `CreateFieldLevelEncryptionConfig20200531` — `POST /2020-05-31/field-level-encryption`: Create a new field-level encryption configuration.
- `ListFieldLevelEncryptionProfiles20200531` — `GET /2020-05-31/field-level-encryption-profile`: Request a list of field-level encryption profiles that have been created in CloudFront for this…
- `CreateFieldLevelEncryptionProfile20200531` — `POST /2020-05-31/field-level-encryption-profile`: Create a field-level encryption profile.
- `ListFunctions20200531` — `GET /2020-05-31/function`: Gets a list of all CloudFront functions in your Amazon Web Services account.
- `CreateFunction20200531` — `POST /2020-05-31/function`: Creates a CloudFront function.
- `ListInvalidations20200531` — `GET /2020-05-31/distribution/{DistributionId}/invalidation`: Lists invalidation batches.
- `CreateInvalidation20200531` — `POST /2020-05-31/distribution/{DistributionId}/invalidation`: Create a new invalidation.
- `ListKeyGroups20200531` — `GET /2020-05-31/key-group`: Gets a list of key groups.
- `CreateKeyGroup20200531` — `POST /2020-05-31/key-group`: Creates a key group that you can use with CloudFront signed URLs and signed cookies .
- `GetMonitoringSubscription20200531` — `GET /2020-05-31/distributions/{DistributionId}/monitoring-subscription/`: Gets information about whether additional CloudWatch metrics are enabled for the specified…
- `CreateMonitoringSubscription20200531` — `POST /2020-05-31/distributions/{DistributionId}/monitoring-subscription/`: Enables additional CloudWatch metrics for the specified CloudFront distribution.
- `DeleteMonitoringSubscription20200531` — `DELETE /2020-05-31/distributions/{DistributionId}/monitoring-subscription/`: Disables additional CloudWatch metrics for the specified CloudFront distribution.
- `ListOriginAccessControls20200531` — `GET /2020-05-31/origin-access-control`: Gets the list of CloudFront origin access controls in this Amazon Web Services account.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-cloudfront-2020-05-31-openapi/`.
