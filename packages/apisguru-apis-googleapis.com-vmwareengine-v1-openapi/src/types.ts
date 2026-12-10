/**
 * TypeScript shapes for the Google VMware Engine API v1.
 *
 * Every declaration here is a type or interface, so it is fully erased at
 * build time and never contributes to the runtime bundle.
 */

/** Free-form JSON object as used by protobuf `Struct` and `Any` fields. */
export interface JsonObject {
  [key: string]: unknown;
}

/** A short-lived or long-running operation returned by mutating calls. */
export interface Operation {
  name?: string;
  done?: boolean;
  metadata?: JsonObject;
  response?: JsonObject;
  error?: Status;
}

/** gRPC status embedded in {@link Operation}. */
export interface Status {
  code?: number;
  message?: string;
  details?: JsonObject[];
}

/** A Google Cloud location. */
export interface Location {
  name?: string;
  locationId?: string;
  displayName?: string;
  labels?: Record<string, string>;
  metadata?: JsonObject;
}

/** Response for `projects.locations.list`. */
export interface ListLocationsResponse {
  locations?: Location[];
  nextPageToken?: string;
}

/** Response for `projects.locations.operations.list`. */
export interface ListOperationsResponse {
  operations?: Operation[];
  nextPageToken?: string;
}

/** A textual CEL expression. */
export interface Expr {
  expression?: string;
  title?: string;
  description?: string;
  location?: string;
}

/** Associates members with a role. */
export interface Binding {
  role?: string;
  members?: string[];
  condition?: Expr;
}

/** Audit log configuration for one service. */
export interface AuditLogConfig {
  logType?: string;
  exemptedMembers?: string[];
}

/** Audit configuration for one service. */
export interface AuditConfig {
  service?: string;
  auditLogConfigs?: AuditLogConfig[];
}

/** An IAM policy. */
export interface Policy {
  version?: number;
  bindings?: Binding[];
  auditConfigs?: AuditConfig[];
  etag?: string;
}

/** Request body for `setIamPolicy`. */
export interface SetIamPolicyRequest {
  policy?: Policy;
  updateMask?: string;
}

/** Request body for `testIamPermissions`. */
export interface TestIamPermissionsRequest {
  permissions?: string[];
}

/** Response for `testIamPermissions`. */
export interface TestIamPermissionsResponse {
  permissions?: string[];
}

/** Credentials of a management appliance. */
export interface Credentials {
  username?: string;
  password?: string;
}

/** A principal that may be granted DNS bind permission. */
export interface Principal {
  user?: string;
  serviceAccount?: string;
}

/** Request body for `dnsBindPermission.grant`. */
export interface GrantDnsBindPermissionRequest {
  principal?: Principal;
  requestId?: string;
}

/** Request body for `dnsBindPermission.revoke`. */
export interface RevokeDnsBindPermissionRequest {
  principal?: Principal;
  requestId?: string;
}

/** Request body for `managementDnsZoneBindings.repair`. */
export interface RepairManagementDnsZoneBindingRequest {
  requestId?: string;
}

/** Request body for `privateClouds.undelete`. */
export interface UndeletePrivateCloudRequest {
  requestId?: string;
}

/** Request body for `privateClouds.resetNsxCredentials`. */
export interface ResetNsxCredentialsRequest {
  requestId?: string;
}

/** Request body for `privateClouds.resetVcenterCredentials`. */
export interface ResetVcenterCredentialsRequest {
  requestId?: string;
  username?: string;
}

/** Node type and node count of a cluster. */
export interface NodeTypeConfig {
  nodeCount?: number;
  customCoreCount?: number;
}

/** Stretched cluster placement configuration. */
export interface StretchedClusterConfig {
  preferredLocation?: string;
  secondaryLocation?: string;
}

/** A cluster inside a private cloud. */
export interface Cluster {
  name?: string;
  createTime?: string;
  updateTime?: string;
  state?: string;
  management?: boolean;
  uid?: string;
  nodeTypeConfigs?: Record<string, NodeTypeConfig>;
  stretchedClusterConfig?: StretchedClusterConfig;
}

/** Response for `privateClouds.clusters.list`. */
export interface ListClustersResponse {
  clusters?: Cluster[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** A service VPC network attached to a VMware Engine network. */
export interface VpcNetwork {
  type?: string;
  network?: string;
}

/** A VMware Engine network. */
export interface VmwareEngineNetwork {
  name?: string;
  createTime?: string;
  updateTime?: string;
  uid?: string;
  etag?: string;
  description?: string;
  type?: string;
  state?: string;
  vpcNetworks?: VpcNetwork[];
}

/** Response for `vmwareEngineNetworks.list`. */
export interface ListVmwareEngineNetworksResponse {
  vmwareEngineNetworks?: VmwareEngineNetwork[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** An assigned external IP address. */
export interface ExternalAddress {
  name?: string;
  createTime?: string;
  updateTime?: string;
  uid?: string;
  description?: string;
  internalIp?: string;
  externalIp?: string;
  state?: string;
}

/** Response for `privateClouds.externalAddresses.list`. */
export interface ListExternalAddressesResponse {
  externalAddresses?: ExternalAddress[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** Response for `networkPolicies.fetchExternalAddresses`. */
export interface FetchNetworkPolicyExternalAddressesResponse {
  externalAddresses?: ExternalAddress[];
  nextPageToken?: string;
}

/** An HCX activation key. */
export interface HcxActivationKey {
  name?: string;
  createTime?: string;
  uid?: string;
  activationKey?: string;
  state?: string;
}

/** Response for `privateClouds.hcxActivationKeys.list`. */
export interface ListHcxActivationKeysResponse {
  hcxActivationKeys?: HcxActivationKey[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** A logging server. */
export interface LoggingServer {
  name?: string;
  createTime?: string;
  updateTime?: string;
  uid?: string;
  hostname?: string;
  port?: number;
  protocol?: string;
  sourceType?: string;
}

/** Response for `privateClouds.loggingServers.list`. */
export interface ListLoggingServersResponse {
  loggingServers?: LoggingServer[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** A management DNS zone binding. */
export interface ManagementDnsZoneBinding {
  name?: string;
  createTime?: string;
  updateTime?: string;
  uid?: string;
  description?: string;
  state?: string;
  vpcNetwork?: string;
  vmwareEngineNetwork?: string;
}

/** Response for `privateClouds.managementDnsZoneBindings.list`. */
export interface ListManagementDnsZoneBindingsResponse {
  managementDnsZoneBindings?: ManagementDnsZoneBinding[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** A network peering. */
export interface NetworkPeering {
  name?: string;
  createTime?: string;
  updateTime?: string;
  uid?: string;
  description?: string;
  peerNetwork?: string;
  peerNetworkType?: string;
  state?: string;
  stateDetails?: string;
  vmwareEngineNetwork?: string;
  exchangeSubnetRoutes?: boolean;
  exportCustomRoutes?: boolean;
  importCustomRoutes?: boolean;
  exportCustomRoutesWithPublicIp?: boolean;
  importCustomRoutesWithPublicIp?: boolean;
  peerMtu?: number;
}

/** Response for `networkPeerings.list`. */
export interface ListNetworkPeeringsResponse {
  networkPeerings?: NetworkPeering[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** A network service flag inside a network policy. */
export interface NetworkService {
  enabled?: boolean;
  state?: string;
}

/** A network policy. */
export interface NetworkPolicy {
  name?: string;
  createTime?: string;
  updateTime?: string;
  uid?: string;
  description?: string;
  vmwareEngineNetwork?: string;
  vmwareEngineNetworkCanonical?: string;
  edgeServicesCidr?: string;
  internetAccess?: NetworkService;
  externalIp?: NetworkService;
}

/** Response for `networkPolicies.list`. */
export interface ListNetworkPoliciesResponse {
  networkPolicies?: NetworkPolicy[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** A node in a cluster. */
export interface Node {
  name?: string;
  fqdn?: string;
  internalIp?: string;
  nodeTypeId?: string;
  version?: string;
  customCoreCount?: string;
  state?: string;
}

/** Response for `privateClouds.clusters.nodes.list`. */
export interface ListNodesResponse {
  nodes?: Node[];
  nextPageToken?: string;
}

/** A node type. */
export interface NodeType {
  name?: string;
  nodeTypeId?: string;
  displayName?: string;
  virtualCpuCount?: number;
  totalCoreCount?: number;
  memoryGb?: number;
  diskSizeGb?: number;
  kind?: string;
  families?: string[];
  capabilities?: string[];
  availableCustomCoreCounts?: number[];
}

/** Response for `nodeTypes.list`. */
export interface ListNodeTypesResponse {
  nodeTypes?: NodeType[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** An exchanged peering route. */
export interface PeeringRoute {
  destRange?: string;
  type?: string;
  nextHopRegion?: string;
  priority?: string;
  imported?: boolean;
  direction?: string;
}

/** Response for `privateConnections.peeringRoutes.list`. */
export interface ListPrivateConnectionPeeringRoutesResponse {
  peeringRoutes?: PeeringRoute[];
  nextPageToken?: string;
}

/** A private cloud. */
export interface PrivateCloud {
  name?: string;
  createTime?: string;
  updateTime?: string;
  deleteTime?: string;
  expireTime?: string;
  uid?: string;
  state?: string;
  type?: string;
  description?: string;
  managementCluster?: JsonObject;
  networkConfig?: JsonObject;
  vcenter?: JsonObject;
  nsx?: JsonObject;
  hcx?: JsonObject;
}

/** Response for `privateClouds.list`. */
export interface ListPrivateCloudsResponse {
  privateClouds?: PrivateCloud[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** A private connection. */
export interface PrivateConnection {
  name?: string;
  createTime?: string;
  updateTime?: string;
  uid?: string;
  description?: string;
  state?: string;
  type?: string;
  routingMode?: string;
  serviceNetwork?: string;
  vmwareEngineNetwork?: string;
  vmwareEngineNetworkCanonical?: string;
  peeringId?: string;
  peeringState?: string;
}

/** Response for `privateConnections.list`. */
export interface ListPrivateConnectionsResponse {
  privateConnections?: PrivateConnection[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** A subnet of a private cloud. */
export interface Subnet {
  name?: string;
  ipCidrRange?: string;
  gatewayIp?: string;
  type?: string;
  state?: string;
  vlanId?: number;
}

/** Response for `privateClouds.subnets.list`. */
export interface ListSubnetsResponse {
  subnets?: Subnet[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** An IP range in any supported representation. */
export interface IpRange {
  ipAddress?: string;
  ipAddressRange?: string;
  externalAddress?: string;
}

/** An external access firewall rule. */
export interface ExternalAccessRule {
  name?: string;
  createTime?: string;
  updateTime?: string;
  uid?: string;
  description?: string;
  priority?: number;
  action?: string;
  ipProtocol?: string;
  sourceIpRanges?: IpRange[];
  sourcePorts?: string[];
  destinationIpRanges?: IpRange[];
  destinationPorts?: string[];
  state?: string;
}

/** Response for `networkPolicies.externalAccessRules.list`. */
export interface ListExternalAccessRulesResponse {
  externalAccessRules?: ExternalAccessRule[];
  nextPageToken?: string;
  unreachable?: string[];
}
