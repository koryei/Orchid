/**
 * Zero-dependency TypeScript SDK for the Azure Network Watcher API
 * (`apisguru-apis-azure.com-network-networkwatcher-2019-09-01-swagger`).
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
const PACKET_CAPTURES = `${WATCHERS}/packetCaptures/{packetCaptureName}`;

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
  { method: "POST", path: `${WATCHERS}/connectivityCheck`, operationId: "NetworkWatchers_CheckConnectivity" },
  { method: "POST", path: `${WATCHERS}/ipFlowVerify`, operationId: "NetworkWatchers_VerifyIPFlow" },
  { method: "POST", path: `${WATCHERS}/networkConfigurationDiagnostic`, operationId: "NetworkWatchers_GetNetworkConfigurationDiagnostic" },
  { method: "POST", path: `${WATCHERS}/nextHop`, operationId: "NetworkWatchers_GetNextHop" },
  { method: "GET", path: `${WATCHERS}/packetCaptures`, operationId: "PacketCaptures_List" },
  { method: "DELETE", path: PACKET_CAPTURES, operationId: "PacketCaptures_Delete" },
  { method: "GET", path: PACKET_CAPTURES, operationId: "PacketCaptures_Get" },
  { method: "PUT", path: PACKET_CAPTURES, operationId: "PacketCaptures_Create" },
  { method: "POST", path: `${PACKET_CAPTURES}/queryStatus`, operationId: "PacketCaptures_GetStatus" },
  { method: "POST", path: `${PACKET_CAPTURES}/stop`, operationId: "PacketCaptures_Stop" },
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

/** JSON object payloads are modelled structurally to stay bundle-cheap. */
export type JsonObject = Readonly<Record<string, unknown>>;

/** Resource ID reference used by several request bodies. */
export interface SubResource {
  readonly id?: string;
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Readonly<Record<string, string>>;
}

/** A network watcher resource. */
export interface NetworkWatcher extends JsonObject {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: JsonObject;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Response for the network watcher list operations. */
export interface NetworkWatcherListResult {
  readonly value?: readonly NetworkWatcher[];
}

/** Packet capture filter. */
export interface PacketCaptureFilter {
  readonly localIPAddress?: string;
  readonly localPort?: string;
  readonly protocol?: "TCP" | "UDP" | "Any";
  readonly remoteIPAddress?: string;
  readonly remotePort?: string;
}

/** Storage location of a packet capture session. */
export interface PacketCaptureStorageLocation {
  readonly filePath?: string;
  readonly storageId?: string;
  readonly storagePath?: string;
}

/** Parameters that define a packet capture. */
export interface PacketCaptureParameters {
  readonly bytesToCapturePerPacket?: number;
  readonly filters?: readonly PacketCaptureFilter[];
  readonly storageLocation: PacketCaptureStorageLocation;
  readonly target: string;
  readonly timeLimitInSeconds?: number;
  readonly totalBytesPerSession?: number;
}

/** Create packet capture request body. */
export interface PacketCapture {
  readonly properties: PacketCaptureParameters;
}

/** Information about a packet capture session. */
export interface PacketCaptureResult extends JsonObject {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: PacketCaptureParameters & JsonObject;
}

/** List of packet capture sessions. */
export interface PacketCaptureListResult {
  readonly value?: readonly PacketCaptureResult[];
}

/** Query status response of a packet capture session. */
export interface PacketCaptureQueryStatusResult extends JsonObject {
  readonly captureStartTime?: string;
  readonly id?: string;
  readonly name?: string;
  readonly packetCaptureError?: readonly string[];
  readonly packetCaptureStatus?: string;
  readonly stopReason?: string;
}

/** Error response returned by the service. */
export interface ErrorResponse extends JsonObject {
  readonly error?: { readonly code?: string; readonly message?: string; readonly target?: string };
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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
}

/** Options shared by every operation of the service. */
export interface BaseParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by the resource-group scoped operations. */
export interface ResourceGroupParams extends BaseParams {
  resourceGroupName: string;
}

/** Options accepted by the network watcher scoped operations. */
export interface WatcherParams extends ResourceGroupParams {
  networkWatcherName: string;
}

/** Options accepted by the packet capture scoped operations. */
export interface PacketCaptureParams extends WatcherParams {
  packetCaptureName: string;
}

/** Options for the subscription-wide list operation. */
export interface ListAllParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Long-running operation options. */
export interface LongRunningOptions extends RequestOptions {
  /** Delay between polls of the operation result in milliseconds (default 1000). */
  pollIntervalMs?: number;
  /** Maximum number of polls before giving up (default 60). */
  maxPolls?: number;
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
const DEFAULT_API_VERSION = "2019-09-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error("aborted"));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new Error("aborted"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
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
 * const client = new OrchidClient({ accessToken: token });
 * const watchers = await client.networkWatchersList({ subscriptionId, resourceGroupName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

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

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  // ---- Network watchers -------------------------------------------------

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers`. */
  async networkWatchersListAll(params: ListAllParams, options: RequestOptions = {}): Promise<NetworkWatcherListResult> {
    return this.request<NetworkWatcherListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Network/networkWatchers`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers`. */
  async networkWatchersList(params: ResourceGroupParams, options: RequestOptions = {}): Promise<NetworkWatcherListResult> {
    return this.request<NetworkWatcherListResult>(
      "GET",
      this.watchersPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../networkWatchers/{networkWatcherName}`. */
  async networkWatchersGet(params: WatcherParams, options: RequestOptions = {}): Promise<NetworkWatcher> {
    return this.request<NetworkWatcher>(
      "GET",
      this.watcherPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../networkWatchers/{networkWatcherName}`. */
  async networkWatchersCreateOrUpdate(
    params: WatcherParams,
    body: NetworkWatcher,
    options: RequestOptions = {}
  ): Promise<NetworkWatcher> {
    return this.request<NetworkWatcher>(
      "PUT",
      this.watcherPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PATCH .../networkWatchers/{networkWatcherName}`. */
  async networkWatchersUpdateTags(
    params: WatcherParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<NetworkWatcher> {
    return this.request<NetworkWatcher>(
      "PATCH",
      this.watcherPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../networkWatchers/{networkWatcherName}` (long running). */
  async networkWatchersDelete(params: WatcherParams, options: LongRunningOptions = {}): Promise<void> {
    const response = await this.send(
      "DELETE",
      this.watcherPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
    await this.awaitLongRunning(response, "networkWatchersDelete", options);
  }

  // ---- Network watcher diagnostics -------------------------------------

  /** `POST .../availableProvidersList`. */
  async networkWatchersListAvailableProviders(
    params: WatcherParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.post<JsonObject>(`${this.watcherPath(params)}/availableProvidersList`, params.apiVersion, body, options);
  }

  /** `POST .../azureReachabilityReport`. */
  async networkWatchersGetAzureReachabilityReport(
    params: WatcherParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.post<JsonObject>(`${this.watcherPath(params)}/azureReachabilityReport`, params.apiVersion, body, options);
  }

  /** `POST .../configureFlowLog`. */
  async networkWatchersSetFlowLogConfiguration(
    params: WatcherParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.post<JsonObject>(`${this.watcherPath(params)}/configureFlowLog`, params.apiVersion, body, options);
  }

  /** `POST .../connectivityCheck`. */
  async networkWatchersCheckConnectivity(
    params: WatcherParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.post<JsonObject>(`${this.watcherPath(params)}/connectivityCheck`, params.apiVersion, body, options);
  }

  /** `POST .../ipFlowVerify`. */
  async networkWatchersVerifyIPFlow(
    params: WatcherParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.post<JsonObject>(`${this.watcherPath(params)}/ipFlowVerify`, params.apiVersion, body, options);
  }

  /** `POST .../networkConfigurationDiagnostic`. */
  async networkWatchersGetNetworkConfigurationDiagnostic(
    params: WatcherParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.post<JsonObject>(
      `${this.watcherPath(params)}/networkConfigurationDiagnostic`,
      params.apiVersion,
      body,
      options
    );
  }

  /** `POST .../nextHop`. */
  async networkWatchersGetNextHop(params: WatcherParams, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.post<JsonObject>(`${this.watcherPath(params)}/nextHop`, params.apiVersion, body, options);
  }

  /** `POST .../queryFlowLogStatus`. */
  async networkWatchersGetFlowLogStatus(
    params: WatcherParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.post<JsonObject>(`${this.watcherPath(params)}/queryFlowLogStatus`, params.apiVersion, body, options);
  }

  /** `POST .../queryTroubleshootResult`. */
  async networkWatchersGetTroubleshootingResult(
    params: WatcherParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.post<JsonObject>(`${this.watcherPath(params)}/queryTroubleshootResult`, params.apiVersion, body, options);
  }

  /** `POST .../securityGroupView`. */
  async networkWatchersGetVMSecurityRules(
    params: WatcherParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.post<JsonObject>(`${this.watcherPath(params)}/securityGroupView`, params.apiVersion, body, options);
  }

  /** `POST .../topology`. */
  async networkWatchersGetTopology(params: WatcherParams, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.post<JsonObject>(`${this.watcherPath(params)}/topology`, params.apiVersion, body, options);
  }

  /** `POST .../troubleshoot`. */
  async networkWatchersGetTroubleshooting(
    params: WatcherParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.post<JsonObject>(`${this.watcherPath(params)}/troubleshoot`, params.apiVersion, body, options);
  }

  // ---- Packet captures -------------------------------------------------

  /** `GET .../packetCaptures`. */
  async packetCapturesList(params: WatcherParams, options: RequestOptions = {}): Promise<PacketCaptureListResult> {
    return this.request<PacketCaptureListResult>(
      "GET",
      `${this.watcherPath(params)}/packetCaptures`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../packetCaptures/{packetCaptureName}`. */
  async packetCapturesGet(params: PacketCaptureParams, options: RequestOptions = {}): Promise<PacketCaptureResult> {
    return this.request<PacketCaptureResult>(
      "GET",
      this.packetCapturePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../packetCaptures/{packetCaptureName}`. */
  async packetCapturesCreate(
    params: PacketCaptureParams,
    body: PacketCapture,
    options: RequestOptions = {}
  ): Promise<PacketCaptureResult> {
    return this.request<PacketCaptureResult>(
      "PUT",
      this.packetCapturePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../packetCaptures/{packetCaptureName}` (long running). */
  async packetCapturesDelete(params: PacketCaptureParams, options: LongRunningOptions = {}): Promise<void> {
    const response = await this.send(
      "DELETE",
      this.packetCapturePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
    await this.awaitLongRunning(response, "packetCapturesDelete", options);
  }

  /** `POST .../packetCaptures/{packetCaptureName}/queryStatus`. */
  async packetCapturesGetStatus(
    params: PacketCaptureParams,
    options: RequestOptions = {}
  ): Promise<PacketCaptureQueryStatusResult> {
    return this.post<PacketCaptureQueryStatusResult>(
      `${this.packetCapturePath(params)}/queryStatus`,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `POST .../packetCaptures/{packetCaptureName}/stop` (long running). */
  async packetCapturesStop(params: PacketCaptureParams, options: LongRunningOptions = {}): Promise<void> {
    const response = await this.send(
      "POST",
      `${this.packetCapturePath(params)}/stop`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
    await this.awaitLongRunning(response, "packetCapturesStop", options);
  }

  // ---- Internals -------------------------------------------------------

  private watchersPath(params: ResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Network/networkWatchers"
    );
  }

  private watcherPath(params: WatcherParams): string {
    return `${this.watchersPath(params)}/${encodeSegment(params.networkWatcherName, "networkWatcherName")}`;
  }

  private packetCapturePath(params: PacketCaptureParams): string {
    return `${this.watcherPath(params)}/packetCaptures/${encodeSegment(params.packetCaptureName, "packetCaptureName")}`;
  }

  private async post<T>(path: string, apiVersion: string | undefined, body: unknown, options: RequestOptions): Promise<T> {
    return this.request<T>("POST", path, { "api-version": apiVersion ?? this.apiVersion }, body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const response = await this.send(method, path, query, body, options);
    const text = await response.text();
    return parseBody(text, response.ok) as T;
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<Response> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryDelay = this.retryDelay(response, attempt);
          await response.text();
          await sleep(retryDelay, options.signal);
          continue;
        }
        const text = await response.text();
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parseBody(text, false));
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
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
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private async awaitLongRunning(
    response: Response,
    operation: string,
    options: LongRunningOptions
  ): Promise<void> {
    const location = response.headers.get("Azure-AsyncOperation") ?? response.headers.get("Location");
    await response.text();
    if (response.status !== 202 || location === null) {
      return;
    }
    const pollIntervalMs = options.pollIntervalMs ?? 1_000;
    const maxPolls = options.maxPolls ?? 60;
    for (let poll = 0; poll < maxPolls; poll += 1) {
      await sleep(pollIntervalMs, options.signal);
      const pollResponse = await this.send("GET", new URL(location).pathname + new URL(location).search, {}, undefined, options);
      const text = await pollResponse.text();
      const parsed = parseBody(text, true);
      const status =
        parsed && typeof parsed === "object" && "status" in parsed
          ? String((parsed as { status: unknown }).status)
          : "Succeeded";
      if (status === "Failed" || status === "Canceled") {
        throw new ApiError(`${operation} ${status.toLowerCase()}`, pollResponse.status, parsed);
      }
      if (status === "Succeeded") {
        return;
      }
    }
    throw new ApiError(`${operation} timed out after ${maxPolls} polls`, 408, undefined);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
