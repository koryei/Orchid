---
name: apisguru-apis-amazonaws-com-directconnect-2012-10-25-openapi
description: Call the AWS Direct Connect API (version 2012-10-25, 63 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-directconnect-2012-10-25-openapi. Use when a task mentions AWS Direct Connect or operations such as AcceptDirectConnectGatewayAssociationProposal, AllocateConnectionOnInterconnect, AllocateHostedConnection.
---

# AWS Direct Connect

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Direct Connect API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-directconnect-2012-10-25-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-directconnect-2012-10-25-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://directconnect.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 63 shown)

- `AcceptDirectConnectGatewayAssociationProposal` — `POST /#X-Amz-Target=OvertureService.AcceptDirectConnectGatewayAssociationProposal`: Accepts a proposal request to attach a virtual private gateway or transit gateway to a Direct…
- `AllocateConnectionOnInterconnect` — `POST /#X-Amz-Target=OvertureService.AllocateConnectionOnInterconnect`: Deprecated.
- `AllocateHostedConnection` — `POST /#X-Amz-Target=OvertureService.AllocateHostedConnection`: Creates a hosted connection on the specified interconnect or a link aggregation group (LAG) of…
- `AllocatePrivateVirtualInterface` — `POST /#X-Amz-Target=OvertureService.AllocatePrivateVirtualInterface`: Provisions a private virtual interface to be owned by the specified Amazon Web Services account.
- `AllocatePublicVirtualInterface` — `POST /#X-Amz-Target=OvertureService.AllocatePublicVirtualInterface`: Provisions a public virtual interface to be owned by the specified Amazon Web Services account.
- `AllocateTransitVirtualInterface` — `POST /#X-Amz-Target=OvertureService.AllocateTransitVirtualInterface`: Provisions a transit virtual interface to be owned by the specified Amazon Web Services account.
- `AssociateConnectionWithLag` — `POST /#X-Amz-Target=OvertureService.AssociateConnectionWithLag`: Associates an existing connection with a link aggregation group (LAG).
- `AssociateHostedConnection` — `POST /#X-Amz-Target=OvertureService.AssociateHostedConnection`: Associates a hosted connection and its virtual interfaces with a link aggregation group (LAG) or…
- `AssociateMacSecKey` — `POST /#X-Amz-Target=OvertureService.AssociateMacSecKey`: Associates a MAC Security (MACsec) Connection Key Name (CKN)/ Connectivity Association Key (CAK)…
- `AssociateVirtualInterface` — `POST /#X-Amz-Target=OvertureService.AssociateVirtualInterface`: Associates a virtual interface with a specified link aggregation group (LAG) or connection.
- `ConfirmConnection` — `POST /#X-Amz-Target=OvertureService.ConfirmConnection`: Confirms the creation of the specified hosted connection on an interconnect.
- `ConfirmCustomerAgreement` — `POST /#X-Amz-Target=OvertureService.ConfirmCustomerAgreement`: The confirmation of the terms of agreement when creating the connection/link aggregation group…
- `ConfirmPrivateVirtualInterface` — `POST /#X-Amz-Target=OvertureService.ConfirmPrivateVirtualInterface`: Accepts ownership of a private virtual interface created by another Amazon Web Services account.
- `ConfirmPublicVirtualInterface` — `POST /#X-Amz-Target=OvertureService.ConfirmPublicVirtualInterface`: Accepts ownership of a public virtual interface created by another Amazon Web Services account.
- `ConfirmTransitVirtualInterface` — `POST /#X-Amz-Target=OvertureService.ConfirmTransitVirtualInterface`: Accepts ownership of a transit virtual interface created by another Amazon Web Services account.
- `CreateBGPPeer` — `POST /#X-Amz-Target=OvertureService.CreateBGPPeer`: Creates a BGP peer on the specified virtual interface.
- `CreateConnection` — `POST /#X-Amz-Target=OvertureService.CreateConnection`: Creates a connection between a customer network and a specific Direct Connect location.
- `CreateDirectConnectGateway` — `POST /#X-Amz-Target=OvertureService.CreateDirectConnectGateway`: Creates a Direct Connect gateway, which is an intermediate object that enables you to connect a…
- `CreateDirectConnectGatewayAssociation` — `POST /#X-Amz-Target=OvertureService.CreateDirectConnectGatewayAssociation`: Creates an association between a Direct Connect gateway and a virtual private gateway.
- `CreateDirectConnectGatewayAssociationProposal` — `POST /#X-Amz-Target=OvertureService.CreateDirectConnectGatewayAssociationProposal`: Creates a proposal to associate the specified virtual private gateway or transit gateway with the…
- `CreateInterconnect` — `POST /#X-Amz-Target=OvertureService.CreateInterconnect`: Creates an interconnect between an Direct Connect Partner's network and a specific Direct Connect…
- `CreateLag` — `POST /#X-Amz-Target=OvertureService.CreateLag`: Creates a link aggregation group (LAG) with the specified number of bundled physical dedicated…
- `CreatePrivateVirtualInterface` — `POST /#X-Amz-Target=OvertureService.CreatePrivateVirtualInterface`: Creates a private virtual interface.
- `CreatePublicVirtualInterface` — `POST /#X-Amz-Target=OvertureService.CreatePublicVirtualInterface`: Creates a public virtual interface.
- `CreateTransitVirtualInterface` — `POST /#X-Amz-Target=OvertureService.CreateTransitVirtualInterface`: Creates a transit virtual interface.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-directconnect-2012-10-25-openapi/`.
