---
name: apisguru-apis-amazonaws-com-license-manager-user-subscript-00d6d
description: Call the AWS License Manager User Subscriptions API (version 2018-05-10, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-license-manager-user-subscriptions-2018-05-10-openapi. Use when a task mentions AWS License Manager User Subscriptions or operations such as AssociateUser, DeregisterIdentityProvider, DisassociateUser.
---

# AWS License Manager User Subscriptions

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS License Manager User Subscriptions API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-license-manager-user-subscriptions-2018-05-10-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-license-manager-user-subscriptions-2018-05-10-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://license-manager-user-subscriptions.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (11)

- `AssociateUser` — `POST /user/AssociateUser`: Associates the user to an EC2 instance to utilize user-based subscriptions.
- `DeregisterIdentityProvider` — `POST /identity-provider/DeregisterIdentityProvider`: Deregisters the identity provider from providing user-based subscriptions.
- `DisassociateUser` — `POST /user/DisassociateUser`: Disassociates the user from an EC2 instance providing user-based subscriptions.
- `ListIdentityProviders` — `POST /identity-provider/ListIdentityProviders`: Lists the identity providers for user-based subscriptions.
- `ListInstances` — `POST /instance/ListInstances`: Lists the EC2 instances providing user-based subscriptions.
- `ListProductSubscriptions` — `POST /user/ListProductSubscriptions`: Lists the user-based subscription products available from an identity provider.
- `ListUserAssociations` — `POST /user/ListUserAssociations`: Lists user associations for an identity provider.
- `RegisterIdentityProvider` — `POST /identity-provider/RegisterIdentityProvider`: Registers an identity provider for user-based subscriptions.
- `StartProductSubscription` — `POST /user/StartProductSubscription`: Starts a product subscription for a user with the specified identity provider.
- `StopProductSubscription` — `POST /user/StopProductSubscription`: Stops a product subscription for a user with the specified identity provider.
- `UpdateIdentityProviderSettings` — `POST /identity-provider/UpdateIdentityProviderSettings`: Updates additional product configuration settings for the registered identity provider.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-license-manager-user-subscriptions-2018-05-10-openapi/`.
