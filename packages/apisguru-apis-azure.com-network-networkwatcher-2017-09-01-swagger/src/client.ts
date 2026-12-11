/**
 * Zero-dependency TypeScript SDK for the Azure Network Watcher management API
 * (`apisguru-apis-azure.com-network-networkwatcher-2017-09-01-swagger`).
 *
 * Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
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

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const WATCHERS = `${RG}/providers/Microsoft.Network/networkWatchers`;
const WATCHER = `${WATCHERS}/{networkWatcherName}`;

/**
 * Path prefix of each resource scope. Scope `n` holds `n + 1` placeholders,
 * so the prefix alone describes which parameters a call consumes.
 */
const BASES = [
  `${SUB}/providers/Microsoft.Network/networkWatchers`,
  WATCHERS,
  WATCHER,
  `${WATCHER}/packetCaptures/{packetCaptureName}`,
] as const;

/**
 * Operation table: `[method, operationId, client method, scope, path suffix, takes body]`.
 * The path template of an operation is `BASES[scope] + suffix`.
 */
const OPS = [
  ["GET", "NetworkWatchers_ListAll", "listAllNetworkWatchers", 0, "", 0],
  ["GET", "NetworkWatchers_List", "listNetworkWatchers", 1, "", 0],
  ["DELETE", "NetworkWatchers_Delete", "deleteNetworkWatcher", 2, "", 0],
  ["GET", "NetworkWatchers_Get", "getNetworkWatcher", 2, "", 0],
  ["PATCH", "NetworkWatchers_UpdateTags", "updateNetworkWatcherTags", 2, "", 1],
  ["PUT", "NetworkWatchers_CreateOrUpdate", "createOrUpdateNetworkWatcher", 2, "", 1],
  ["POST", "NetworkWatchers_ListAvailableProviders", "listAvailableProviders", 2, "/availableProvidersList", 1],
  ["POST", "NetworkWatchers_GetAzureReachabilityReport", "getAzureReachabilityReport", 2, "/azureReachabilityReport", 1],
  ["POST", "NetworkWatchers_SetFlowLogConfiguration", "setFlowLogConfiguration", 2, "/configureFlowLog", 1],
  ["POST", "NetworkWatchers_CheckConnectivity", "checkConnectivity", 2, "/connectivityCheck", 1],
  ["POST", "NetworkWatchers_VerifyIPFlow", "verifyIpFlow", 2, "/ipFlowVerify", 1],
  ["POST", "NetworkWatchers_GetNextHop", "getNextHop", 2, "/nextHop", 1],
  ["GET", "PacketCaptures_List", "listPacketCaptures", 2, "/packetCaptures", 0],
  ["DELETE", "PacketCaptures_Delete", "deletePacketCapture", 3, "", 0],
  ["GET", "PacketCaptures_Get", "getPacketCapture", 3, "", 0],
  ["PUT", "PacketCaptures_Create", "createPacketCapture", 3, "", 1],
  ["POST", "PacketCaptures_GetStatus", "getPacketCaptureStatus", 3, "/queryStatus", 0],
  ["POST", "PacketCaptures_Stop", "stopPacketCapture", 3, "/stop", 0],
  ["POST", "NetworkWatchers_GetFlowLogStatus", "getFlowLogStatus", 2, "/queryFlowLogStatus", 1],
  ["POST", "NetworkWatchers_GetTroubleshootingResult", "getTroubleshootingResult", 2, "/queryTroubleshootResult", 1],
  ["POST", "NetworkWatchers_GetVMSecurityRules", "getVmSecurityRules", 2, "/securityGroupView", 1],
  ["POST", "NetworkWatchers_GetTopology", "getTopology", 2, "/topology", 1],
  ["POST", "NetworkWatchers_GetTroubleshooting", "getTroubleshooting", 2, "/troubleshoot", 1],
] as const;

/** Path template of every operation, in table order. */
const PATHS = OPS.map(([, , , scope, suffix]) => `${BASES[scope]}${suffix}`);

/** 100% of the operations defined in the Network Watcher OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map(([method, operationId], index) => ({
  method,
  path: PATHS[index] ?? "",
  operationId,
}));

const BAD_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const CRLF = /[\r\n\0]/;
const TOKEN_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const UNSAFE = /\.\.|\/|\\|%2e|%2f|%5c|%00|[\r\n\0]/i;
const SECRET = /\b(?:eyJ[\w-]+\.){2}[\w-]+|\b(?:token|secret|password|api[_-]?key)[\w-]*(?:[=:]\s*)?[^\s,;]*/gi;

const aborted = (signal?: AbortSignal): boolean => signal?.aborted === true;

const abortError = (): DOMException => new DOMException("The operation was aborted.", "AbortError");

/** Reject CRLF / NUL sequences that could split headers. */
function headerValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject header names that are not RFC 7230 tokens. */
function headerName(name: string): string {
  if (!TOKEN_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/**
 * Reject traversal, encoded separators, encoded dots and control characters
 * in a path parameter before percent-encoding it for the URL.
 */
function segment(key: string, value: string): string {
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
  if (UNSAFE.test(decoded)) {
    throw new Error("Path traversal segment rejected");
  }
  return encodeURIComponent(value);
}

/** Fill every `{param}` placeholder of a path template with sanitized argument values. */
function opPath(path: string, args: readonly unknown[]): string {
  let index = 0;
  return path.replace(/\{(\w+)\}/g, (_match, key: string) => segment(key, String(args[index++] ?? "")));
}

/**
 * Walk untrusted JSON. In strict mode (request bodies) prototype-polluting
 * keys and excessive depth throw; otherwise they are dropped, which is what
 * response payloads need.
 */
function scrub(value: unknown, strict: boolean, depth = 0): unknown {
  if (depth > 64) {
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
      if (BAD_KEYS.has(key)) {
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
  if (text.length > 8388608) {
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

/** Abort-aware sleep used between retry attempts. */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (aborted(signal)) {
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
function retryAfter(raw: string | null): number | null {
  const text = raw?.trim() ?? "";
  const seconds = Number(text);
  const ms = text.length > 0 && Number.isFinite(seconds) ? seconds * 1000 : Date.parse(text) - Date.now();
  return ms > 0 ? ms : null;
}

/**
 * Typed client for the Azure Network Watcher management API.
 *
 * @example
 * const client = new NetworkWatcherClient({ token: process.env.AZURE_TOKEN });
 * const watchers = await client.listNetworkWatchers(subscriptionId);
 */
export class NetworkWatcherClient {
  /** API root used for every request. */
  readonly baseUrl: string;
  /** `api-version` query value sent with every request. */
  readonly apiVersion: string;
  /** Static bearer token, if any. */
  private readonly token: string | undefined;
  /** Single-flight token supplier, if any. */
  private readonly provider: (() => string | Promise<string>) | undefined;
  /** Extra headers merged into every request. */
  private readonly extra: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds. */
  private readonly timeout: number;
  /** Retry budget per request. */
  private readonly retries: number;
  /** Base backoff delay in milliseconds. */
  private readonly delay: number;
  /** Fetch implementation. */
  private readonly send: FetchLike;
  /** In-flight token refresh shared by every concurrent request. */
  private pending: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? "https://management.azure.com";
    this.apiVersion = options.apiVersion ?? "2017-09-01";
    this.token = options.token;
    this.provider = options.tokenProvider;
    this.extra = options.headers ?? {};
    this.timeout = options.timeoutMs ?? 15_000;
    this.retries = options.maxRetries ?? 2;
    this.delay = options.baseDelayMs ?? 50;
    this.send = options.fetch ?? fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const origin = new URL(base);
    if (origin.username.length > 0 || origin.password.length > 0) {
      throw new Error("Credentials in base URL are rejected");
    }
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value != null && value !== "") {
        if (BAD_KEYS.has(key)) {
          throw new Error(`Prototype pollution key rejected: ${key}`);
        }
        url.searchParams.set(headerValue(key), headerValue(String(value)));
      }
    }
    return url;
  }

  /** Resolve the OAuth bearer token with single-flight refresh (no concurrent races). */
  private async resolveToken(): Promise<string | undefined> {
    if (this.provider === undefined) {
      return this.token === undefined ? undefined : headerValue(this.token);
    }
    if (this.pending === null) {
      const provider = this.provider;
      this.pending = Promise.resolve()
        .then(() => provider())
        .then(headerValue)
        .catch((error: unknown) => {
          this.pending = null;
          const reason = error instanceof Error ? error.message : "unknown error";
          throw new Error(`Token acquisition failed: ${reason.replace(SECRET, "[redacted]")}`);
        });
    }
    return this.pending;
  }

  /** Execute one OpenAPI operation and return its decoded response payload. */
  async invoke(method: string, path: string, body?: unknown, signal?: AbortSignal): Promise<unknown> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion });
    const payload = body === undefined ? undefined : JSON.stringify(scrub(body, true));

    for (let attempt = 0; attempt <= this.retries; attempt += 1) {
      if (aborted(signal)) {
        throw abortError();
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeout);
      const forward = (): void => controller.abort();
      signal?.addEventListener("abort", forward, { once: true });
      try {
        const token = await this.resolveToken();
        const headers: Record<string, string> = { Accept: "application/json" };
        for (const [key, value] of Object.entries(this.extra)) {
          headers[headerName(key)] = headerValue(value);
        }
        if (payload !== undefined) {
          headers["Content-Type"] = "application/json";
        }
        if (token !== undefined) {
          headers.Authorization = `Bearer ${token}`;
        }

        const response = await this.send(url, { method, headers, body: payload, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed;
        }
        const status = response.status;
        if ((status === 429 || (status > 501 && status < 505)) && attempt < this.retries) {
          const hinted = retryAfter(response.headers.get("Retry-After"));
          await sleep(hinted === null ? this.delay * (attempt + 1) : Math.min(hinted, 2000), signal);
          continue;
        }
        throw new ApiError(`HTTP ${status} for ${method} ${path}`, status, parsed);
      } catch (error) {
        if (error instanceof ApiError || aborted(signal)) {
          throw error;
        }
        if (attempt < this.retries) {
          await sleep(this.delay * (attempt + 1), signal);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forward);
      }
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }
}

/** One generated endpoint method. */
type OperationFn = (this: NetworkWatcherClient, ...args: unknown[]) => Promise<unknown>;

/** Generate one bound method per OpenAPI operation from the shared table. */
function makeOperations(): Record<string, OperationFn> {
  const operations: Record<string, OperationFn> = {};
  OPS.forEach(([method, , name, scope, , hasBody], index) => {
    operations[name] = async function (this: NetworkWatcherClient, ...args: unknown[]): Promise<unknown> {
      const options = args[scope + (hasBody === 1 ? 2 : 1)] as RequestOptions | undefined;
      return this.invoke(method, opPath(PATHS[index] ?? "", args), hasBody === 1 ? args[scope + 1] : undefined, options?.signal);
    };
  });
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
