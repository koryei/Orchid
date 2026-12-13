---
name: apisguru-apis-amazonaws-com-eks-2017-11-01-openapi
description: Call the Amazon Elastic Kubernetes Service API (version 2017-11-01, 35 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-eks-2017-11-01-openapi. Use when a task mentions Amazon Elastic Kubernetes Service or operations such as AssociateEncryptionConfig, AssociateIdentityProviderConfig, ListAddons.
---

# Amazon Elastic Kubernetes Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Elastic Kubernetes Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-eks-2017-11-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-eks-2017-11-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://eks.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 35 shown)

- `AssociateEncryptionConfig` — `POST /clusters/{name}/encryption-config/associate`: Associate encryption configuration to an existing cluster.
- `AssociateIdentityProviderConfig` — `POST /clusters/{name}/identity-provider-configs/associate`: Associate an identity provider configuration to a cluster.
- `ListAddons` — `GET /clusters/{name}/addons`: Lists the available add-ons.
- `CreateAddon` — `POST /clusters/{name}/addons`: Creates an Amazon EKS add-on.
- `ListClusters` — `GET /clusters`: Lists the Amazon EKS clusters in your Amazon Web Services account in the specified Region.
- `CreateCluster` — `POST /clusters`: Creates an Amazon EKS control plane.
- `ListFargateProfiles` — `GET /clusters/{name}/fargate-profiles`: Lists the Fargate profiles associated with the specified cluster in your Amazon Web Services…
- `CreateFargateProfile` — `POST /clusters/{name}/fargate-profiles`: Creates an Fargate profile for your Amazon EKS cluster.
- `ListNodegroups` — `GET /clusters/{name}/node-groups`: Lists the Amazon EKS managed node groups associated with the specified cluster in your Amazon Web…
- `CreateNodegroup` — `POST /clusters/{name}/node-groups`: Creates a managed node group for an Amazon EKS cluster.
- `DescribeAddon` — `GET /clusters/{name}/addons/{addonName}`: Describes an Amazon EKS add-on.
- `DeleteAddon` — `DELETE /clusters/{name}/addons/{addonName}`: Delete an Amazon EKS add-on.
- `DescribeCluster` — `GET /clusters/{name}`: Returns descriptive information about an Amazon EKS cluster.
- `DeleteCluster` — `DELETE /clusters/{name}`: Deletes the Amazon EKS cluster control plane.
- `DescribeFargateProfile` — `GET /clusters/{name}/fargate-profiles/{fargateProfileName}`: Returns descriptive information about an Fargate profile.
- `DeleteFargateProfile` — `DELETE /clusters/{name}/fargate-profiles/{fargateProfileName}`: Deletes an Fargate profile.
- `DescribeNodegroup` — `GET /clusters/{name}/node-groups/{nodegroupName}`: Returns descriptive information about an Amazon EKS node group.
- `DeleteNodegroup` — `DELETE /clusters/{name}/node-groups/{nodegroupName}`: Deletes an Amazon EKS node group for a cluster.
- `DeregisterCluster` — `DELETE /cluster-registrations/{name}`: Deregisters a connected cluster to remove it from the Amazon EKS control plane.
- `DescribeAddonConfiguration` — `GET /addons/configuration-schemas#addonName&addonVersion`: Returns configuration options.
- `DescribeAddonVersions` — `GET /addons/supported-versions`: Describes the versions for an add-on.
- `DescribeIdentityProviderConfig` — `POST /clusters/{name}/identity-provider-configs/describe`: Returns descriptive information about an identity provider configuration.
- `DescribeUpdate` — `GET /clusters/{name}/updates/{updateId}`: Returns descriptive information about an update against your Amazon EKS cluster or associated…
- `DisassociateIdentityProviderConfig` — `POST /clusters/{name}/identity-provider-configs/disassociate`: Disassociates an identity provider configuration from a cluster.
- `ListIdentityProviderConfigs` — `GET /clusters/{name}/identity-provider-configs`: A list of identity provider configurations.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-eks-2017-11-01-openapi/`.
