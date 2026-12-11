/**
 * Endpoint table rows for the Amazon Pinpoint Email API.
 * Each row is [METHOD, path, operationId]. Paths are verbatim from the OpenAPI
 * document (including AWS "#query" suffixes) so parity is exact.
 */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

export const PART_1: readonly EndpointRow[] = [
  ["POST", "/v1/email/configuration-sets", "CreateConfigurationSet"],
  ["GET", "/v1/email/configuration-sets", "ListConfigurationSets"],
  ["POST", "/v1/email/configuration-sets/{ConfigurationSetName}/event-destinations", "CreateConfigurationSetEventDestination"],
  ["GET", "/v1/email/configuration-sets/{ConfigurationSetName}/event-destinations", "GetConfigurationSetEventDestinations"],
  ["POST", "/v1/email/dedicated-ip-pools", "CreateDedicatedIpPool"],
  ["GET", "/v1/email/dedicated-ip-pools", "ListDedicatedIpPools"],
  ["POST", "/v1/email/deliverability-dashboard/test", "CreateDeliverabilityTestReport"],
  ["POST", "/v1/email/identities", "CreateEmailIdentity"],
  ["GET", "/v1/email/identities", "ListEmailIdentities"],
  ["DELETE", "/v1/email/configuration-sets/{ConfigurationSetName}", "DeleteConfigurationSet"],
  ["GET", "/v1/email/configuration-sets/{ConfigurationSetName}", "GetConfigurationSet"],
  ["DELETE", "/v1/email/configuration-sets/{ConfigurationSetName}/event-destinations/{EventDestinationName}", "DeleteConfigurationSetEventDestination"],
  ["PUT", "/v1/email/configuration-sets/{ConfigurationSetName}/event-destinations/{EventDestinationName}", "UpdateConfigurationSetEventDestination"],
  ["DELETE", "/v1/email/dedicated-ip-pools/{PoolName}", "DeleteDedicatedIpPool"],
  ["DELETE", "/v1/email/identities/{EmailIdentity}", "DeleteEmailIdentity"],
  ["GET", "/v1/email/identities/{EmailIdentity}", "GetEmailIdentity"],
  ["GET", "/v1/email/account", "GetAccount"],
  ["GET", "/v1/email/deliverability-dashboard/blacklist-report#BlacklistItemNames", "GetBlacklistReports"],
  ["GET", "/v1/email/dedicated-ips/{IP}", "GetDedicatedIp"],
  ["GET", "/v1/email/dedicated-ips", "GetDedicatedIps"],
  ["GET", "/v1/email/deliverability-dashboard", "GetDeliverabilityDashboardOptions"],
];
