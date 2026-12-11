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

/** Resource scope of an operation: the number of path parameters it consumes minus one. */
type Level = 0 | 1 | 2 | 3;

/** `[method, operationId, client method name, scope, path suffix, takes body]`. */
const OPS: readonly (readonly [string, string, string, Level, string, boolean])[] = [
  ["GET", "NetworkWatchers_ListAll", "listAllNetworkWatchers", 0, "", false],
  ["GET", "NetworkWatchers_List", "listNetworkWatchers", 1, "", false],
  ["DELETE", "NetworkWatchers_Delete", "deleteNetworkWatcher", 2, "", false],
  ["GET", "NetworkWatchers_Get", "getNetworkWatcher", 2, "", false],
  ["PATCH", "NetworkWatchers_UpdateTags", "updateNetworkWatcherTags", 2, "", true],
  ["PUT", "NetworkWatchers_CreateOrUpdate", "createOrUpdateNetworkWatcher", 2, "", true],
  ["POST", "NetworkWatchers_ListAvailableProviders", "listAvailableProviders", 2, "/availableProvidersList", true],
  ["POST", "NetworkWatchers_GetAzureReachabilityReport", "getAzureReachabilityReport", 2, "/azureReachabilityReport", true],
  ["POST", "NetworkWatchers_SetFlowLogConfiguration", "setFlowLogConfiguration", 2, "/configureFlowLog", true],
  ["POST", "NetworkWatchers_CheckConnectivity", "checkConnectivity", 2, "/connectivityCheck", true],
  ["POST", "NetworkWatchers_VerifyIPFlow", "verifyIpFlow", 2, "/ipFlowVerify", true],
  ["POST", "NetworkWatchers_GetNextHop", "getNextHop", 2, "/nextHop", true],
  ["GET", "PacketCaptures_List", "listPacketCaptures", 2, "/packetCaptures", false],
  ["DELETE", "PacketCaptures_Delete", "deletePacketCapture", 3, "", false],
  ["GET", "PacketCaptures_Get", "getPacketCapture", 3, "", false],
  ["PUT", "PacketCaptures_Create", "createPacketCapture", 3, "", true],
  ["POST", "PacketCaptures_GetStatus", "getPacketCaptureStatus", 3, "/queryStatus", false],
  ["POST", "PacketCaptures_Stop", "stopPacketCapture", 3, "/stop", false],
  ["POST", "NetworkWatchers_GetFlowLogStatus", "getFlowLogStatus", 2, "/queryFlowLogStatus", true],
  ["POST", "NetworkWatchers_GetTroubleshootingResult", "getTroubleshootingResult", 2, "/queryTroubleshootResult", true],
  ["POST", "NetworkWatchers_GetVMSecurityRules", "getVmSecurityRules", 2, "/securityGroupView", true],
  ["POST", "NetworkWatchers_GetTopology", "getTopology", 2, "/topology", true],
  ["POST", "NetworkWatchers_GetTroubleshooting", "getTroubleshooting", 2, "/troubleshoot", true],
];

const SUBSCRIPTION_ONLY = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUP = `${SUBSCRIPTION_ONLY}/resourceGroups/{resourceGroupName}`;
const WATCHERS = `${RESOURCE_GROUP}/providers/Microsoft.Network/networkWatchers`;
const WATCHER = `${WATCHERS}/{networkWatcherName}`;
const CAPTURE = `${WATCHER}/packetCaptures/{packetCaptureName}`;

/** Path prefix of each scope. */
const BASES: readonly [string, string, string, string] = [
  `${SUBSCRIPTION_ONLY}/providers/Microsoft.Network/networkWatchers`,
  WATCHERS,
  WATCHER,
  CAPTURE,
];

/** Path parameter names consumed by each scope, in call order. */
const PARAMS: readonly [readonly string[], readonly string[], readonly string[], readonly string[]] = [
  ["subscriptionId"],
  ["subscriptionId", "resourceGroupName"],
  ["subscriptionId", "resourceGroupName", "networkWatcherName"],
  ["subscriptionId", "resourceGroupName", "networkWatcherName", "packetCaptureName"],
];

/** 100% of the operations defined in the Network Watcher OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map(([method, operationId, , level, suffix]) => ({
  method,
  path: `${BASES[level]}${suffix}`,
  operationId,
}));

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-09-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const MAX_DEPTH = 64;
const MAX_RESPONSE_CHARS = 8 * 1024 * 1024;
const MAX_RETRY_DELAY_MS = 2_000;
const CRLF = /[\r\n\0]/;
const ABORTED = "The operation was aborted.";

interface SendOptions {
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

function abortError(): DOMException {
  return new DOMException(ABORTED, "AbortError");
}

/** Reject CRLF / NUL sequences that could split headers. */
function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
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
    CRLF.test(decoded)
  ) {
    throw new Error("Path traversal segment rejected");
  }
  return encodeURIComponent(value);
}

/** Pair path parameter names with the leading arguments of one call. */
function paramsOf(names: readonly string[], values: readonly unknown[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (let index = 0; index < names.length; index += 1) {
    out[names[index] ?? ""] = String(values[index] ?? "");
  }
  return out;
}

/** Fill `{param}` placeholders with sanitized values. */
function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template
    .replace(/\{([^}]+)\}/g, (_match, rawKey: string) => sanitizePathSegment(rawKey.trim(), params[rawKey.trim()] ?? ""))
    .replace(/\/{2,}/g, "/");
}

/**
 * Walk untrusted JSON. In strict mode (request bodies) prototype-polluting
 * keys and excessive depth throw; otherwise they are dropped, which is what
 * response payloads need.
 */
function scrub(value: unknown, strict: boolean, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    if (strict) {
      throw new Error("Payload nesting too deep");
    }
    return null;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => scrub(entry, strict, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const out: Record<string, unknown> = strict ? {} : (Object.create(null) as Record<string, unknown>);
    for (const key of Object.keys(source)) {
      if (DANGEROUS_KEYS.has(key)) {
        if (strict) {
          throw new Error(`Prototype pollution key rejected: ${key}`);
        }
        continue;
      }
      out[key] = scrub(source[key], strict, depth + 1);
    }
    return out;
  }
  return value;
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
    return scrub(JSON.parse(text), false);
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
      reject(abortError());
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(abortError());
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
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        if (DANGEROUS_KEYS.has(key)) {
          throw new Error(`Prototype pollution key rejected: ${key}`);
        }
        url.searchParams.set(sanitizeHeaderValue(key), sanitizeHeaderValue(String(value)));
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

  /** Execute one OpenAPI operation and return its decoded response payload. */
  async invoke(method: string, path: string, body?: unknown, signal?: AbortSignal): Promise<unknown> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion });
    const bodyText = body === undefined ? undefined : JSON.stringify(scrub(body, true));
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (isAborted(signal)) {
        throw abortError();
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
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

        const response = await this.fetchFn(url, { method, headers, body: bodyText, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
          const delay = retryAfter === null ? this.baseDelayMs * (attempt + 1) : Math.min(retryAfter, MAX_RETRY_DELAY_MS);
          await sleep(delay, signal);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (isAborted(signal)) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1), signal);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }
}

/** One generated endpoint method. */
type OperationFn = (this: NetworkWatcherClient, ...args: unknown[]) => Promise<unknown>;

/** Generate one bound method per OpenAPI operation from the shared table. */
function makeOperations(): Record<string, OperationFn> {
  const operations: Record<string, OperationFn> = {};
  for (const [method, , name, level, suffix, hasBody] of OPS) {
    operations[name] = async function (this: NetworkWatcherClient, ...args: unknown[]): Promise<unknown> {
      const path = fillPath(`${BASES[level]}${suffix}`, paramsOf(PARAMS[level], args));
      const next = level + 1;
      const options = args[next + (hasBody ? 1 : 0)] as RequestOptions | undefined;
      return this.invoke(method, path, hasBody ? args[next] : undefined, options?.signal);
    };
  }
  return operations;
}

Object.assign(NetworkWatcherClient.prototype, makeOperations());

/** Typed surface of the generated endpoint methods. */
export interface NetworkWatcherClient {
  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers` - gets all network watchers by subscription. */
  listAllNetworkWatchers(subscriptionId: string, options?: RequestOptions): Promise<NetworkWatcherListResult>;
  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers` - gets all network watchers by resource group. */
  listNetworkWatchers(
    subscriptionId: string,
    resourceGroupName: string,
    options?: RequestOptions
  ): Promise<NetworkWatcherListResult>;
  /** `DELETE .../networkWatchers/{networkWatcherName}` - deletes the specified network watcher. */
  deleteNetworkWatcher(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET .../networkWatchers/{networkWatcherName}` - gets the specified network watcher. */
  getNetworkWatcher(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    options?: RequestOptions
  ): Promise<NetworkWatcher>;
  /** `PATCH .../networkWatchers/{networkWatcherName}` - updates network watcher tags. */
  updateNetworkWatcherTags(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: TagsObject,
    options?: RequestOptions
  ): Promise<NetworkWatcher>;
  /** `PUT .../networkWatchers/{networkWatcherName}` - creates or updates a network watcher. */
  createOrUpdateNetworkWatcher(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: NetworkWatcher,
    options?: RequestOptions
  ): Promise<NetworkWatcher>;
  /** `POST .../availableProvidersList` - lists available internet service providers for a region. */
  listAvailableProviders(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: AvailableProvidersListParameters,
    options?: RequestOptions
  ): Promise<AvailableProvidersList>;
  /** `POST .../azureReachabilityReport` - gets the relative latency score for internet service providers. */
  getAzureReachabilityReport(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: AzureReachabilityReportParameters,
    options?: RequestOptions
  ): Promise<AzureReachabilityReport>;
  /** `POST .../configureFlowLog` - configures flow log on a specified resource. */
  setFlowLogConfiguration(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: FlowLogInformation,
    options?: RequestOptions
  ): Promise<FlowLogInformation>;
  /** `POST .../connectivityCheck` - verifies a direct TCP connection to an endpoint. */
  checkConnectivity(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: ConnectivityParameters,
    options?: RequestOptions
  ): Promise<ConnectivityInformation>;
  /** `POST .../ipFlowVerify` - verifies IP flow against the configured NSG rules. */
  verifyIpFlow(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: VerificationIPFlowParameters,
    options?: RequestOptions
  ): Promise<VerificationIPFlowResult>;
  /** `POST .../nextHop` - gets the next hop from the specified VM. */
  getNextHop(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: NextHopParameters,
    options?: RequestOptions
  ): Promise<NextHopResult>;
  /** `GET .../packetCaptures` - lists all packet capture sessions. */
  listPacketCaptures(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    options?: RequestOptions
  ): Promise<PacketCaptureListResult>;
  /** `DELETE .../packetCaptures/{packetCaptureName}` - deletes a packet capture session. */
  deletePacketCapture(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    packetCaptureName: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET .../packetCaptures/{packetCaptureName}` - gets a packet capture session by name. */
  getPacketCapture(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    packetCaptureName: string,
    options?: RequestOptions
  ): Promise<PacketCaptureResult>;
  /** `PUT .../packetCaptures/{packetCaptureName}` - creates and starts a packet capture. */
  createPacketCapture(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    packetCaptureName: string,
    body: PacketCapture,
    options?: RequestOptions
  ): Promise<PacketCaptureResult>;
  /** `POST .../packetCaptures/{packetCaptureName}/queryStatus` - queries the status of a packet capture. */
  getPacketCaptureStatus(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    packetCaptureName: string,
    options?: RequestOptions
  ): Promise<PacketCaptureQueryStatusResult>;
  /** `POST .../packetCaptures/{packetCaptureName}/stop` - stops a packet capture session. */
  stopPacketCapture(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    packetCaptureName: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `POST .../queryFlowLogStatus` - queries the status of flow log on a resource. */
  getFlowLogStatus(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: FlowLogStatusParameters,
    options?: RequestOptions
  ): Promise<FlowLogInformation>;
  /** `POST .../queryTroubleshootResult` - gets the last completed troubleshooting result. */
  getTroubleshootingResult(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: QueryTroubleshootingParameters,
    options?: RequestOptions
  ): Promise<TroubleshootingResult>;
  /** `POST .../securityGroupView` - gets configured and effective security group rules on a VM. */
  getVmSecurityRules(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: SecurityGroupViewParameters,
    options?: RequestOptions
  ): Promise<SecurityGroupViewResult>;
  /** `POST .../topology` - gets the current network topology by resource group. */
  getTopology(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: TopologyParameters,
    options?: RequestOptions
  ): Promise<Topology>;
  /** `POST .../troubleshoot` - initiates troubleshooting on a specified resource. */
  getTroubleshooting(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: TroubleshootingParameters,
    options?: RequestOptions
  ): Promise<TroubleshootingResult>;
}

/** Convenience factory mirroring `new NetworkWatcherClient(options)`. */
export function createClient(options: ClientOptions = {}): NetworkWatcherClient {
  return new NetworkWatcherClient(options);
}
