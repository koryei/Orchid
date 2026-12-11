/**
 * Zero-dependency TypeScript SDK for the Azure Network Watcher management API
 * (`apisguru-apis-azure.com-network-networkwatcher-2016-12-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const WATCHERS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}";
const CAPTURES = `${WATCHERS}/packetCaptures/{packetCaptureName}`;

/** 100% of the operations defined in the Network Watcher OpenAPI document. */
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
  { method: "DELETE", path: WATCHERS, operationId: "NetworkWatchers_Delete" },
  { method: "GET", path: WATCHERS, operationId: "NetworkWatchers_Get" },
  { method: "PUT", path: WATCHERS, operationId: "NetworkWatchers_CreateOrUpdate" },
  { method: "POST", path: `${WATCHERS}/configureFlowLog`, operationId: "NetworkWatchers_SetFlowLogConfiguration" },
  { method: "POST", path: `${WATCHERS}/ipFlowVerify`, operationId: "NetworkWatchers_VerifyIPFlow" },
  { method: "POST", path: `${WATCHERS}/nextHop`, operationId: "NetworkWatchers_GetNextHop" },
  {
    method: "GET",
    path: `${WATCHERS}/packetCaptures`,
    operationId: "PacketCaptures_List",
  },
  { method: "DELETE", path: CAPTURES, operationId: "PacketCaptures_Delete" },
  { method: "GET", path: CAPTURES, operationId: "PacketCaptures_Get" },
  { method: "PUT", path: CAPTURES, operationId: "PacketCaptures_Create" },
  { method: "POST", path: `${CAPTURES}/queryStatus`, operationId: "PacketCaptures_GetStatus" },
  { method: "POST", path: `${CAPTURES}/stop`, operationId: "PacketCaptures_Stop" },
  { method: "POST", path: `${WATCHERS}/queryFlowLogStatus`, operationId: "NetworkWatchers_GetFlowLogStatus" },
  {
    method: "POST",
    path: `${WATCHERS}/queryTroubleshootResult`,
    operationId: "NetworkWatchers_GetTroubleshootingResult",
  },
  { method: "POST", path: `${WATCHERS}/securityGroupView`, operationId: "NetworkWatchers_GetVMSecurityRules" },
  { method: "POST", path: `${WATCHERS}/topology`, operationId: "NetworkWatchers_GetTopology" },
  { method: "POST", path: `${WATCHERS}/troubleshoot`, operationId: "NetworkWatchers_GetTroubleshooting" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Provisioning state of a Network Watcher resource. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** Common Azure resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** The network watcher properties. */
export interface NetworkWatcherPropertiesFormat {
  readonly provisioningState?: ProvisioningState;
}

/** Network watcher in a resource group. */
export interface NetworkWatcher extends Resource {
  readonly etag?: string;
  readonly properties?: NetworkWatcherPropertiesFormat;
}

/** List of network watcher resources. */
export interface NetworkWatcherListResult {
  readonly value?: readonly NetworkWatcher[];
}

/** Parameters that define the retention policy for a flow log. */
export interface RetentionPolicyParameters {
  readonly days?: number;
  readonly enabled?: boolean;
}

/** Parameters that define the configuration of a flow log. */
export interface FlowLogProperties {
  readonly storageId: string;
  readonly enabled: boolean;
  readonly retentionPolicy?: RetentionPolicyParameters;
}

/** Information on the configuration of a flow log. */
export interface FlowLogInformation {
  readonly targetResourceId: string;
  readonly properties: FlowLogProperties;
}

/** Parameters that define a resource to query flow log status. */
export interface FlowLogStatusParameters {
  readonly targetResourceId: string;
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

/** The information about next hop from the specified VM. */
export interface NextHopResult {
  readonly nextHopIpAddress?: string;
  readonly nextHopType?: "Internet" | "VirtualAppliance" | "VirtualNetworkGateway" | "VnetLocal" | "HyperNetGateway" | "None";
  readonly routeTableId?: string;
}

/** Filter applied to a packet capture request. */
export interface PacketCaptureFilter {
  readonly localIPAddress?: string;
  readonly localPort?: string;
  readonly protocol?: "TCP" | "UDP" | "Any";
  readonly remoteIPAddress?: string;
  readonly remotePort?: string;
}

/** Storage location for a packet capture session. */
export interface PacketCaptureStorageLocation {
  readonly filePath?: string;
  readonly storageId?: string;
  readonly storagePath?: string;
}

/** Parameters that define the create packet capture operation. */
export interface PacketCaptureParameters {
  readonly target: string;
  readonly storageLocation: PacketCaptureStorageLocation;
  readonly bytesToCapturePerPacket?: number;
  readonly filters?: readonly PacketCaptureFilter[];
  readonly timeLimitInSeconds?: number;
  readonly totalBytesPerSession?: number;
}

/** Packet capture request payload. */
export interface PacketCapture {
  readonly properties: PacketCaptureParameters;
}

/** Describes the properties of a packet capture session. */
export interface PacketCaptureResultProperties extends PacketCaptureParameters {
  readonly provisioningState?: ProvisioningState;
}

/** Information about a packet capture session. */
export interface PacketCaptureResult {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: PacketCaptureResultProperties;
}

/** List of packet capture sessions. */
export interface PacketCaptureListResult {
  readonly value?: readonly PacketCaptureResult[];
}

/** Packet capture error identifiers. */
export type PcError = "InternalError" | "AgentStopped" | "CaptureFailed" | "LocalFileFailed" | "StorageFailed";

/** Packet capture session status. */
export type PcStatus = "NotStarted" | "Running" | "Stopped" | "Error" | "Unknown";

/** Status of a packet capture session. */
export interface PacketCaptureQueryStatusResult {
  readonly captureStartTime?: string;
  readonly id?: string;
  readonly name?: string;
  readonly packetCaptureError?: readonly PcError[];
  readonly packetCaptureStatus?: PcStatus;
  readonly stopReason?: string;
}

/** Parameters that define the resource to query the troubleshooting result. */
export interface QueryTroubleshootingParameters {
  readonly targetResourceId: string;
}

/** Parameters that define the VM to check security groups for. */
export interface SecurityGroupViewParameters {
  readonly targetResourceId: string;
}

/** Network security rule properties. */
export interface SecurityRuleProperties {
  readonly access: "Allow" | "Deny";
  readonly direction: "Inbound" | "Outbound";
  readonly protocol: "Tcp" | "Udp" | "*";
  readonly sourceAddressPrefix: string;
  readonly destinationAddressPrefix: string;
  readonly description?: string;
  readonly destinationPortRange?: string;
  readonly priority?: number;
  readonly provisioningState?: string;
  readonly sourcePortRange?: string;
}

/** Network security rule. */
export interface SecurityRule extends Resource {
  readonly etag?: string;
  readonly properties?: SecurityRuleProperties;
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

/** Effective network security rule. */
export interface EffectiveSecurityRule {
  readonly access?: "Allow" | "Deny";
  readonly destinationAddressPrefix?: string;
  readonly destinationPortRange?: string;
  readonly direction?: "Inbound" | "Outbound";
  readonly expandedDestinationAddressPrefix?: readonly string[];
  readonly expandedSourceAddressPrefix?: readonly string[];
  readonly name?: string;
  readonly priority?: number;
  readonly protocol?: "Tcp" | "Udp" | "*";
  readonly sourceAddressPrefix?: string;
  readonly sourcePortRange?: string;
}

/** All security rules associated with the network interface. */
export interface SecurityRuleAssociations {
  readonly defaultSecurityRules?: readonly SecurityRule[];
  readonly effectiveSecurityRules?: readonly EffectiveSecurityRule[];
  readonly networkInterfaceAssociation?: NetworkInterfaceAssociation;
  readonly subnetAssociation?: SubnetAssociation;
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
  readonly associationType?: "Associated" | "Contains";
  readonly name?: string;
  readonly resourceId?: string;
}

/** The network resource topology information for the given resource group. */
export interface TopologyResource {
  readonly associations?: readonly TopologyAssociation[];
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
}

/** Topology of the specified resource group. */
export interface Topology {
  readonly createdDateTime?: string;
  readonly id?: string;
  readonly lastModified?: string;
  readonly resources?: readonly TopologyResource[];
}

/** Parameters that define the representation of topology. */
export interface TopologyParameters {
  readonly targetResourceGroupName: string;
}

/** Recommended actions based on discovered issues. */
export interface TroubleshootingRecommendedActions {
  readonly actionId?: string;
  readonly actionText?: string;
  readonly actionUri?: string;
  readonly actionUriText?: string;
}

/** Information gained from troubleshooting of a specified resource. */
export interface TroubleshootingDetails {
  readonly detail?: string;
  readonly id?: string;
  readonly reasonType?: string;
  readonly recommendedActions?: readonly TroubleshootingRecommendedActions[];
  readonly summary?: string;
}

/** Troubleshooting information gained from a specified resource. */
export interface TroubleshootingResult {
  readonly code?: string;
  readonly endTime?: string;
  readonly results?: readonly TroubleshootingDetails[];
  readonly startTime?: string;
}

/** Storage location provided for troubleshooting. */
export interface TroubleshootingProperties {
  readonly storageId: string;
  readonly storagePath: string;
}

/** Parameters that define the resource to troubleshoot. */
export interface TroubleshootingParameters {
  readonly targetResourceId: string;
  readonly properties: TroubleshootingProperties;
}

/** Constructor options for {@link NetworkWatcherClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2016-12-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
  readonly signal?: AbortSignal;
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
const DEFAULT_API_VERSION = "2016-12-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
/** Cap on the depth of nested JSON accepted from the wire (deep-nesting DoS guard). */
const MAX_DEPTH = 32;
/** Cap on the number of nodes accepted from a single JSON document (oversized payload guard). */
const MAX_NODES = 20_000;
/** Cap on header values so a hostile header cannot bloat the request. */
const MAX_HEADER_LENGTH = 8_192;

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

/** Keys that would rewrite an object prototype when merged into one. */
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Deep-copy a value into null-prototype containers, dropping `__proto__`,
 * `constructor` and `prototype` keys so JSON input can never pollute a prototype.
 */
export function sanitizeJson(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeJson(entry));
  }
  if (!isPlainObject(value)) {
    return value;
  }
  const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const [key, entry] of Object.entries(value)) {
    if (!UNSAFE_KEYS.has(key)) {
      out[key] = sanitizeJson(entry);
    }
  }
  return out;
}

/** Reject CR/LF (and NUL) in a header value; header values can never smuggle a second line. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (value.length > MAX_HEADER_LENGTH) {
    throw new Error("Header value too long");
  }
  return value;
}

/** Reject header names that are not RFC 7230 tokens. */
function sanitizeHeaderName(name: string): string {
  if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Reject a single path segment that could escape its position in the URL. */
function checkSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    throw new Error(`Malformed path parameter: ${key}`);
  }
  if (decoded === "." || decoded === ".." || /[\\/]/.test(decoded) || /[\u0000-\u001f]/.test(decoded)) {
    throw new Error(`Path traversal segment rejected: ${key}`);
  }
  return value;
}

function encodeSegment(key: string, value: string): string {
  return encodeURIComponent(checkSegment(key, value));
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, rawKey: string) => {
    const key = rawKey.trim();
    return encodeSegment(key, params[key] ?? "");
  });
}

/** Bound the depth and size of parsed JSON so a hostile payload cannot exhaust the stack. */
function assertBounded(value: unknown): void {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_NODES) {
      throw new Error("Response payload too large");
    }
    if (current.depth > MAX_DEPTH) {
      throw new Error("Response payload nested too deeply");
    }
    const node = current.node;
    if (Array.isArray(node)) {
      for (const entry of node) {
        stack.push({ node: entry, depth: current.depth + 1 });
      }
    } else if (isPlainObject(node)) {
      for (const entry of Object.values(node)) {
        stack.push({ node: entry, depth: current.depth + 1 });
      }
    }
  }
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
  assertBounded(parsed);
  return sanitizeJson(parsed);
}

/**
 * Typed client for the Azure Network Watcher management API.
 *
 * @example
 * const client = new NetworkWatcherClient({ token: process.env.AZURE_TOKEN });
 * const watchers = await client.listNetworkWatchers(subscriptionId, "rg");
 */
export class NetworkWatcherClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private token: string | undefined;
  private readonly extraHeaders: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private refreshInFlight: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.extraHeaders = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Replace the bearer token (e.g. after an OAuth refresh). */
  setToken(token: string | undefined): void {
    this.token = token;
  }

  /** Drop the bearer token from memory. */
  clearToken(): void {
    this.token = undefined;
  }

  /**
   * Single-flight token refresh: concurrent callers share one in-flight refresh
   * so a token exchange can never race with itself.
   */
  refreshToken(provider: () => Promise<string>): Promise<string> {
    if (this.refreshInFlight === null) {
      const pending = provider()
        .then((token) => {
          this.token = token;
          return token;
        })
        .finally(() => {
          this.refreshInFlight = null;
        });
      this.refreshInFlight = pending;
    }
    return this.refreshInFlight;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseUrl = new URL(base);
    if (baseUrl.username !== "" || baseUrl.password !== "") {
      throw new Error("Credentials in base URL are not allowed");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.hostname !== baseUrl.hostname || url.port !== baseUrl.port) {
      throw new Error("URL host override blocked (SSRF)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (!/^[A-Za-z0-9_.-]+$/.test(key)) {
        throw new Error("Invalid query parameter name");
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, sanitizeHeaderValue(String(value)));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers` - all watchers by subscription. */
  async listAllNetworkWatchers(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<NetworkWatcherListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers", {
      subscriptionId,
    });
    return this.send<NetworkWatcherListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers` - all watchers by resource group. */
  async listNetworkWatchers(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<NetworkWatcherListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers",
      { subscriptionId, resourceGroupName }
    );
    return this.send<NetworkWatcherListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../networkWatchers/{networkWatcherName}` - deletes a network watcher. */
  async deleteNetworkWatcher(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(WATCHERS, { subscriptionId, resourceGroupName, networkWatcherName });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../networkWatchers/{networkWatcherName}` - gets a network watcher. */
  async getNetworkWatcher(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    options: RequestOptions = {}
  ): Promise<NetworkWatcher> {
    const path = fillPath(WATCHERS, { subscriptionId, resourceGroupName, networkWatcherName });
    return this.send<NetworkWatcher>("GET", path, { signal: options.signal });
  }

  /** `PUT .../networkWatchers/{networkWatcherName}` - creates or updates a network watcher. */
  async createOrUpdateNetworkWatcher(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: NetworkWatcher,
    options: RequestOptions = {}
  ): Promise<NetworkWatcher> {
    const path = fillPath(WATCHERS, { subscriptionId, resourceGroupName, networkWatcherName });
    return this.send<NetworkWatcher>("PUT", path, { body, signal: options.signal });
  }

  /** `POST .../configureFlowLog` - configures flow logging on a resource. */
  async setFlowLogConfiguration(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: FlowLogInformation,
    options: RequestOptions = {}
  ): Promise<FlowLogInformation> {
    const path = fillPath(`${WATCHERS}/configureFlowLog`, { subscriptionId, resourceGroupName, networkWatcherName });
    return this.send<FlowLogInformation>("POST", path, { body, signal: options.signal });
  }

  /** `POST .../ipFlowVerify` - verifies the IP flow against the configured NSG rules. */
  async verifyIpFlow(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: VerificationIPFlowParameters,
    options: RequestOptions = {}
  ): Promise<VerificationIPFlowResult> {
    const path = fillPath(`${WATCHERS}/ipFlowVerify`, { subscriptionId, resourceGroupName, networkWatcherName });
    return this.send<VerificationIPFlowResult>("POST", path, { body, signal: options.signal });
  }

  /** `POST .../nextHop` - gets the next hop from the specified VM. */
  async getNextHop(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: NextHopParameters,
    options: RequestOptions = {}
  ): Promise<NextHopResult> {
    const path = fillPath(`${WATCHERS}/nextHop`, { subscriptionId, resourceGroupName, networkWatcherName });
    return this.send<NextHopResult>("POST", path, { body, signal: options.signal });
  }

  /** `GET .../packetCaptures` - lists packet capture sessions. */
  async listPacketCaptures(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    options: RequestOptions = {}
  ): Promise<PacketCaptureListResult> {
    const path = fillPath(`${WATCHERS}/packetCaptures`, { subscriptionId, resourceGroupName, networkWatcherName });
    return this.send<PacketCaptureListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../packetCaptures/{packetCaptureName}` - deletes a packet capture session. */
  async deletePacketCapture(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    packetCaptureName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(CAPTURES, { subscriptionId, resourceGroupName, networkWatcherName, packetCaptureName });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../packetCaptures/{packetCaptureName}` - gets a packet capture session. */
  async getPacketCapture(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    packetCaptureName: string,
    options: RequestOptions = {}
  ): Promise<PacketCaptureResult> {
    const path = fillPath(CAPTURES, { subscriptionId, resourceGroupName, networkWatcherName, packetCaptureName });
    return this.send<PacketCaptureResult>("GET", path, { signal: options.signal });
  }

  /** `PUT .../packetCaptures/{packetCaptureName}` - creates and starts a packet capture. */
  async createPacketCapture(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    packetCaptureName: string,
    body: PacketCapture,
    options: RequestOptions = {}
  ): Promise<PacketCaptureResult> {
    const path = fillPath(CAPTURES, { subscriptionId, resourceGroupName, networkWatcherName, packetCaptureName });
    return this.send<PacketCaptureResult>("PUT", path, { body, signal: options.signal });
  }

  /** `POST .../packetCaptures/{packetCaptureName}/queryStatus` - queries the capture status. */
  async getPacketCaptureStatus(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    packetCaptureName: string,
    options: RequestOptions = {}
  ): Promise<PacketCaptureQueryStatusResult> {
    const path = fillPath(`${CAPTURES}/queryStatus`, {
      subscriptionId,
      resourceGroupName,
      networkWatcherName,
      packetCaptureName,
    });
    return this.send<PacketCaptureQueryStatusResult>("POST", path, { signal: options.signal });
  }

  /** `POST .../packetCaptures/{packetCaptureName}/stop` - stops a packet capture session. */
  async stopPacketCapture(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    packetCaptureName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(`${CAPTURES}/stop`, {
      subscriptionId,
      resourceGroupName,
      networkWatcherName,
      packetCaptureName,
    });
    await this.sendRaw("POST", path, { signal: options.signal });
  }

  /** `POST .../queryFlowLogStatus` - queries the flow log status of a resource. */
  async getFlowLogStatus(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: FlowLogStatusParameters,
    options: RequestOptions = {}
  ): Promise<FlowLogInformation> {
    const path = fillPath(`${WATCHERS}/queryFlowLogStatus`, {
      subscriptionId,
      resourceGroupName,
      networkWatcherName,
    });
    return this.send<FlowLogInformation>("POST", path, { body, signal: options.signal });
  }

  /** `POST .../queryTroubleshootResult` - gets the last troubleshooting result. */
  async getTroubleshootingResult(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: QueryTroubleshootingParameters,
    options: RequestOptions = {}
  ): Promise<TroubleshootingResult> {
    const path = fillPath(`${WATCHERS}/queryTroubleshootResult`, {
      subscriptionId,
      resourceGroupName,
      networkWatcherName,
    });
    return this.send<TroubleshootingResult>("POST", path, { body, signal: options.signal });
  }

  /** `POST .../securityGroupView` - gets effective security group rules on a VM. */
  async getVmSecurityRules(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: SecurityGroupViewParameters,
    options: RequestOptions = {}
  ): Promise<SecurityGroupViewResult> {
    const path = fillPath(`${WATCHERS}/securityGroupView`, { subscriptionId, resourceGroupName, networkWatcherName });
    return this.send<SecurityGroupViewResult>("POST", path, { body, signal: options.signal });
  }

  /** `POST .../topology` - gets the network topology of a resource group. */
  async getTopology(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: TopologyParameters,
    options: RequestOptions = {}
  ): Promise<Topology> {
    const path = fillPath(`${WATCHERS}/topology`, { subscriptionId, resourceGroupName, networkWatcherName });
    return this.send<Topology>("POST", path, { body, signal: options.signal });
  }

  /** `POST .../troubleshoot` - initiates troubleshooting on a resource. */
  async getTroubleshooting(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: TroubleshootingParameters,
    options: RequestOptions = {}
  ): Promise<TroubleshootingResult> {
    const path = fillPath(`${WATCHERS}/troubleshoot`, { subscriptionId, resourceGroupName, networkWatcherName });
    return this.send<TroubleshootingResult>("POST", path, { body, signal: options.signal });
  }

  /** Redact the bearer token from any text that may reach a caller or a log. */
  private redact(text: string): string {
    const token = this.token;
    if (token === undefined || token.length === 0) {
      return text;
    }
    return text.split(token).join("[REDACTED]");
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(sanitizeJson(options.body));
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.extraHeaders)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = this.token;
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(this.redact(`HTTP ${response.status} for ${method} ${path}`), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        const message = error instanceof Error ? this.redact(error.message) : "Request failed";
        throw new Error(this.redact(`Request failed: ${method} ${path}: ${message}`));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(this.redact(lastError.message));
    }
    throw new Error(this.redact(`Request failed: ${method} ${path}`));
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new NetworkWatcherClient(options)`. */
export function createClient(options: ClientOptions = {}): NetworkWatcherClient {
  return new NetworkWatcherClient(options);
}
