/**
 * Zero-dependency TypeScript SDK for the Azure Network Watcher API
 * (`apisguru-apis-azure.com-network-networkwatcher-2017-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every outbound request is hardened against SSRF/origin override, path
 * traversal, prototype pollution, CRLF header injection, unbounded payloads and
 * credential leakage, and concurrent token refreshes are single-flighted.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers",
    operationId: "NetworkWatchers_ListAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers",
    operationId: "NetworkWatchers_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}",
    operationId: "NetworkWatchers_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}",
    operationId: "NetworkWatchers_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}",
    operationId: "NetworkWatchers_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/configureFlowLog",
    operationId: "NetworkWatchers_SetFlowLogConfiguration",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectivityCheck",
    operationId: "NetworkWatchers_CheckConnectivity",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/ipFlowVerify",
    operationId: "NetworkWatchers_VerifyIPFlow",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/nextHop",
    operationId: "NetworkWatchers_GetNextHop",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures",
    operationId: "PacketCaptures_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}",
    operationId: "PacketCaptures_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}",
    operationId: "PacketCaptures_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}",
    operationId: "PacketCaptures_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}/queryStatus",
    operationId: "PacketCaptures_GetStatus",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}/stop",
    operationId: "PacketCaptures_Stop",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/queryFlowLogStatus",
    operationId: "NetworkWatchers_GetFlowLogStatus",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/queryTroubleshootResult",
    operationId: "NetworkWatchers_GetTroubleshootingResult",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/securityGroupView",
    operationId: "NetworkWatchers_GetVMSecurityRules",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/topology",
    operationId: "NetworkWatchers_GetTopology",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/troubleshoot",
    operationId: "NetworkWatchers_GetTroubleshooting",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** Provisioning state of a Network Watcher resource. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** Status of a connectivity probe. */
export type ConnectionStatus = "Unknown" | "Connected" | "Disconnected" | "Degraded";

/** Protocol accepted by packet capture filters. */
export type PcProtocol = "TCP" | "UDP" | "Any";

/** Status of a packet capture session. */
export type PcStatus = "NotStarted" | "Running" | "Stopped" | "Error" | "Unknown";

/** Error raised by a packet capture session. */
export type PcError = "InternalError" | "AgentStopped" | "CaptureFailed" | "LocalFileFailed" | "StorageFailed";

/** Next hop type returned by the next hop probe. */
export type NextHopType =
  | "Internet"
  | "VirtualAppliance"
  | "VirtualNetworkGateway"
  | "VnetLocal"
  | "HyperNetGateway"
  | "None";

/** Properties of a network watcher resource. */
export interface NetworkWatcherPropertiesFormat {
  readonly provisioningState?: ProvisioningState;
}

/** Network watcher in a resource group. */
export interface NetworkWatcher {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly etag?: string;
  readonly properties?: NetworkWatcherPropertiesFormat;
}

/** List of network watcher resources. */
export interface NetworkWatcherListResult {
  readonly value?: readonly NetworkWatcher[];
}

/** Retention policy parameters for flow logs. */
export interface RetentionPolicyParameters {
  readonly days?: number;
  readonly enabled?: boolean;
}

/** Configuration of flow log. */
export interface FlowLogProperties {
  readonly storageId: string;
  readonly enabled: boolean;
  readonly retentionPolicy?: RetentionPolicyParameters;
}

/** Information on the configuration of flow log. */
export interface FlowLogInformation {
  readonly targetResourceId: string;
  readonly properties: FlowLogProperties;
}

/** Parameters that define a resource to query flow log status. */
export interface FlowLogStatusParameters {
  readonly targetResourceId: string;
}

/** Parameters that define the source of a connection. */
export interface ConnectivitySource {
  readonly resourceId: string;
  readonly port?: number;
}

/** Parameters that define the destination of a connection. */
export interface ConnectivityDestination {
  readonly address?: string;
  readonly port?: number;
  readonly resourceId?: string;
}

/** Parameters that determine how the connectivity check is performed. */
export interface ConnectivityParameters {
  readonly source: ConnectivitySource;
  readonly destination: ConnectivityDestination;
}

/** Information about an issue encountered while checking connectivity. */
export interface ConnectivityIssue {
  readonly origin?: string;
  readonly severity?: string;
  readonly type?: string;
  readonly context?: readonly Record<string, string>[];
}

/** Information about a hop between source and destination. */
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
  readonly connectionStatus?: ConnectionStatus;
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

/** Parameters that define the source and destination endpoint. */
export interface NextHopParameters {
  readonly targetResourceId: string;
  readonly sourceIPAddress: string;
  readonly destinationIPAddress: string;
  readonly targetNicResourceId?: string;
}

/** Information about the next hop from the specified VM. */
export interface NextHopResult {
  readonly nextHopType?: NextHopType;
  readonly nextHopIpAddress?: string;
  readonly routeTableId?: string;
}

/** Filter applied to a packet capture request. */
export interface PacketCaptureFilter {
  readonly protocol?: PcProtocol;
  readonly localIPAddress?: string;
  readonly localPort?: string;
  readonly remoteIPAddress?: string;
  readonly remotePort?: string;
}

/** Storage location for a packet capture session. */
export interface PacketCaptureStorageLocation {
  readonly storageId?: string;
  readonly storagePath?: string;
  readonly filePath?: string;
}

/** Parameters that define the create packet capture operation. */
export interface PacketCaptureParameters {
  readonly target: string;
  readonly bytesToCapturePerPacket?: number;
  readonly totalBytesPerSession?: number;
  readonly timeLimitInSeconds?: number;
  readonly storageLocation: PacketCaptureStorageLocation;
  readonly filters?: readonly PacketCaptureFilter[];
}

/** Packet capture request body. */
export interface PacketCapture {
  readonly properties: PacketCaptureParameters;
}

/** Describes the properties of a packet capture session. */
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
  readonly packetCaptureError?: readonly PcError[];
}

/** Parameters that define the resource to query the troubleshooting result. */
export interface QueryTroubleshootingParameters {
  readonly targetResourceId: string;
}

/** Recommended actions based on discovered issues. */
export interface TroubleshootingRecommendedActions {
  readonly actionId?: string;
  readonly actionUri?: string;
  readonly actionUriText?: string;
  readonly actionText?: string;
}

/** Information gained from troubleshooting of a specified resource. */
export interface TroubleshootingDetails {
  readonly id?: string;
  readonly reasonType?: string;
  readonly summary?: string;
  readonly detail?: string;
  readonly recommendedActions?: readonly TroubleshootingRecommendedActions[];
}

/** Troubleshooting information gained from a specified resource. */
export interface TroubleshootingResult {
  readonly startTime?: string;
  readonly endTime?: string;
  readonly code?: string;
  readonly results?: readonly TroubleshootingDetails[];
}

/** Parameters that define the resource to troubleshoot. */
export interface TroubleshootingProperties {
  readonly storageId: string;
  readonly storagePath: string;
}

/** Parameters that define the resource to troubleshoot. */
export interface TroubleshootingParameters {
  readonly targetResourceId: string;
  readonly properties: TroubleshootingProperties;
}

/** Parameters that define the VM to check security groups for. */
export interface SecurityGroupViewParameters {
  readonly targetResourceId: string;
}

/** Network security rule reference. */
export interface SecurityRule {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: {
    readonly protocol?: string;
    readonly access?: string;
    readonly direction?: string;
    readonly priority?: number;
    readonly description?: string;
    readonly provisioningState?: string;
    readonly sourceAddressPrefix?: string;
    readonly sourcePortRange?: string;
    readonly destinationAddressPrefix?: string;
    readonly destinationPortRange?: string;
  };
}

/** All security rules associated with a network interface. */
export interface SecurityRuleAssociations {
  readonly networkInterfaceAssociation?: NetworkInterfaceAssociation;
  readonly subnetAssociation?: SubnetAssociation;
  readonly defaultSecurityRules?: readonly SecurityRule[];
  readonly effectiveSecurityRules?: readonly Record<string, unknown>[];
}

/** Network interface and its custom security rules. */
export interface NetworkInterfaceAssociation {
  readonly id?: string;
  readonly securityRules?: readonly SecurityRule[];
}

/** Subnet and its custom security rules. */
export interface SubnetAssociation {
  readonly id?: string;
  readonly securityRules?: readonly SecurityRule[];
}

/** Network interface and all its associated security rules. */
export interface SecurityGroupNetworkInterface {
  readonly id?: string;
  readonly securityRuleAssociations?: SecurityRuleAssociations;
}

/** Information about security rules applied to the specified VM. */
export interface SecurityGroupViewResult {
  readonly networkInterfaces?: readonly SecurityGroupNetworkInterface[];
}

/** Parameters that define the representation of topology. */
export interface TopologyParameters {
  readonly targetResourceGroupName: string;
}

/** Association of a child resource with a parent resource. */
export interface TopologyAssociation {
  readonly name?: string;
  readonly resourceId?: string;
  readonly associationType?: "Associated" | "Contains";
}

/** Network resource topology information for a resource group. */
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

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
  apiVersion?: string;
}

/** Subscription scoped parameters. */
export interface SubscriptionParams {
  subscriptionId: string;
}

/** Subscription + resource group scoped parameters. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Subscription + resource group + network watcher scoped parameters. */
export interface NetworkWatcherParams extends ResourceGroupParams {
  networkWatcherName: string;
}

/** Subscription + resource group + network watcher + packet capture scoped parameters. */
export interface PacketCaptureParams extends NetworkWatcherParams {
  packetCaptureName: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME_RE = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const CREDENTIAL_RE = /(bearer\s+)[^\s"',}]+/gi;
const TOKEN_QUERY_RE = /([?&](?:access_token|api[-_]?key|token|sig|signature|password|secret)=)[^&#\s"']+/gi;
const MAX_PAYLOAD_BYTES = 1_048_576;
const MAX_NESTING_DEPTH = 64;
const MAX_NODES = 10_000;
const REDACTED = "[REDACTED]";

const SUB_BASE = "/subscriptions/{subscriptionId}";
const WATCHERS = `${SUB_BASE}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers`;
const WATCHER = `${WATCHERS}/{networkWatcherName}`;
const CAPTURES = `${WATCHER}/packetCaptures`;
const CAPTURE = `${CAPTURES}/{packetCaptureName}`;

/** Remove bearer tokens and credential query values from free-form text. */
export function redactSecrets(text: string): string {
  return text.replace(CREDENTIAL_RE, `$1${REDACTED}`).replace(TOKEN_QUERY_RE, `$1${REDACTED}`);
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME_RE.test(name)) {
    throw new Error(`Invalid header name: ${name}`);
  }
  for (const segment of name.toLowerCase().split("-")) {
    if (FORBIDDEN_KEYS.has(segment)) {
      throw new Error(`Unsafe header name: ${name}`);
    }
  }
  return name;
}

function sanitizePathParam(value: PathValue): string {
  if (typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean") {
    throw new Error("Unsafe path parameter type");
  }
  const raw = String(value);
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    decoded = raw;
  }
  for (const candidate of [raw, decoded]) {
    const normalized = candidate.replace(/\\/g, "/").toLowerCase();
    if (
      normalized.includes("..") ||
      normalized.includes("/") ||
      normalized.includes("\u0000") ||
      /[\r\n]/.test(normalized)
    ) {
      throw new Error(`Unsafe path parameter: ${redactSecrets(raw)}`);
    }
  }
  return encodeURIComponent(raw);
}

function sanitizeQueryKey(key: string): string {
  if (FORBIDDEN_KEYS.has(key) || !/^[A-Za-z0-9_.-]+$/.test(key)) {
    throw new Error(`Unsafe query parameter name: ${key}`);
  }
  return key;
}

function sanitizeQueryValue(key: string, value: QueryValue): string {
  const text = String(value);
  if (/[\r\n\u0000]/.test(text)) {
    throw new Error(`Unsafe query parameter value for ${key}`);
  }
  return text;
}

/** Assert a document carries no prototype-pollution keys. */
export function assertNoPrototypePollution(value: unknown): void {
  const stack: unknown[] = [value];
  const seen = new Set<object>();
  let visited = 0;
  while (stack.length > 0) {
    const current = stack.pop();
    visited += 1;
    if (visited > MAX_NODES) {
      throw new Error("Payload rejected: structure too large");
    }
    if (current === null || typeof current !== "object") {
      continue;
    }
    if (seen.has(current)) {
      continue;
    }
    seen.add(current);
    for (const key of Object.keys(current)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Prototype pollution attempt detected on key "${key}"`);
      }
      stack.push((current as Record<string, unknown>)[key]);
    }
  }
}

function measureNesting(value: unknown): void {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 1 }];
  let visited = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) {
      break;
    }
    visited += 1;
    if (visited > MAX_NODES) {
      throw new Error("Payload rejected: structure too large");
    }
    if (entry.depth > MAX_NESTING_DEPTH) {
      throw new Error(`Payload rejected: nesting deeper than ${MAX_NESTING_DEPTH}`);
    }
    const node = entry.node;
    if (node !== null && typeof node === "object") {
      for (const child of Object.values(node)) {
        stack.push({ node: child, depth: entry.depth + 1 });
      }
    }
  }
}

/** Serialize a request body, rejecting cyclic, overly nested or oversized payloads. */
export function serializeBody(body: unknown): string {
  measureNesting(body);
  let payload: string;
  try {
    payload = JSON.stringify(body);
  } catch {
    throw new Error("Payload rejected: not JSON serializable");
  }
  if (typeof payload !== "string") {
    throw new Error("Payload rejected: not JSON serializable");
  }
  if (Buffer.byteLength(payload, "utf8") > MAX_PAYLOAD_BYTES) {
    throw new Error(`Payload rejected: larger than ${MAX_PAYLOAD_BYTES} bytes`);
  }
  return payload;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    const parsed: unknown = JSON.parse(text);
    assertNoPrototypePollution(parsed);
    return parsed;
  } catch (error) {
    if (ok) {
      const reason = error instanceof Error ? redactSecrets(error.message) : "invalid JSON";
      throw new ApiError(`Malformed JSON response: ${reason}`, status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Network Watcher API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const watchers = await client.networkWatchersListAll(subscriptionId);
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private inflightToken: Promise<string | undefined> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username || base.password) {
      throw new Error("Credentials in base URL are not allowed");
    }
    assertNoPrototypePollution(pathParams);
    assertNoPrototypePollution(query);
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      if (!Object.hasOwn(pathParams, key)) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const baseSegments = basePath.split("/").filter(Boolean).length;
    const expectedSegments = baseSegments + relative.split("/").filter(Boolean).length;
    if (url.pathname.split("/").filter(Boolean).length !== expectedSegments) {
      throw new Error("URL path traversal detected (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(sanitizeQueryKey(key), sanitizeQueryValue(key, value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers` */
  async networkWatchersListAll(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<NetworkWatcherListResult> {
    return this.request<NetworkWatcherListResult>("GET", `${SUB_BASE}/providers/Microsoft.Network/networkWatchers`, {
      subscriptionId,
    }, {}, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers` */
  async networkWatchersList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<NetworkWatcherListResult> {
    return this.request<NetworkWatcherListResult>("GET", WATCHERS, this.groupPath(params), {}, options);
  }

  /** `DELETE .../networkWatchers/{networkWatcherName}` */
  async networkWatchersDelete(params: NetworkWatcherParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", WATCHER, this.watcherPath(params), {}, options);
  }

  /** `GET .../networkWatchers/{networkWatcherName}` */
  async networkWatchersGet(
    params: NetworkWatcherParams,
    options: RequestOptions = {}
  ): Promise<NetworkWatcher> {
    return this.request<NetworkWatcher>("GET", WATCHER, this.watcherPath(params), {}, options);
  }

  /** `PUT .../networkWatchers/{networkWatcherName}` */
  async networkWatchersCreateOrUpdate(
    params: NetworkWatcherParams,
    body: NetworkWatcher,
    options: RequestOptions = {}
  ): Promise<NetworkWatcher> {
    return this.request<NetworkWatcher>("PUT", WATCHER, this.watcherPath(params), {}, options, body);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/configureFlowLog` */
  async networkWatchersSetFlowLogConfiguration(
    params: NetworkWatcherParams,
    body: FlowLogInformation,
    options: RequestOptions = {}
  ): Promise<FlowLogInformation> {
    return this.request<FlowLogInformation>(
      "POST",
      `${WATCHER}/configureFlowLog`,
      this.watcherPath(params),
      {},
      options,
      body
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/connectivityCheck` */
  async networkWatchersCheckConnectivity(
    params: NetworkWatcherParams,
    body: ConnectivityParameters,
    options: RequestOptions = {}
  ): Promise<ConnectivityInformation> {
    return this.request<ConnectivityInformation>(
      "POST",
      `${WATCHER}/connectivityCheck`,
      this.watcherPath(params),
      {},
      options,
      body
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/ipFlowVerify` */
  async networkWatchersVerifyIPFlow(
    params: NetworkWatcherParams,
    body: VerificationIPFlowParameters,
    options: RequestOptions = {}
  ): Promise<VerificationIPFlowResult> {
    return this.request<VerificationIPFlowResult>(
      "POST",
      `${WATCHER}/ipFlowVerify`,
      this.watcherPath(params),
      {},
      options,
      body
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/nextHop` */
  async networkWatchersGetNextHop(
    params: NetworkWatcherParams,
    body: NextHopParameters,
    options: RequestOptions = {}
  ): Promise<NextHopResult> {
    return this.request<NextHopResult>(
      "POST",
      `${WATCHER}/nextHop`,
      this.watcherPath(params),
      {},
      options,
      body
    );
  }

  /** `GET .../networkWatchers/{networkWatcherName}/packetCaptures` */
  async packetCapturesList(
    params: NetworkWatcherParams,
    options: RequestOptions = {}
  ): Promise<PacketCaptureListResult> {
    return this.request<PacketCaptureListResult>("GET", CAPTURES, this.watcherPath(params), {}, options);
  }

  /** `DELETE .../packetCaptures/{packetCaptureName}` */
  async packetCapturesDelete(params: PacketCaptureParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", CAPTURE, this.capturePath(params), {}, options);
  }

  /** `GET .../packetCaptures/{packetCaptureName}` */
  async packetCapturesGet(
    params: PacketCaptureParams,
    options: RequestOptions = {}
  ): Promise<PacketCaptureResult> {
    return this.request<PacketCaptureResult>("GET", CAPTURE, this.capturePath(params), {}, options);
  }

  /** `PUT .../packetCaptures/{packetCaptureName}` */
  async packetCapturesCreate(
    params: PacketCaptureParams,
    body: PacketCapture,
    options: RequestOptions = {}
  ): Promise<PacketCaptureResult> {
    return this.request<PacketCaptureResult>("PUT", CAPTURE, this.capturePath(params), {}, options, body);
  }

  /** `POST .../packetCaptures/{packetCaptureName}/queryStatus` */
  async packetCapturesGetStatus(
    params: PacketCaptureParams,
    options: RequestOptions = {}
  ): Promise<PacketCaptureQueryStatusResult> {
    return this.request<PacketCaptureQueryStatusResult>(
      "POST",
      `${CAPTURE}/queryStatus`,
      this.capturePath(params),
      {},
      options
    );
  }

  /** `POST .../packetCaptures/{packetCaptureName}/stop` */
  async packetCapturesStop(params: PacketCaptureParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${CAPTURE}/stop`, this.capturePath(params), {}, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/queryFlowLogStatus` */
  async networkWatchersGetFlowLogStatus(
    params: NetworkWatcherParams,
    body: FlowLogStatusParameters,
    options: RequestOptions = {}
  ): Promise<FlowLogInformation> {
    return this.request<FlowLogInformation>(
      "POST",
      `${WATCHER}/queryFlowLogStatus`,
      this.watcherPath(params),
      {},
      options,
      body
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/queryTroubleshootResult` */
  async networkWatchersGetTroubleshootingResult(
    params: NetworkWatcherParams,
    body: QueryTroubleshootingParameters,
    options: RequestOptions = {}
  ): Promise<TroubleshootingResult> {
    return this.request<TroubleshootingResult>(
      "POST",
      `${WATCHER}/queryTroubleshootResult`,
      this.watcherPath(params),
      {},
      options,
      body
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/securityGroupView` */
  async networkWatchersGetVMSecurityRules(
    params: NetworkWatcherParams,
    body: SecurityGroupViewParameters,
    options: RequestOptions = {}
  ): Promise<SecurityGroupViewResult> {
    return this.request<SecurityGroupViewResult>(
      "POST",
      `${WATCHER}/securityGroupView`,
      this.watcherPath(params),
      {},
      options,
      body
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/topology` */
  async networkWatchersGetTopology(
    params: NetworkWatcherParams,
    body: TopologyParameters,
    options: RequestOptions = {}
  ): Promise<Topology> {
    return this.request<Topology>(
      "POST",
      `${WATCHER}/topology`,
      this.watcherPath(params),
      {},
      options,
      body
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/troubleshoot` */
  async networkWatchersGetTroubleshooting(
    params: NetworkWatcherParams,
    body: TroubleshootingParameters,
    options: RequestOptions = {}
  ): Promise<TroubleshootingResult> {
    return this.request<TroubleshootingResult>(
      "POST",
      `${WATCHER}/troubleshoot`,
      this.watcherPath(params),
      {},
      options,
      body
    );
  }

  private groupPath(params: ResourceGroupParams): Record<string, PathValue> {
    return { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName };
  }

  private watcherPath(params: NetworkWatcherParams): Record<string, PathValue> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      networkWatcherName: params.networkWatcherName,
    };
  }

  private capturePath(params: PacketCaptureParams): Record<string, PathValue> {
    return {
      ...this.watcherPath(params),
      packetCaptureName: params.packetCaptureName,
    };
  }

  /** Resolve the bearer token once per in-flight refresh (mutex against token races). */
  private async resolveToken(): Promise<string | undefined> {
    const source = this.accessToken;
    if (typeof source !== "function") {
      return source;
    }
    if (this.inflightToken === null) {
      const pending = (async (): Promise<string | undefined> => {
        try {
          return await source();
        } finally {
          this.inflightToken = null;
        }
      })();
      this.inflightToken = pending;
    }
    return this.inflightToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = serializeBody(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error instanceof Error ? new Error(redactSecrets(error.message)) : error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(redactSecrets(lastError.message));
    }
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
