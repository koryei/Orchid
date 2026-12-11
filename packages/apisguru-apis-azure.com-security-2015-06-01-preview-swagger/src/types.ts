/**
 * Wire types of the Azure Security Center management API
 * (`2015-06-01-preview`), transcribed from the OpenAPI document.
 *
 * Every field is optional and readonly: the service may omit anything, and a
 * caller must never mutate a response payload in place.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Describes an Azure resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Describes an Azure resource with a location. */
export interface Location {
  readonly location?: string;
}

/** Describes an Azure resource with a kind. */
export interface Kind {
  readonly kind?: string;
}

/** Error details. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly message?: string;
}

/** Error response structure. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** Security alert properties. */
export interface AlertProperties {
  readonly actionTaken?: string;
  readonly alertDisplayName?: string;
  readonly alertName?: string;
  readonly associatedResource?: string;
  readonly canBeInvestigated?: boolean;
  readonly compromisedEntity?: string;
  readonly confidenceScore?: number;
  readonly description?: string;
  readonly detectedTimeUtc?: string;
  readonly instanceId?: string;
  readonly isIncident?: boolean;
  readonly remediationSteps?: string;
  readonly reportedSeverity?: string;
  readonly reportedTimeUtc?: string;
  readonly state?: string;
  readonly subscriptionId?: string;
  readonly systemSource?: string;
  readonly vendorName?: string;
  readonly workspaceArmId?: string;
}

/** Security alert. */
export interface Alert extends Resource {
  readonly properties?: AlertProperties;
}

/** List of security alerts. */
export interface AlertList {
  readonly nextLink?: string;
  readonly value?: readonly Alert[];
}

/** Describes the allowed traffic between Azure resources. */
export interface AllowedConnectionsResourceProperties {
  readonly calculatedDateTime?: string;
  readonly connectableResources?: readonly ConnectableResource[];
}

/** The resource whose properties describes the allowed traffic between Azure resources. */
export interface AllowedConnectionsResource extends Resource, Location {
  readonly properties?: AllowedConnectionsResourceProperties;
}

/** List of all possible traffic between Azure resources. */
export interface AllowedConnectionsList {
  readonly nextLink?: string;
  readonly value?: readonly AllowedConnectionsResource[];
}

/** Describes the allowed inbound and outbound traffic of an Azure resource. */
export interface ConnectableResource {
  readonly id?: string;
  readonly inboundConnectedResources?: readonly ConnectedResource[];
  readonly outboundConnectedResources?: readonly ConnectedResource[];
}

/** Describes properties of a connected resource. */
export interface ConnectedResource {
  readonly connectedResourceId?: string;
  readonly tcpPorts?: string;
  readonly udpPorts?: string;
}

/** Discovered security solution properties. */
export interface DiscoveredSecuritySolutionProperties {
  readonly offer?: string;
  readonly publisher?: string;
  readonly securityFamily?: string;
  readonly sku?: string;
}

/** Discovered security solution. */
export interface DiscoveredSecuritySolution extends Resource, Location {
  readonly properties?: DiscoveredSecuritySolutionProperties;
}

/** List of discovered security solutions. */
export interface DiscoveredSecuritySolutionList {
  readonly nextLink?: string;
  readonly value?: readonly DiscoveredSecuritySolution[];
}

/** External security solution properties. */
export interface ExternalSecuritySolutionProperties {
  readonly deviceType?: string;
  readonly deviceVendor?: string;
  readonly workspace?: ConnectedWorkspace;
}

/** Represents an OMS workspace to which the solution is connected. */
export interface ConnectedWorkspace {
  readonly id?: string;
}

/** Represents a security solution external to Azure Security Center. */
export interface ExternalSecuritySolution extends Resource, Location, Kind {
  readonly properties?: ExternalSecuritySolutionProperties;
}

/** List of external security solutions. */
export interface ExternalSecuritySolutionList {
  readonly nextLink?: string;
  readonly value?: readonly ExternalSecuritySolution[];
}

/** Port number. */
export type PortNumber = number;

/** JIT network access port rule. */
export interface JitNetworkAccessPortRule {
  readonly allowedSourceAddressPrefix?: string;
  readonly allowedSourceAddressPrefixes?: readonly string[];
  readonly maxRequestAccessDuration?: string;
  readonly number?: PortNumber;
  readonly protocol?: string;
}

/** JIT network access policy virtual machine. */
export interface JitNetworkAccessPolicyVirtualMachine {
  readonly id?: string;
  readonly ports?: readonly JitNetworkAccessPortRule[];
}

/** JIT network access request port. */
export interface JitNetworkAccessRequestPort {
  readonly allowedSourceAddressPrefix?: string;
  readonly allowedSourceAddressPrefixes?: readonly string[];
  readonly endTimeUtc?: string;
  readonly number?: PortNumber;
  readonly status?: string;
  readonly statusReason?: string;
}

/** JIT network access request virtual machine. */
export interface JitNetworkAccessRequestVirtualMachine {
  readonly id?: string;
  readonly ports?: readonly JitNetworkAccessRequestPort[];
}

/** JIT network access request. */
export interface JitNetworkAccessRequest {
  readonly requestor?: string;
  readonly startTimeUtc?: string;
  readonly virtualMachines?: readonly JitNetworkAccessRequestVirtualMachine[];
}

/** JIT network access policy properties. */
export interface JitNetworkAccessPolicyProperties {
  readonly provisioningState?: string;
  readonly requests?: readonly JitNetworkAccessRequest[];
  readonly virtualMachines?: readonly JitNetworkAccessPolicyVirtualMachine[];
}

/** JIT network access policy. */
export interface JitNetworkAccessPolicy extends Resource, Location, Kind {
  readonly properties?: JitNetworkAccessPolicyProperties;
}

/** List of JIT network access policies. */
export interface JitNetworkAccessPoliciesList {
  readonly nextLink?: string;
  readonly value?: readonly JitNetworkAccessPolicy[];
}

/** JIT network access policy initiate port. */
export interface JitNetworkAccessPolicyInitiatePort {
  readonly allowedSourceAddressPrefix?: string;
  readonly endTimeUtc?: string;
  readonly number?: PortNumber;
}

/** JIT network access policy initiate virtual machine. */
export interface JitNetworkAccessPolicyInitiateVirtualMachine {
  readonly id?: string;
  readonly ports?: readonly JitNetworkAccessPolicyInitiatePort[];
}

/** JIT network access policy initiate request body. */
export interface JitNetworkAccessPolicyInitiateRequest {
  readonly virtualMachines?: readonly JitNetworkAccessPolicyInitiateVirtualMachine[];
}

/** ASC location properties. */
export type AscLocationProperties = Record<string, never>;

/** The ASC location of the subscription. */
export interface AscLocation extends Resource {
  readonly properties?: AscLocationProperties;
}

/** List of locations where ASC saves your data. */
export interface AscLocationList {
  readonly nextLink?: string;
  readonly value?: readonly AscLocation[];
}
/** Security task parameters. */
export interface SecurityTaskParameters {
  readonly name?: string;
}

/** Describes properties of a task. */
export interface SecurityTaskProperties {
  readonly creationTimeUtc?: string;
  readonly lastStateChangeTimeUtc?: string;
  readonly securityTaskParameters?: SecurityTaskParameters;
  readonly state?: string;
  readonly subState?: string;
}

/** Security task that we recommend to do in order to strengthen security. */
export interface SecurityTask extends Resource {
  readonly properties?: SecurityTaskProperties;
}

/** List of security task recommendations. */
export interface SecurityTaskList {
  readonly nextLink?: string;
  readonly value?: readonly SecurityTask[];
}

/** Topology single resource child. */
export interface TopologySingleResourceChild {
  readonly resourceId?: string;
}

/** Topology single resource parent. */
export interface TopologySingleResourceParent {
  readonly resourceId?: string;
}

/** One resource of a topology. */
export interface TopologySingleResource {
  readonly children?: readonly TopologySingleResourceChild[];
  readonly location?: string;
  readonly networkZones?: string;
  readonly parents?: readonly TopologySingleResourceParent[];
  readonly recommendationsExist?: boolean;
  readonly resourceId?: string;
  readonly severity?: string;
  readonly topologyScore?: number;
}

/** Topology resource properties. */
export interface TopologyResourceProperties {
  readonly calculatedDateTime?: string;
  readonly topologyResources?: readonly TopologySingleResource[];
}

/** Topology resource. */
export interface TopologyResource extends Resource, Location {
  readonly properties?: TopologyResourceProperties;
}

/** List of topology resources. */
export interface TopologyList {
  readonly nextLink?: string;
  readonly value?: readonly TopologyResource[];
}

/** Security operation display. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Possible operation in the REST API of Microsoft.Security. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
  readonly origin?: string;
}

/** List of possible operations for Microsoft.Security resource provider. */
export interface OperationList {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** Constructor options for the Security Center client. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2015-06-01-preview`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /**
   * OAuth2 refresh callback. It is invoked at most once at a time: concurrent
   * callers share a single in-flight refresh (single-flight mutex).
   */
  refreshToken?: () => Promise<string>;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504, 401 refresh and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound for any single backoff wait in milliseconds (default 2000). */
  maxDelayMs?: number;
  /** Maximum accepted response body size in code units (default 1 MiB). */
  maxResponseBytes?: number;
  /** Maximum accepted response nesting depth (default 32). */
  maxResponseDepth?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** OData query parameters shared by the collection operations. */
export interface ODataParams {
  readonly filter?: string;
  readonly select?: string;
  readonly expand?: string;
}
