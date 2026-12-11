/**
 * Zero-dependency TypeScript SDK for the Meraki Dashboard API
 * (`apisguru-apis-meraki.com-0.0.0-streaming-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Hardened against SSRF origin overrides, path traversal, prototype pollution,
 * CRLF/header injection, oversized/deeply nested payloads, credential leaks and
 * concurrent OAuth refresh stampedes (single-flight token refresh).
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const endpoints: EndpointSpec[] = [];

function declare(method: string, path: string, operationId: string): void {
  endpoints.push({ method, path, operationId });
}

declare("GET", "/devices/{serial}/camera/analytics/live", "getDeviceCameraAnalyticsLive");
declare("GET", "/devices/{serial}/camera/analytics/overview", "getDeviceCameraAnalyticsOverview");
declare("GET", "/devices/{serial}/camera/analytics/recent", "getDeviceCameraAnalyticsRecent");
declare("GET", "/devices/{serial}/camera/analytics/zones", "getDeviceCameraAnalyticsZones");
declare("GET", "/devices/{serial}/camera/analytics/zones/{zoneId}/history", "getDeviceCameraAnalyticsZoneHistory");
declare("GET", "/devices/{serial}/camera/video/settings", "getDeviceCameraVideoSettings");
declare("PUT", "/devices/{serial}/camera/video/settings", "updateDeviceCameraVideoSettings");
declare("GET", "/devices/{serial}/cellularGateway/settings", "getDeviceCellularGatewaySettings");
declare("PUT", "/devices/{serial}/cellularGateway/settings", "updateDeviceCellularGatewaySettings");
declare("GET", "/devices/{serial}/cellularGateway/settings/portForwardingRules", "getDeviceCellularGatewaySettingsPortForwardingRules");
declare("PUT", "/devices/{serial}/cellularGateway/settings/portForwardingRules", "updateDeviceCellularGatewaySettingsPortForwardingRules");
declare("GET", "/devices/{serial}/clients", "getDeviceClients");
declare("POST", "/devices/{serial}/switch/ports/cycle", "cycleDeviceSwitchPorts");
declare("GET", "/devices/{serial}/switchPortStatuses", "getDeviceSwitchPortStatuses");
declare("GET", "/devices/{serial}/switchPortStatuses/packets", "getDeviceSwitchPortStatusesPackets");
declare("PUT", "/devices/{serial}/wireless/bluetooth/settings", "updateDeviceWirelessBluetoothSettings");
declare("GET", "/networks/{networkId}", "getNetwork");
declare("PUT", "/networks/{networkId}", "updateNetwork");
declare("DELETE", "/networks/{networkId}", "deleteNetwork");
declare("GET", "/networks/{networkId}/accessPolicies", "getNetworkAccessPolicies");
declare("GET", "/networks/{networkId}/airMarshal", "getNetworkAirMarshal");
declare("GET", "/networks/{networkId}/alertSettings", "getNetworkAlertSettings");
declare("PUT", "/networks/{networkId}/alertSettings", "updateNetworkAlertSettings");
declare("GET", "/networks/{networkId}/appliance/firewall/inboundFirewallRules", "getNetworkApplianceFirewallInboundFirewallRules");
declare("PUT", "/networks/{networkId}/appliance/firewall/inboundFirewallRules", "updateNetworkApplianceFirewallInboundFirewallRules");
declare("GET", "/networks/{networkId}/appliancePorts", "getNetworkAppliancePorts");
declare("GET", "/networks/{networkId}/appliancePorts/{appliancePortId}", "getNetworkAppliancePort");
declare("PUT", "/networks/{networkId}/appliancePorts/{appliancePortId}", "updateNetworkAppliancePort");
declare("POST", "/networks/{networkId}/bind", "bindNetwork");
declare("GET", "/networks/{networkId}/bluetoothClients", "getNetworkBluetoothClients");
declare("GET", "/networks/{networkId}/bluetoothClients/{bluetoothClientId}", "getNetworkBluetoothClient");
declare("GET", "/networks/{networkId}/bluetoothSettings", "getNetworkBluetoothSettings");
declare("PUT", "/networks/{networkId}/bluetoothSettings", "updateNetworkBluetoothSettings");
declare("GET", "/networks/{networkId}/camera/qualityRetentionProfiles", "getNetworkCameraQualityRetentionProfiles");
declare("POST", "/networks/{networkId}/camera/qualityRetentionProfiles", "createNetworkCameraQualityRetentionProfile");
declare("GET", "/networks/{networkId}/camera/qualityRetentionProfiles/{qualityRetentionProfileId}", "getNetworkCameraQualityRetentionProfile");
declare("PUT", "/networks/{networkId}/camera/qualityRetentionProfiles/{qualityRetentionProfileId}", "updateNetworkCameraQualityRetentionProfile");
declare("DELETE", "/networks/{networkId}/camera/qualityRetentionProfiles/{qualityRetentionProfileId}", "deleteNetworkCameraQualityRetentionProfile");
declare("GET", "/networks/{networkId}/camera/schedules", "getNetworkCameraSchedules");
declare("POST", "/networks/{networkId}/cameras/{serial}/snapshot", "generateNetworkCameraSnapshot");
declare("GET", "/networks/{networkId}/cameras/{serial}/videoLink", "getNetworkCameraVideoLink");
declare("GET", "/networks/{networkId}/cellularFirewallRules", "getNetworkCellularFirewallRules");
declare("PUT", "/networks/{networkId}/cellularFirewallRules", "updateNetworkCellularFirewallRules");
declare("GET", "/networks/{networkId}/clients", "getNetworkClients");
declare("GET", "/networks/{networkId}/clients/connectionStats", "getNetworkClientsConnectionStats");
declare("GET", "/networks/{networkId}/clients/latencyStats", "getNetworkClientsLatencyStats");
declare("POST", "/networks/{networkId}/clients/provision", "provisionNetworkClients");
declare("GET", "/networks/{networkId}/clients/{clientId}", "getNetworkClient");
declare("GET", "/networks/{networkId}/clients/{clientId}/connectionStats", "getNetworkClientConnectionStats");
declare("GET", "/networks/{networkId}/clients/{clientId}/events", "getNetworkClientEvents");
declare("GET", "/networks/{networkId}/clients/{clientId}/latencyHistory", "getNetworkClientLatencyHistory");
declare("GET", "/networks/{networkId}/clients/{clientId}/latencyStats", "getNetworkClientLatencyStats");
declare("GET", "/networks/{networkId}/clients/{clientId}/policy", "getNetworkClientPolicy");
declare("PUT", "/networks/{networkId}/clients/{clientId}/policy", "updateNetworkClientPolicy");
declare("GET", "/networks/{networkId}/clients/{clientId}/splashAuthorizationStatus", "getNetworkClientSplashAuthorizationStatus");
declare("PUT", "/networks/{networkId}/clients/{clientId}/splashAuthorizationStatus", "updateNetworkClientSplashAuthorizationStatus");
declare("GET", "/networks/{networkId}/clients/{clientId}/usageHistory", "getNetworkClientUsageHistory");
declare("GET", "/networks/{networkId}/connectionStats", "getNetworkConnectionStats");
declare("GET", "/networks/{networkId}/contentFiltering", "getNetworkContentFiltering");
declare("PUT", "/networks/{networkId}/contentFiltering", "updateNetworkContentFiltering");
declare("GET", "/networks/{networkId}/contentFiltering/categories", "getNetworkContentFilteringCategories");
declare("GET", "/networks/{networkId}/devices", "getNetworkDevices");
declare("POST", "/networks/{networkId}/devices/claim", "claimNetworkDevices");
declare("GET", "/networks/{networkId}/devices/connectionStats", "getNetworkDevicesConnectionStats");
declare("GET", "/networks/{networkId}/devices/latencyStats", "getNetworkDevicesLatencyStats");
declare("GET", "/networks/{networkId}/devices/{serial}", "getNetworkDevice");
declare("PUT", "/networks/{networkId}/devices/{serial}", "updateNetworkDevice");
declare("GET", "/networks/{networkId}/devices/{serial}/connectionStats", "getNetworkDeviceConnectionStats");
declare("GET", "/networks/{networkId}/devices/{serial}/latencyStats", "getNetworkDeviceLatencyStats");
declare("GET", "/networks/{networkId}/devices/{serial}/lossAndLatencyHistory", "getNetworkDeviceLossAndLatencyHistory");
declare("GET", "/networks/{networkId}/devices/{serial}/performance", "getNetworkDevicePerformance");
declare("POST", "/networks/{networkId}/devices/{serial}/reboot", "rebootNetworkDevice");
declare("POST", "/networks/{networkId}/devices/{serial}/remove", "removeNetworkDevice");
declare("GET", "/networks/{networkId}/devices/{serial}/uplink", "getNetworkDeviceUplink");
declare("GET", "/networks/{networkId}/devices/{serial}/wireless/status", "getNetworkDeviceWirelessStatus");
declare("GET", "/networks/{networkId}/events", "getNetworkEvents");
declare("GET", "/networks/{networkId}/events/eventTypes", "getNetworkEventsEventTypes");
declare("GET", "/networks/{networkId}/failedConnections", "getNetworkFailedConnections");
declare("GET", "/networks/{networkId}/firewalledServices", "getNetworkFirewalledServices");
declare("GET", "/networks/{networkId}/firewalledServices/{service}", "getNetworkFirewalledService");
declare("GET", "/networks/{networkId}/floorPlans", "getNetworkFloorPlans");
declare("POST", "/networks/{networkId}/floorPlans", "createNetworkFloorPlan");
declare("GET", "/networks/{networkId}/floorPlans/{floorPlanId}", "getNetworkFloorPlan");
declare("PUT", "/networks/{networkId}/floorPlans/{floorPlanId}", "updateNetworkFloorPlan");
declare("DELETE", "/networks/{networkId}/floorPlans/{floorPlanId}", "deleteNetworkFloorPlan");
declare("GET", "/networks/{networkId}/l3FirewallRules", "getNetworkL3FirewallRules");
declare("PUT", "/networks/{networkId}/l3FirewallRules", "updateNetworkL3FirewallRules");
declare("GET", "/networks/{networkId}/l7FirewallRules", "getNetworkL7FirewallRules");
declare("PUT", "/networks/{networkId}/l7FirewallRules", "updateNetworkL7FirewallRules");
declare("GET", "/networks/{networkId}/l7FirewallRules/applicationCategories", "getNetworkL7FirewallRulesApplicationCategories");
declare("GET", "/networks/{networkId}/latencyStats", "getNetworkLatencyStats");
declare("GET", "/networks/{networkId}/merakiAuthUsers", "getNetworkMerakiAuthUsers");
declare("GET", "/networks/{networkId}/merakiAuthUsers/{merakiAuthUserId}", "getNetworkMerakiAuthUser");
declare("GET", "/networks/{networkId}/oneToManyNatRules", "getNetworkOneToManyNatRules");
declare("PUT", "/networks/{networkId}/oneToManyNatRules", "updateNetworkOneToManyNatRules");
declare("GET", "/networks/{networkId}/oneToOneNatRules", "getNetworkOneToOneNatRules");
declare("PUT", "/networks/{networkId}/oneToOneNatRules", "updateNetworkOneToOneNatRules");
declare("GET", "/networks/{networkId}/pii/piiKeys", "getNetworkPiiPiiKeys");
declare("GET", "/networks/{networkId}/pii/requests", "getNetworkPiiRequests");
declare("POST", "/networks/{networkId}/pii/requests", "createNetworkPiiRequest");
declare("GET", "/networks/{networkId}/pii/requests/{requestId}", "getNetworkPiiRequest");
declare("DELETE", "/networks/{networkId}/pii/requests/{requestId}", "deleteNetworkPiiRequest");
declare("GET", "/networks/{networkId}/pii/smDevicesForKey", "getNetworkPiiSmDevicesForKey");
declare("GET", "/networks/{networkId}/pii/smOwnersForKey", "getNetworkPiiSmOwnersForKey");
declare("GET", "/networks/{networkId}/portForwardingRules", "getNetworkPortForwardingRules");
declare("PUT", "/networks/{networkId}/portForwardingRules", "updateNetworkPortForwardingRules");
declare("GET", "/networks/{networkId}/security/intrusionSettings", "getNetworkSecurityIntrusionSettings");
declare("PUT", "/networks/{networkId}/security/intrusionSettings", "updateNetworkSecurityIntrusionSettings");
declare("GET", "/networks/{networkId}/security/malwareSettings", "getNetworkSecurityMalwareSettings");
declare("PUT", "/networks/{networkId}/security/malwareSettings", "updateNetworkSecurityMalwareSettings");
declare("GET", "/networks/{networkId}/securityEvents", "getNetworkSecurityEvents");
declare("GET", "/networks/{networkId}/siteToSiteVpn", "getNetworkSiteToSiteVpn");
declare("PUT", "/networks/{networkId}/siteToSiteVpn", "updateNetworkSiteToSiteVpn");
declare("POST", "/networks/{networkId}/sm/bypassActivationLockAttempts", "createNetworkSmBypassActivationLockAttempt");
declare("GET", "/networks/{networkId}/sm/bypassActivationLockAttempts/{attemptId}", "getNetworkSmBypassActivationLockAttempt");
declare("PUT", "/networks/{networkId}/sm/device/fields", "updateNetworkSmDeviceFields");
declare("PUT", "/networks/{networkId}/sm/device/wipe", "wipeNetworkSmDevice");
declare("POST", "/networks/{networkId}/sm/device/{deviceId}/refreshDetails", "refreshNetworkSmDeviceDetails");
declare("GET", "/networks/{networkId}/sm/devices", "getNetworkSmDevices");
declare("PUT", "/networks/{networkId}/sm/devices/tags", "updateNetworkSmDevicesTags");
declare("POST", "/networks/{networkId}/sm/devices/{deviceId}/unenroll", "unenrollNetworkSmDevice");
declare("GET", "/networks/{networkId}/sm/profiles", "getNetworkSmProfiles");
declare("GET", "/networks/{networkId}/sm/targetGroups", "getNetworkSmTargetGroups");
declare("POST", "/networks/{networkId}/sm/targetGroups", "createNetworkSmTargetGroup");
declare("GET", "/networks/{networkId}/sm/targetGroups/{targetGroupId}", "getNetworkSmTargetGroup");
declare("PUT", "/networks/{networkId}/sm/targetGroups/{targetGroupId}", "updateNetworkSmTargetGroup");
declare("DELETE", "/networks/{networkId}/sm/targetGroups/{targetGroupId}", "deleteNetworkSmTargetGroup");
declare("GET", "/networks/{networkId}/sm/user/{userId}/deviceProfiles", "getNetworkSmUserDeviceProfiles");
declare("GET", "/networks/{networkId}/sm/user/{userId}/softwares", "getNetworkSmUserSoftwares");
declare("GET", "/networks/{networkId}/sm/users", "getNetworkSmUsers");
declare("GET", "/networks/{networkId}/sm/{deviceId}/cellularUsageHistory", "getNetworkSmCellularUsageHistory");
declare("GET", "/networks/{networkId}/sm/{deviceId}/certs", "getNetworkSmCerts");
declare("GET", "/networks/{networkId}/sm/{deviceId}/deviceProfiles", "getNetworkSmDeviceProfiles");
declare("GET", "/networks/{networkId}/sm/{deviceId}/networkAdapters", "getNetworkSmNetworkAdapters");
declare("GET", "/networks/{networkId}/sm/{deviceId}/restrictions", "getNetworkSmRestrictions");
declare("GET", "/networks/{networkId}/sm/{deviceId}/securityCenters", "getNetworkSmSecurityCenters");
declare("GET", "/networks/{networkId}/sm/{deviceId}/softwares", "getNetworkSmSoftwares");
declare("GET", "/networks/{networkId}/sm/{deviceId}/wlanLists", "getNetworkSmWlanLists");
declare("GET", "/networks/{networkId}/snmpSettings", "getNetworkSnmpSettings");
declare("GET", "/networks/{networkId}/splashLoginAttempts", "getNetworkSplashLoginAttempts");
declare("POST", "/networks/{networkId}/split", "splitNetwork");
declare("GET", "/networks/{networkId}/ssids", "getNetworkSsids");
declare("GET", "/networks/{networkId}/ssids/{number}", "getNetworkSsid");
declare("PUT", "/networks/{networkId}/ssids/{number}", "updateNetworkSsid");
declare("GET", "/networks/{networkId}/ssids/{number}/l3FirewallRules", "getNetworkSsidL3FirewallRules");
declare("PUT", "/networks/{networkId}/ssids/{number}/l3FirewallRules", "updateNetworkSsidL3FirewallRules");
declare("GET", "/networks/{networkId}/ssids/{number}/splashSettings", "getNetworkSsidSplashSettings");
declare("PUT", "/networks/{networkId}/ssids/{number}/splashSettings", "updateNetworkSsidSplashSettings");
declare("GET", "/networks/{networkId}/staticRoutes", "getNetworkStaticRoutes");
declare("POST", "/networks/{networkId}/staticRoutes", "createNetworkStaticRoute");
declare("GET", "/networks/{networkId}/staticRoutes/{staticRouteId}", "getNetworkStaticRoute");
declare("PUT", "/networks/{networkId}/staticRoutes/{staticRouteId}", "updateNetworkStaticRoute");
declare("DELETE", "/networks/{networkId}/staticRoutes/{staticRouteId}", "deleteNetworkStaticRoute");
declare("POST", "/networks/{networkId}/swapWarmSpare", "swapNetworkWarmSpare");
declare("GET", "/networks/{networkId}/switch/linkAggregations", "getNetworkSwitchLinkAggregations");
declare("POST", "/networks/{networkId}/switch/linkAggregations", "createNetworkSwitchLinkAggregation");
declare("PUT", "/networks/{networkId}/switch/linkAggregations/{linkAggregationId}", "updateNetworkSwitchLinkAggregation");
declare("DELETE", "/networks/{networkId}/switch/linkAggregations/{linkAggregationId}", "deleteNetworkSwitchLinkAggregation");
declare("GET", "/networks/{networkId}/switch/portSchedules", "getNetworkSwitchPortSchedules");
declare("POST", "/networks/{networkId}/switch/portSchedules", "createNetworkSwitchPortSchedule");
declare("PUT", "/networks/{networkId}/switch/portSchedules/{portScheduleId}", "updateNetworkSwitchPortSchedule");
declare("DELETE", "/networks/{networkId}/switch/portSchedules/{portScheduleId}", "deleteNetworkSwitchPortSchedule");
declare("GET", "/networks/{networkId}/switch/settings", "getNetworkSwitchSettings");
declare("PUT", "/networks/{networkId}/switch/settings", "updateNetworkSwitchSettings");
declare("GET", "/networks/{networkId}/switch/settings/mtu", "getNetworkSwitchSettingsMtu");
declare("GET", "/networks/{networkId}/switch/settings/multicast", "getNetworkSwitchSettingsMulticast");
declare("PUT", "/networks/{networkId}/switch/settings/multicast", "updateNetworkSwitchSettingsMulticast");
declare("GET", "/networks/{networkId}/switch/settings/qosRules", "getNetworkSwitchSettingsQosRules");
declare("POST", "/networks/{networkId}/switch/settings/qosRules", "createNetworkSwitchSettingsQosRule");
declare("GET", "/networks/{networkId}/switch/settings/qosRules/order", "getNetworkSwitchSettingsQosRulesOrder");
declare("PUT", "/networks/{networkId}/switch/settings/qosRules/order", "updateNetworkSwitchSettingsQosRulesOrder");
declare("GET", "/networks/{networkId}/switch/settings/qosRules/{qosRuleId}", "getNetworkSwitchSettingsQosRule");
declare("PUT", "/networks/{networkId}/switch/settings/qosRules/{qosRuleId}", "updateNetworkSwitchSettingsQosRule");
declare("DELETE", "/networks/{networkId}/switch/settings/qosRules/{qosRuleId}", "deleteNetworkSwitchSettingsQosRule");
declare("GET", "/networks/{networkId}/switch/settings/stormControl", "getNetworkSwitchSettingsStormControl");
declare("PUT", "/networks/{networkId}/switch/settings/stormControl", "updateNetworkSwitchSettingsStormControl");
declare("GET", "/networks/{networkId}/switchStacks", "getNetworkSwitchStacks");
declare("GET", "/networks/{networkId}/syslogServers", "getNetworkSyslogServers");
declare("PUT", "/networks/{networkId}/syslogServers", "updateNetworkSyslogServers");
declare("GET", "/networks/{networkId}/traffic", "getNetworkTraffic");
declare("POST", "/networks/{networkId}/unbind", "unbindNetwork");
declare("GET", "/networks/{networkId}/uplinkSettings", "getNetworkUplinkSettings");
declare("PUT", "/networks/{networkId}/uplinkSettings", "updateNetworkUplinkSettings");
declare("GET", "/networks/{networkId}/vlans", "getNetworkVlans");
declare("POST", "/networks/{networkId}/vlans", "createNetworkVlan");
declare("GET", "/networks/{networkId}/vlans/{vlanId}", "getNetworkVlan");
declare("PUT", "/networks/{networkId}/vlans/{vlanId}", "updateNetworkVlan");
declare("DELETE", "/networks/{networkId}/vlans/{vlanId}", "deleteNetworkVlan");
declare("GET", "/networks/{networkId}/vlansEnabledState", "getNetworkVlansEnabledState");
declare("PUT", "/networks/{networkId}/vlansEnabledState", "updateNetworkVlansEnabledState");
declare("GET", "/networks/{networkId}/warmSpareSettings", "getNetworkWarmSpareSettings");
declare("PUT", "/networks/{networkId}/warmSpareSettings", "updateNetworkWarmSpareSettings");
declare("GET", "/networks/{networkId}/wireless/rfProfiles", "getNetworkWirelessRfProfiles");
declare("POST", "/networks/{networkId}/wireless/rfProfiles", "createNetworkWirelessRfProfile");
declare("GET", "/networks/{networkId}/wireless/rfProfiles/{rfProfileId}", "getNetworkWirelessRfProfile");
declare("PUT", "/networks/{networkId}/wireless/rfProfiles/{rfProfileId}", "updateNetworkWirelessRfProfile");
declare("DELETE", "/networks/{networkId}/wireless/rfProfiles/{rfProfileId}", "deleteNetworkWirelessRfProfile");
declare("GET", "/networks/{networkId}/wireless/settings", "getNetworkWirelessSettings");
declare("PUT", "/networks/{networkId}/wireless/settings", "updateNetworkWirelessSettings");
declare("PUT", "/networks/{network_id}/sm/devices/lock", "lockNetworkSmDevices");
declare("GET", "/networks/{network_id}/sm/{id}/connectivity", "getNetworkSmConnectivity");
declare("GET", "/networks/{network_id}/sm/{id}/desktopLogs", "getNetworkSmDesktopLogs");
declare("GET", "/networks/{network_id}/sm/{id}/deviceCommandLogs", "getNetworkSmDeviceCommandLogs");
declare("GET", "/networks/{network_id}/sm/{id}/performanceHistory", "getNetworkSmPerformanceHistory");
declare("GET", "/organizations", "getOrganizations");
declare("GET", "/organizations/{organizationId}", "getOrganization");
declare("GET", "/organizations/{organizationId}/actionBatches", "getOrganizationActionBatches");
declare("POST", "/organizations/{organizationId}/actionBatches", "createOrganizationActionBatch");
declare("PUT", "/organizations/{organizationId}/actionBatches/{actionBatchId}", "updateOrganizationActionBatch");
declare("DELETE", "/organizations/{organizationId}/actionBatches/{actionBatchId}", "deleteOrganizationActionBatch");
declare("GET", "/organizations/{organizationId}/admins", "getOrganizationAdmins");
declare("POST", "/organizations/{organizationId}/admins", "createOrganizationAdmin");
declare("PUT", "/organizations/{organizationId}/admins/{adminId}", "updateOrganizationAdmin");
declare("DELETE", "/organizations/{organizationId}/admins/{adminId}", "deleteOrganizationAdmin");
declare("GET", "/organizations/{organizationId}/apiRequests", "getOrganizationApiRequests");
declare("GET", "/organizations/{organizationId}/apiRequests/overview", "getOrganizationApiRequestsOverview");
declare("POST", "/organizations/{organizationId}/claim", "claimIntoOrganization");
declare("POST", "/organizations/{organizationId}/clone", "cloneOrganization");
declare("GET", "/organizations/{organizationId}/configTemplates", "getOrganizationConfigTemplates");
declare("DELETE", "/organizations/{organizationId}/configTemplates/{configTemplateId}", "deleteOrganizationConfigTemplate");
declare("GET", "/organizations/{organizationId}/configTemplates/{configTemplateId}/switchProfiles", "getOrganizationConfigTemplateSwitchProfiles");
declare("GET", "/organizations/{organizationId}/configurationChanges", "getOrganizationConfigurationChanges");
declare("GET", "/organizations/{organizationId}/deviceStatuses", "getOrganizationDeviceStatuses");
declare("GET", "/organizations/{organizationId}/devices", "getOrganizationDevices");
declare("GET", "/organizations/{organizationId}/inventory", "getOrganizationInventory");
declare("GET", "/organizations/{organizationId}/licenseState", "getOrganizationLicenseState");
declare("GET", "/organizations/{organizationId}/licenses", "getOrganizationLicenses");
declare("POST", "/organizations/{organizationId}/licenses/assignSeats", "assignOrganizationLicensesSeats");
declare("POST", "/organizations/{organizationId}/licenses/moveSeats", "moveOrganizationLicensesSeats");
declare("POST", "/organizations/{organizationId}/licenses/renewSeats", "renewOrganizationLicensesSeats");
declare("GET", "/organizations/{organizationId}/licenses/{licenseId}", "getOrganizationLicense");
declare("GET", "/organizations/{organizationId}/networks", "getOrganizationNetworks");
declare("POST", "/organizations/{organizationId}/networks", "createOrganizationNetwork");
declare("POST", "/organizations/{organizationId}/networks/combine", "combineOrganizationNetworks");
declare("GET", "/organizations/{organizationId}/openapiSpec", "getOrganizationOpenapiSpec");
declare("GET", "/organizations/{organizationId}/samlRoles", "getOrganizationSamlRoles");
declare("POST", "/organizations/{organizationId}/samlRoles", "createOrganizationSamlRole");
declare("GET", "/organizations/{organizationId}/samlRoles/{samlRoleId}", "getOrganizationSamlRole");
declare("PUT", "/organizations/{organizationId}/samlRoles/{samlRoleId}", "updateOrganizationSamlRole");
declare("GET", "/organizations/{organizationId}/security/intrusionSettings", "getOrganizationSecurityIntrusionSettings");
declare("PUT", "/organizations/{organizationId}/security/intrusionSettings", "updateOrganizationSecurityIntrusionSettings");
declare("GET", "/organizations/{organizationId}/securityEvents", "getOrganizationSecurityEvents");
declare("GET", "/organizations/{organizationId}/snmp", "getOrganizationSnmp");
declare("GET", "/organizations/{organizationId}/thirdPartyVPNPeers", "getOrganizationThirdPartyVPNPeers");
declare("PUT", "/organizations/{organizationId}/thirdPartyVPNPeers", "updateOrganizationThirdPartyVPNPeers");
declare("GET", "/organizations/{organizationId}/uplinksLossAndLatency", "getOrganizationUplinksLossAndLatency");
declare("GET", "/organizations/{organizationId}/vpnFirewallRules", "getOrganizationVpnFirewallRules");
declare("PUT", "/organizations/{organizationId}/vpnFirewallRules", "updateOrganizationVpnFirewallRules");

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = Object.freeze(endpoints);

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Values accepted for a path template parameter. */
export type PathValue = string | number;

/** Per-call input: path parameters, query parameters and an optional JSON body. */
export interface CallInput {
  readonly path?: Readonly<Record<string, PathValue>>;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

/**
 * Returns a fresh access token. Concurrent callers share one in-flight refresh
 * (single-flight), so an expired token never triggers a refresh stampede.
 */
export type TokenProvider = () => Promise<string>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent in the `X-Cisco-Meraki-API-Key` header. */
  apiKey?: string;
  /** Optional OAuth bearer-token provider (single-flight refreshed). */
  tokenProvider?: TokenProvider;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound for a single backoff sleep in milliseconds (default 2000). */
  maxDelayMs?: number;
  /** Maximum accepted response body size in bytes (default 8388608). */
  maxResponseBytes?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://api.meraki.com/api/v0";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const DEFAULT_MAX_RESPONSE_BYTES = 8 * 1024 * 1024;
const MAX_DEPTH = 32;

const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Throw when a header value could split the header block (CRLF), fold a
 * continuation line or smuggle a NUL byte.
 */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Validate a header name against the RFC 7230 token grammar. */
export function sanitizeHeaderName(name: string): string {
  if (!/^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 32)}`);
  }
  return name;
}

/**
 * Deep-copy JSON-like data while dropping `__proto__`, `constructor` and
 * `prototype` keys, so hostile payloads cannot pollute object prototypes.
 */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeJson(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const target: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (DANGEROUS_KEYS.has(key)) {
        continue;
      }
      target[key] = sanitizeJson(source[key], depth + 1);
    }
    return target;
  }
  return value;
}

/**
 * Reject path segments that attempt traversal (`..`, encoded dots, encoded
 * slashes, backslashes), absolute-URL overrides or control-character injection.
 */
export function assertSafePathSegment(segment: string): string {
  const decoded = (() => {
    try {
      return decodeURIComponent(segment);
    } catch {
      return segment;
    }
  })();
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(decoded) || decoded.startsWith("//")) {
    throw new Error("Unsafe path parameter (absolute URL blocked)");
  }
  if (decoded === "." || decoded === ".." || decoded.includes("/") || decoded.includes("\\")) {
    throw new Error("Unsafe path parameter (traversal blocked)");
  }
  if (/[\u0000-\u001f\u007f]/.test(decoded)) {
    throw new Error("Unsafe path parameter (control characters blocked)");
  }
  return segment;
}

/**
 * Parse a `Retry-After` header value: delta-seconds or an HTTP-date.
 * Returns milliseconds, or 0 when the header is absent or unparseable.
 */
export function parseRetryAfter(value: string | null, now = Date.now()): number {
  if (value === null) {
    return 0;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return 0;
  }
  if (/^\d+$/.test(trimmed)) {
    return Number(trimmed) * 1000;
  }
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) {
    return 0;
  }
  return Math.max(0, date - now);
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error("Request aborted during backoff"));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new Error("Request aborted during backoff"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.trim().length === 0) {
    return undefined;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text.slice(0, 200));
    }
    return text.slice(0, 200);
  }
  try {
    return sanitizeJson(parsed);
  } catch {
    throw new ApiError("Malformed JSON response", ok ? 200 : 502, "payload rejected");
  }
}

/** Fill `{name}` placeholders of an OpenAPI path template. */
export function expandPath(template: string, params: Readonly<Record<string, PathValue>> = {}): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = Object.prototype.hasOwnProperty.call(params, name) ? params[name] : undefined;
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(assertSafePathSegment(String(value)));
  });
}

/**
 * Typed client for the Meraki Dashboard API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.MERAKI_API_KEY });
 * const orgs = await client.call("GET", "/organizations");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly maxResponseBytes: number;
  private readonly origin: string;
  private readonly fetchFn: FetchLike;
  private readonly tokenProvider: TokenProvider | undefined;
  private pendingToken: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    const parsedBase = new URL(this.baseUrl);
    if (parsedBase.protocol !== "https:" && parsedBase.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${parsedBase.protocol}`);
    }
    this.origin = parsedBase.origin;
    this.apiKey = options.apiKey;
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.maxResponseBytes = options.maxResponseBytes ?? DEFAULT_MAX_RESPONSE_BYTES;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Resolve the OAuth access token, coalescing every concurrent caller onto a
   * single in-flight refresh (single-flight). A rejected refresh clears the
   * slot so the next caller can retry instead of inheriting a dead promise.
   */
  async getAccessToken(): Promise<string> {
    if (this.tokenProvider === undefined) {
      throw new Error("No token provider configured");
    }
    if (this.pendingToken === null) {
      const provider = this.tokenProvider;
      this.pendingToken = Promise.resolve()
        .then(() => provider())
        .catch((error: unknown) => {
          this.pendingToken = null;
          throw error;
        });
    }
    return this.pendingToken;
  }

  /** Drop the cached token so the next call triggers a fresh refresh. */
  invalidateToken(): void {
    this.pendingToken = null;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//") || /^\/[^/]*:/.test(relative)) {
      throw new Error("Path override rejected (SSRF blocked)");
    }
    if (relative.includes("\\") || /%2e|%2f|%5c/i.test(relative)) {
      throw new Error("Unsafe path (traversal blocked)");
    }
    for (const segment of relative.split("/")) {
      if (segment === "." || segment === "..") {
        throw new Error("Unsafe path (traversal blocked)");
      }
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (DANGEROUS_KEYS.has(key)) {
        continue;
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, sanitizeHeaderValue(String(value)));
      }
    }
    return url;
  }

  /** Execute one operation of the OpenAPI document by method and path template. */
  async call<T = unknown>(method: string, pathTemplate: string, input: CallInput = {}): Promise<T> {
    const path = expandPath(pathTemplate, input.path);
    const url = this.buildUrl(path, input.query);
    const upperMethod = method.toUpperCase();
    const body = input.body === undefined ? undefined : JSON.stringify(sanitizeJson(input.body));
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (input.signal?.aborted) {
        throw this.redact(new Error("Request aborted"));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      input.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        if (this.apiKey !== undefined) {
          headers.set("X-Cisco-Meraki-API-Key", sanitizeHeaderValue(this.apiKey));
        }
        if (this.tokenProvider !== undefined) {
          const token = await this.getAccessToken();
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method: upperMethod, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = body;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        if (text.length > this.maxResponseBytes) {
          throw new ApiError("Response body too large", response.status, undefined);
        }
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt), input.signal);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${upperMethod} ${pathTemplate}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (input.signal?.aborted) {
          throw this.redact(error);
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1), input.signal);
          continue;
        }
        throw this.redact(error);
      } finally {
        clearTimeout(timer);
        input.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw this.redact(lastError);
    }
    throw new Error(`Request failed: ${upperMethod} ${pathTemplate}`);
  }

  /** Strip the configured secrets from any error message before it escapes. */
  redact(error: unknown): Error {
    const message = error instanceof Error ? error.message : String(error);
    const secrets = [this.apiKey].filter((value): value is string => value !== undefined && value.length > 0);
    let cleaned = message;
    for (const secret of secrets) {
      cleaned = cleaned.split(secret).join("[REDACTED]");
    }
    return new Error(cleaned);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
    if (retryAfter > 0) {
      return Math.min(retryAfter, this.maxDelayMs);
    }
    return Math.min(this.baseDelayMs * (attempt + 1), this.maxDelayMs);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/** Lookup key for one endpoint: `METHOD /path`. */
export function endpointKey(method: string, path: string): string {
  return `${method.toUpperCase()} ${path}`;
}

/** Index every declared endpoint by `METHOD /path` for O(1) dispatch. */
export function buildEndpointIndex(): ReadonlyMap<string, EndpointSpec> {
  const index = new Map<string, EndpointSpec>();
  for (const spec of endpoints) {
    index.set(endpointKey(spec.method, spec.path), spec);
  }
  return index;
}
