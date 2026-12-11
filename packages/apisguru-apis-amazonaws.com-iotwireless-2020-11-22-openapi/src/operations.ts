/**
 * Static operation table for the AWS IoT Wireless API (2020-11-22).
 *
 * Each row is `[operationId, METHOD, pathTemplate]` and mirrors exactly one
 * `(method, path)` pair of the OpenAPI document, giving 100% endpoint parity.
 */

/** One OpenAPI operation: its id, HTTP method and raw path template. */
export type OperationRow = readonly [id: string, method: string, path: string];

/** Every operation declared by the OpenAPI document, in document order. */
export const OPERATION_ROWS: readonly OperationRow[] = [
  ["AssociateAwsAccountWithPartnerAccount", "POST", "/partner-accounts"],
  ["ListPartnerAccounts", "GET", "/partner-accounts"],
  ["AssociateMulticastGroupWithFuotaTask", "PUT", "/fuota-tasks/{Id}/multicast-group"],
  ["AssociateWirelessDeviceWithFuotaTask", "PUT", "/fuota-tasks/{Id}/wireless-device"],
  ["AssociateWirelessDeviceWithMulticastGroup", "PUT", "/multicast-groups/{Id}/wireless-device"],
  ["AssociateWirelessDeviceWithThing", "PUT", "/wireless-devices/{Id}/thing"],
  ["DisassociateWirelessDeviceFromThing", "DELETE", "/wireless-devices/{Id}/thing"],
  ["AssociateWirelessGatewayWithCertificate", "PUT", "/wireless-gateways/{Id}/certificate"],
  ["DisassociateWirelessGatewayFromCertificate", "DELETE", "/wireless-gateways/{Id}/certificate"],
  ["GetWirelessGatewayCertificate", "GET", "/wireless-gateways/{Id}/certificate"],
  ["AssociateWirelessGatewayWithThing", "PUT", "/wireless-gateways/{Id}/thing"],
  ["DisassociateWirelessGatewayFromThing", "DELETE", "/wireless-gateways/{Id}/thing"],
  ["CancelMulticastGroupSession", "DELETE", "/multicast-groups/{Id}/session"],
  ["GetMulticastGroupSession", "GET", "/multicast-groups/{Id}/session"],
  ["StartMulticastGroupSession", "PUT", "/multicast-groups/{Id}/session"],
  ["CreateDestination", "POST", "/destinations"],
  ["ListDestinations", "GET", "/destinations"],
  ["CreateDeviceProfile", "POST", "/device-profiles"],
  ["ListDeviceProfiles", "GET", "/device-profiles"],
  ["CreateFuotaTask", "POST", "/fuota-tasks"],
  ["ListFuotaTasks", "GET", "/fuota-tasks"],
  ["CreateMulticastGroup", "POST", "/multicast-groups"],
  ["ListMulticastGroups", "GET", "/multicast-groups"],
  ["CreateNetworkAnalyzerConfiguration", "POST", "/network-analyzer-configurations"],
  ["ListNetworkAnalyzerConfigurations", "GET", "/network-analyzer-configurations"],
  ["CreateServiceProfile", "POST", "/service-profiles"],
  ["ListServiceProfiles", "GET", "/service-profiles"],
  ["CreateWirelessDevice", "POST", "/wireless-devices"],
  ["ListWirelessDevices", "GET", "/wireless-devices"],
  ["CreateWirelessGateway", "POST", "/wireless-gateways"],
  ["ListWirelessGateways", "GET", "/wireless-gateways"],
  ["CreateWirelessGatewayTask", "POST", "/wireless-gateways/{Id}/tasks"],
  ["DeleteWirelessGatewayTask", "DELETE", "/wireless-gateways/{Id}/tasks"],
  ["GetWirelessGatewayTask", "GET", "/wireless-gateways/{Id}/tasks"],
  ["CreateWirelessGatewayTaskDefinition", "POST", "/wireless-gateway-task-definitions"],
  ["ListWirelessGatewayTaskDefinitions", "GET", "/wireless-gateway-task-definitions"],
  ["DeleteDestination", "DELETE", "/destinations/{Name}"],
  ["GetDestination", "GET", "/destinations/{Name}"],
  ["UpdateDestination", "PATCH", "/destinations/{Name}"],
  ["DeleteDeviceProfile", "DELETE", "/device-profiles/{Id}"],
  ["GetDeviceProfile", "GET", "/device-profiles/{Id}"],
  ["DeleteFuotaTask", "DELETE", "/fuota-tasks/{Id}"],
  ["GetFuotaTask", "GET", "/fuota-tasks/{Id}"],
  ["StartFuotaTask", "PUT", "/fuota-tasks/{Id}"],
  ["UpdateFuotaTask", "PATCH", "/fuota-tasks/{Id}"],
  ["DeleteMulticastGroup", "DELETE", "/multicast-groups/{Id}"],
  ["GetMulticastGroup", "GET", "/multicast-groups/{Id}"],
  ["UpdateMulticastGroup", "PATCH", "/multicast-groups/{Id}"],
  [
    "DeleteNetworkAnalyzerConfiguration",
    "DELETE",
    "/network-analyzer-configurations/{ConfigurationName}",
  ],
  ["GetNetworkAnalyzerConfiguration", "GET", "/network-analyzer-configurations/{ConfigurationName}"],
  [
    "UpdateNetworkAnalyzerConfiguration",
    "PATCH",
    "/network-analyzer-configurations/{ConfigurationName}",
  ],
  ["DeleteQueuedMessages", "DELETE", "/wireless-devices/{Id}/data#messageId"],
  ["DeleteServiceProfile", "DELETE", "/service-profiles/{Id}"],
  ["GetServiceProfile", "GET", "/service-profiles/{Id}"],
  ["DeleteWirelessDevice", "DELETE", "/wireless-devices/{Id}"],
  ["UpdateWirelessDevice", "PATCH", "/wireless-devices/{Id}"],
  ["DeleteWirelessDeviceImportTask", "DELETE", "/wireless_device_import_task/{Id}"],
  ["GetWirelessDeviceImportTask", "GET", "/wireless_device_import_task/{Id}"],
  ["UpdateWirelessDeviceImportTask", "PATCH", "/wireless_device_import_task/{Id}"],
  ["DeleteWirelessGateway", "DELETE", "/wireless-gateways/{Id}"],
  ["UpdateWirelessGateway", "PATCH", "/wireless-gateways/{Id}"],
  ["DeleteWirelessGatewayTaskDefinition", "DELETE", "/wireless-gateway-task-definitions/{Id}"],
  ["GetWirelessGatewayTaskDefinition", "GET", "/wireless-gateway-task-definitions/{Id}"],
  ["DeregisterWirelessDevice", "PATCH", "/wireless-devices/{Identifier}/deregister"],
  [
    "DisassociateAwsAccountFromPartnerAccount",
    "DELETE",
    "/partner-accounts/{PartnerAccountId}#partnerType",
  ],
  ["GetPartnerAccount", "GET", "/partner-accounts/{PartnerAccountId}#partnerType"],
  ["UpdatePartnerAccount", "PATCH", "/partner-accounts/{PartnerAccountId}#partnerType"],
  [
    "DisassociateMulticastGroupFromFuotaTask",
    "DELETE",
    "/fuota-tasks/{Id}/multicast-groups/{MulticastGroupId}",
  ],
  [
    "DisassociateWirelessDeviceFromFuotaTask",
    "DELETE",
    "/fuota-tasks/{Id}/wireless-devices/{WirelessDeviceId}",
  ],
  [
    "DisassociateWirelessDeviceFromMulticastGroup",
    "DELETE",
    "/multicast-groups/{Id}/wireless-devices/{WirelessDeviceId}",
  ],
  ["GetEventConfigurationByResourceTypes", "GET", "/event-configurations-resource-types"],
  ["UpdateEventConfigurationByResourceTypes", "PATCH", "/event-configurations-resource-types"],
  ["GetLogLevelsByResourceTypes", "GET", "/log-levels"],
  ["ResetAllResourceLogLevels", "DELETE", "/log-levels"],
  ["UpdateLogLevelsByResourceTypes", "POST", "/log-levels"],
  ["GetPosition", "GET", "/positions/{ResourceIdentifier}#resourceType"],
  ["UpdatePosition", "PATCH", "/positions/{ResourceIdentifier}#resourceType"],
  ["GetPositionConfiguration", "GET", "/position-configurations/{ResourceIdentifier}#resourceType"],
  [
    "PutPositionConfiguration",
    "PUT",
    "/position-configurations/{ResourceIdentifier}#resourceType",
  ],
  ["GetPositionEstimate", "POST", "/position-estimate"],
  ["GetResourceEventConfiguration", "GET", "/event-configurations/{Identifier}#identifierType"],
  [
    "UpdateResourceEventConfiguration",
    "PATCH",
    "/event-configurations/{Identifier}#identifierType",
  ],
  ["GetResourceLogLevel", "GET", "/log-levels/{ResourceIdentifier}#resourceType"],
  ["PutResourceLogLevel", "PUT", "/log-levels/{ResourceIdentifier}#resourceType"],
  ["ResetResourceLogLevel", "DELETE", "/log-levels/{ResourceIdentifier}#resourceType"],
  ["GetResourcePosition", "GET", "/resource-positions/{ResourceIdentifier}#resourceType"],
  ["UpdateResourcePosition", "PATCH", "/resource-positions/{ResourceIdentifier}#resourceType"],
  ["GetServiceEndpoint", "GET", "/service-endpoint"],
  ["GetWirelessDevice", "GET", "/wireless-devices/{Identifier}#identifierType"],
  ["GetWirelessDeviceStatistics", "GET", "/wireless-devices/{Id}/statistics"],
  ["GetWirelessGateway", "GET", "/wireless-gateways/{Identifier}#identifierType"],
  ["GetWirelessGatewayFirmwareInformation", "GET", "/wireless-gateways/{Id}/firmware-information"],
  ["GetWirelessGatewayStatistics", "GET", "/wireless-gateways/{Id}/statistics"],
  ["ListDevicesForWirelessDeviceImportTask", "GET", "/wireless_device_import_task#id"],
  ["ListEventConfigurations", "GET", "/event-configurations#resourceType"],
  ["ListMulticastGroupsByFuotaTask", "GET", "/fuota-tasks/{Id}/multicast-groups"],
  ["ListPositionConfigurations", "GET", "/position-configurations"],
  ["ListQueuedMessages", "GET", "/wireless-devices/{Id}/data"],
  ["SendDataToWirelessDevice", "POST", "/wireless-devices/{Id}/data"],
  ["ListTagsForResource", "GET", "/tags#resourceArn"],
  ["TagResource", "POST", "/tags#resourceArn"],
  ["ListWirelessDeviceImportTasks", "GET", "/wireless_device_import_tasks"],
  ["SendDataToMulticastGroup", "POST", "/multicast-groups/{Id}/data"],
  [
    "StartBulkAssociateWirelessDeviceWithMulticastGroup",
    "PATCH",
    "/multicast-groups/{Id}/bulk",
  ],
  [
    "StartBulkDisassociateWirelessDeviceFromMulticastGroup",
    "POST",
    "/multicast-groups/{Id}/bulk",
  ],
  ["StartSingleWirelessDeviceImportTask", "POST", "/wireless_single_device_import_task"],
  ["StartWirelessDeviceImportTask", "POST", "/wireless_device_import_task"],
  ["TestWirelessDevice", "POST", "/wireless-devices/{Id}/test"],
  ["UntagResource", "DELETE", "/tags#resourceArn&tagKeys"],
];

const OPERATIONS_BY_ID = new Map<string, OperationRow>(
  OPERATION_ROWS.map((row) => [row[0], row])
);

/** Looks an operation up by its OpenAPI operation id. */
export function findOperation(operationId: string): OperationRow | undefined {
  return OPERATIONS_BY_ID.get(operationId);
}

/** Strips the `#fragment` suffix used by OpenAPI to disambiguate shared paths. */
export function stripFragment(path: string): string {
  const hashAt = path.indexOf("#");
  return hashAt < 0 ? path : path.slice(0, hashAt);
}

/** Unique `{name}` placeholders of a path template, in first-appearance order. */
export function pathParamNames(template: string): string[] {
  const names: string[] = [];
  for (const match of stripFragment(template).matchAll(/\{([a-zA-Z0-9_]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) names.push(name);
  }
  return names;
}
