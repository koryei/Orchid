---
name: apisguru-apis-amazonaws-com-redshift-2012-12-01-openapi
description: Call the Amazon Redshift API (version 2012-12-01, 246 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-redshift-2012-12-01-openapi. Use when a task mentions Amazon Redshift or operations such as GETAcceptReservedNodeExchange, POSTAcceptReservedNodeExchange, GETAddPartner.
---

# Amazon Redshift

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Redshift API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-redshift-2012-12-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-redshift-2012-12-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://redshift.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 246 shown)

- `GETAcceptReservedNodeExchange` — `GET /#Action=AcceptReservedNodeExchange`: Exchanges a DC1 Reserved Node for a DC2 Reserved Node with no changes to the configuration (term…
- `POSTAcceptReservedNodeExchange` — `POST /#Action=AcceptReservedNodeExchange`: Exchanges a DC1 Reserved Node for a DC2 Reserved Node with no changes to the configuration (term…
- `GETAddPartner` — `GET /#Action=AddPartner`: Adds a partner integration to a cluster.
- `POSTAddPartner` — `POST /#Action=AddPartner`: Adds a partner integration to a cluster.
- `GETAssociateDataShareConsumer` — `GET /#Action=AssociateDataShareConsumer`: From a datashare consumer account, associates a datashare with the account…
- `POSTAssociateDataShareConsumer` — `POST /#Action=AssociateDataShareConsumer`: From a datashare consumer account, associates a datashare with the account…
- `GETAuthorizeClusterSecurityGroupIngress` — `GET /#Action=AuthorizeClusterSecurityGroupIngress`: Adds an inbound (ingress) rule to an Amazon Redshift security group.
- `POSTAuthorizeClusterSecurityGroupIngress` — `POST /#Action=AuthorizeClusterSecurityGroupIngress`: Adds an inbound (ingress) rule to an Amazon Redshift security group.
- `GETAuthorizeDataShare` — `GET /#Action=AuthorizeDataShare`: From a data producer account, authorizes the sharing of a datashare with one or more consumer…
- `POSTAuthorizeDataShare` — `POST /#Action=AuthorizeDataShare`: From a data producer account, authorizes the sharing of a datashare with one or more consumer…
- `GETAuthorizeEndpointAccess` — `GET /#Action=AuthorizeEndpointAccess`: Grants access to a cluster.
- `POSTAuthorizeEndpointAccess` — `POST /#Action=AuthorizeEndpointAccess`: Grants access to a cluster.
- `GETAuthorizeSnapshotAccess` — `GET /#Action=AuthorizeSnapshotAccess`: Authorizes the specified Amazon Web Services account to restore the specified snapshot.
- `POSTAuthorizeSnapshotAccess` — `POST /#Action=AuthorizeSnapshotAccess`: Authorizes the specified Amazon Web Services account to restore the specified snapshot.
- `GETBatchDeleteClusterSnapshots` — `GET /#Action=BatchDeleteClusterSnapshots`: Deletes a set of cluster snapshots.
- `POSTBatchDeleteClusterSnapshots` — `POST /#Action=BatchDeleteClusterSnapshots`: Deletes a set of cluster snapshots.
- `GETBatchModifyClusterSnapshots` — `GET /#Action=BatchModifyClusterSnapshots`: Modifies the settings for a set of cluster snapshots.
- `POSTBatchModifyClusterSnapshots` — `POST /#Action=BatchModifyClusterSnapshots`: Modifies the settings for a set of cluster snapshots.
- `GETCancelResize` — `GET /#Action=CancelResize`: Cancels a resize operation for a cluster.
- `POSTCancelResize` — `POST /#Action=CancelResize`: Cancels a resize operation for a cluster.
- `GETCopyClusterSnapshot` — `GET /#Action=CopyClusterSnapshot`: Copies the specified automated cluster snapshot to a new manual cluster snapshot.
- `POSTCopyClusterSnapshot` — `POST /#Action=CopyClusterSnapshot`: Copies the specified automated cluster snapshot to a new manual cluster snapshot.
- `GETCreateAuthenticationProfile` — `GET /#Action=CreateAuthenticationProfile`: Creates an authentication profile with the specified parameters.
- `POSTCreateAuthenticationProfile` — `POST /#Action=CreateAuthenticationProfile`: Creates an authentication profile with the specified parameters.
- `GETCreateCluster` — `GET /#Action=CreateCluster`: Creates a new cluster with the specified parameters.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-redshift-2012-12-01-openapi/`.
