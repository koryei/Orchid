/**
 * Zero-dependency TypeScript SDK for the Azure Network Watcher Connection Monitor API
 * (`apisguru-apis-azure.com-network-networkwatcherconnectionmonitorv1-2019-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const MONITORS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors";
const MONITOR = `${MONITORS}/{connectionMonitorName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: MONITORS, operationId: "ConnectionMonitors_List" },
  { method: "DELETE", path: MONITOR, operationId: "ConnectionMonitors_Delete" },
  { method: "GET", path: MONITOR, operationId: "ConnectionMonitors_Get" },
  { method: "PATCH", path: MONITOR, operationId: "ConnectionMonitors_UpdateTags" },
  { method: "PUT", path: MONITOR, operationId: "ConnectionMonitors_CreateOrUpdate" },
  { method: "POST", path: `${MONITOR}/query`, operationId: "ConnectionMonitors_Query" },
  { method: "POST", path: `${MONITOR}/start`, operationId: "ConnectionMonitors_Start" },
  { method: "POST", path: `${MONITOR}/stop`, operationId: "ConnectionMonitors_Stop" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Returns an Azure AD access token, optionally asynchronously. */
export type TokenProvider = string | (() => string | Promise<string>);

/** Describes the source of a connection monitor. */
export interface ConnectionMonitorSource {
  resourceId: string;
  port?: number;
}

/** Describes the destination of a connection monitor. */
export interface ConnectionMonitorDestination {
  address?: string;
  port?: number;
  resourceId?: string;
}

/** Parameters that define the operation to create a connection monitor. */
export interface ConnectionMonitorParameters {
  autoStart?: boolean;
  destination?: ConnectionMonitorDestination;
  monitoringIntervalInSeconds?: number;
  source?: ConnectionMonitorSource;
}

/** Request payload for `PUT` create-or-update. */
export interface ConnectionMonitor {
  location?: string;
  properties: ConnectionMonitorParameters;
  tags?: Record<string, string>;
}

/** Read-side properties of a connection monitor. */
export interface ConnectionMonitorResultProperties extends ConnectionMonitorParameters {
  monitoringStatus?: string;
  provisioningState?: "Succeeded" | "Updating" | "Deleting" | "Failed";
  startTime?: string;
}

/** Information about an existing connection monitor. */
export interface ConnectionMonitorResult {
  etag?: string;
  id?: string;
  location?: string;
  name?: string;
  properties?: ConnectionMonitorResultProperties;
  tags?: Record<string, string>;
  type?: string;
}

/** Envelope returned by `GET` list. */
export interface ConnectionMonitorListResult {
  value?: ConnectionMonitorResult[];
}

/** Information about an issue encountered while checking connectivity. */
export interface ConnectivityIssue {
  context?: Record<string, string>[];
  origin?: "Local" | "Inbound" | "Outbound";
  severity?: "Error" | "Warning";
  type?: string;
}

/** Hop between source and destination. */
export interface HopInfo {
  address?: string;
  id?: string;
  issues?: ConnectivityIssue[];
  nextHopIds?: string[];
  resourceId?: string;
  type?: string;
}

/** Snapshot of one connection state. */
export interface ConnectionStateSnapshot {
  avgLatencyInMs?: number;
  connectionState?: "Reachable" | "Unreachable" | "Unknown";
  endTime?: string;
  evaluationState?: "NotStarted" | "InProgress" | "Completed";
  hops?: HopInfo[];
  maxLatencyInMs?: number;
  minLatencyInMs?: number;
  probesFailed?: number;
  probesSent?: number;
  startTime?: string;
}

/** Result of a `query` call. */
export interface ConnectionMonitorQueryResult {
  sourceStatus?: "Unknown" | "Active" | "Inactive";
  states?: ConnectionStateSnapshot[];
}

/** Common error details representation. */
export interface ErrorDetail {
  code?: string;
  message?: string;
  target?: string;
}

/** Error envelope returned by Azure on failures. */
export interface ErrorResponse {
  error?: ErrorDetail;
}

/** Tags object for patch operations. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure AD bearer token or a provider function returning one. */
  token?: TokenProvider;
  /** `api-version` query value (default `2019-06-01`). */
  apiVersion?: string;
  /** Subscription id used by every operation. */
  subscriptionId?: string;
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

/** Resource coordinates shared by every connection monitor operation. */
export interface MonitorRef {
  subscriptionId?: string;
  resourceGroupName: string;
  networkWatcherName: string;
  connectionMonitorName?: string;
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

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${name}`);
  }
  if (value === "." || value === ".." || value.includes("/") || value.includes("\\") || value.includes("..")) {
    throw new Error(`Invalid path parameter: ${name}`);
  }
  return encodeURIComponent(value);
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

function fillPath(template: string, params: Record<string, string | undefined>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeSegment(name, value);
  });
}

/**
 * Typed client for the Azure Network Watcher Connection Monitor API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "sub", token });
 * const monitors = await client.listConnectionMonitors({ resourceGroupName: "rg1", networkWatcherName: "nw1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly token: TokenProvider | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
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

  /** `GET` list connection monitors. */
  async listConnectionMonitors(
    ref: MonitorRef,
    options: RequestOptions = {}
  ): Promise<ConnectionMonitorListResult> {
    return this.request<ConnectionMonitorListResult>(
      "GET",
      MONITORS,
      this.pathParams(ref),
      {},
      undefined,
      options
    );
  }

  /** `GET` one connection monitor by name. */
  async getConnectionMonitor(
    ref: MonitorRef,
    options: RequestOptions = {}
  ): Promise<ConnectionMonitorResult> {
    return this.request<ConnectionMonitorResult>(
      "GET",
      MONITOR,
      this.pathParams(ref, true),
      {},
      undefined,
      options
    );
  }

  /** `PUT` create or update a connection monitor. */
  async createOrUpdateConnectionMonitor(
    ref: MonitorRef,
    body: ConnectionMonitor,
    options: RequestOptions = {}
  ): Promise<ConnectionMonitorResult> {
    return this.request<ConnectionMonitorResult>(
      "PUT",
      MONITOR,
      this.pathParams(ref, true),
      {},
      body,
      options
    );
  }

  /** `PATCH` update the tags of a connection monitor. */
  async updateConnectionMonitorTags(
    ref: MonitorRef,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ConnectionMonitorResult> {
    return this.request<ConnectionMonitorResult>(
      "PATCH",
      MONITOR,
      this.pathParams(ref, true),
      {},
      body,
      options
    );
  }

  /** `DELETE` a connection monitor. */
  async deleteConnectionMonitor(ref: MonitorRef, options: RequestOptions = {}): Promise<void> {
    await this.request<void>("DELETE", MONITOR, this.pathParams(ref, true), {}, undefined, options);
  }

  /** `POST` query a snapshot of the most recent connection states. */
  async queryConnectionMonitor(
    ref: MonitorRef,
    options: RequestOptions = {}
  ): Promise<ConnectionMonitorQueryResult> {
    return this.request<ConnectionMonitorQueryResult>(
      "POST",
      `${MONITOR}/query`,
      this.pathParams(ref, true),
      {},
      undefined,
      options
    );
  }

  /** `POST` start a connection monitor. */
  async startConnectionMonitor(ref: MonitorRef, options: RequestOptions = {}): Promise<void> {
    await this.request<void>("POST", `${MONITOR}/start`, this.pathParams(ref, true), {}, undefined, options);
  }

  /** `POST` stop a connection monitor. */
  async stopConnectionMonitor(ref: MonitorRef, options: RequestOptions = {}): Promise<void> {
    await this.request<void>("POST", `${MONITOR}/stop`, this.pathParams(ref, true), {}, undefined, options);
  }

  private pathParams(ref: MonitorRef, withMonitor = false): Record<string, string | undefined> {
    return {
      subscriptionId: ref.subscriptionId ?? this.subscriptionId,
      resourceGroupName: ref.resourceGroupName,
      networkWatcherName: ref.networkWatcherName,
      connectionMonitorName: withMonitor ? ref.connectionMonitorName : undefined,
    };
  }

  private async resolveToken(): Promise<string | undefined> {
    if (this.token === undefined) {
      return undefined;
    }
    if (typeof this.token === "string") {
      return this.token;
    }
    return this.token();
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string | undefined>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(pathTemplate, pathParams);
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...query });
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
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined && token.length > 0) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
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
