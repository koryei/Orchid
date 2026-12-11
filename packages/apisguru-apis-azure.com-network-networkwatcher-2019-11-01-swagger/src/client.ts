/**
 * Zero-dependency TypeScript SDK for the Azure Network Watcher API
 * (`apisguru-apis-azure.com-network-networkwatcher-2019-11-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const WATCHERS = "/providers/Microsoft.Network/networkWatchers";

/** Resource path prefixes, referenced by index from the route table. */
const BASES = [
  `${SUBSCRIPTION}${WATCHERS}`,
  `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}${WATCHERS}`,
  `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}${WATCHERS}/{networkWatcherName}`,
  `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}${WATCHERS}/{networkWatcherName}/connectionMonitors/{connectionMonitorName}`,
  `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}${WATCHERS}/{networkWatcherName}/flowLogs/{flowLogName}`,
  `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}${WATCHERS}/{networkWatcherName}/packetCaptures/{packetCaptureName}`,
];

/**
 * Every operation of the document as
 * `[method, base index, path suffix, operationId, accepts request body]`.
 */
const ROUTES: readonly (readonly [string, number, string, string, number])[] = [
  ["GET", 0, "", "NetworkWatchers_ListAll", 0],
  ["GET", 1, "", "NetworkWatchers_List", 0],
  ["DELETE", 2, "", "NetworkWatchers_Delete", 0],
  ["GET", 2, "", "NetworkWatchers_Get", 0],
  ["PATCH", 2, "", "NetworkWatchers_UpdateTags", 1],
  ["PUT", 2, "", "NetworkWatchers_CreateOrUpdate", 1],
  ["POST", 2, "/availableProvidersList", "NetworkWatchers_ListAvailableProviders", 1],
  ["POST", 2, "/azureReachabilityReport", "NetworkWatchers_GetAzureReachabilityReport", 1],
  ["POST", 2, "/configureFlowLog", "NetworkWatchers_SetFlowLogConfiguration", 1],
  ["GET", 2, "/connectionMonitors", "ConnectionMonitors_List", 0],
  ["DELETE", 3, "", "ConnectionMonitors_Delete", 0],
  ["GET", 3, "", "ConnectionMonitors_Get", 0],
  ["PATCH", 3, "", "ConnectionMonitors_UpdateTags", 1],
  ["PUT", 3, "", "ConnectionMonitors_CreateOrUpdate", 1],
  ["POST", 3, "/query", "ConnectionMonitors_Query", 0],
  ["POST", 3, "/start", "ConnectionMonitors_Start", 0],
  ["POST", 3, "/stop", "ConnectionMonitors_Stop", 0],
  ["POST", 2, "/connectivityCheck", "NetworkWatchers_CheckConnectivity", 1],
  ["GET", 2, "/flowLogs", "FlowLogs_List", 0],
  ["DELETE", 4, "", "FlowLogs_Delete", 0],
  ["GET", 4, "", "FlowLogs_Get", 0],
  ["PUT", 4, "", "FlowLogs_CreateOrUpdate", 1],
  ["POST", 2, "/ipFlowVerify", "NetworkWatchers_VerifyIPFlow", 1],
  ["POST", 2, "/networkConfigurationDiagnostic", "NetworkWatchers_GetNetworkConfigurationDiagnostic", 1],
  ["POST", 2, "/nextHop", "NetworkWatchers_GetNextHop", 1],
  ["GET", 2, "/packetCaptures", "PacketCaptures_List", 0],
  ["DELETE", 5, "", "PacketCaptures_Delete", 0],
  ["GET", 5, "", "PacketCaptures_Get", 0],
  ["PUT", 5, "", "PacketCaptures_Create", 1],
  ["POST", 5, "/queryStatus", "PacketCaptures_GetStatus", 0],
  ["POST", 5, "/stop", "PacketCaptures_Stop", 0],
  ["POST", 2, "/queryFlowLogStatus", "NetworkWatchers_GetFlowLogStatus", 1],
  ["POST", 2, "/queryTroubleshootResult", "NetworkWatchers_GetTroubleshootingResult", 1],
  ["POST", 2, "/securityGroupView", "NetworkWatchers_GetVMSecurityRules", 1],
  ["POST", 2, "/topology", "NetworkWatchers_GetTopology", 1],
  ["POST", 2, "/troubleshoot", "NetworkWatchers_GetTroubleshooting", 1],
];

/** `NetworkWatchers_ListAll` becomes the client method `networkWatchersListAll`. */
function methodName(operationId: string): string {
  return operationId.charAt(0).toLowerCase() + operationId.slice(1).replace("_", "");
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map((route) => ({
  method: route[0],
  path: BASES[route[1]] + route[2],
  operationId: route[3],
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a path or query parameter. */
export type ParamValue = string | number | boolean | null | undefined;

/** Generic JSON payload exchanged with the Azure Resource Manager API. */
export type JsonValue = unknown;

/** Common Azure resource shape returned by the Network Watcher API. */
export interface NetworkWatcherResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly etag?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: JsonValue;
}

/** Response for ListNetworkWatchers API service call. */
export interface NetworkWatcherListResult {
  readonly value?: readonly NetworkWatcherResource[];
}

/** List of connection monitors. */
export interface ConnectionMonitorListResult {
  readonly value?: readonly JsonValue[];
}

/** List of packet capture sessions. */
export interface PacketCaptureListResult {
  readonly value?: readonly JsonValue[];
}

/** List of flow logs. */
export interface FlowLogListResult {
  readonly nextLink?: string;
  readonly value?: readonly JsonValue[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure AD bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /**
   * Asynchronous bearer-token source (for example an OAuth refresh).
   * Concurrent requests share a single in-flight refresh.
   */
  getAccessToken?: () => Promise<string>;
  /** Client API version, defaults to `2019-11-01`. */
  apiVersion?: string;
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

/** Parameters shared by every operation of the document. */
export interface BaseParams {
  /** The subscription credentials which uniquely identify the Microsoft Azure subscription. */
  subscriptionId: string;
  /** Client API version (defaults to the client apiVersion). */
  apiVersion?: string;
}

/** Parameters identifying a network watcher inside a resource group. */
export interface NetworkWatcherParams extends BaseParams {
  resourceGroupName: string;
  networkWatcherName: string;
}

/** Parameters identifying a connection monitor. */
export interface ConnectionMonitorParams extends NetworkWatcherParams {
  connectionMonitorName: string;
}

/** Parameters identifying a flow log. */
export interface FlowLogParams extends NetworkWatcherParams {
  flowLogName: string;
}

/** Parameters identifying a packet capture session. */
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

const RETRYABLE_STATUS = [429, 502, 503, 504];
const MAX_BODY_DEPTH = 32;
const MAX_BODY_CHARS = 1_048_576;
const MAX_ERROR_DETAIL = 200;
const FORBIDDEN_KEY = /^(?:__proto__|constructor|prototype)$/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const CRLF = /[\r\n]/;
const UNSAFE_PATH_VALUE =
  /^[A-Za-z][A-Za-z0-9+.-]*:|^\/\/|(?:^|[\\/])\.\.(?:[\\/]|$)|%2e|%2f|%5c|%00|[\\\u0000-\u001f\u007f]/i;
const DOT_SEGMENT = /(?:^|\/)\.\.(?:\/|$)/;

function headerPart(name: string, value: string): [string, string] {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return [name, value];
}

function encodePathValue(name: string, value: string): string {
  if (UNSAFE_PATH_VALUE.test(value)) {
    throw new Error(`Path traversal or control character blocked in parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

function assertSafePayload(value: unknown, depth: number): void {
  if (depth > MAX_BODY_DEPTH) {
    throw new Error("Request body exceeds maximum nesting depth");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafePayload(item, depth + 1);
    }
    return;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (FORBIDDEN_KEY.test(key)) {
      throw new Error(`Prototype pollution key blocked in request body: ${key}`);
    }
    assertSafePayload(record[key], depth + 1);
  }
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

function toParamRecord(params: object | undefined): Record<string, ParamValue> {
  const out: Record<string, ParamValue> = {};
  for (const [key, value] of Object.entries(params ?? {})) {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Typed client for the Azure Network Watcher API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const watchers = await client.networkWatchersListAll({ subscriptionId: "sub-1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly getAccessToken: (() => Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly secrets = new Set<string>();
  private tokenPromise: Promise<string | undefined> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? "https://management.azure.com";
    this.apiVersion = options.apiVersion ?? "2019-11-01";
    this.accessToken = options.accessToken;
    this.getAccessToken = options.getAccessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    if (this.accessToken !== undefined) {
      this.secrets.add(this.accessToken);
    }
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, params: object = {}, query: Record<string, ParamValue> = {}): URL {
    const base = this.baseUrl.replace(/\/$/, "");
    const baseParsed = new URL(base);
    if (baseParsed.protocol !== "https:" && baseParsed.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseParsed.protocol}`);
    }
    if (baseParsed.username !== "" || baseParsed.password !== "") {
      throw new Error("Base URL must not contain credentials");
    }
    const values = toParamRecord(params);
    const resolved = (path.startsWith("/") ? path : `/${path}`).replace(
      /\{([^}]+)\}/g,
      (_m: string, name: string): string => {
        const value = values[name];
        if (value === undefined || value === null || value === "") {
          throw new Error(`Missing required path parameter: ${name}`);
        }
        return encodePathValue(name, String(value));
      }
    );
    if (DOT_SEGMENT.test(resolved)) {
      throw new Error("Path traversal blocked in resolved path");
    }
    const url = new URL(`${base}${resolved}`);
    if (url.origin !== baseParsed.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (FORBIDDEN_KEY.test(key)) {
        throw new Error(`Prototype pollution key blocked in query: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Dispatch one route of {@link ROUTES} through the shared request pipeline. */
  op<T = unknown>(route: number, params: BaseParams, body: JsonValue, options: RequestOptions = {}): Promise<T> {
    const entry = ROUTES[route]!;
    const query = { "api-version": params.apiVersion ?? this.apiVersion };
    return this.request<T>(entry[0], BASES[entry[1]] + entry[2], params, query, body, options);
  }

  /** Resolve the bearer token, sharing one in-flight OAuth refresh between callers. */
  private async resolveToken(): Promise<string | undefined> {
    if (this.accessToken !== undefined) {
      return this.accessToken;
    }
    if (this.getAccessToken === undefined) {
      return undefined;
    }
    if (this.tokenPromise === null) {
      this.tokenPromise = this.getAccessToken()
        .then((token) => {
          this.secrets.add(token);
          return token;
        })
        .finally(() => {
          this.tokenPromise = null;
        });
    }
    return this.tokenPromise;
  }

  /** Strip known secrets from any message before it can reach logs or callers. */
  private redact(message: string): string {
    let out = message;
    for (const secret of this.secrets) {
      if (secret.length > 0) {
        out = out.split(secret).join("[REDACTED]");
      }
    }
    return out;
  }

  private async request<T>(
    method: string,
    path: string,
    params: object,
    query: Record<string, ParamValue>,
    body: JsonValue,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, params, query);
    const token = await this.resolveToken();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(...headerPart(key, value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${headerPart("authorization", token)[1]}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          assertSafePayload(body, 0);
          payload = JSON.stringify(body);
          if (payload.length > MAX_BODY_CHARS) {
            throw new Error("Request body exceeds maximum size");
          }
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.includes(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          this.errorMessage(`HTTP ${response.status} for ${method} ${path}`, parsed),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new Error(this.redact(error instanceof Error ? error.message : String(error)));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(this.redact(lastError.message));
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  /** Compose an error message with a redacted, truncated server detail. */
  private errorMessage(prefix: string, parsed: unknown): string {
    let detail = "";
    if (typeof parsed === "string") {
      detail = parsed;
    } else if (parsed !== undefined && parsed !== null) {
      try {
        detail = JSON.stringify(parsed) ?? "";
      } catch {
        detail = "";
      }
    }
    const safe = this.redact(detail).slice(0, MAX_ERROR_DETAIL);
    return safe.length > 0 ? `${prefix}: ${safe}` : prefix;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/**
 * Typed surface of every OpenAPI operation. The implementations are installed
 * on the prototype from {@link ROUTES}, so each operation costs one table row.
 */
export interface OrchidClient {
  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers` */
  networkWatchersListAll(params: BaseParams, options?: RequestOptions): Promise<NetworkWatcherListResult>;
  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers` */
  networkWatchersList(params: NetworkWatcherParams, options?: RequestOptions): Promise<NetworkWatcherListResult>;
  /** `DELETE .../networkWatchers/{networkWatcherName}` */
  networkWatchersDelete(params: NetworkWatcherParams, options?: RequestOptions): Promise<void>;
  /** `GET .../networkWatchers/{networkWatcherName}` */
  networkWatchersGet(params: NetworkWatcherParams, options?: RequestOptions): Promise<NetworkWatcherResource>;
  /** `PATCH .../networkWatchers/{networkWatcherName}` */
  networkWatchersUpdateTags(
    params: NetworkWatcherParams,
    body: JsonValue,
    options?: RequestOptions
  ): Promise<NetworkWatcherResource>;
  /** `PUT .../networkWatchers/{networkWatcherName}` */
  networkWatchersCreateOrUpdate(
    params: NetworkWatcherParams,
    body: JsonValue,
    options?: RequestOptions
  ): Promise<NetworkWatcherResource>;
  /** `POST .../availableProvidersList` */
  networkWatchersListAvailableProviders(
    params: NetworkWatcherParams,
    body: JsonValue,
    options?: RequestOptions
  ): Promise<JsonValue>;
  /** `POST .../azureReachabilityReport` */
  networkWatchersGetAzureReachabilityReport(
    params: NetworkWatcherParams,
    body: JsonValue,
    options?: RequestOptions
  ): Promise<JsonValue>;
  /** `POST .../configureFlowLog` */
  networkWatchersSetFlowLogConfiguration(
    params: NetworkWatcherParams,
    body: JsonValue,
    options?: RequestOptions
  ): Promise<JsonValue>;
  /** `GET .../connectionMonitors` */
  connectionMonitorsList(
    params: NetworkWatcherParams,
    options?: RequestOptions
  ): Promise<ConnectionMonitorListResult>;
  /** `DELETE .../connectionMonitors/{connectionMonitorName}` */
  connectionMonitorsDelete(params: ConnectionMonitorParams, options?: RequestOptions): Promise<void>;
  /** `GET .../connectionMonitors/{connectionMonitorName}` */
  connectionMonitorsGet(params: ConnectionMonitorParams, options?: RequestOptions): Promise<JsonValue>;
  /** `PATCH .../connectionMonitors/{connectionMonitorName}` */
  connectionMonitorsUpdateTags(
    params: ConnectionMonitorParams,
    body: JsonValue,
    options?: RequestOptions
  ): Promise<JsonValue>;
  /** `PUT .../connectionMonitors/{connectionMonitorName}` */
  connectionMonitorsCreateOrUpdate(
    params: ConnectionMonitorParams,
    body: JsonValue,
    options?: RequestOptions
  ): Promise<JsonValue>;
  /** `POST .../connectionMonitors/{connectionMonitorName}/query` */
  connectionMonitorsQuery(params: ConnectionMonitorParams, options?: RequestOptions): Promise<JsonValue>;
  /** `POST .../connectionMonitors/{connectionMonitorName}/start` */
  connectionMonitorsStart(params: ConnectionMonitorParams, options?: RequestOptions): Promise<void>;
  /** `POST .../connectionMonitors/{connectionMonitorName}/stop` */
  connectionMonitorsStop(params: ConnectionMonitorParams, options?: RequestOptions): Promise<void>;
  /** `POST .../connectivityCheck` */
  networkWatchersCheckConnectivity(
    params: NetworkWatcherParams,
    body: JsonValue,
    options?: RequestOptions
  ): Promise<JsonValue>;
  /** `GET .../flowLogs` */
  flowLogsList(params: NetworkWatcherParams, options?: RequestOptions): Promise<FlowLogListResult>;
  /** `DELETE .../flowLogs/{flowLogName}` */
  flowLogsDelete(params: FlowLogParams, options?: RequestOptions): Promise<void>;
  /** `GET .../flowLogs/{flowLogName}` */
  flowLogsGet(params: FlowLogParams, options?: RequestOptions): Promise<JsonValue>;
  /** `PUT .../flowLogs/{flowLogName}` */
  flowLogsCreateOrUpdate(params: FlowLogParams, body: JsonValue, options?: RequestOptions): Promise<JsonValue>;
  /** `POST .../ipFlowVerify` */
  networkWatchersVerifyIPFlow(
    params: NetworkWatcherParams,
    body: JsonValue,
    options?: RequestOptions
  ): Promise<JsonValue>;
  /** `POST .../networkConfigurationDiagnostic` */
  networkWatchersGetNetworkConfigurationDiagnostic(
    params: NetworkWatcherParams,
    body: JsonValue,
    options?: RequestOptions
  ): Promise<JsonValue>;
  /** `POST .../nextHop` */
  networkWatchersGetNextHop(
    params: NetworkWatcherParams,
    body: JsonValue,
    options?: RequestOptions
  ): Promise<JsonValue>;
  /** `GET .../packetCaptures` */
  packetCapturesList(params: NetworkWatcherParams, options?: RequestOptions): Promise<PacketCaptureListResult>;
  /** `DELETE .../packetCaptures/{packetCaptureName}` */
  packetCapturesDelete(params: PacketCaptureParams, options?: RequestOptions): Promise<void>;
  /** `GET .../packetCaptures/{packetCaptureName}` */
  packetCapturesGet(params: PacketCaptureParams, options?: RequestOptions): Promise<JsonValue>;
  /** `PUT .../packetCaptures/{packetCaptureName}` */
  packetCapturesCreate(
    params: PacketCaptureParams,
    body: JsonValue,
    options?: RequestOptions
  ): Promise<JsonValue>;
  /** `POST .../packetCaptures/{packetCaptureName}/queryStatus` */
  packetCapturesGetStatus(params: PacketCaptureParams, options?: RequestOptions): Promise<JsonValue>;
  /** `POST .../packetCaptures/{packetCaptureName}/stop` */
  packetCapturesStop(params: PacketCaptureParams, options?: RequestOptions): Promise<void>;
  /** `POST .../queryFlowLogStatus` */
  networkWatchersGetFlowLogStatus(
    params: NetworkWatcherParams,
    body: JsonValue,
    options?: RequestOptions
  ): Promise<JsonValue>;
  /** `POST .../queryTroubleshootResult` */
  networkWatchersGetTroubleshootingResult(
    params: NetworkWatcherParams,
    body: JsonValue,
    options?: RequestOptions
  ): Promise<JsonValue>;
  /** `POST .../securityGroupView` */
  networkWatchersGetVMSecurityRules(
    params: NetworkWatcherParams,
    body: JsonValue,
    options?: RequestOptions
  ): Promise<JsonValue>;
  /** `POST .../topology` */
  networkWatchersGetTopology(
    params: NetworkWatcherParams,
    body: JsonValue,
    options?: RequestOptions
  ): Promise<JsonValue>;
  /** `POST .../troubleshoot` */
  networkWatchersGetTroubleshooting(
    params: NetworkWatcherParams,
    body: JsonValue,
    options?: RequestOptions
  ): Promise<JsonValue>;
}

/** Runtime shape shared by every generated operation method. */
interface OpMethod {
  (
    params: BaseParams,
    bodyOrOptions?: JsonValue | RequestOptions,
    options?: RequestOptions
  ): Promise<unknown>;
}

const OPERATIONS = OrchidClient.prototype as unknown as Record<string, OpMethod>;

ROUTES.forEach((route, index) => {
  OPERATIONS[methodName(route[3])] = function (
    this: OrchidClient,
    params: BaseParams,
    bodyOrOptions?: JsonValue | RequestOptions,
    options?: RequestOptions
  ): Promise<unknown> {
    const sendsBody = route[4] === 1;
    const callOptions = (sendsBody ? options : bodyOrOptions) as RequestOptions | undefined;
    return this.op(index, params, sendsBody ? bodyOrOptions : undefined, callOptions ?? {});
  };
});

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
