/**
 * Zero-dependency TypeScript SDK for the Azure Network Watcher management API
 * (`apisguru-apis-azure.com-network-networkwatcher-2017-09-01-swagger`).
 *
 * Built on Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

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
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}",
    operationId: "NetworkWatchers_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}",
    operationId: "NetworkWatchers_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/availableProvidersList",
    operationId: "NetworkWatchers_ListAvailableProviders",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/azureReachabilityReport",
    operationId: "NetworkWatchers_GetAzureReachabilityReport",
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

/** Tags object used by PATCH operations. */
export interface TagsObject {
  readonly tags?: Readonly<Record<string, string>>;
}

/** Network watcher properties. */
export interface NetworkWatcherPropertiesFormat {
  readonly provisioningState?: "Succeeded" | "Updating" | "Deleting" | "Failed";
}

/** Network watcher resource. */
export interface NetworkWatcher {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: NetworkWatcherPropertiesFormat;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** List of network watcher resources. */
export interface NetworkWatcherListResult {
  readonly value?: readonly NetworkWatcher[];
}

/** Country details for the available providers list. */
export interface AvailableProvidersListCountry {
  readonly countryName?: string;
  readonly providers?: readonly string[];
  readonly states?: readonly AvailableProvidersListState[];
}

/** City details for the available providers list. */
export interface AvailableProvidersListCity {
  readonly cityName?: string;
  readonly providers?: readonly string[];
}

/** State details for the available providers list. */
export interface AvailableProvidersListState {
  readonly cities?: readonly AvailableProvidersListCity[];
  readonly providers?: readonly string[];
  readonly stateName?: string;
}

/** List of available countries with details. */
export interface AvailableProvidersList {
  readonly countries: readonly AvailableProvidersListCountry[];
}

/** Constraints that determine the list of available providers. */
export interface AvailableProvidersListParameters {
  readonly azureLocations?: readonly string[];
  readonly city?: string;
  readonly country?: string;
  readonly state?: string;
}

/** Geographic location used by the reachability report. */
export interface AzureReachabilityReportLocation {
  readonly city?: string;
  readonly country: string;
  readonly state?: string;
}

/** Latency details for a time series. */
export interface AzureReachabilityReportLatencyInfo {
  readonly score?: number;
  readonly timeStamp?: string;
}

/** Reachability report details for a provider location. */
export interface AzureReachabilityReportItem {
  readonly azureLocation?: string;
  readonly latencies?: readonly AzureReachabilityReportLatencyInfo[];
  readonly provider?: string;
}

/** Azure reachability report details. */
export interface AzureReachabilityReport {
  readonly aggregationLevel: string;
  readonly providerLocation: AzureReachabilityReportLocation;
  readonly reachabilityReport: readonly AzureReachabilityReportItem[];
}

/** Parameters for the Azure reachability report. */
export interface AzureReachabilityReportParameters {
  readonly azureLocations?: readonly string[];
  readonly endTime: string;
  readonly providerLocation: AzureReachabilityReportLocation;
  readonly providers?: readonly string[];
  readonly startTime: string;
}

/** Retention policy for flow log records. */
export interface RetentionPolicyParameters {
  readonly days?: number;
  readonly enabled?: boolean;
}

/** Flow log configuration properties. */
export interface FlowLogProperties {
  readonly enabled: boolean;
  readonly retentionPolicy?: RetentionPolicyParameters;
  readonly storageId: string;
}

/** Information on the configuration of flow log. */
export interface FlowLogInformation {
  readonly properties: FlowLogProperties;
  readonly targetResourceId: string;
}

/** Parameters that identify a resource for flow log status. */
export interface FlowLogStatusParameters {
  readonly targetResourceId: string;
}

/** Source of a connectivity check. */
export interface ConnectivitySource {
  readonly port?: number;
  readonly resourceId: string;
}

/** Destination of a connectivity check. */
export interface ConnectivityDestination {
  readonly address?: string;
  readonly port?: number;
  readonly resourceId?: string;
}

/** Parameters that determine how the connectivity check is performed. */
export interface ConnectivityParameters {
  readonly destination: ConnectivityDestination;
  readonly source: ConnectivitySource;
}

/** Issue encountered while checking connectivity. */
export interface ConnectivityIssue {
  readonly context?: readonly Readonly<Record<string, string>>[];
  readonly origin?: string;
  readonly severity?: string;
  readonly type?: string;
}

/** A hop between the source and the destination. */
export interface ConnectivityHop {
  readonly address?: string;
  readonly id?: string;
  readonly issues?: readonly ConnectivityIssue[];
  readonly nextHopIds?: readonly string[];
  readonly resourceId?: string;
  readonly type?: string;
}

/** Information on the connectivity status. */
export interface ConnectivityInformation {
  readonly avgLatencyInMs?: number;
  readonly connectionStatus?: string;
  readonly hops?: readonly ConnectivityHop[];
  readonly maxLatencyInMs?: number;
  readonly minLatencyInMs?: number;
  readonly probesFailed?: number;
  readonly probesSent?: number;
}

/** Parameters that define the IP flow to verify. */
export interface VerificationIPFlowParameters {
  readonly direction: "Inbound" | "Outbound";
  readonly localIPAddress: string;
  readonly localPort: string;
  readonly protocol: "TCP" | "UDP";
  readonly remoteIPAddress: string;
  readonly remotePort: string;
  readonly targetNicResourceId?: string;
  readonly targetResourceId: string;
}

/** Results of IP flow verification. */
export interface VerificationIPFlowResult {
  readonly access?: "Allow" | "Deny";
  readonly ruleName?: string;
}

/** Parameters that define the source and destination endpoint. */
export interface NextHopParameters {
  readonly destinationIPAddress: string;
  readonly sourceIPAddress: string;
  readonly targetNicResourceId?: string;
  readonly targetResourceId: string;
}

/** Information about the next hop from the specified VM. */
export interface NextHopResult {
  readonly nextHopIpAddress?: string;
  readonly nextHopType?: string;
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
  readonly bytesToCapturePerPacket?: number;
  readonly filters?: readonly PacketCaptureFilter[];
  readonly storageLocation: PacketCaptureStorageLocation;
  readonly target: string;
  readonly timeLimitInSeconds?: number;
  readonly totalBytesPerSession?: number;
}

/** Describes the properties of a packet capture session. */
export interface PacketCaptureResultProperties extends PacketCaptureParameters {
  readonly provisioningState?: "Succeeded" | "Updating" | "Deleting" | "Failed";
}

/** Information about a packet capture session. */
export interface PacketCaptureResult {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: PacketCaptureResultProperties;
}

/** Parameters that define the create packet capture operation. */
export interface PacketCapture {
  readonly properties: PacketCaptureParameters;
}

/** List of packet capture sessions. */
export interface PacketCaptureListResult {
  readonly value?: readonly PacketCaptureResult[];
}

/** Status of a packet capture session. */
export interface PacketCaptureQueryStatusResult {
  readonly captureStartTime?: string;
  readonly id?: string;
  readonly name?: string;
  readonly packetCaptureError?: readonly string[];
  readonly packetCaptureStatus?: string;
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

/** Security rules associated with a network interface or subnet. */
export interface SecurityRuleAssociation {
  readonly id?: string;
  readonly securityRules?: readonly Readonly<Record<string, unknown>>[];
}

/** Network interface and all its associated security rules. */
export interface SecurityGroupNetworkInterface {
  readonly id?: string;
  readonly securityRuleAssociations?: {
    readonly defaultSecurityRules?: readonly Readonly<Record<string, unknown>>[];
    readonly effectiveSecurityRules?: readonly Readonly<Record<string, unknown>>[];
    readonly networkInterfaceAssociation?: SecurityRuleAssociation;
    readonly subnetAssociation?: SecurityRuleAssociation;
  };
}

/** The information about security rules applied to the specified VM. */
export interface SecurityGroupViewResult {
  readonly networkInterfaces?: readonly SecurityGroupNetworkInterface[];
}

/** Association of a child resource with its parent. */
export interface TopologyAssociation {
  readonly associationType?: "Associated" | "Contains";
  readonly name?: string;
  readonly resourceId?: string;
}

/** Network resource topology information. */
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

/** Storage location provided for troubleshooting. */
export interface TroubleshootingProperties {
  readonly storageId: string;
  readonly storagePath: string;
}

/** Parameters that define the resource to troubleshoot. */
export interface TroubleshootingParameters {
  readonly properties: TroubleshootingProperties;
  readonly targetResourceId: string;
}

/** Constructor options for {@link NetworkWatcherClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2017-09-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Single-flight OAuth token supplier used instead of a static token. */
  tokenProvider?: () => string | Promise<string>;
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
const DEFAULT_API_VERSION = "2017-09-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const MAX_PAYLOAD_DEPTH = 64;
const MAX_RESPONSE_CHARS = 8 * 1024 * 1024;
const MAX_RETRY_DELAY_MS = 2_000;
const NETWORK_WATCHER_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}";

interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

/** True when a caller-supplied signal has already been aborted. */
function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

/** Reject CRLF / NUL sequences that could split headers. */
function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\0]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject header names that are not RFC 7230 tokens. */
function sanitizeHeaderName(name: string): string {
  if (!/^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/**
 * Reject traversal, encoded separators, encoded dots and control characters
 * in a path parameter before percent-encoding it for the URL.
 */
function sanitizePathSegment(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  let decoded = value;
  for (let pass = 0; pass < 3; pass += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      throw new Error("Malformed percent-encoding in path parameter");
    }
    if (next === decoded) {
      break;
    }
    decoded = next;
  }
  const lower = decoded.toLowerCase();
  if (
    decoded.includes("..") ||
    decoded.includes("/") ||
    decoded.includes("\\") ||
    lower.includes("%2e") ||
    lower.includes("%2f") ||
    lower.includes("%5c") ||
    lower.includes("%00") ||
    /[\r\n\0]/.test(decoded)
  ) {
    throw new Error("Path traversal segment rejected");
  }
  return encodeURIComponent(value);
}

/** Fill `{param}` placeholders with sanitized values. */
function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    return sanitizePathSegment(key, params[key] ?? "");
  });
  return filled.replace(/\/{2,}/g, "/");
}

/** Reject prototype-polluting keys and over-deep structures in request bodies. */
function sanitizeJsonPayload(value: unknown, depth = 0): unknown {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeJsonPayload(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (DANGEROUS_KEYS.has(key)) {
        throw new Error(`Prototype pollution key rejected: ${key}`);
      }
      out[key] = sanitizeJsonPayload(source[key], depth + 1);
    }
    return out;
  }
  return value;
}

/** Drop prototype-polluting keys from untrusted response data without mutating prototypes. */
function stripDangerous(value: unknown, depth = 0): unknown {
  if (depth > MAX_PAYLOAD_DEPTH) {
    return null;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => stripDangerous(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (DANGEROUS_KEYS.has(key)) {
        continue;
      }
      out[key] = stripDangerous(source[key], depth + 1);
    }
    return out;
  }
  return value;
}

/** Sanitize query keys/values against header splitting and prototype pollution. */
function sanitizeQueryKey(key: string): string {
  sanitizeHeaderValue(key);
  if (DANGEROUS_KEYS.has(key)) {
    throw new Error(`Prototype pollution key rejected: ${key}`);
  }
  return key;
}

/** Parse a response body defensively, bounded in size. */
function parseBody(text: string, ok: boolean): unknown {
  if (text.length > MAX_RESPONSE_CHARS) {
    throw new ApiError("Response body too large", 0, undefined);
  }
  if (text.length === 0) {
    return undefined;
  }
  try {
    return stripDangerous(JSON.parse(text));
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text.slice(0, 200));
    }
    return text.slice(0, 2000);
  }
}

/** Redact plausible credential material from a free-form message. */
function redactCredentials(message: string): string {
  return message
    .replace(/\beyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\b/g, "[redacted]")
    .replace(/((?:token|secret|password|api[_-]?key)[A-Za-z0-9_-]*)\s*[=:]\s*[^\s,;]+/gi, "$1=[redacted]")
    .replace(/\b(token|secret|password)[-_][A-Za-z0-9_-]+/gi, "$1-[redacted]");
}

/** Abort-aware sleep used between retry attempts. */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (isAborted(signal)) {
      reject(new DOMException("The operation was aborted.", "AbortError"));
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new DOMException("The operation was aborted.", "AbortError"));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/** Parse a `Retry-After` header (delta-seconds or HTTP-date) into milliseconds. */
function parseRetryAfter(raw: string | null): number | null {
  if (raw === null) {
    return null;
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return null;
  }
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    const seconds = Number(trimmed);
    return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : null;
  }
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) {
    return null;
  }
  const delta = date - Date.now();
  return delta > 0 ? delta : null;
}

/**
 * Typed client for the Azure Network Watcher management API.
 *
 * @example
 * const client = new NetworkWatcherClient({ token: process.env.AZURE_TOKEN });
 * const watchers = await client.listNetworkWatchers(subscriptionId);
 */
export class NetworkWatcherClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly tokenProvider: (() => string | Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private tokenPromise: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseUrl = new URL(base);
    if (baseUrl.username.length > 0 || baseUrl.password.length > 0) {
      throw new Error("Credentials in base URL are rejected");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(sanitizeQueryKey(key), sanitizeHeaderValue(String(value)));
      }
    }
    return url;
  }

  /** Resolve the OAuth bearer token with single-flight refresh (no concurrent races). */
  private async resolveToken(): Promise<string | undefined> {
    if (this.tokenProvider === undefined) {
      return this.token === undefined ? undefined : sanitizeHeaderValue(this.token);
    }
    if (this.tokenPromise === null) {
      const provider = this.tokenProvider;
      this.tokenPromise = Promise.resolve()
        .then(() => provider())
        .then((value) => sanitizeHeaderValue(value))
        .catch((error: unknown) => {
          this.tokenPromise = null;
          const reason = error instanceof Error ? error.message : "unknown error";
          throw new Error(`Token acquisition failed: ${redactCredentials(reason)}`);
        });
    }
    return this.tokenPromise;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers` - gets all network watchers by subscription. */
  async listAllNetworkWatchers(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<NetworkWatcherListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers", {
      subscriptionId,
    });
    return this.send<NetworkWatcherListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers` - gets all network watchers by resource group. */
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

  /** `DELETE .../networkWatchers/{networkWatcherName}` - deletes the specified network watcher. */
  async deleteNetworkWatcher(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(NETWORK_WATCHER_BASE, { subscriptionId, resourceGroupName, networkWatcherName });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../networkWatchers/{networkWatcherName}` - gets the specified network watcher. */
  async getNetworkWatcher(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    options: RequestOptions = {}
  ): Promise<NetworkWatcher> {
    const path = fillPath(NETWORK_WATCHER_BASE, { subscriptionId, resourceGroupName, networkWatcherName });
    return this.send<NetworkWatcher>("GET", path, { signal: options.signal });
  }

  /** `PATCH .../networkWatchers/{networkWatcherName}` - updates network watcher tags. */
  async updateNetworkWatcherTags(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<NetworkWatcher> {
    const path = fillPath(NETWORK_WATCHER_BASE, { subscriptionId, resourceGroupName, networkWatcherName });
    return this.send<NetworkWatcher>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT .../networkWatchers/{networkWatcherName}` - creates or updates a network watcher. */
  async createOrUpdateNetworkWatcher(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: NetworkWatcher,
    options: RequestOptions = {}
  ): Promise<NetworkWatcher> {
    const path = fillPath(NETWORK_WATCHER_BASE, { subscriptionId, resourceGroupName, networkWatcherName });
    return this.send<NetworkWatcher>("PUT", path, { body, signal: options.signal });
  }

  /** `POST .../availableProvidersList` - lists available internet service providers for a region. */
  async listAvailableProviders(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: AvailableProvidersListParameters,
    options: RequestOptions = {}
  ): Promise<AvailableProvidersList> {
    const path = fillPath(`${NETWORK_WATCHER_BASE}/availableProvidersList`, {
      subscriptionId,
      resourceGroupName,
      networkWatcherName,
    });
    return this.send<AvailableProvidersList>("POST", path, { body, signal: options.signal });
  }

  /** `POST .../azureReachabilityReport` - gets the relative latency score for internet service providers. */
  async getAzureReachabilityReport(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: AzureReachabilityReportParameters,
    options: RequestOptions = {}
  ): Promise<AzureReachabilityReport> {
    const path = fillPath(`${NETWORK_WATCHER_BASE}/azureReachabilityReport`, {
      subscriptionId,
      resourceGroupName,
      networkWatcherName,
    });
    return this.send<AzureReachabilityReport>("POST", path, { body, signal: options.signal });
  }

  /** `POST .../configureFlowLog` - configures flow log on a specified resource. */
  async setFlowLogConfiguration(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: FlowLogInformation,
    options: RequestOptions = {}
  ): Promise<FlowLogInformation> {
    const path = fillPath(`${NETWORK_WATCHER_BASE}/configureFlowLog`, {
      subscriptionId,
      resourceGroupName,
      networkWatcherName,
    });
    return this.send<FlowLogInformation>("POST", path, { body, signal: options.signal });
  }

  /** `POST .../connectivityCheck` - verifies a direct TCP connection to an endpoint. */
  async checkConnectivity(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: ConnectivityParameters,
    options: RequestOptions = {}
  ): Promise<ConnectivityInformation> {
    const path = fillPath(`${NETWORK_WATCHER_BASE}/connectivityCheck`, {
      subscriptionId,
      resourceGroupName,
      networkWatcherName,
    });
    return this.send<ConnectivityInformation>("POST", path, { body, signal: options.signal });
  }

  /** `POST .../ipFlowVerify` - verifies IP flow against the configured NSG rules. */
  async verifyIpFlow(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: VerificationIPFlowParameters,
    options: RequestOptions = {}
  ): Promise<VerificationIPFlowResult> {
    const path = fillPath(`${NETWORK_WATCHER_BASE}/ipFlowVerify`, {
      subscriptionId,
      resourceGroupName,
      networkWatcherName,
    });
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
    const path = fillPath(`${NETWORK_WATCHER_BASE}/nextHop`, {
      subscriptionId,
      resourceGroupName,
      networkWatcherName,
    });
    return this.send<NextHopResult>("POST", path, { body, signal: options.signal });
  }

  /** `GET .../packetCaptures` - lists all packet capture sessions. */
  async listPacketCaptures(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    options: RequestOptions = {}
  ): Promise<PacketCaptureListResult> {
    const path = fillPath(`${NETWORK_WATCHER_BASE}/packetCaptures`, {
      subscriptionId,
      resourceGroupName,
      networkWatcherName,
    });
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
    const path = fillPath(`${NETWORK_WATCHER_BASE}/packetCaptures/{packetCaptureName}`, {
      subscriptionId,
      resourceGroupName,
      networkWatcherName,
      packetCaptureName,
    });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../packetCaptures/{packetCaptureName}` - gets a packet capture session by name. */
  async getPacketCapture(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    packetCaptureName: string,
    options: RequestOptions = {}
  ): Promise<PacketCaptureResult> {
    const path = fillPath(`${NETWORK_WATCHER_BASE}/packetCaptures/{packetCaptureName}`, {
      subscriptionId,
      resourceGroupName,
      networkWatcherName,
      packetCaptureName,
    });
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
    const path = fillPath(`${NETWORK_WATCHER_BASE}/packetCaptures/{packetCaptureName}`, {
      subscriptionId,
      resourceGroupName,
      networkWatcherName,
      packetCaptureName,
    });
    return this.send<PacketCaptureResult>("PUT", path, { body, signal: options.signal });
  }

  /** `POST .../packetCaptures/{packetCaptureName}/queryStatus` - queries the status of a packet capture. */
  async getPacketCaptureStatus(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    packetCaptureName: string,
    options: RequestOptions = {}
  ): Promise<PacketCaptureQueryStatusResult> {
    const path = fillPath(`${NETWORK_WATCHER_BASE}/packetCaptures/{packetCaptureName}/queryStatus`, {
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
    const path = fillPath(`${NETWORK_WATCHER_BASE}/packetCaptures/{packetCaptureName}/stop`, {
      subscriptionId,
      resourceGroupName,
      networkWatcherName,
      packetCaptureName,
    });
    await this.sendRaw("POST", path, { signal: options.signal });
  }

  /** `POST .../queryFlowLogStatus` - queries the status of flow log on a resource. */
  async getFlowLogStatus(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: FlowLogStatusParameters,
    options: RequestOptions = {}
  ): Promise<FlowLogInformation> {
    const path = fillPath(`${NETWORK_WATCHER_BASE}/queryFlowLogStatus`, {
      subscriptionId,
      resourceGroupName,
      networkWatcherName,
    });
    return this.send<FlowLogInformation>("POST", path, { body, signal: options.signal });
  }

  /** `POST .../queryTroubleshootResult` - gets the last completed troubleshooting result. */
  async getTroubleshootingResult(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: QueryTroubleshootingParameters,
    options: RequestOptions = {}
  ): Promise<TroubleshootingResult> {
    const path = fillPath(`${NETWORK_WATCHER_BASE}/queryTroubleshootResult`, {
      subscriptionId,
      resourceGroupName,
      networkWatcherName,
    });
    return this.send<TroubleshootingResult>("POST", path, { body, signal: options.signal });
  }

  /** `POST .../securityGroupView` - gets configured and effective security group rules on a VM. */
  async getVmSecurityRules(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: SecurityGroupViewParameters,
    options: RequestOptions = {}
  ): Promise<SecurityGroupViewResult> {
    const path = fillPath(`${NETWORK_WATCHER_BASE}/securityGroupView`, {
      subscriptionId,
      resourceGroupName,
      networkWatcherName,
    });
    return this.send<SecurityGroupViewResult>("POST", path, { body, signal: options.signal });
  }

  /** `POST .../topology` - gets the current network topology by resource group. */
  async getTopology(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: TopologyParameters,
    options: RequestOptions = {}
  ): Promise<Topology> {
    const path = fillPath(`${NETWORK_WATCHER_BASE}/topology`, {
      subscriptionId,
      resourceGroupName,
      networkWatcherName,
    });
    return this.send<Topology>("POST", path, { body, signal: options.signal });
  }

  /** `POST .../troubleshoot` - initiates troubleshooting on a specified resource. */
  async getTroubleshooting(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: TroubleshootingParameters,
    options: RequestOptions = {}
  ): Promise<TroubleshootingResult> {
    const path = fillPath(`${NETWORK_WATCHER_BASE}/troubleshoot`, {
      subscriptionId,
      resourceGroupName,
      networkWatcherName,
    });
    return this.send<TroubleshootingResult>("POST", path, { body, signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText =
      options.body === undefined ? undefined : JSON.stringify(sanitizeJsonPayload(options.body));
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (isAborted(options.signal)) {
        throw new DOMException("The operation was aborted.", "AbortError");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const token = await this.resolveToken();
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${token}`);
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
          await sleep(this.retryDelay(response, attempt), options.signal);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (isAborted(options.signal)) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1), options.signal);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
    if (retryAfter !== null) {
      return Math.min(retryAfter, MAX_RETRY_DELAY_MS);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new NetworkWatcherClient(options)`. */
export function createClient(options: ClientOptions = {}): NetworkWatcherClient {
  return new NetworkWatcherClient(options);
}
