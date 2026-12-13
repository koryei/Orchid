---
name: apisguru-apis-amazonaws-com-es-2015-01-01-openapi
description: Call the Amazon Elasticsearch Service API (version 2015-01-01, 50 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-es-2015-01-01-openapi. Use when a task mentions Amazon Elasticsearch Service or operations such as AcceptInboundCrossClusterSearchConnection, AddTags, AssociatePackage.
---

# Amazon Elasticsearch Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Elasticsearch Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-es-2015-01-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-es-2015-01-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://es.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 50 shown)

- `AcceptInboundCrossClusterSearchConnection` — `PUT /2015-01-01/es/ccs/inboundConnection/{ConnectionId}/accept`: Allows the destination domain owner to accept an inbound cross-cluster search connection request.
- `AddTags` — `POST /2015-01-01/tags`: Attaches tags to an existing Elasticsearch domain.
- `AssociatePackage` — `POST /2015-01-01/packages/associate/{PackageID}/{DomainName}`: Associates a package with an Amazon ES domain.
- `AuthorizeVpcEndpointAccess` — `POST /2015-01-01/es/domain/{DomainName}/authorizeVpcEndpointAccess`: Provides access to an Amazon OpenSearch Service domain through the use of an interface VPC endpoint.
- `CancelElasticsearchServiceSoftwareUpdate` — `POST /2015-01-01/es/serviceSoftwareUpdate/cancel`: Cancels a scheduled service software update for an Amazon ES domain.
- `CreateElasticsearchDomain` — `POST /2015-01-01/es/domain`: Creates a new Elasticsearch domain.
- `CreateOutboundCrossClusterSearchConnection` — `POST /2015-01-01/es/ccs/outboundConnection`: Creates a new cross-cluster search connection from a source domain to a destination domain.
- `CreatePackage` — `POST /2015-01-01/packages`: Create a package for use with Amazon ES domains.
- `ListVpcEndpoints` — `GET /2015-01-01/es/vpcEndpoints`: Retrieves all Amazon OpenSearch Service-managed VPC endpoints in the current account and Region.
- `CreateVpcEndpoint` — `POST /2015-01-01/es/vpcEndpoints`: Creates an Amazon OpenSearch Service-managed VPC endpoint.
- `DescribeElasticsearchDomain` — `GET /2015-01-01/es/domain/{DomainName}`: Returns domain configuration information about the specified Elasticsearch domain, including the…
- `DeleteElasticsearchDomain` — `DELETE /2015-01-01/es/domain/{DomainName}`: Permanently deletes the specified Elasticsearch domain and all of its data.
- `DeleteElasticsearchServiceRole` — `DELETE /2015-01-01/es/role`: Deletes the service-linked role that Elasticsearch Service uses to manage and maintain VPC domains.
- `DeleteInboundCrossClusterSearchConnection` — `DELETE /2015-01-01/es/ccs/inboundConnection/{ConnectionId}`: Allows the destination domain owner to delete an existing inbound cross-cluster search connection.
- `DeleteOutboundCrossClusterSearchConnection` — `DELETE /2015-01-01/es/ccs/outboundConnection/{ConnectionId}`: Allows the source domain owner to delete an existing outbound cross-cluster search connection.
- `DeletePackage` — `DELETE /2015-01-01/packages/{PackageID}`: Delete the package.
- `DeleteVpcEndpoint` — `DELETE /2015-01-01/es/vpcEndpoints/{VpcEndpointId}`: Deletes an Amazon OpenSearch Service-managed interface VPC endpoint.
- `DescribeDomainAutoTunes` — `GET /2015-01-01/es/domain/{DomainName}/autoTunes`: Provides scheduled Auto-Tune action details for the Elasticsearch domain, such as Auto-Tune action…
- `DescribeDomainChangeProgress` — `GET /2015-01-01/es/domain/{DomainName}/progress`: Returns information about the current blue/green deployment happening on a domain, including a…
- `DescribeElasticsearchDomainConfig` — `GET /2015-01-01/es/domain/{DomainName}/config`: Provides cluster configuration information about the specified Elasticsearch domain, such as the…
- `UpdateElasticsearchDomainConfig` — `POST /2015-01-01/es/domain/{DomainName}/config`: Modifies the cluster configuration of the specified Elasticsearch domain, setting as setting the…
- `DescribeElasticsearchDomains` — `POST /2015-01-01/es/domain-info`: Returns domain configuration information about the specified Elasticsearch domains, including the…
- `DescribeElasticsearchInstanceTypeLimits` — `GET /2015-01-01/es/instanceTypeLimits/{ElasticsearchVersion}/{InstanceType}`: Describe Elasticsearch Limits for a given InstanceType and ElasticsearchVersion.
- `DescribeInboundCrossClusterSearchConnections` — `POST /2015-01-01/es/ccs/inboundConnection/search`: Lists all the inbound cross-cluster search connections for a destination domain.
- `DescribeOutboundCrossClusterSearchConnections` — `POST /2015-01-01/es/ccs/outboundConnection/search`: Lists all the outbound cross-cluster search connections for a source domain.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-es-2015-01-01-openapi/`.
