/**
 * Public data shapes of the Azure Network Watcher API.
 *
 * These declarations are the shared vocabulary of the generated SDK client and
 * the semantic MCP server, so they live in `@factory/core` and are re-used by
 * the Network Watcher package instead of being duplicated there. Everything
 * here is type-only: the declarations are erased at build time so they cost
 * nothing in the shipped bundle.
 */

/** Provisioning state of a Network Watcher resource. */
export type WatcherProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** Common fields of an Azure resource representation. */
export interface WatcherResourceBase {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Reference to another subresource. */
export interface WatcherSubResource {
  readonly id?: string;
}

/** The network watcher properties. */
export interface NetworkWatcherPropertiesFormat {
  readonly provisioningState?: WatcherProvisioningState;
}

/** Network watcher in a resource group. */
export interface NetworkWatcher extends WatcherResourceBase {
  readonly location: string;
  readonly etag?: string;
  readonly properties?: NetworkWatcherPropertiesFormat;
}

/** List of network watcher resources. */
export interface NetworkWatcherListResult {
  readonly value?: readonly NetworkWatcher[];
}

/** Tags object for patch operations. */
export interface WatcherTagsObject {
  readonly tags?: Record<string, string>;
}

/** Additional context on a connectivity issue. */
export type IssueContext = Record<string, string>;

/** Issue encountered in the process of checking connectivity. */
export interface ConnectivityIssue {
  readonly origin?: "Local" | "Inbound" | "Outbound";
  readonly severity?: "Error" | "Warning";
  readonly type?: string;
  readonly context?: readonly IssueContext[];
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

/** Snapshot of a connection state. */
export interface ConnectionStateSnapshot {
  readonly connectionState?: "Reachable" | "Unreachable" | "Unknown";
  readonly startTime?: string;
  readonly endTime?: string;
  readonly evaluationState?: "NotStarted" | "InProgress" | "Completed";
  readonly hops?: readonly ConnectivityHop[];
}

/** List of connection states snapshots. */
export interface ConnectionMonitorQueryResult {
  readonly states?: readonly ConnectionStateSnapshot[];
}

/** Describes the source of a connection monitor. */
export interface ConnectionMonitorSource {
  readonly resourceId: string;
  readonly port?: number;
}

/** Describes the destination of a connection monitor. */
export interface ConnectionMonitorDestination {
  readonly address?: string;
  readonly port?: number;
  readonly resourceId?: string;
}

/** Parameters that define the operation to create a connection monitor. */
export interface ConnectionMonitorParameters {
  readonly source: ConnectionMonitorSource;
  readonly destination: ConnectionMonitorDestination;
  readonly autoStart?: boolean;
  readonly monitoringIntervalInSeconds?: number;
}

/** Describes the properties of a connection monitor. */
export interface ConnectionMonitorResultProperties extends ConnectionMonitorParameters {
  readonly provisioningState?: WatcherProvisioningState;
  readonly startTime?: string;
  readonly monitoringStatus?: string;
}

/** Parameters that define the operation to create a connection monitor. */
export interface ConnectionMonitor {
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly properties: ConnectionMonitorParameters;
}

/** Information about the connection monitor. */
export interface ConnectionMonitorResult {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly properties?: ConnectionMonitorResultProperties;
}

/** List of connection monitors. */
export interface ConnectionMonitorListResult {
  readonly value?: readonly ConnectionMonitorResult[];
}
