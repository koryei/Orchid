import type { EndpointRow } from "./types";

/** Domain, connection, package and VPC endpoint lifecycle operations. */
export const PART_1: EndpointRow[] = [
  {
    method: "PUT",
    path: "/2015-01-01/es/ccs/inboundConnection/{ConnectionId}/accept",
    operationId: "AcceptInboundCrossClusterSearchConnection",
    summary: "Accept an inbound cross-cluster search connection request.",
  },
  {
    method: "POST",
    path: "/2015-01-01/tags",
    operationId: "AddTags",
    summary: "Attach tags to an existing Elasticsearch domain.",
  },
  {
    method: "POST",
    path: "/2015-01-01/packages/associate/{PackageID}/{DomainName}",
    operationId: "AssociatePackage",
    summary: "Associate a package with a domain.",
  },
  {
    method: "POST",
    path: "/2015-01-01/es/domain/{DomainName}/authorizeVpcEndpointAccess",
    operationId: "AuthorizeVpcEndpointAccess",
    summary: "Authorize an account to access a domain through a VPC endpoint.",
  },
  {
    method: "POST",
    path: "/2015-01-01/es/serviceSoftwareUpdate/cancel",
    operationId: "CancelElasticsearchServiceSoftwareUpdate",
    summary: "Cancel a scheduled service software update.",
  },
  {
    method: "POST",
    path: "/2015-01-01/es/domain",
    operationId: "CreateElasticsearchDomain",
    summary: "Create a new Elasticsearch domain.",
  },
  {
    method: "POST",
    path: "/2015-01-01/es/ccs/outboundConnection",
    operationId: "CreateOutboundCrossClusterSearchConnection",
    summary: "Create an outbound cross-cluster search connection.",
  },
  {
    method: "POST",
    path: "/2015-01-01/packages",
    operationId: "CreatePackage",
    summary: "Create a package for use with domains.",
  },
  {
    method: "POST",
    path: "/2015-01-01/es/vpcEndpoints",
    operationId: "CreateVpcEndpoint",
    summary: "Create a service-managed VPC endpoint.",
  },
  {
    method: "GET",
    path: "/2015-01-01/es/vpcEndpoints",
    operationId: "ListVpcEndpoints",
    summary: "List service-managed VPC endpoints in the account and region.",
  },
  {
    method: "DELETE",
    path: "/2015-01-01/es/domain/{DomainName}",
    operationId: "DeleteElasticsearchDomain",
    summary: "Permanently delete a domain and all of its data.",
  },
  {
    method: "GET",
    path: "/2015-01-01/es/domain/{DomainName}",
    operationId: "DescribeElasticsearchDomain",
    summary: "Describe the configuration of one domain.",
  },
  {
    method: "DELETE",
    path: "/2015-01-01/es/role",
    operationId: "DeleteElasticsearchServiceRole",
    summary: "Delete the service-linked role used for VPC domains.",
  },
  {
    method: "DELETE",
    path: "/2015-01-01/es/ccs/inboundConnection/{ConnectionId}",
    operationId: "DeleteInboundCrossClusterSearchConnection",
    summary: "Delete an existing inbound cross-cluster search connection.",
  },
  {
    method: "DELETE",
    path: "/2015-01-01/es/ccs/outboundConnection/{ConnectionId}",
    operationId: "DeleteOutboundCrossClusterSearchConnection",
    summary: "Delete an existing outbound cross-cluster search connection.",
  },
  {
    method: "DELETE",
    path: "/2015-01-01/packages/{PackageID}",
    operationId: "DeletePackage",
    summary: "Delete a package.",
  },
  {
    method: "DELETE",
    path: "/2015-01-01/es/vpcEndpoints/{VpcEndpointId}",
    operationId: "DeleteVpcEndpoint",
    summary: "Delete a service-managed interface VPC endpoint.",
  },
];
