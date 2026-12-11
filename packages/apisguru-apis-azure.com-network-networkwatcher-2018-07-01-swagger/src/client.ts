/**
 * Zero-dependency TypeScript SDK for the Azure Network Watcher API
 * (`apisguru-apis-azure.com-network-networkwatcher-2018-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import {
  assertSafeBaseUrl,
  assertSafePath,
  fillPath,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeQuery,
  serializeBody,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const WATCHERS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}";
const MONITORS = `${WATCHERS}/connectionMonitors/{connectionMonitorName}`;
const CAPTURES = `${WATCHERS}/packetCaptures/{packetCaptureName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers", operationId: "NetworkWatchers_ListAll" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers", operationId: "NetworkWatchers_List" },
  { method: "DELETE", path: WATCHERS, operationId: "NetworkWatchers_Delete" },
  { method: "GET", path: WATCHERS, operationId: "NetworkWatchers_Get" },
  { method: "PATCH", path: WATCHERS, operationId: "NetworkWatchers_UpdateTags" },
  { method: "PUT", path: WATCHERS, operationId: "NetworkWatchers_CreateOrUpdate" },
  { method: "POST", path: `${WATCHERS}/availableProvidersList`, operationId: "NetworkWatchers_ListAvailableProviders" },
  { method: "POST", path: `${WATCHERS}/azureReachabilityReport`, operationId: "NetworkWatchers_GetAzureReachabilityReport" },
  { method: "POST", path: `${WATCHERS}/configureFlowLog`, operationId: "NetworkWatchers_SetFlowLogConfiguration" },
  { method: "GET", path: `${WATCHERS}/connectionMonitors`, operationId: "ConnectionMonitors_List" },
  { method: "DELETE", path: MONITORS, operationId: "ConnectionMonitors_Delete" },
  { method: "GET", path: MONITORS, operationId: "ConnectionMonitors_Get" },
  { method: "PUT", path: MONITORS, operationId: "ConnectionMonitors_CreateOrUpdate" },
  { method: "POST", path: `${MONITORS}/query`, operationId: "ConnectionMonitors_Query" },
  { method: "POST", path: `${MONITORS}/start`, operationId: "ConnectionMonitors_Start" },
  { method: "POST", path: `${MONITORS}/stop`, operationId: "ConnectionMonitors_Stop" },
  { method: "POST", path: `${WATCHERS}/connectivityCheck`, operationId: "NetworkWatchers_CheckConnectivity" },
  { method: "POST", path: `${WATCHERS}/ipFlowVerify`, operationId: "NetworkWatchers_VerifyIPFlow" },
  { method: "POST", path: `${WATCHERS}/networkConfigurationDiagnostic`, operationId: "NetworkWatchers_GetNetworkConfigurationDiagnostic" },
  { method: "POST", path: `${WATCHERS}/nextHop`, operationId: "NetworkWatchers_GetNextHop" },
  { method: "GET", path: `${WATCHERS}/packetCaptures`, operationId: "PacketCaptures_List" },
  { method: "DELETE", path: CAPTURES, operationId: "PacketCaptures_Delete" },
  { method: "GET", path: CAPTURES, operationId: "PacketCaptures_Get" },
  { method: "PUT", path: CAPTURES, operationId: "PacketCaptures_Create" },
  { method: "POST", path: `${CAPTURES}/queryStatus`, operationId: "PacketCaptures_GetStatus" },
  { method: "POST", path: `${CAPTURES}/stop`, operationId: "PacketCaptures_Stop" },
  { method: "POST", path: `${WATCHERS}/queryFlowLogStatus`, operationId: "NetworkWatchers_GetFlowLogStatus" },
  { method: "POST", path: `${WATCHERS}/queryTroubleshootResult`, operationId: "NetworkWatchers_GetTroubleshootingResult" },
  { method: "POST", path: `${WATCHERS}/securityGroupView`, operationId: "NetworkWatchers_GetVMSecurityRules" },
  { method: "POST", path: `${WATCHERS}/topology`, operationId: "NetworkWatchers_GetTopology" },
  { method: "POST", path: `${WATCHERS}/troubleshoot`, operationId: "NetworkWatchers_GetTroubleshooting" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON payload returned by the service. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Resource tags map. */
export interface ResourceTags {
  readonly [key: string]: string;
}

/** Common Azure resource envelope. */
export interface AzureResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly etag?: string;
  readonly tags?: ResourceTags;
}

/** Network watcher properties. */
export interface NetworkWatcherProperties {
  readonly provisioningState?: string;
}

/** A network watcher resource. */
export interface NetworkWatcher extends AzureResource {
  readonly properties?: NetworkWatcherProperties;
}

/** List of network watcher resources. */
export interface NetworkWatcherListResult {
  readonly value?: readonly NetworkWatcher[];
}

/** The error object returned by Azure. */
export interface ErrorResponse {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
    readonly target?: string;
  };
}

/** Connection monitor properties. */
export interface ConnectionMonitorResultProperties {
  readonly autoStart?: boolean;
  readonly monitoringStatus?: string;
  readonly provisioningState?: string;
  readonly startTime?: string;
  readonly source?: { readonly resourceId?: string; readonly port?: number };
  readonly destination?: { readonly address?: string; readonly port?: number; readonly resourceId?: string };
}

/** Information about the connection monitor. */
export interface ConnectionMonitorResult extends AzureResource {
  readonly properties?: ConnectionMonitorResultProperties;
}

/** List of connection monitors. */
export interface ConnectionMonitorListResult {
  readonly value?: readonly ConnectionMonitorResult[];
}

/** Snapshot of connection states. */
export interface ConnectionMonitorQueryResult {
  readonly sourceStatus?: string;
  readonly states?: readonly JsonValue[];
}

/** Information about a packet capture session. */
export interface PacketCaptureResult extends AzureResource {
  readonly properties?: {
    readonly provisioningState?: string;
    readonly target?: string;
    readonly timeLimitInSeconds?: number;
    readonly totalBytesPerSession?: number;
    readonly bytesToCapturePerPacket?: number;
  };
}

/** List of packet capture sessions. */
export interface PacketCaptureListResult {
  readonly value?: readonly PacketCaptureResult[];
}

/** Status of a packet capture session. */
export interface PacketCaptureQueryStatusResult {
  readonly id?: string;
  readonly name?: string;
  readonly captureStartTime?: string;
  readonly packetCaptureStatus?: string;
  readonly stopReason?: string;
  readonly packetCaptureError?: readonly string[];
}

/** List of available countries with details. */
export interface AvailableProvidersList {
  readonly countries?: readonly JsonValue[];
}

/** Azure reachability report details. */
export interface AzureReachabilityReport {
  readonly aggregationLevel?: string;
  readonly providerLocation?: JsonValue;
  readonly reachabilityReport?: readonly JsonValue[];
}

/** Information on flow log and traffic analytics configuration. */
export interface FlowLogInformation {
  readonly targetResourceId?: string;
  readonly properties?: JsonValue;
  readonly flowAnalyticsConfiguration?: JsonValue;
}

/** Information on the connectivity status. */
export interface ConnectivityInformation {
  readonly avgLatencyInMs?: number;
  readonly connectionStatus?: string;
  readonly hops?: readonly JsonValue[];
  readonly maxLatencyInMs?: number;
  readonly minLatencyInMs?: number;
  readonly probesFailed?: number;
  readonly probesSent?: number;
}

/** Results of IP flow verification. */
export interface VerificationIPFlowResult {
  readonly access?: string;
  readonly ruleName?: string;
}

/** Results of network configuration diagnostic. */
export interface NetworkConfigurationDiagnosticResponse {
  readonly results?: readonly JsonValue[];
}

/** Information about the next hop. */
export interface NextHopResult {
  readonly nextHopIpAddress?: string;
  readonly nextHopType?: string;
  readonly routeTableId?: string;
}

/** Troubleshooting information. */
export interface TroubleshootingResult {
  readonly code?: string;
  readonly endTime?: string;
  readonly startTime?: string;
  readonly results?: readonly JsonValue[];
}

/** Security rules applied to the specified VM. */
export interface SecurityGroupViewResult {
  readonly networkInterfaces?: readonly JsonValue[];
}

/** Topology of the specified resource group. */
export interface Topology {
  readonly id?: string;
  readonly createdDateTime?: string;
  readonly lastModified?: string;
  readonly resources?: readonly JsonValue[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value (default 2018-07-01). */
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
  /** Aborts the request when triggered. */
  signal?: AbortSignal;
  /** Overrides the client `api-version` for this call. */
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2018-07-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_RETRY_AFTER_MS = 2_000;
const MAX_TOKEN_LENGTH = 8_192;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Network Watcher API.
 *
 * @example
 * const client = new OrchidClient({ token });
 * const watchers = await client.listAllNetworkWatchers(subscriptionId);
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private refreshInFlight: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    const base = options.baseUrl ?? DEFAULT_BASE_URL;
    this.baseUrl = assertSafeBaseUrl(base).toString();
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    assertSafePath(path);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("Credentials in URL are not allowed (SSRF blocked)");
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of sanitizeQuery({ ...(query ?? {}) })) {
      url.searchParams.set(key, value);
    }
    return url;
  }

  /**
   * Refresh the bearer token at most once for concurrent callers.
   *
   * Concurrent requests share the single in-flight refresh promise, so a burst
   * of 401 responses can never start a refresh stampede or observe a
   * half-written token.
   */
  refreshToken(source: () => Promise<string>): Promise<string> {
    if (this.refreshInFlight === null) {
      this.refreshInFlight = source()
        .then((value: string) => {
          const next = sanitizeHeaderValue(value);
          if (next.length > MAX_TOKEN_LENGTH) {
            throw new Error("Refreshed token is too long");
          }
          this.token = next;
          return next;
        })
        .finally(() => {
          this.refreshInFlight = null;
        });
    }
    return this.refreshInFlight;
  }

  private redact(message: string): string {
    return redactSecrets(message, [this.token]);
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(template, pathParams);
    const url = this.buildUrl(path, { ...query, "api-version": options.apiVersion ?? this.apiVersion });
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        const payload = serializeBody(body);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw new ApiError(this.redact(error.message), error.status, error.body);
        }
        const message = error instanceof Error ? this.redact(error.message) : "Unknown request failure";
        lastError = new Error(message);
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw lastError;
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
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers` */
  async listAllNetworkWatchers(subscriptionId: string, options: RequestOptions = {}): Promise<NetworkWatcherListResult> {
    return this.request<NetworkWatcherListResult>("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers", { subscriptionId }, {}, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers` */
  async listNetworkWatchers(subscriptionId: string, resourceGroupName: string, options: RequestOptions = {}): Promise<NetworkWatcherListResult> {
    return this.request<NetworkWatcherListResult>("GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers", { subscriptionId, resourceGroupName }, {}, undefined, options);
  }

  /** `DELETE .../networkWatchers/{networkWatcherName}` */
  async deleteNetworkWatcher(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", WATCHERS, { subscriptionId, resourceGroupName, networkWatcherName }, {}, undefined, options);
  }

  /** `GET .../networkWatchers/{networkWatcherName}` */
  async getNetworkWatcher(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, options: RequestOptions = {}): Promise<NetworkWatcher> {
    return this.request<NetworkWatcher>("GET", WATCHERS, { subscriptionId, resourceGroupName, networkWatcherName }, {}, undefined, options);
  }

  /** `PATCH .../networkWatchers/{networkWatcherName}` */
  async updateNetworkWatcherTags(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, body: { tags?: Record<string, string> }, options: RequestOptions = {}): Promise<NetworkWatcher> {
    return this.request<NetworkWatcher>("PATCH", WATCHERS, { subscriptionId, resourceGroupName, networkWatcherName }, {}, body, options);
  }

  /** `PUT .../networkWatchers/{networkWatcherName}` */
  async createOrUpdateNetworkWatcher(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, body: unknown, options: RequestOptions = {}): Promise<NetworkWatcher> {
    return this.request<NetworkWatcher>("PUT", WATCHERS, { subscriptionId, resourceGroupName, networkWatcherName }, {}, body, options);
  }

  /** `POST .../availableProvidersList` */
  async listAvailableProviders(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, body: unknown, options: RequestOptions = {}): Promise<AvailableProvidersList> {
    return this.request<AvailableProvidersList>("POST", `${WATCHERS}/availableProvidersList`, { subscriptionId, resourceGroupName, networkWatcherName }, {}, body, options);
  }

  /** `POST .../azureReachabilityReport` */
  async getAzureReachabilityReport(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, body: unknown, options: RequestOptions = {}): Promise<AzureReachabilityReport> {
    return this.request<AzureReachabilityReport>("POST", `${WATCHERS}/azureReachabilityReport`, { subscriptionId, resourceGroupName, networkWatcherName }, {}, body, options);
  }

  /** `POST .../configureFlowLog` */
  async setFlowLogConfiguration(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, body: unknown, options: RequestOptions = {}): Promise<FlowLogInformation> {
    return this.request<FlowLogInformation>("POST", `${WATCHERS}/configureFlowLog`, { subscriptionId, resourceGroupName, networkWatcherName }, {}, body, options);
  }

  /** `GET .../connectionMonitors` */
  async listConnectionMonitors(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, options: RequestOptions = {}): Promise<ConnectionMonitorListResult> {
    return this.request<ConnectionMonitorListResult>("GET", `${WATCHERS}/connectionMonitors`, { subscriptionId, resourceGroupName, networkWatcherName }, {}, undefined, options);
  }

  /** `DELETE .../connectionMonitors/{connectionMonitorName}` */
  async deleteConnectionMonitor(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, connectionMonitorName: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", MONITORS, { subscriptionId, resourceGroupName, networkWatcherName, connectionMonitorName }, {}, undefined, options);
  }

  /** `GET .../connectionMonitors/{connectionMonitorName}` */
  async getConnectionMonitor(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, connectionMonitorName: string, options: RequestOptions = {}): Promise<ConnectionMonitorResult> {
    return this.request<ConnectionMonitorResult>("GET", MONITORS, { subscriptionId, resourceGroupName, networkWatcherName, connectionMonitorName }, {}, undefined, options);
  }

  /** `PUT .../connectionMonitors/{connectionMonitorName}` */
  async createOrUpdateConnectionMonitor(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, connectionMonitorName: string, body: unknown, options: RequestOptions = {}): Promise<ConnectionMonitorResult> {
    return this.request<ConnectionMonitorResult>("PUT", MONITORS, { subscriptionId, resourceGroupName, networkWatcherName, connectionMonitorName }, {}, body, options);
  }

  /** `POST .../connectionMonitors/{connectionMonitorName}/query` */
  async queryConnectionMonitor(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, connectionMonitorName: string, options: RequestOptions = {}): Promise<ConnectionMonitorQueryResult> {
    return this.request<ConnectionMonitorQueryResult>("POST", `${MONITORS}/query`, { subscriptionId, resourceGroupName, networkWatcherName, connectionMonitorName }, {}, undefined, options);
  }

  /** `POST .../connectionMonitors/{connectionMonitorName}/start` */
  async startConnectionMonitor(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, connectionMonitorName: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${MONITORS}/start`, { subscriptionId, resourceGroupName, networkWatcherName, connectionMonitorName }, {}, undefined, options);
  }

  /** `POST .../connectionMonitors/{connectionMonitorName}/stop` */
  async stopConnectionMonitor(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, connectionMonitorName: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${MONITORS}/stop`, { subscriptionId, resourceGroupName, networkWatcherName, connectionMonitorName }, {}, undefined, options);
  }

  /** `POST .../connectivityCheck` */
  async checkConnectivity(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, body: unknown, options: RequestOptions = {}): Promise<ConnectivityInformation> {
    return this.request<ConnectivityInformation>("POST", `${WATCHERS}/connectivityCheck`, { subscriptionId, resourceGroupName, networkWatcherName }, {}, body, options);
  }

  /** `POST .../ipFlowVerify` */
  async verifyIPFlow(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, body: unknown, options: RequestOptions = {}): Promise<VerificationIPFlowResult> {
    return this.request<VerificationIPFlowResult>("POST", `${WATCHERS}/ipFlowVerify`, { subscriptionId, resourceGroupName, networkWatcherName }, {}, body, options);
  }

  /** `POST .../networkConfigurationDiagnostic` */
  async getNetworkConfigurationDiagnostic(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, body: unknown, options: RequestOptions = {}): Promise<NetworkConfigurationDiagnosticResponse> {
    return this.request<NetworkConfigurationDiagnosticResponse>("POST", `${WATCHERS}/networkConfigurationDiagnostic`, { subscriptionId, resourceGroupName, networkWatcherName }, {}, body, options);
  }

  /** `POST .../nextHop` */
  async getNextHop(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, body: unknown, options: RequestOptions = {}): Promise<NextHopResult> {
    return this.request<NextHopResult>("POST", `${WATCHERS}/nextHop`, { subscriptionId, resourceGroupName, networkWatcherName }, {}, body, options);
  }

  /** `GET .../packetCaptures` */
  async listPacketCaptures(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, options: RequestOptions = {}): Promise<PacketCaptureListResult> {
    return this.request<PacketCaptureListResult>("GET", `${WATCHERS}/packetCaptures`, { subscriptionId, resourceGroupName, networkWatcherName }, {}, undefined, options);
  }

  /** `DELETE .../packetCaptures/{packetCaptureName}` */
  async deletePacketCapture(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, packetCaptureName: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", CAPTURES, { subscriptionId, resourceGroupName, networkWatcherName, packetCaptureName }, {}, undefined, options);
  }

  /** `GET .../packetCaptures/{packetCaptureName}` */
  async getPacketCapture(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, packetCaptureName: string, options: RequestOptions = {}): Promise<PacketCaptureResult> {
    return this.request<PacketCaptureResult>("GET", CAPTURES, { subscriptionId, resourceGroupName, networkWatcherName, packetCaptureName }, {}, undefined, options);
  }

  /** `PUT .../packetCaptures/{packetCaptureName}` */
  async createPacketCapture(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, packetCaptureName: string, body: unknown, options: RequestOptions = {}): Promise<PacketCaptureResult> {
    return this.request<PacketCaptureResult>("PUT", CAPTURES, { subscriptionId, resourceGroupName, networkWatcherName, packetCaptureName }, {}, body, options);
  }

  /** `POST .../packetCaptures/{packetCaptureName}/queryStatus` */
  async getPacketCaptureStatus(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, packetCaptureName: string, options: RequestOptions = {}): Promise<PacketCaptureQueryStatusResult> {
    return this.request<PacketCaptureQueryStatusResult>("POST", `${CAPTURES}/queryStatus`, { subscriptionId, resourceGroupName, networkWatcherName, packetCaptureName }, {}, undefined, options);
  }

  /** `POST .../packetCaptures/{packetCaptureName}/stop` */
  async stopPacketCapture(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, packetCaptureName: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${CAPTURES}/stop`, { subscriptionId, resourceGroupName, networkWatcherName, packetCaptureName }, {}, undefined, options);
  }

  /** `POST .../queryFlowLogStatus` */
  async getFlowLogStatus(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, body: unknown, options: RequestOptions = {}): Promise<FlowLogInformation> {
    return this.request<FlowLogInformation>("POST", `${WATCHERS}/queryFlowLogStatus`, { subscriptionId, resourceGroupName, networkWatcherName }, {}, body, options);
  }

  /** `POST .../queryTroubleshootResult` */
  async getTroubleshootingResult(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, body: unknown, options: RequestOptions = {}): Promise<TroubleshootingResult> {
    return this.request<TroubleshootingResult>("POST", `${WATCHERS}/queryTroubleshootResult`, { subscriptionId, resourceGroupName, networkWatcherName }, {}, body, options);
  }

  /** `POST .../securityGroupView` */
  async getVMSecurityRules(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, body: unknown, options: RequestOptions = {}): Promise<SecurityGroupViewResult> {
    return this.request<SecurityGroupViewResult>("POST", `${WATCHERS}/securityGroupView`, { subscriptionId, resourceGroupName, networkWatcherName }, {}, body, options);
  }

  /** `POST .../topology` */
  async getTopology(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, body: unknown, options: RequestOptions = {}): Promise<Topology> {
    return this.request<Topology>("POST", `${WATCHERS}/topology`, { subscriptionId, resourceGroupName, networkWatcherName }, {}, body, options);
  }

  /** `POST .../troubleshoot` */
  async getTroubleshooting(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, body: unknown, options: RequestOptions = {}): Promise<TroubleshootingResult> {
    return this.request<TroubleshootingResult>("POST", `${WATCHERS}/troubleshoot`, { subscriptionId, resourceGroupName, networkWatcherName }, {}, body, options);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
