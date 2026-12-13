---
name: apisguru-apis-amazonaws-com-managedblockchain-2018-09-24-openapi
description: Call the Amazon Managed Blockchain API (version 2018-09-24, 27 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-managedblockchain-2018-09-24-openapi. Use when a task mentions Amazon Managed Blockchain or operations such as ListAccessors, CreateAccessor, ListMembers.
---

# Amazon Managed Blockchain

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Managed Blockchain API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-managedblockchain-2018-09-24-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-managedblockchain-2018-09-24-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://managedblockchain.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 27 shown)

- `ListAccessors` — `GET /accessors`: Returns a list of the accessors and their properties.
- `CreateAccessor` — `POST /accessors`: Creates a new accessor for use with Managed Blockchain Ethereum nodes.
- `ListMembers` — `GET /networks/{networkId}/members`: Returns a list of the members in a network and properties of their configurations.
- `CreateMember` — `POST /networks/{networkId}/members`: Creates a member within a Managed Blockchain network.
- `ListNetworks` — `GET /networks`: Returns information about the networks in which the current Amazon Web Services account…
- `CreateNetwork` — `POST /networks`: Creates a new blockchain network using Amazon Managed Blockchain.
- `ListNodes` — `GET /networks/{networkId}/nodes`: Returns information about the nodes within a network.
- `CreateNode` — `POST /networks/{networkId}/nodes`: Creates a node on the specified blockchain network.
- `ListProposals` — `GET /networks/{networkId}/proposals`: Returns a list of proposals for the network.
- `CreateProposal` — `POST /networks/{networkId}/proposals`: Creates a proposal for a change to the network that other members of the network can vote on, for…
- `GetAccessor` — `GET /accessors/{AccessorId}`: Returns detailed information about an accessor.
- `DeleteAccessor` — `DELETE /accessors/{AccessorId}`: Deletes an accessor that your Amazon Web Services account owns.
- `GetMember` — `GET /networks/{networkId}/members/{memberId}`: Returns detailed information about a member.
- `DeleteMember` — `DELETE /networks/{networkId}/members/{memberId}`: Deletes a member.
- `UpdateMember` — `PATCH /networks/{networkId}/members/{memberId}`: Updates a member configuration with new parameters.
- `GetNode` — `GET /networks/{networkId}/nodes/{nodeId}`: Returns detailed information about a node.
- `DeleteNode` — `DELETE /networks/{networkId}/nodes/{nodeId}`: Deletes a node that your Amazon Web Services account owns.
- `UpdateNode` — `PATCH /networks/{networkId}/nodes/{nodeId}`: Updates a node configuration with new parameters.
- `GetNetwork` — `GET /networks/{networkId}`: Returns detailed information about a network.
- `GetProposal` — `GET /networks/{networkId}/proposals/{proposalId}`: Returns detailed information about a proposal.
- `ListInvitations` — `GET /invitations`: Returns a list of all invitations for the current Amazon Web Services account.
- `ListProposalVotes` — `GET /networks/{networkId}/proposals/{proposalId}/votes`: Returns the list of votes for a specified proposal, including the value of each vote and the…
- `VoteOnProposal` — `POST /networks/{networkId}/proposals/{proposalId}/votes`: Casts a vote for a specified ProposalId on behalf of a member.
- `ListTagsForResource` — `GET /tags/{resourceArn}`: Returns a list of tags for the specified resource.
- `TagResource` — `POST /tags/{resourceArn}`: Adds or overwrites the specified tags for the specified Amazon Managed Blockchain resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-managedblockchain-2018-09-24-openapi/`.
