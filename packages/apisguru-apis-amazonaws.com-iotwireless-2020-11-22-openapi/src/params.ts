/**
 * Per-operation metadata for the AWS IoT Wireless API (2020-11-22).
 *
 * Combines the static operation table with the query parameters, request body
 * presence and human-readable summaries declared by the OpenAPI document, so
 * the MCP server can build strict Zod schemas without parsing the spec at
 * runtime.
 */
import { OPERATION_ROWS, pathParamNames, stripFragment, type OperationRow } from "./operations";

/** Value kinds supported by an OpenAPI parameter. */
export type ParamType = "string" | "integer" | "number" | "boolean" | "array";

/** One declared parameter of an operation. */
export interface ParamSpec {
  readonly name: string;
  readonly type: ParamType;
  readonly required: boolean;
}

/** Everything the MCP layer needs to know about one operation. */
export interface OperationMeta {
  readonly id: string;
  readonly method: string;
  readonly path: string;
  readonly summary: string;
  readonly pathParams: readonly ParamSpec[];
  readonly queryParams: readonly ParamSpec[];
  readonly headerParams: readonly ParamSpec[];
  readonly hasBody: boolean;
}

const str = (name: string, required = false): ParamSpec => ({
  name,
  type: "string",
  required,
});
const int = (name: string, required = false): ParamSpec => ({
  name,
  type: "integer",
  required,
});
const list = (name: string, required = false): ParamSpec => ({
  name,
  type: "array",
  required,
});

/** Pagination parameters shared by the list operations. */
const PAGINATION: readonly ParamSpec[] = [
  str("nextToken"),
  int("maxResults"),
  str("MaxResults"),
  str("NextToken"),
];

/** Query parameters declared for each operation that accepts any. */
export const QUERY_PARAMS: Readonly<Record<string, readonly ParamSpec[]>> = {
  ListPartnerAccounts: [str("nextToken"), int("maxResults")],
  ListDestinations: [int("maxResults"), ...PAGINATION],
  ListDeviceProfiles: [...PAGINATION.slice(0, 2), str("deviceProfileType"), ...PAGINATION.slice(2)],
  ListFuotaTasks: PAGINATION,
  ListMulticastGroups: PAGINATION,
  ListNetworkAnalyzerConfigurations: PAGINATION,
  ListServiceProfiles: PAGINATION,
  ListWirelessDevices: [
    int("maxResults"),
    str("nextToken"),
    str("destinationName"),
    str("deviceProfileId"),
    str("serviceProfileId"),
    str("wirelessDeviceType"),
    str("fuotaTaskId"),
    str("multicastGroupId"),
    str("MaxResults"),
    str("NextToken"),
  ],
  ListWirelessGateways: PAGINATION,
  ListWirelessGatewayTaskDefinitions: [int("maxResults"), str("nextToken"), str("taskDefinitionType")],
  DeleteQueuedMessages: [str("messageId", true), str("WirelessDeviceType")],
  DeregisterWirelessDevice: [str("WirelessDeviceType")],
  DisassociateAwsAccountFromPartnerAccount: [str("partnerType", true)],
  GetPartnerAccount: [str("partnerType", true)],
  UpdatePartnerAccount: [str("partnerType", true)],
  GetPosition: [str("resourceType", true)],
  UpdatePosition: [str("resourceType", true)],
  GetPositionConfiguration: [str("resourceType", true)],
  PutPositionConfiguration: [str("resourceType", true)],
  GetResourceEventConfiguration: [str("identifierType", true), str("partnerType")],
  UpdateResourceEventConfiguration: [str("identifierType", true), str("partnerType")],
  GetResourceLogLevel: [str("resourceType", true)],
  PutResourceLogLevel: [str("resourceType", true)],
  ResetResourceLogLevel: [str("resourceType", true)],
  GetResourcePosition: [str("resourceType", true)],
  UpdateResourcePosition: [str("resourceType", true)],
  GetServiceEndpoint: [str("serviceType")],
  GetWirelessDevice: [str("identifierType", true)],
  GetWirelessGateway: [str("identifierType", true)],
  ListDevicesForWirelessDeviceImportTask: [
    str("id", true),
    int("maxResults"),
    str("nextToken"),
    str("status"),
  ],
  ListEventConfigurations: [str("resourceType", true), int("maxResults"), str("nextToken")],
  ListMulticastGroupsByFuotaTask: PAGINATION,
  ListPositionConfigurations: [str("resourceType"), ...PAGINATION],
  ListQueuedMessages: [str("nextToken"), int("maxResults"), str("WirelessDeviceType"), str("MaxResults"), str("NextToken")],
  ListTagsForResource: [str("resourceArn", true)],
  TagResource: [str("resourceArn", true)],
  ListWirelessDeviceImportTasks: [int("maxResults"), str("nextToken")],
  UntagResource: [str("resourceArn", true), list("tagKeys", true)],
};

/** Operations that accept a JSON request body. */
export const BODY_OPERATIONS: ReadonlySet<string> = new Set([
  "AssociateAwsAccountWithPartnerAccount",
  "AssociateMulticastGroupWithFuotaTask",
  "AssociateWirelessDeviceWithFuotaTask",
  "AssociateWirelessDeviceWithMulticastGroup",
  "AssociateWirelessDeviceWithThing",
  "AssociateWirelessGatewayWithCertificate",
  "AssociateWirelessGatewayWithThing",
  "StartMulticastGroupSession",
  "CreateDestination",
  "CreateDeviceProfile",
  "CreateFuotaTask",
  "CreateMulticastGroup",
  "CreateNetworkAnalyzerConfiguration",
  "CreateServiceProfile",
  "CreateWirelessDevice",
  "CreateWirelessGateway",
  "CreateWirelessGatewayTask",
  "CreateWirelessGatewayTaskDefinition",
  "UpdateDestination",
  "StartFuotaTask",
  "UpdateFuotaTask",
  "UpdateMulticastGroup",
  "UpdateNetworkAnalyzerConfiguration",
  "UpdateWirelessDevice",
  "UpdateWirelessDeviceImportTask",
  "UpdateWirelessGateway",
  "UpdatePartnerAccount",
  "UpdateEventConfigurationByResourceTypes",
  "UpdateLogLevelsByResourceTypes",
  "UpdatePosition",
  "PutPositionConfiguration",
  "GetPositionEstimate",
  "UpdateResourceEventConfiguration",
  "PutResourceLogLevel",
  "UpdateResourcePosition",
  "TagResource",
  "SendDataToWirelessDevice",
  "SendDataToMulticastGroup",
  "StartBulkAssociateWirelessDeviceWithMulticastGroup",
  "StartBulkDisassociateWirelessDeviceFromMulticastGroup",
  "StartSingleWirelessDeviceImportTask",
  "StartWirelessDeviceImportTask",
]);

/** Concise summaries taken from the OpenAPI operation descriptions. */
export const DESCRIPTIONS: Readonly<Record<string, string>> = {
  AssociateAwsAccountWithPartnerAccount: "Associates a partner account with your AWS account.",
  ListPartnerAccounts: "Lists the partner accounts associated with your AWS account.",
  AssociateMulticastGroupWithFuotaTask: "Associate a multicast group with a FUOTA task.",
  AssociateWirelessDeviceWithFuotaTask: "Associate a wireless device with a FUOTA task.",
  AssociateWirelessDeviceWithMulticastGroup: "Associates a wireless device with a multicast group.",
  AssociateWirelessDeviceWithThing: "Associates a wireless device with a thing.",
  DisassociateWirelessDeviceFromThing: "Disassociates a wireless device from its associated thing.",
  AssociateWirelessGatewayWithCertificate: "Associates a wireless gateway with a certificate.",
  DisassociateWirelessGatewayFromCertificate: "Disassociates a wireless gateway from its certificate.",
  GetWirelessGatewayCertificate: "Gets the certificate currently associated with a gateway.",
  AssociateWirelessGatewayWithThing: "Associates a wireless gateway with a thing.",
  DisassociateWirelessGatewayFromThing: "Disassociates a wireless gateway from its associated thing.",
  CancelMulticastGroupSession: "Cancels an existing multicast group session.",
  GetMulticastGroupSession: "Gets information about a multicast group session.",
  StartMulticastGroupSession: "Starts a multicast group session.",
  CreateDestination: "Creates a new destination that maps a device message to an AWS IoT rule.",
  ListDestinations: "Lists the destinations registered to your AWS account.",
  CreateDeviceProfile: "Creates a new device profile.",
  ListDeviceProfiles: "Lists the device profiles registered to your AWS account.",
  CreateFuotaTask: "Creates a FUOTA task.",
  ListFuotaTasks: "Lists the FUOTA tasks registered to your AWS account.",
  CreateMulticastGroup: "Creates a multicast group.",
  ListMulticastGroups: "Lists the multicast groups registered to your AWS account.",
  CreateNetworkAnalyzerConfiguration: "Creates a new network analyzer configuration.",
  ListNetworkAnalyzerConfigurations: "Lists the network analyzer configurations.",
  CreateServiceProfile: "Creates a new service profile.",
  ListServiceProfiles: "Lists the service profiles registered to your AWS account.",
  CreateWirelessDevice: "Provisions a wireless device.",
  ListWirelessDevices: "Lists the wireless devices registered to your AWS account.",
  CreateWirelessGateway: "Provisions a wireless gateway.",
  ListWirelessGateways: "Lists the wireless gateways registered to your AWS account.",
  CreateWirelessGatewayTask: "Creates a task for a wireless gateway.",
  DeleteWirelessGatewayTask: "Deletes a wireless gateway task.",
  GetWirelessGatewayTask: "Gets information about a wireless gateway task.",
  CreateWirelessGatewayTaskDefinition: "Creates a gateway task definition.",
  ListWirelessGatewayTaskDefinitions: "List the wireless gateway task definitions registered.",
  DeleteDestination: "Deletes a destination.",
  GetDestination: "Gets information about a destination.",
  UpdateDestination: "Updates properties of a destination.",
  DeleteDeviceProfile: "Deletes a device profile.",
  GetDeviceProfile: "Gets information about a device profile.",
  DeleteFuotaTask: "Deletes a FUOTA task.",
  GetFuotaTask: "Gets information about a FUOTA task.",
  StartFuotaTask: "Starts a FUOTA task.",
  UpdateFuotaTask: "Updates properties of a FUOTA task.",
  DeleteMulticastGroup: "Deletes a multicast group if it is not in use by a FUOTA task.",
  GetMulticastGroup: "Gets information about a multicast group.",
  UpdateMulticastGroup: "Updates properties of a multicast group session.",
  DeleteNetworkAnalyzerConfiguration: "Deletes a network analyzer configuration.",
  GetNetworkAnalyzerConfiguration: "Get network analyzer configuration.",
  UpdateNetworkAnalyzerConfiguration: "Update network analyzer configuration.",
  DeleteQueuedMessages: "Remove queued messages from the downlink queue.",
  DeleteServiceProfile: "Deletes a service profile.",
  GetServiceProfile: "Gets information about a service profile.",
  DeleteWirelessDevice: "Deletes a wireless device.",
  UpdateWirelessDevice: "Updates properties of a wireless device.",
  DeleteWirelessDeviceImportTask: "Delete an import task.",
  GetWirelessDeviceImportTask: "Get information about an import task and device counts.",
  UpdateWirelessDeviceImportTask: "Update an import task to add more devices to the task.",
  DeleteWirelessGateway: "Deletes a wireless gateway.",
  UpdateWirelessGateway: "Updates properties of a wireless gateway.",
  DeleteWirelessGatewayTaskDefinition: "Deletes a wireless gateway task definition.",
  GetWirelessGatewayTaskDefinition: "Gets information about a wireless gateway task definition.",
  DeregisterWirelessDevice: "Deregister a wireless device from AWS IoT Wireless.",
  DisassociateAwsAccountFromPartnerAccount: "Disassociates your AWS account from a partner account.",
  GetPartnerAccount: "Gets information about a partner account.",
  UpdatePartnerAccount: "Updates properties of a partner account.",
  DisassociateMulticastGroupFromFuotaTask: "Disassociates a multicast group from a FUOTA task.",
  DisassociateWirelessDeviceFromFuotaTask: "Disassociates a wireless device from a FUOTA task.",
  DisassociateWirelessDeviceFromMulticastGroup: "Disassociates a device from a multicast group.",
  GetEventConfigurationByResourceTypes: "Get the event configuration based on resource types.",
  UpdateEventConfigurationByResourceTypes: "Update the event configuration based on resource types.",
  GetLogLevelsByResourceTypes: "Returns current default log levels or log levels by resource types.",
  ResetAllResourceLogLevels: "Removes the log-level overrides for all resources.",
  UpdateLogLevelsByResourceTypes: "Set default log level, or log levels by resource types.",
  GetPosition: "Get the position information for a given resource.",
  UpdatePosition: "Update the position information of a resource.",
  GetPositionConfiguration: "Get position configuration for a given resource.",
  PutPositionConfiguration: "Put position configuration for a given resource.",
  GetPositionEstimate: "Get estimated position information as a payload in GeoJSON format.",
  GetResourceEventConfiguration: "Get the event configuration for a particular resource identifier.",
  UpdateResourceEventConfiguration: "Update the event configuration for a resource identifier.",
  GetResourceLogLevel: "Fetches the log-level override for a given resource-ID and resource-type.",
  PutResourceLogLevel: "Sets the log-level override for a resource-ID and resource-type.",
  ResetResourceLogLevel: "Removes the log-level override for a specific resource-ID and type.",
  GetResourcePosition: "Get the position information for a wireless device or gateway resource.",
  UpdateResourcePosition: "Update the position information of a wireless device or gateway.",
  GetServiceEndpoint: "Gets the account-specific CUPS or LoRaWAN Network Server endpoint.",
  GetWirelessDevice: "Gets information about a wireless device.",
  GetWirelessDeviceStatistics: "Gets operating information about a wireless device.",
  GetWirelessGateway: "Gets information about a wireless gateway.",
  GetWirelessGatewayFirmwareInformation: "Gets the firmware version and other gateway information.",
  GetWirelessGatewayStatistics: "Gets operating information about a wireless gateway.",
  ListDevicesForWirelessDeviceImportTask: "List the Sidewalk devices in an import task and status.",
  ListEventConfigurations: "List event configurations where at least one event topic is enabled.",
  ListMulticastGroupsByFuotaTask: "List all multicast groups associated with a FUOTA task.",
  ListPositionConfigurations: "List position configurations for a given resource.",
  ListQueuedMessages: "List queued messages in the downlink queue.",
  SendDataToWirelessDevice: "Sends a decrypted application data frame to a device.",
  ListTagsForResource: "Lists the tags (metadata) you have assigned to the resource.",
  TagResource: "Adds a tag to a resource.",
  ListWirelessDeviceImportTasks: "List wireless devices that have been added to an import task.",
  SendDataToMulticastGroup: "Sends the specified data to a multicast group.",
  StartBulkAssociateWirelessDeviceWithMulticastGroup: "Starts bulk association of devices to a group.",
  StartBulkDisassociateWirelessDeviceFromMulticastGroup: "Starts bulk disassociation from a group.",
  StartSingleWirelessDeviceImportTask: "Start import task for a single wireless device.",
  StartWirelessDeviceImportTask: "Start import task for provisioning Sidewalk devices in bulk.",
  TestWirelessDevice: "Simulates a provisioned device by sending an uplink payload of Hello.",
  UntagResource: "Removes one or more tags from a resource.",
};

function metaFor(row: OperationRow): OperationMeta {
  const [id, method, path] = row;
  const pathParams: ParamSpec[] = pathParamNames(path).map((name) => str(name, true));
  return {
    id,
    method,
    path,
    summary: DESCRIPTIONS[id] ?? stripFragment(path),
    pathParams,
    queryParams: QUERY_PARAMS[id] ?? [],
    headerParams: [],
    hasBody: BODY_OPERATIONS.has(id),
  };
}

/** Metadata for every operation, in document order. */
export const OPERATION_META: readonly OperationMeta[] = OPERATION_ROWS.map(metaFor);
