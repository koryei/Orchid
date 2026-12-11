import type { EndpointRow } from "./types";

/** Listing, tagging, purchasing and update operations. */
export const PART_3: EndpointRow[] = [
  {
    method: "GET",
    path: "/2015-01-01/domain",
    operationId: "ListDomainNames",
    summary: "List all domain names owned by the account.",
  },
  {
    method: "GET",
    path: "/2015-01-01/packages/{PackageID}/domains",
    operationId: "ListDomainsForPackage",
    summary: "List all domains associated with a package.",
  },
  {
    method: "GET",
    path: "/2015-01-01/es/instanceTypes/{ElasticsearchVersion}",
    operationId: "ListElasticsearchInstanceTypes",
    summary: "List supported instance types for an engine version.",
  },
  {
    method: "GET",
    path: "/2015-01-01/es/versions",
    operationId: "ListElasticsearchVersions",
    summary: "List all supported engine versions.",
  },
  {
    method: "GET",
    path: "/2015-01-01/domain/{DomainName}/packages",
    operationId: "ListPackagesForDomain",
    summary: "List all packages associated with a domain.",
  },
  {
    method: "GET",
    path: "/2015-01-01/tags/#arn",
    operationId: "ListTags",
    summary: "Return all tags for the given domain ARN.",
  },
  {
    method: "GET",
    path: "/2015-01-01/es/domain/{DomainName}/listVpcEndpointAccess",
    operationId: "ListVpcEndpointAccess",
    summary: "List principals allowed to access a domain via VPC endpoint.",
  },
  {
    method: "GET",
    path: "/2015-01-01/es/domain/{DomainName}/vpcEndpoints",
    operationId: "ListVpcEndpointsForDomain",
    summary: "List VPC endpoints associated with a domain.",
  },
  {
    method: "POST",
    path: "/2015-01-01/es/purchaseReservedInstanceOffering",
    operationId: "PurchaseReservedElasticsearchInstanceOffering",
    summary: "Purchase reserved Elasticsearch instances.",
  },
  {
    method: "PUT",
    path: "/2015-01-01/es/ccs/inboundConnection/{ConnectionId}/reject",
    operationId: "RejectInboundCrossClusterSearchConnection",
    summary: "Reject an inbound cross-cluster search connection request.",
  },
  {
    method: "POST",
    path: "/2015-01-01/tags-removal",
    operationId: "RemoveTags",
    summary: "Remove the specified tags from a domain.",
  },
  {
    method: "POST",
    path: "/2015-01-01/es/domain/{DomainName}/revokeVpcEndpointAccess",
    operationId: "RevokeVpcEndpointAccess",
    summary: "Revoke VPC endpoint access previously granted to an account.",
  },
  {
    method: "POST",
    path: "/2015-01-01/es/serviceSoftwareUpdate/start",
    operationId: "StartElasticsearchServiceSoftwareUpdate",
    summary: "Schedule a service software update for a domain.",
  },
  {
    method: "POST",
    path: "/2015-01-01/packages/update",
    operationId: "UpdatePackage",
    summary: "Update a package for use with domains.",
  },
  {
    method: "POST",
    path: "/2015-01-01/es/vpcEndpoints/update",
    operationId: "UpdateVpcEndpoint",
    summary: "Modify a service-managed interface VPC endpoint.",
  },
  {
    method: "POST",
    path: "/2015-01-01/es/upgradeDomain",
    operationId: "UpgradeElasticsearchDomain",
    summary: "Upgrade a domain or check upgrade eligibility.",
  },
];
