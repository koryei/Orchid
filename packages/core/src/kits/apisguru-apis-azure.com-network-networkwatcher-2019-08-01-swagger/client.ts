/**
 * Zero-dependency TypeScript SDK for the Azure Network Watcher API.
 *
 * Every operation is one compact row of {@link SDK_ENDPOINTS}; a single request
 * pipeline serves all of them and the typed method for each row is installed
 * from that table, so the SDK stays small and uniform.
 */
import { isAborted } from "./abort";
import {
  assertHeaderName,
  assertQueryEntry,
  assertSafePayload,
  encodeSegment,
  parseJsonSafely,
  redactSecret,
  redactValue,
  sanitizeHeaderValue,
  validateBaseUrl,
} from "./security";
import type {
  AvailableProvidersList,
  AvailableProvidersListParameters,
  AzureReachabilityReport,
  AzureReachabilityReportParameters,
  ClientOptions,
  ConnectivityInformation,
  ConnectivityParameters,
  EndpointSpec,
  FetchLike,
  FlowLogInformation,
  FlowLogStatusParameters,
  HttpMethod,
  NetworkConfigurationDiagnosticParameters,
  NetworkConfigurationDiagnosticResponse,
  NetworkWatcher,
  NetworkWatcherListResult,
  NetworkWatcherParams,
  NextHopParameters,
  NextHopResult,
  PacketCapture,
  PacketCaptureListResult,
  PacketCaptureParams,
  PacketCaptureQueryStatusResult,
  PacketCaptureResult,
  QueryTroubleshootingParameters,
  QueryValue,
  RequestOptions,
  ResourceGroupParams,
  SecurityGroupViewParameters,
  SecurityGroupViewResult,
  SubscriptionParams,
  TagsObject,
  Topology,
  TopologyParameters,
  TroubleshootingParameters,
  TroubleshootingResult,
  VerificationIPFlowParameters,
  VerificationIPFlowResult,
} from "./types";

export * from "./types";
export * from "./models";

const SUB = "/subscriptions/{subscriptionId}";
const NET = "/providers/Microsoft.Network/networkWatchers";
const WATCHERS = `${SUB}/resourceGroups/{resourceGroupName}${NET}`;
const WATCHER = `${WATCHERS}/{networkWatcherName}`;
const CAPTURES = `${WATCHER}/packetCaptures`;
const CAPTURE = `${CAPTURES}/{packetCaptureName}`;

/** One row per OpenAPI operation: `[method, path, operationId]`. */
type Row = readonly [HttpMethod, string, string];

const ROWS: readonly Row[] = [
  ["GET", `${SUB}${NET}`, "NetworkWatchers_ListAll"],
  ["GET", WATCHERS, "NetworkWatchers_List"],
  ["DELETE", WATCHER, "NetworkWatchers_Delete"],
  ["GET", WATCHER, "NetworkWatchers_Get"],
  ["PATCH", WATCHER, "NetworkWatchers_UpdateTags"],
  ["PUT", WATCHER, "NetworkWatchers_CreateOrUpdate"],
  ["POST", `${WATCHER}/availableProvidersList`, "NetworkWatchers_ListAvailableProviders"],
  ["POST", `${WATCHER}/azureReachabilityReport`, "NetworkWatchers_GetAzureReachabilityReport"],
  ["POST", `${WATCHER}/configureFlowLog`, "NetworkWatchers_SetFlowLogConfiguration"],
  ["POST", `${WATCHER}/connectivityCheck`, "NetworkWatchers_CheckConnectivity"],
  ["POST", `${WATCHER}/ipFlowVerify`, "NetworkWatchers_VerifyIPFlow"],
  ["POST", `${WATCHER}/networkConfigurationDiagnostic`, "NetworkWatchers_GetNetworkConfigurationDiagnostic"],
  ["POST", `${WATCHER}/nextHop`, "NetworkWatchers_GetNextHop"],
  ["GET", CAPTURES, "PacketCaptures_List"],
  ["DELETE", CAPTURE, "PacketCaptures_Delete"],
  ["GET", CAPTURE, "PacketCaptures_Get"],
  ["PUT", CAPTURE, "PacketCaptures_Create"],
  ["POST", `${CAPTURE}/queryStatus`, "PacketCaptures_GetStatus"],
  ["POST", `${CAPTURE}/stop`, "PacketCaptures_Stop"],
  ["POST", `${WATCHER}/queryFlowLogStatus`, "NetworkWatchers_GetFlowLogStatus"],
  ["POST", `${WATCHER}/queryTroubleshootResult`, "NetworkWatchers_GetTroubleshootingResult"],
  ["POST", `${WATCHER}/securityGroupView`, "NetworkWatchers_GetVMSecurityRules"],
  ["POST", `${WATCHER}/topology`, "NetworkWatchers_GetTopology"],
  ["POST", `${WATCHER}/troubleshoot`, "NetworkWatchers_GetTroubleshooting"],
];

/** Manifest of every operation: `{ method, path, operationId }`. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

const BY_OPERATION_ID = new Map<string, Row>(ROWS.map((row) => [row[2], row]));

/** `NetworkWatchers_ListAll` -> `networkWatchersListAll`. */
export function methodName(operationId: string): string {
  return operationId
    .replace(/_(\w)/g, (_match, next: string) => next.toUpperCase())
    .replace(/^./, (first) => first.toLowerCase());
}

/** A generated operation method. */
type OperationMethod = (params: object, options?: RequestOptions) => Promise<unknown>;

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

/**
 * Typed client for the Azure Network Watcher API.
 *
 * The interface half of this declaration pairs every `operationId` of the
 * endpoint table with its parameter and result types; the methods themselves
 * are installed from that same table at construction time.
 */
export interface OrchidClient {
  networkWatchersListAll(params: SubscriptionParams, options?: RequestOptions): Promise<NetworkWatcherListResult>;
  networkWatchersList(params: ResourceGroupParams, options?: RequestOptions): Promise<NetworkWatcherListResult>;
  networkWatchersDelete(params: NetworkWatcherParams, options?: RequestOptions): Promise<void>;
  networkWatchersGet(params: NetworkWatcherParams, options?: RequestOptions): Promise<NetworkWatcher>;
  networkWatchersUpdateTags(
    params: NetworkWatcherParams & { body: TagsObject },
    options?: RequestOptions
  ): Promise<NetworkWatcher>;
  networkWatchersCreateOrUpdate(
    params: NetworkWatcherParams & { body: NetworkWatcher },
    options?: RequestOptions
  ): Promise<NetworkWatcher>;
  networkWatchersListAvailableProviders(
    params: NetworkWatcherParams & { body: AvailableProvidersListParameters },
    options?: RequestOptions
  ): Promise<AvailableProvidersList>;
  networkWatchersGetAzureReachabilityReport(
    params: NetworkWatcherParams & { body: AzureReachabilityReportParameters },
    options?: RequestOptions
  ): Promise<AzureReachabilityReport>;
  networkWatchersSetFlowLogConfiguration(
    params: NetworkWatcherParams & { body: FlowLogInformation },
    options?: RequestOptions
  ): Promise<FlowLogInformation>;
  networkWatchersCheckConnectivity(
    params: NetworkWatcherParams & { body: ConnectivityParameters },
    options?: RequestOptions
  ): Promise<ConnectivityInformation>;
  networkWatchersVerifyIPFlow(
    params: NetworkWatcherParams & { body: VerificationIPFlowParameters },
    options?: RequestOptions
  ): Promise<VerificationIPFlowResult>;
  networkWatchersGetNetworkConfigurationDiagnostic(
    params: NetworkWatcherParams & { body: NetworkConfigurationDiagnosticParameters },
    options?: RequestOptions
  ): Promise<NetworkConfigurationDiagnosticResponse>;
  networkWatchersGetNextHop(
    params: NetworkWatcherParams & { body: NextHopParameters },
    options?: RequestOptions
  ): Promise<NextHopResult>;
  packetCapturesList(params: NetworkWatcherParams, options?: RequestOptions): Promise<PacketCaptureListResult>;
  packetCapturesDelete(params: PacketCaptureParams, options?: RequestOptions): Promise<void>;
  packetCapturesGet(params: PacketCaptureParams, options?: RequestOptions): Promise<PacketCaptureResult>;
  packetCapturesCreate(
    params: PacketCaptureParams & { body: PacketCapture },
    options?: RequestOptions
  ): Promise<PacketCaptureResult>;
  packetCapturesGetStatus(
    params: PacketCaptureParams,
    options?: RequestOptions
  ): Promise<PacketCaptureQueryStatusResult>;
  packetCapturesStop(params: PacketCaptureParams, options?: RequestOptions): Promise<void>;
  networkWatchersGetFlowLogStatus(
    params: NetworkWatcherParams & { body: FlowLogStatusParameters },
    options?: RequestOptions
  ): Promise<FlowLogInformation>;
  networkWatchersGetTroubleshootingResult(
    params: NetworkWatcherParams & { body: QueryTroubleshootingParameters },
    options?: RequestOptions
  ): Promise<TroubleshootingResult>;
  networkWatchersGetVMSecurityRules(
    params: NetworkWatcherParams & { body: SecurityGroupViewParameters },
    options?: RequestOptions
  ): Promise<SecurityGroupViewResult>;
  networkWatchersGetTopology(
    params: NetworkWatcherParams & { body: TopologyParameters },
    options?: RequestOptions
  ): Promise<Topology>;
  networkWatchersGetTroubleshooting(
    params: NetworkWatcherParams & { body: TroubleshootingParameters },
    options?: RequestOptions
  ): Promise<TroubleshootingResult>;
  /** Dispatch by `operationId` (used by the MCP server). */
  invoke(operationId: string, params: object, options?: RequestOptions): Promise<unknown>;
}

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2019-08-01";
const RETRYABLE = [429, 502, 503, 504];
const MAX_BODY = 8_388_608;
const MAX_RETRY_DELAY_MS = 2_000;

/** Per-request parameter bag: path/query values plus an optional body. */
type ParamBag = { apiVersion?: unknown; body?: unknown } & Record<string, unknown>;

/** Result of a single HTTP attempt. */
type AttemptOutcome<T> =
  | { kind: "ok"; value: T }
  | { kind: "unauthorized"; token: string | undefined }
  | { kind: "retryable"; status: number; body: unknown; delayMs: number }
  | { kind: "network"; error: Error };

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class OrchidClient {
  readonly baseUrl: string;
  private readonly origin: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private readonly headers: Record<string, string>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly urlCache = new Map<string, URL>();
  private cachedToken: string | undefined;
  private refreshPromise: Promise<string> | undefined;

  constructor(options: ClientOptions = {}) {
    const raw = options.baseUrl ?? BASE_URL;
    this.origin = validateBaseUrl(raw).origin;
    this.baseUrl = raw;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.accessToken =
      options.accessToken === undefined ? undefined : sanitizeHeaderValue(options.accessToken, "accessToken");
    this.tokenProvider = options.tokenProvider;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;

    const headers: Record<string, string> = {};
    for (const [name, value] of Object.entries(options.headers ?? {})) {
      const key = assertHeaderName(name);
      if (key.toLowerCase() === "authorization") {
        throw new Error("Authorization must be supplied via accessToken");
      }
      headers[key] = sanitizeHeaderValue(value, key);
    }
    this.headers = headers;

    const self = this as unknown as Record<string, OperationMethod>;
    for (const [method, path, operationId] of ROWS) {
      self[methodName(operationId)] = (params, requestOptions) =>
        this.request(method, path, params, requestOptions);
    }
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const url = new URL(`${this.baseUrl.replace(/\/$/, "")}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value != null && value !== "") {
        const text = String(value);
        assertQueryEntry(key, text);
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** Dispatch by `operationId`. */
  invoke(operationId: string, params: object, options?: RequestOptions): Promise<unknown> {
    const row = BY_OPERATION_ID.get(operationId);
    return row === undefined
      ? Promise.reject(new Error(`Unknown operation: ${operationId}`))
      : this.request(row[0], row[1], params, options);
  }

  /** Cached request URL for an internal path/version pair. */
  private resolveUrl(path: string, apiVersion: string): URL {
    const key = `${apiVersion}\u0000${path}`;
    const cached = this.urlCache.get(key);
    if (cached !== undefined) {
      return cached;
    }
    const url = this.buildUrl(path, { "api-version": apiVersion });
    this.urlCache.set(key, url);
    return url;
  }

  /** Request headers for a token/body combination. */
  private resolveHeaders(token: string | undefined, withBody: boolean): Headers {
    const headers = new Headers(this.headers);
    headers.set("Accept", "application/json");
    if (token !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token, "accessToken")}`);
    }
    if (withBody) {
      headers.set("Content-Type", "application/json");
    }
    return headers;
  }

  /**
   * Resolve the bearer token, coalescing concurrent refreshes into a single
   * in-flight promise so parallel requests never race the token endpoint.
   */
  private async resolveToken(forceRefresh = false): Promise<string | undefined> {
    const provider = this.tokenProvider;
    if (provider === undefined) {
      return this.accessToken;
    }
    if (!forceRefresh && this.cachedToken !== undefined) {
      return this.cachedToken;
    }
    if (this.refreshPromise === undefined) {
      const pending = provider().then(
        (token) => {
          const clean = sanitizeHeaderValue(token, "accessToken");
          this.cachedToken = clean;
          return clean;
        },
        (error: unknown) => {
          this.cachedToken = undefined;
          throw error;
        }
      );
      this.refreshPromise = pending;
      pending
        .catch(() => undefined)
        .finally(() => {
          if (this.refreshPromise === pending) {
            this.refreshPromise = undefined;
          }
        });
    }
    return this.refreshPromise;
  }

  /** Error raised when the caller aborts a request. */
  private abortError(label: string): Error {
    const error = new Error(`Request aborted by caller: ${label}`);
    error.name = "AbortError";
    return error;
  }

  /** Perform exactly one HTTP attempt and classify the outcome. */
  private async attempt<T>(
    method: HttpMethod,
    label: string,
    url: URL,
    serialized: string | undefined,
    options: RequestOptions
  ): Promise<AttemptOutcome<T>> {
    const signal = options.signal;
    if (isAborted(signal)) {
      throw this.abortError(label);
    }
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, this.timeoutMs);
    const forwardAbort = (): void => controller.abort();
    signal?.addEventListener("abort", forwardAbort, { once: true });
    let token: string | undefined;
    try {
      token = await this.resolveToken();
      const headers = this.resolveHeaders(token, serialized !== undefined);
      const init: RequestInit = { method, headers, signal: controller.signal };
      if (serialized !== undefined) {
        init.body = serialized;
      }

      const response = await this.fetchFn(url, init);
      const parsed = this.parseBody(await response.text(), response.ok, token);

      if (response.ok) {
        return { kind: "ok", value: parsed as T };
      }
      if (response.status === 401 && this.tokenProvider !== undefined) {
        return { kind: "unauthorized", token };
      }
      if (RETRYABLE.includes(response.status)) {
        return { kind: "retryable", status: response.status, body: parsed, delayMs: this.retryDelay(response) };
      }
      throw new ApiError(redactSecret(`HTTP ${response.status} for ${label}`, token), response.status, parsed);
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      if (isAborted(signal)) {
        throw this.abortError(label);
      }
      if (timedOut) {
        const timeout = new Error(`Request timed out after ${this.timeoutMs}ms`);
        timeout.name = "TimeoutError";
        return { kind: "network", error: timeout };
      }
      return {
        kind: "network",
        error: error instanceof Error ? error : new Error(`Network failure for ${label}`),
      };
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", forwardAbort);
    }
  }

  /**
   * Shared request pipeline: substitute `{placeholder}` path parameters (each
   * segment is hardened by {@link encodeSegment}), then run the retry loop.
   */
  private async request<T>(
    method: HttpMethod,
    template: string,
    params: object,
    options: RequestOptions = {}
  ): Promise<T> {
    const bag = params as ParamBag;
    const path = template.replace(/\{(\w+)\}/g, (_match, key: string) =>
      encodeSegment(String(bag[key] ?? ""), key)
    );
    const label = `${method} ${path}`;
    const apiVersion = typeof bag.apiVersion === "string" ? bag.apiVersion : this.apiVersion;
    const url = this.resolveUrl(path, apiVersion);
    const body = bag.body;
    if (body !== undefined) {
      assertSafePayload(body, label);
    }
    const serialized = body === undefined ? undefined : JSON.stringify(body);
    let refreshed = false;

    for (let attempt = 0; ; attempt += 1) {
      const outcome = await this.attempt<T>(method, label, url, serialized, options);
      if (outcome.kind === "ok") {
        return outcome.value;
      }
      if (outcome.kind === "unauthorized") {
        const current = this.cachedToken;
        if (current !== undefined && outcome.token !== undefined && current !== outcome.token) {
          attempt -= 1;
          continue;
        }
        if (refreshed) {
          throw new ApiError(redactSecret(`HTTP 401 for ${label}`, outcome.token), 401, undefined);
        }
        refreshed = true;
        await this.resolveToken(true);
        attempt -= 1;
        continue;
      }
      if (outcome.kind === "retryable") {
        if (attempt < this.maxRetries) {
          await sleep(outcome.delayMs);
          continue;
        }
        throw new ApiError(`HTTP ${outcome.status} for ${label}`, outcome.status, outcome.body);
      }
      if (attempt < this.maxRetries) {
        await sleep(this.baseDelayMs * (attempt + 1));
        continue;
      }
      throw outcome.error;
    }
  }

  private parseBody(text: string, ok: boolean, token: string | undefined): unknown {
    if (text.length === 0) {
      return undefined;
    }
    if (text.length > MAX_BODY) {
      throw new ApiError("Response body too large", 200, undefined);
    }
    try {
      const parsed = parseJsonSafely(text);
      if (token === undefined || token.length < 4 || text.indexOf(token) < 0) {
        return parsed;
      }
      return redactValue(parsed, token);
    } catch {
      if (ok) {
        throw new ApiError("Malformed JSON response", 200, redactSecret(text, token));
      }
      return redactSecret(text, token);
    }
  }

  private retryDelay(response: Response): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, MAX_RETRY_DELAY_MS);
    }
    return Math.min(this.baseDelayMs, MAX_RETRY_DELAY_MS);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
