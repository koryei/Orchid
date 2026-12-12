/**
 * Request and response models of the Azure Network Watcher API.
 *
 * Second half of the Network Watcher vocabulary: connectivity checks, packet
 * captures, flow logs, troubleshooting, security group views, topology and the
 * reachability reports. Type-only, so it costs nothing at runtime.
 */
import type { NextHopType, PcStatus, ProtocolConfiguration, ProvisioningState } from "./types";

/** Parameters that define the source of the connection. */
export interface ConnectivitySource {
  readonly resourceId: string;
  readonly port?: number;
}

/** Parameters that define destination of connection. */
export interface ConnectivityDestination {
  readonly address?: string;
  readonly port?: number;
  readonly resourceId?: string;
}

/** Parameters that determine how the connectivity check will be performed. */
export interface ConnectivityParameters {
  readonly source: ConnectivitySource;
  readonly destination: ConnectivityDestination;
  readonly protocol?: "Tcp" | "Http" | "Https" | "Icmp";
  readonly protocolConfiguration?: ProtocolConfiguration;
}

/** Information about an issue encountered while checking connectivity. */
export interface ConnectivityIssue {
  readonly origin?: "Local" | "Inbound" | "Outbound";
  readonly severity?: "Error" | "Warning";
  readonly type?: string;
  readonly context?: readonly Record<string, string>[];
}

/** Information about a hop between the source and the destination. */
export interface ConnectivityHop {
  readonly type?: string;
  readonly id?: string;
  readonly address?: string;
  readonly resourceId?: string;
  readonly nextHopIds?: readonly string[];
  readonly issues?: readonly ConnectivityIssue[];
}

/** Information on the connectivity status. */
export interface ConnectivityInformation {
  readonly hops?: readonly ConnectivityHop[];
  readonly connectionStatus?: "Unknown" | "Connected" | "Disconnected" | "Degraded";
  readonly avgLatencyInMs?: number;
  readonly minLatencyInMs?: number;
  readonly maxLatencyInMs?: number;
  readonly probesSent?: number;
  readonly probesFailed?: number;
}

/** Parameters that define the IP flow to be verified. */
export interface VerificationIPFlowParameters {
  readonly targetResourceId: string;
  readonly direction: "Inbound" | "Outbound";
  readonly protocol: "TCP" | "UDP";
  readonly localPort: string;
  readonly remotePort: string;
  readonly localIPAddress: string;
  readonly remoteIPAddress: string;
  readonly targetNicResourceId?: string;
}

/** Results of IP flow verification on the target resource. */
export interface VerificationIPFlowResult {
  readonly access?: "Allow" | "Deny";
  readonly ruleName?: string;
}

/** Parameters to compare with network configuration. */
export interface NetworkConfigurationDiagnosticProfile {
  readonly direction: "Inbound" | "Outbound";
  readonly protocol: string;
  readonly source: string;
  readonly destination: string;
  readonly destinationPort: string;
}

/** Parameters to get network configuration diagnostic. */
export interface NetworkConfigurationDiagnosticParameters {
  readonly targetResourceId: string;
  readonly profiles: readonly NetworkConfigurationDiagnosticProfile[];
  readonly verbosityLevel?: "Normal" | "Minimum" | "Full";
}

/** Network security rules evaluation result. */
export interface NetworkSecurityRulesEvaluationResult {
  readonly name?: string;
  readonly protocolMatched?: boolean;
  readonly sourceMatched?: boolean;
  readonly sourcePortMatched?: boolean;
  readonly destinationMatched?: boolean;
  readonly destinationPortMatched?: boolean;
}

/** Matched rule. */
export interface MatchedRule {
  readonly ruleName?: string;
  readonly action?: string;
}

/** Results of network security group evaluation. */
export interface EvaluatedNetworkSecurityGroup {
  readonly networkSecurityGroupId?: string;
  readonly appliedTo?: string;
  readonly matchedRule?: MatchedRule;
  readonly rulesEvaluationResult?: readonly NetworkSecurityRulesEvaluationResult[];
}

/** Network configuration diagnostic result for a security group. */
export interface NetworkSecurityGroupResult {
  readonly securityRuleAccessResult?: "Allow" | "Deny";
  readonly evaluatedNetworkSecurityGroups?: readonly EvaluatedNetworkSecurityGroup[];
}

/** Network configuration diagnostic result for a traffic query. */
export interface NetworkConfigurationDiagnosticResult {
  readonly profile?: NetworkConfigurationDiagnosticProfile;
  readonly networkSecurityGroupResult?: NetworkSecurityGroupResult;
}

/** Results of network configuration diagnostic on the target resource. */
export interface NetworkConfigurationDiagnosticResponse {
  readonly results?: readonly NetworkConfigurationDiagnosticResult[];
}

/** Parameters that define the source and destination endpoint. */
export interface NextHopParameters {
  readonly targetResourceId: string;
  readonly sourceIPAddress: string;
  readonly destinationIPAddress: string;
  readonly targetNicResourceId?: string;
}

/** The information about next hop from the specified VM. */
export interface NextHopResult {
  readonly nextHopType?: NextHopType;
  readonly nextHopIpAddress?: string;
  readonly routeTableId?: string;
}

/** Filter applied to a packet capture request. */
export interface PacketCaptureFilter {
  readonly protocol?: "TCP" | "UDP" | "Any";
  readonly localIPAddress?: string;
  readonly localPort?: string;
  readonly remoteIPAddress?: string;
  readonly remotePort?: string;
}

/** Describes the storage location for a packet capture session. */
export interface PacketCaptureStorageLocation {
  readonly storageId?: string;
  readonly storagePath?: string;
  readonly filePath?: string;
}

/** Parameters that define the create packet capture operation. */
export interface PacketCaptureParameters {
  readonly target: string;
  readonly storageLocation: PacketCaptureStorageLocation;
  readonly bytesToCapturePerPacket?: number;
  readonly totalBytesPerSession?: number;
  readonly timeLimitInSeconds?: number;
  readonly filters?: readonly PacketCaptureFilter[];
}

/** Request body of the create packet capture operation. */
export interface PacketCapture {
  readonly properties: PacketCaptureParameters;
}

/** Properties of a packet capture session. */
export interface PacketCaptureResultProperties extends PacketCaptureParameters {
  readonly provisioningState?: ProvisioningState;
}

/** Information about a packet capture session. */
export interface PacketCaptureResult {
  readonly name?: string;
  readonly id?: string;
  readonly etag?: string;
  readonly properties?: PacketCaptureResultProperties;
}

/** List of packet capture sessions. */
export interface PacketCaptureListResult {
  readonly value?: readonly PacketCaptureResult[];
}

/** Status of a packet capture session. */
export interface PacketCaptureQueryStatusResult {
  readonly name?: string;
  readonly id?: string;
  readonly captureStartTime?: string;
  readonly packetCaptureStatus?: PcStatus;
  readonly stopReason?: string;
  readonly packetCaptureError?: readonly string[];
}

/** Parameters that define the resource to query the troubleshooting result. */
export interface QueryTroubleshootingParameters {
  readonly targetResourceId: string;
}

/** Parameters that define the VM to check security groups for. */
export interface SecurityGroupViewParameters {
  readonly targetResourceId: string;
}

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Network interface and its custom security rules. */
export interface NetworkInterfaceAssociation {
  readonly id?: string;
  readonly securityRules?: readonly Record<string, unknown>[];
}

/** Subnet and its custom security rules. */
export interface SubnetAssociation {
  readonly id?: string;
  readonly securityRules?: readonly Record<string, unknown>[];
}

/** All security rules associated with the network interface. */
export interface SecurityRuleAssociations {
  readonly networkInterfaceAssociation?: NetworkInterfaceAssociation;
  readonly subnetAssociation?: SubnetAssociation;
  readonly defaultSecurityRules?: readonly Record<string, unknown>[];
  readonly effectiveSecurityRules?: readonly Record<string, unknown>[];
}

/** Network interface and all its associated security rules. */
export interface SecurityGroupNetworkInterface {
  readonly id?: string;
  readonly securityRuleAssociations?: SecurityRuleAssociations;
}

/** The information about security rules applied to the specified VM. */
export interface SecurityGroupViewResult {
  readonly networkInterfaces?: readonly SecurityGroupNetworkInterface[];
}

/** Resources that have an association with the parent resource. */
export interface TopologyAssociation {
  readonly name?: string;
  readonly resourceId?: string;
  readonly associationType?: "Associated" | "Contains";
}

/** The network resource topology information for the given resource group. */
export interface TopologyResource {
  readonly name?: string;
  readonly id?: string;
  readonly location?: string;
  readonly associations?: readonly TopologyAssociation[];
}

/** Topology of the specified resource group. */
export interface Topology {
  readonly id?: string;
  readonly createdDateTime?: string;
  readonly lastModified?: string;
  readonly resources?: readonly TopologyResource[];
}

/** Parameters that define the representation of topology. */
export interface TopologyParameters {
  readonly targetResourceGroupName?: string;
  readonly targetVirtualNetwork?: SubResource;
  readonly targetSubnet?: SubResource;
}

/** Storage location provided for troubleshoot. */
export interface TroubleshootingProperties {
  readonly storageId: string;
  readonly storagePath: string;
}

/** Parameters that define the resource to troubleshoot. */
export interface TroubleshootingParameters {
  readonly targetResourceId: string;
  readonly properties: TroubleshootingProperties;
}

/** Recommended actions based on discovered issues. */
export interface TroubleshootingRecommendedActions {
  readonly actionId?: string;
  readonly actionUri?: string;
  readonly actionUriText?: string;
  readonly actionText?: string;
}

/** Information gained from troubleshooting of specified resource. */
export interface TroubleshootingDetails {
  readonly id?: string;
  readonly reasonType?: string;
  readonly summary?: string;
  readonly detail?: string;
  readonly recommendedActions?: readonly TroubleshootingRecommendedActions[];
}

/** Troubleshooting information gained from specified resource. */
export interface TroubleshootingResult {
  readonly startTime?: string;
  readonly endTime?: string;
  readonly code?: string;
  readonly results?: readonly TroubleshootingDetails[];
}
