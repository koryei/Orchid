/**
 * Zero-dependency TypeScript SDK for the Azure Network Watcher API.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Requests are hardened against SSRF/origin override, path traversal,
 * prototype pollution, CRLF header injection, unbounded payloads and
 * credential leakage, and concurrent token refreshes are single-flighted.
 *
 * Every operation is one row of the endpoint table: the manifest, the typed
 * methods and the dispatcher are all generated from it.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUB = "/subscriptions/{subscriptionId}";
const GROUP = "/resourceGroups/{resourceGroupName}";
const PROVIDER = "/providers/Microsoft.Network/networkWatchers";
const WATCHERS = SUB + GROUP + PROVIDER;
const WATCHER = WATCHERS + "/{networkWatcherName}";
const CAPTURES = WATCHER + "/packetCaptures";
const CAPTURE = CAPTURES + "/{packetCaptureName}";

/** Path prefixes addressed by index from the endpoint table. */
const BASES: readonly string[] = [SUB + PROVIDER, WATCHERS, WATCHER, CAPTURES, CAPTURE];

/** `[method, base index, action suffix, operationId, takes body]`. */
type Row = readonly [string, number, string, string, number];

const ROWS: readonly Row[] = [
  ["GET", 0, "", "NetworkWatchers_ListAll", 0],
  ["GET", 1, "", "NetworkWatchers_List", 0],
  ["DELETE", 2, "", "NetworkWatchers_Delete", 0],
  ["GET", 2, "", "NetworkWatchers_Get", 0],
  ["PUT", 2, "", "NetworkWatchers_CreateOrUpdate", 1],
  ["POST", 2, "/configureFlowLog", "NetworkWatchers_SetFlowLogConfiguration", 1],
  ["POST", 2, "/connectivityCheck", "NetworkWatchers_CheckConnectivity", 1],
  ["POST", 2, "/ipFlowVerify", "NetworkWatchers_VerifyIPFlow", 1],
  ["POST", 2, "/nextHop", "NetworkWatchers_GetNextHop", 1],
  ["GET", 3, "", "PacketCaptures_List", 0],
  ["DELETE", 4, "", "PacketCaptures_Delete", 0],
  ["GET", 4, "", "PacketCaptures_Get", 0],
  ["PUT", 4, "", "PacketCaptures_Create", 1],
  ["POST", 4, "/queryStatus", "PacketCaptures_GetStatus", 0],
  ["POST", 4, "/stop", "PacketCaptures_Stop", 0],
  ["POST", 2, "/queryFlowLogStatus", "NetworkWatchers_GetFlowLogStatus", 1],
  ["POST", 2, "/queryTroubleshootResult", "NetworkWatchers_GetTroubleshootingResult", 1],
  ["POST", 2, "/securityGroupView", "NetworkWatchers_GetVMSecurityRules", 1],
  ["POST", 2, "/topology", "NetworkWatchers_GetTopology", 1],
  ["POST", 2, "/troubleshoot", "NetworkWatchers_GetTroubleshooting", 1],
];

function pathOf(row: Row): string {
  return (BASES[row[1]] ?? "") + row[2];
}

/** `NetworkWatchers_ListAll` -> `networkWatchersListAll`. */
function methodName(operationId: string): string {
  return operationId
    .replace(/_(.)/g, (_match, letter: string) => letter.toUpperCase())
    .replace(/^./, (letter) => letter.toLowerCase());
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map((row) => ({
  method: row[0],
  path: pathOf(row),
  operationId: row[3],
}));

/** Typed surface generated from the endpoint table. */
interface Operations {
  networkWatchersListAll(subscriptionId: string, options?: RequestOptions): Promise<NetworkWatcherListResult>;
  networkWatchersList(params: ResourceGroupParams, options?: RequestOptions): Promise<NetworkWatcherListResult>;
  networkWatchersDelete(params: NetworkWatcherParams, options?: RequestOptions): Promise<void>;
  networkWatchersGet(params: NetworkWatcherParams, options?: RequestOptions): Promise<NetworkWatcher>;
  networkWatchersCreateOrUpdate(
    params: NetworkWatcherParams,
    body: NetworkWatcher,
    options?: RequestOptions
  ): Promise<NetworkWatcher>;
  networkWatchersSetFlowLogConfiguration(
    params: NetworkWatcherParams,
    body: FlowLogInformation,
    options?: RequestOptions
  ): Promise<FlowLogInformation>;
  networkWatchersCheckConnectivity(
    params: NetworkWatcherParams,
    body: ConnectivityParameters,
    options?: RequestOptions
  ): Promise<ConnectivityInformation>;
  networkWatchersVerifyIPFlow(
    params: NetworkWatcherParams,
    body: VerificationIPFlowParameters,
    options?: RequestOptions
  ): Promise<VerificationIPFlowResult>;
  networkWatchersGetNextHop(
    params: NetworkWatcherParams,
    body: NextHopParameters,
    options?: RequestOptions
  ): Promise<NextHopResult>;
  packetCapturesList(params: NetworkWatcherParams, options?: RequestOptions): Promise<PacketCaptureListResult>;
  packetCapturesDelete(params: PacketCaptureParams, options?: RequestOptions): Promise<void>;
  packetCapturesGet(params: PacketCaptureParams, options?: RequestOptions): Promise<PacketCaptureResult>;
  packetCapturesCreate(
    params: PacketCaptureParams,
    body: PacketCapture,
    options?: RequestOptions
  ): Promise<PacketCaptureResult>;
  packetCapturesGetStatus(
    params: PacketCaptureParams,
    options?: RequestOptions
  ): Promise<PacketCaptureQueryStatusResult>;
  packetCapturesStop(params: PacketCaptureParams, options?: RequestOptions): Promise<void>;
  networkWatchersGetFlowLogStatus(
    params: NetworkWatcherParams,
    body: FlowLogStatusParameters,
    options?: RequestOptions
  ): Promise<FlowLogInformation>;
  networkWatchersGetTroubleshootingResult(
    params: NetworkWatcherParams,
    body: QueryTroubleshootingParameters,
    options?: RequestOptions
  ): Promise<TroubleshootingResult>;
  networkWatchersGetVMSecurityRules(
    params: NetworkWatcherParams,
    body: SecurityGroupViewParameters,
    options?: RequestOptions
  ): Promise<SecurityGroupViewResult>;
  networkWatchersGetTopology(
    params: NetworkWatcherParams,
    body: TopologyParameters,
    options?: RequestOptions
  ): Promise<Topology>;
  networkWatchersGetTroubleshooting(
    params: NetworkWatcherParams,
    body: TroubleshootingParameters,
    options?: RequestOptions
  ): Promise<TroubleshootingResult>;
}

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

/** All security rules associated with a network interface. */
export interface SecurityRuleAssociations {
  readonly networkInterfaceAssociation?: NetworkInterfaceAssociation;
  readonly subnetAssociation?: SubnetAssociation;
  readonly defaultSecurityRules?: readonly SecurityRule[];
  readonly effectiveSecurityRules?: readonly Record<string, unknown>[];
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
const RETRYABLE = [429, 502, 503, 504];
const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME_RE = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const CREDENTIAL_RE = /(bearer\s+)[^\s"',}]+/gi;
const TOKEN_QUERY_RE = /([?&](?:access_token|api[-_]?key|token|sig|signature|password|secret)=)[^&#\s"']+/gi;
const CONTROL_RE = /[\r\n\u0000]/;
const MAX_PAYLOAD_BYTES = 1_048_576;
const MAX_NESTING_DEPTH = 64;
const MAX_NODES = 10_000;
const REDACTED = "[REDACTED]";

/** Remove bearer tokens and credential query values from free-form text. */
export function redactSecrets(text: string): string {
  return text.replace(CREDENTIAL_RE, `$1${REDACTED}`).replace(TOKEN_QUERY_RE, `$1${REDACTED}`);
}

function headerValue(value: string): string {
  if (CONTROL_RE.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function headerName(name: string): string {
  if (!HEADER_NAME_RE.test(name)) {
    throw new Error(`Invalid header name: ${name}`);
  }
  for (const segment of name.toLowerCase().split("-")) {
    if (UNSAFE_KEYS.has(segment)) {
      throw new Error(`Unsafe header name: ${name}`);
    }
  }
  return name;
}

function pathParam(value: PathValue): string {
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
    if (normalized.includes("..") || normalized.includes("/") || CONTROL_RE.test(normalized)) {
      throw new Error(`Unsafe path parameter: ${redactSecrets(raw)}`);
    }
  }
  return encodeURIComponent(raw);
}

function queryKey(key: string): string {
  if (UNSAFE_KEYS.has(key) || !/^[A-Za-z0-9_.-]+$/.test(key)) {
    throw new Error(`Unsafe query parameter name: ${key}`);
  }
  return key;
}

function queryValue(key: string, value: QueryValue): string {
  const text = String(value);
  if (CONTROL_RE.test(text)) {
    throw new Error(`Unsafe query parameter value for ${key}`);
  }
  return text;
}

function walk(value: unknown, maxDepth: number): void {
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
    if (entry.depth > maxDepth) {
      throw new Error(`Payload rejected: nesting deeper than ${maxDepth}`);
    }
    if (entry.node !== null && typeof entry.node === "object") {
      for (const [key, child] of Object.entries(entry.node)) {
        if (UNSAFE_KEYS.has(key)) {
          throw new Error(`Prototype pollution attempt detected on key "${key}"`);
        }
        stack.push({ node: child, depth: entry.depth + 1 });
      }
    }
  }
}

/** Assert a document carries no prototype-pollution keys. */
export function assertNoPrototypePollution(value: unknown): void {
  walk(value, Number.MAX_SAFE_INTEGER);
}

/** Serialize a request body, rejecting cyclic, overly nested or oversized payloads. */
export function serializeBody(body: unknown): string {
  walk(body, MAX_NESTING_DEPTH);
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
      if (!Object.hasOwn(pathParams, key) || pathParams[key] === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return pathParam(pathParams[key]);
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
        url.searchParams.set(queryKey(key), queryValue(key, value));
      }
    }
    return url;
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

  /** Dispatch one operation row with retries, hardening and single-flight auth. */
  async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(headerName(key), headerValue(value));
        }
        headers.set("Accept", "application/json");
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", headerValue(`Bearer ${token}`));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = serializeBody(body);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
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

export interface OrchidClient extends Operations {}

for (const row of ROWS) {
  Object.defineProperty(OrchidClient.prototype, methodName(row[3]), {
    value: function (this: OrchidClient, first: unknown, second?: unknown, third?: unknown): Promise<unknown> {
      const params = (typeof first === "string" ? { subscriptionId: first } : first ?? {}) as Record<string, PathValue>;
      const body = row[4] === 1 ? second : undefined;
      const options = ((row[4] === 1 ? third : second) ?? {}) as RequestOptions;
      return this.request(row[0], pathOf(row), params, options, body);
    },
    writable: true,
    configurable: true,
  });
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
