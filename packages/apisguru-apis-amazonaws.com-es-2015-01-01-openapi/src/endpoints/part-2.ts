import type { EndpointRow } from "./types";

/** Domain configuration, progress, pricing and package description operations. */
export const PART_2: EndpointRow[] = [
  {
    method: "GET",
    path: "/2015-01-01/es/domain/{DomainName}/autoTunes",
    operationId: "DescribeDomainAutoTunes",
    summary: "Describe scheduled Auto-Tune actions for a domain.",
  },
  {
    method: "GET",
    path: "/2015-01-01/es/domain/{DomainName}/progress",
    operationId: "DescribeDomainChangeProgress",
    summary: "Describe the blue/green deployment progress of a domain.",
  },
  {
    method: "GET",
    path: "/2015-01-01/es/domain/{DomainName}/config",
    operationId: "DescribeElasticsearchDomainConfig",
    summary: "Describe cluster configuration information of a domain.",
  },
  {
    method: "POST",
    path: "/2015-01-01/es/domain/{DomainName}/config",
    operationId: "UpdateElasticsearchDomainConfig",
    summary: "Modify the cluster configuration of a domain.",
  },
  {
    method: "POST",
    path: "/2015-01-01/es/domain-info",
    operationId: "DescribeElasticsearchDomains",
    summary: "Describe configuration information for several domains.",
  },
  {
    method: "GET",
    path: "/2015-01-01/es/instanceTypeLimits/{ElasticsearchVersion}/{InstanceType}",
    operationId: "DescribeElasticsearchInstanceTypeLimits",
    summary: "Describe limits for an instance type and engine version.",
  },
  {
    method: "POST",
    path: "/2015-01-01/es/ccs/inboundConnection/search",
    operationId: "DescribeInboundCrossClusterSearchConnections",
    summary: "List inbound cross-cluster search connections.",
  },
  {
    method: "POST",
    path: "/2015-01-01/es/ccs/outboundConnection/search",
    operationId: "DescribeOutboundCrossClusterSearchConnections",
    summary: "List outbound cross-cluster search connections.",
  },
  {
    method: "POST",
    path: "/2015-01-01/packages/describe",
    operationId: "DescribePackages",
    summary: "Describe all packages available to the service.",
  },
  {
    method: "GET",
    path: "/2015-01-01/es/reservedInstanceOfferings",
    operationId: "DescribeReservedElasticsearchInstanceOfferings",
    summary: "List available reserved instance offerings.",
  },
  {
    method: "GET",
    path: "/2015-01-01/es/reservedInstances",
    operationId: "DescribeReservedElasticsearchInstances",
    summary: "List reserved instances for this account.",
  },
  {
    method: "POST",
    path: "/2015-01-01/es/vpcEndpoints/describe",
    operationId: "DescribeVpcEndpoints",
    summary: "Describe one or more service-managed VPC endpoints.",
  },
  {
    method: "POST",
    path: "/2015-01-01/packages/dissociate/{PackageID}/{DomainName}",
    operationId: "DissociatePackage",
    summary: "Dissociate a package from a domain.",
  },
  {
    method: "GET",
    path: "/2015-01-01/es/compatibleVersions",
    operationId: "GetCompatibleElasticsearchVersions",
    summary: "List upgrade compatible engine versions.",
  },
  {
    method: "GET",
    path: "/2015-01-01/packages/{PackageID}/history",
    operationId: "GetPackageVersionHistory",
    summary: "List versions of a package with creation time and message.",
  },
  {
    method: "GET",
    path: "/2015-01-01/es/upgradeDomain/{DomainName}/history",
    operationId: "GetUpgradeHistory",
    summary: "Retrieve the history of the last ten domain upgrades.",
  },
  {
    method: "GET",
    path: "/2015-01-01/es/upgradeDomain/{DomainName}/status",
    operationId: "GetUpgradeStatus",
    summary: "Retrieve the latest upgrade status of a domain.",
  },
];
