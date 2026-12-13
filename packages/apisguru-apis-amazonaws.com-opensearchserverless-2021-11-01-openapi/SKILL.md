---
name: apisguru-apis-amazonaws-com-opensearchserverless-2021-11-0-44825
description: Call the OpenSearch Service Serverless API (version 2021-11-01, 31 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-opensearchserverless-2021-11-01-openapi. Use when a task mentions OpenSearch Service Serverless or operations such as BatchGetCollection, BatchGetVpcEndpoint, CreateAccessPolicy.
---

# OpenSearch Service Serverless

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the OpenSearch Service Serverless API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-opensearchserverless-2021-11-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-opensearchserverless-2021-11-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://aoss.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 31 shown)

- `BatchGetCollection` — `POST /#X-Amz-Target=OpenSearchServerless.BatchGetCollection`: Returns attributes for one or more collections, including the collection endpoint and the…
- `BatchGetVpcEndpoint` — `POST /#X-Amz-Target=OpenSearchServerless.BatchGetVpcEndpoint`: Returns attributes for one or more VPC endpoints associated with the current account.
- `CreateAccessPolicy` — `POST /#X-Amz-Target=OpenSearchServerless.CreateAccessPolicy`: Creates a data access policy for OpenSearch Serverless.
- `CreateCollection` — `POST /#X-Amz-Target=OpenSearchServerless.CreateCollection`: Creates a new OpenSearch Serverless collection.
- `CreateSecurityConfig` — `POST /#X-Amz-Target=OpenSearchServerless.CreateSecurityConfig`: Specifies a security configuration for OpenSearch Serverless.
- `CreateSecurityPolicy` — `POST /#X-Amz-Target=OpenSearchServerless.CreateSecurityPolicy`: Creates a security policy to be used by one or more OpenSearch Serverless collections.
- `CreateVpcEndpoint` — `POST /#X-Amz-Target=OpenSearchServerless.CreateVpcEndpoint`: Creates an OpenSearch Serverless-managed interface VPC endpoint.
- `DeleteAccessPolicy` — `POST /#X-Amz-Target=OpenSearchServerless.DeleteAccessPolicy`: Deletes an OpenSearch Serverless access policy.
- `DeleteCollection` — `POST /#X-Amz-Target=OpenSearchServerless.DeleteCollection`: Deletes an OpenSearch Serverless collection.
- `DeleteSecurityConfig` — `POST /#X-Amz-Target=OpenSearchServerless.DeleteSecurityConfig`: Deletes a security configuration for OpenSearch Serverless.
- `DeleteSecurityPolicy` — `POST /#X-Amz-Target=OpenSearchServerless.DeleteSecurityPolicy`: Deletes an OpenSearch Serverless security policy.
- `DeleteVpcEndpoint` — `POST /#X-Amz-Target=OpenSearchServerless.DeleteVpcEndpoint`: Deletes an OpenSearch Serverless-managed interface endpoint.
- `GetAccessPolicy` — `POST /#X-Amz-Target=OpenSearchServerless.GetAccessPolicy`: Returns an OpenSearch Serverless access policy.
- `GetAccountSettings` — `POST /#X-Amz-Target=OpenSearchServerless.GetAccountSettings`: Returns account-level settings related to OpenSearch Serverless.
- `GetPoliciesStats` — `POST /#X-Amz-Target=OpenSearchServerless.GetPoliciesStats`: Returns statistical information about your OpenSearch Serverless access policies, security…
- `GetSecurityConfig` — `POST /#X-Amz-Target=OpenSearchServerless.GetSecurityConfig`: Returns information about an OpenSearch Serverless security configuration.
- `GetSecurityPolicy` — `POST /#X-Amz-Target=OpenSearchServerless.GetSecurityPolicy`: Returns information about a configured OpenSearch Serverless security policy.
- `ListAccessPolicies` — `POST /#X-Amz-Target=OpenSearchServerless.ListAccessPolicies`: Returns information about a list of OpenSearch Serverless access policies.
- `ListCollections` — `POST /#X-Amz-Target=OpenSearchServerless.ListCollections`: Lists all OpenSearch Serverless collections.
- `ListSecurityConfigs` — `POST /#X-Amz-Target=OpenSearchServerless.ListSecurityConfigs`: Returns information about configured OpenSearch Serverless security configurations.
- `ListSecurityPolicies` — `POST /#X-Amz-Target=OpenSearchServerless.ListSecurityPolicies`: Returns information about configured OpenSearch Serverless security policies.
- `ListTagsForResource` — `POST /#X-Amz-Target=OpenSearchServerless.ListTagsForResource`: Returns the tags for an OpenSearch Serverless resource.
- `ListVpcEndpoints` — `POST /#X-Amz-Target=OpenSearchServerless.ListVpcEndpoints`: Returns the OpenSearch Serverless-managed interface VPC endpoints associated with the current…
- `TagResource` — `POST /#X-Amz-Target=OpenSearchServerless.TagResource`: Associates tags with an OpenSearch Serverless resource.
- `UntagResource` — `POST /#X-Amz-Target=OpenSearchServerless.UntagResource`: Removes a tag or set of tags from an OpenSearch Serverless resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-opensearchserverless-2021-11-01-openapi/`.
