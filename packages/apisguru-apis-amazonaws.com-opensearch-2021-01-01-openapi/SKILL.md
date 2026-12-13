---
name: apisguru-apis-amazonaws-com-opensearch-2021-01-01-openapi
description: Call the Amazon OpenSearch Service API (version 2021-01-01, 54 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-opensearch-2021-01-01-openapi. Use when a task mentions Amazon OpenSearch Service or operations such as AcceptInboundConnection, AddTags, AssociatePackage.
---

# Amazon OpenSearch Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon OpenSearch Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-opensearch-2021-01-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-opensearch-2021-01-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://es.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 54 shown)

- `AcceptInboundConnection` — `PUT /2021-01-01/opensearch/cc/inboundConnection/{ConnectionId}/accept`: Allows the destination Amazon OpenSearch Service domain owner to accept an inbound cross-cluster…
- `AddTags` — `POST /2021-01-01/tags`: Attaches tags to an existing Amazon OpenSearch Service domain.
- `AssociatePackage` — `POST /2021-01-01/packages/associate/{PackageID}/{DomainName}`: Associates a package with an Amazon OpenSearch Service domain.
- `AuthorizeVpcEndpointAccess` — `POST /2021-01-01/opensearch/domain/{DomainName}/authorizeVpcEndpointAccess`: Provides access to an Amazon OpenSearch Service domain through the use of an interface VPC endpoint.
- `CancelServiceSoftwareUpdate` — `POST /2021-01-01/opensearch/serviceSoftwareUpdate/cancel`: Cancels a scheduled service software update for an Amazon OpenSearch Service domain.
- `CreateDomain` — `POST /2021-01-01/opensearch/domain`: Creates an Amazon OpenSearch Service domain.
- `CreateOutboundConnection` — `POST /2021-01-01/opensearch/cc/outboundConnection`: Creates a new cross-cluster search connection from a source Amazon OpenSearch Service domain to a…
- `CreatePackage` — `POST /2021-01-01/packages`: Creates a package for use with Amazon OpenSearch Service domains.
- `ListVpcEndpoints` — `GET /2021-01-01/opensearch/vpcEndpoints`: Retrieves all Amazon OpenSearch Service-managed VPC endpoints in the current Amazon Web Services…
- `CreateVpcEndpoint` — `POST /2021-01-01/opensearch/vpcEndpoints`: Creates an Amazon OpenSearch Service-managed VPC endpoint.
- `DescribeDomain` — `GET /2021-01-01/opensearch/domain/{DomainName}`: Describes the domain configuration for the specified Amazon OpenSearch Service domain, including…
- `DeleteDomain` — `DELETE /2021-01-01/opensearch/domain/{DomainName}`: Deletes an Amazon OpenSearch Service domain and all of its data.
- `DeleteInboundConnection` — `DELETE /2021-01-01/opensearch/cc/inboundConnection/{ConnectionId}`: Allows the destination Amazon OpenSearch Service domain owner to delete an existing inbound…
- `DeleteOutboundConnection` — `DELETE /2021-01-01/opensearch/cc/outboundConnection/{ConnectionId}`: Allows the source Amazon OpenSearch Service domain owner to delete an existing outbound…
- `DeletePackage` — `DELETE /2021-01-01/packages/{PackageID}`: Deletes an Amazon OpenSearch Service package.
- `DeleteVpcEndpoint` — `DELETE /2021-01-01/opensearch/vpcEndpoints/{VpcEndpointId}`: Deletes an Amazon OpenSearch Service-managed interface VPC endpoint.
- `DescribeDomainAutoTunes` — `GET /2021-01-01/opensearch/domain/{DomainName}/autoTunes`: Returns the list of optimizations that Auto-Tune has made to an Amazon OpenSearch Service domain.
- `DescribeDomainChangeProgress` — `GET /2021-01-01/opensearch/domain/{DomainName}/progress`: Returns information about the current blue/green deployment happening on an Amazon OpenSearch…
- `DescribeDomainConfig` — `GET /2021-01-01/opensearch/domain/{DomainName}/config`: Returns the configuration of an Amazon OpenSearch Service domain.
- `UpdateDomainConfig` — `POST /2021-01-01/opensearch/domain/{DomainName}/config`: Modifies the cluster configuration of the specified Amazon OpenSearch Service domain.sl
- `DescribeDomainHealth` — `GET /2021-01-01/opensearch/domain/{DomainName}/health`: Returns information about domain and node health, the standby Availability Zone, number of nodes…
- `DescribeDomainNodes` — `GET /2021-01-01/opensearch/domain/{DomainName}/nodes`: Returns information about domain and nodes, including data nodes, master nodes, ultrawarm nodes…
- `DescribeDomains` — `POST /2021-01-01/opensearch/domain-info`: Returns domain configuration information about the specified Amazon OpenSearch Service domains.
- `DescribeDryRunProgress` — `GET /2021-01-01/opensearch/domain/{DomainName}/dryRun`: Describes the progress of a pre-update dry run analysis on an Amazon OpenSearch Service domain.
- `DescribeInboundConnections` — `POST /2021-01-01/opensearch/cc/inboundConnection/search`: Lists all the inbound cross-cluster search connections for a destination (remote) Amazon…

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-opensearch-2021-01-01-openapi/`.
