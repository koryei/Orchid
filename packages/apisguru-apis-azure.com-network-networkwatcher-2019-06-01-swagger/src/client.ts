/**
 * Zero-dependency TypeScript SDK for the Azure Network Watcher API
 * (`apisguru-apis-azure.com-network-networkwatcher-2019-06-01-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ROOT = "/subscriptions/{subscriptionId}";
const SUB_WATCHERS = `${ROOT}/providers/Microsoft.Network/networkWatchers`;
const GROUP = `${ROOT}/resourceGroups/{resourceGroupName}`;
const WATCHERS = `${GROUP}/providers/Microsoft.Network/networkWatchers`;
const WATCHER = `${WATCHERS}/{networkWatcherName}`;
const CAPTURES = `${WATCHER}/packetCaptures`;
const CAPTURE = `${CAPTURES}/{packetCaptureName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SUB_WATCHERS, operationId: "NetworkWatchers_ListAll" },
  { method: "GET", path: WATCHERS, operationId: "NetworkWatchers_List" },
  { method: "DELETE", path: WATCHER, operationId: "NetworkWatchers_Delete" },
  { method: "GET", path: WATCHER, operationId: "NetworkWatchers_Get" },
  { method: "PATCH", path: WATCHER, operationId: "NetworkWatchers_UpdateTags" },
  { method: "PUT", path: WATCHER, operationId: "NetworkWatchers_CreateOrUpdate" },
  { method: "POST", path: `${WATCHER}/availableProvidersList`, operationId: "NetworkWatchers_ListAvailableProviders" },
  { method: "POST", path: `${WATCHER}/azureReachabilityReport`, operationId: "NetworkWatchers_GetAzureReachabilityReport" },
  { method: "POST", path: `${WATCHER}/configureFlowLog`, operationId: "NetworkWatchers_SetFlowLogConfiguration" },
  { method: "POST", path: `${WATCHER}/connectivityCheck`, operationId: "NetworkWatchers_CheckConnectivity" },
  { method: "POST", path: `${WATCHER}/ipFlowVerify`, operationId: "NetworkWatchers_VerifyIPFlow" },
  { method: "POST", path: `${WATCHER}/networkConfigurationDiagnostic`, operationId: "NetworkWatchers_GetNetworkConfigurationDiagnostic" },
  { method: "POST", path: `${WATCHER}/nextHop`, operationId: "NetworkWatchers_GetNextHop" },
  { method: "GET", path: CAPTURES, operationId: "PacketCaptures_List" },
  { method: "DELETE", path: CAPTURE, operationId: "PacketCaptures_Delete" },
  { method: "GET", path: CAPTURE, operationId: "PacketCaptures_Get" },
  { method: "PUT", path: CAPTURE, operationId: "PacketCaptures_Create" },
  { method: "POST", path: `${CAPTURE}/queryStatus`, operationId: "PacketCaptures_GetStatus" },
  { method: "POST", path: `${CAPTURE}/stop`, operationId: "PacketCaptures_Stop" },
  { method: "POST", path: `${WATCHER}/queryFlowLogStatus`, operationId: "NetworkWatchers_GetFlowLogStatus" },
  { method: "POST", path: `${WATCHER}/queryTroubleshootResult`, operationId: "NetworkWatchers_GetTroubleshootingResult" },
  { method: "POST", path: `${WATCHER}/securityGroupView`, operationId: "NetworkWatchers_GetVMSecurityRules" },
  { method: "POST", path: `${WATCHER}/topology`, operationId: "NetworkWatchers_GetTopology" },
  { method: "POST", path: `${WATCHER}/troubleshoot`, operationId: "NetworkWatchers_GetTroubleshooting" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object payload. */
export type JsonObject = Record<string, unknown>;

/** Common Azure resource representation. */
export interface NetworkWatcher {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly etag?: string;
  readonly properties?: { readonly provisioningState?: string };
}

/** Response for a network watcher list call. */
export interface NetworkWatcherListResult {
  readonly value?: readonly NetworkWatcher[];
}

/** Information about a packet capture session. */
export interface PacketCaptureResult {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: JsonObject;
}

/** Response for a packet capture list call. */
export interface PacketCaptureListResult {
  readonly value?: readonly PacketCaptureResult[];
}

/** Parameters accepted by every subscription-scoped operation. */
export interface SubscriptionParams {
  readonly subscriptionId: string;
}

/** Parameters accepted by every resource-group scoped operation. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/** Parameters accepted by every network watcher scoped operation. */
export interface WatcherParams extends ResourceGroupParams {
  readonly networkWatcherName: string;
}

/** Parameters accepted by every packet capture scoped operation. */
export interface PacketCaptureParams extends WatcherParams {
  readonly packetCaptureName: string;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  readonly baseUrl?: string;
  /** `api-version` query value (default `2019-06-01`). */
  readonly apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  readonly token?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  readonly timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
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
const DEFAULT_API_VERSION = "2019-06-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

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

function fillPath(template: string, params: object): string {
  const values = params as Record<string, unknown>;
  return template.replace(/\{([^{}]+)\}/g, (_match: string, key: string): string => {
    const value = values[key];
    if (typeof value !== "string" || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure Network Watcher API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const watchers = await client.listNetworkWatchers({ subscriptionId: "sub", resourceGroupName: "rg1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET` network watchers by subscription. */
  async listAllNetworkWatchers(params: SubscriptionParams, options: RequestOptions = {}): Promise<NetworkWatcherListResult> {
    return this.request("GET", SUB_WATCHERS, params, {}, undefined, options);
  }

  /** `GET` network watchers by resource group. */
  async listNetworkWatchers(params: ResourceGroupParams, options: RequestOptions = {}): Promise<NetworkWatcherListResult> {
    return this.request("GET", WATCHERS, params, {}, undefined, options);
  }

  /** `GET` a single network watcher. */
  async getNetworkWatcher(params: WatcherParams, options: RequestOptions = {}): Promise<NetworkWatcher> {
    return this.request("GET", WATCHER, params, {}, undefined, options);
  }

  /** `PUT` create or update a network watcher. */
  async createOrUpdateNetworkWatcher(params: WatcherParams, body: JsonObject, options: RequestOptions = {}): Promise<NetworkWatcher> {
    return this.request("PUT", WATCHER, params, {}, body, options);
  }

  /** `PATCH` update the tags of a network watcher. */
  async updateNetworkWatcherTags(params: WatcherParams, body: JsonObject, options: RequestOptions = {}): Promise<NetworkWatcher> {
    return this.request("PATCH", WATCHER, params, {}, body, options);
  }

  /** `DELETE` a network watcher (long running). */
  async deleteNetworkWatcher(params: WatcherParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", WATCHER, params, {}, undefined, { ...options, longRunning: true });
  }

  /** `POST` list the available internet service providers for a region. */
  async listAvailableProviders(params: WatcherParams, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", `${WATCHER}/availableProvidersList`, params, {}, body, { ...options, longRunning: true });
  }

  /** `POST` get the Azure reachability report. */
  async getAzureReachabilityReport(params: WatcherParams, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", `${WATCHER}/azureReachabilityReport`, params, {}, body, { ...options, longRunning: true });
  }

  /** `POST` configure flow log and traffic analytics. */
  async setFlowLogConfiguration(params: WatcherParams, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", `${WATCHER}/configureFlowLog`, params, {}, body, { ...options, longRunning: true });
  }

  /** `POST` check TCP connectivity from a source to a destination. */
  async checkConnectivity(params: WatcherParams, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", `${WATCHER}/connectivityCheck`, params, {}, body, { ...options, longRunning: true });
  }

  /** `POST` verify the IP flow against the configured NSG rules. */
  async verifyIpFlow(params: WatcherParams, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", `${WATCHER}/ipFlowVerify`, params, {}, body, { ...options, longRunning: true });
  }

  /** `POST` run a network configuration diagnostic. */
  async getNetworkConfigurationDiagnostic(params: WatcherParams, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", `${WATCHER}/networkConfigurationDiagnostic`, params, {}, body, { ...options, longRunning: true });
  }

  /** `POST` resolve the next hop from a virtual machine. */
  async getNextHop(params: WatcherParams, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", `${WATCHER}/nextHop`, params, {}, body, { ...options, longRunning: true });
  }

  /** `GET` packet capture sessions of a network watcher. */
  async listPacketCaptures(params: WatcherParams, options: RequestOptions = {}): Promise<PacketCaptureListResult> {
    return this.request("GET", CAPTURES, params, {}, undefined, options);
  }

  /** `GET` a packet capture session. */
  async getPacketCapture(params: PacketCaptureParams, options: RequestOptions = {}): Promise<PacketCaptureResult> {
    return this.request("GET", CAPTURE, params, {}, undefined, options);
  }

  /** `PUT` create and start a packet capture session (long running). */
  async createPacketCapture(params: PacketCaptureParams, body: JsonObject, options: RequestOptions = {}): Promise<PacketCaptureResult> {
    return this.request("PUT", CAPTURE, params, {}, body, { ...options, longRunning: true });
  }

  /** `DELETE` a packet capture session (long running). */
  async deletePacketCapture(params: PacketCaptureParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", CAPTURE, params, {}, undefined, { ...options, longRunning: true });
  }

  /** `POST` query the status of a packet capture session. */
  async getPacketCaptureStatus(params: PacketCaptureParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", `${CAPTURE}/queryStatus`, params, {}, undefined, { ...options, longRunning: true });
  }

  /** `POST` stop a packet capture session (long running). */
  async stopPacketCapture(params: PacketCaptureParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `${CAPTURE}/stop`, params, {}, undefined, { ...options, longRunning: true });
  }

  /** `POST` query the flow log status of a resource. */
  async getFlowLogStatus(params: WatcherParams, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", `${WATCHER}/queryFlowLogStatus`, params, {}, body, { ...options, longRunning: true });
  }

  /** `POST` get the last troubleshooting result of a resource. */
  async getTroubleshootingResult(params: WatcherParams, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", `${WATCHER}/queryTroubleshootResult`, params, {}, body, { ...options, longRunning: true });
  }

  /** `POST` get the effective security group rules of a VM. */
  async getVmSecurityRules(params: WatcherParams, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", `${WATCHER}/securityGroupView`, params, {}, body, { ...options, longRunning: true });
  }

  /** `POST` get the network topology of a resource group. */
  async getTopology(params: WatcherParams, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", `${WATCHER}/topology`, params, {}, body, options);
  }

  /** `POST` start troubleshooting on a resource (long running). */
  async getTroubleshooting(params: WatcherParams, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", `${WATCHER}/troubleshoot`, params, {}, body, { ...options, longRunning: true });
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: object,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions & { longRunning?: boolean }
  ): Promise<T> {
    const path = fillPath(template, pathParams);
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...query });
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeader(key), sanitizeHeader(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeader(this.token)}`);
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
          if (response.status === 202 && options.longRunning) {
            return (await this.awaitOperation(response, parsed, options)) as T;
          }
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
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

  private async awaitOperation(
    response: Response,
    initial: unknown,
    options: RequestOptions
  ): Promise<unknown> {
    const location = response.headers.get("Azure-AsyncOperation") ?? response.headers.get("Location");
    if (location === null) {
      return initial;
    }
    const target = new URL(location, this.baseUrl);
    let current = initial;
    for (let poll = 0; poll < this.maxRetries + 3; poll += 1) {
      await sleep(this.baseDelayMs * (poll + 1));
      const follow = await this.fetchFn(this.buildUrl(target.pathname, Object.fromEntries(target.searchParams)), {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: options.signal,
      });
      const text = await follow.text();
      current = parseBody(text, follow.ok);
      if (follow.status !== 202) {
        if (!follow.ok) {
          throw new ApiError(`Operation failed with HTTP ${follow.status}`, follow.status, current);
        }
        return current;
      }
    }
    return current;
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
