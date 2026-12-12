import type { EndpointRow } from "./types";

export const PART_5: EndpointRow[] = [
  ["GET", "/organizations/{organizationId}/snmp", "getOrganizationSnmp"],
  ["PUT", "/organizations/{organizationId}/snmp", "updateOrganizationSnmp"],
  ["GET", "/organizations/{organizationId}/summary/top/appliances/byUtilization", "getOrganizationSummaryTopAppliancesByUtilization"],
  ["GET", "/organizations/{organizationId}/summary/top/clients/byUsage", "getOrganizationSummaryTopClientsByUsage"],
  ["GET", "/organizations/{organizationId}/summary/top/clients/manufacturers/byUsage", "getOrganizationSummaryTopClientsManufacturersByUsage"],
  ["GET", "/organizations/{organizationId}/summary/top/devices/byUsage", "getOrganizationSummaryTopDevicesByUsage"],
  ["GET", "/organizations/{organizationId}/summary/top/devices/models/byUsage", "getOrganizationSummaryTopDevicesModelsByUsage"],
  ["GET", "/organizations/{organizationId}/summary/top/ssids/byUsage", "getOrganizationSummaryTopSsidsByUsage"],
  ["GET", "/organizations/{organizationId}/summary/top/switches/byEnergyUsage", "getOrganizationSummaryTopSwitchesByEnergyUsage"],
  ["POST", "/organizations/{organizationId}/switch/devices/clone", "cloneOrganizationSwitchDevices"],
  ["GET", "/organizations/{organizationId}/switch/ports/bySwitch", "getOrganizationSwitchPortsBySwitch"],
  ["GET", "/organizations/{organizationId}/uplinks/statuses", "getOrganizationUplinksStatuses"],
  ["DELETE", "/organizations/{organizationId}/users/{userId}", "deleteOrganizationUser"],
  ["GET", "/organizations/{organizationId}/webhooks/alertTypes", "getOrganizationWebhooksAlertTypes"],
  ["GET", "/organizations/{organizationId}/webhooks/logs", "getOrganizationWebhooksLogs"],
  ["GET", "/organizations/{organizationId}/wireless/devices/ethernet/statuses", "getOrganizationWirelessDevicesEthernetStatuses"],
];
