/**
 * Zero-dependency TypeScript SDK for the Traffic Director API
 * (`apisguru-apis-googleapis.com-trafficdirector-v2-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/v2/discovery:client_status", operationId: "trafficdirector.discovery.client_status" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Semantic version of an Envoy extension. */
export interface SemanticVersion {
  readonly majorNumber?: number;
  readonly minorNumber?: number;
  readonly patch?: number;
}

/** Version plus free-form build metadata for an Envoy extension. */
export interface BuildVersion {
  readonly metadata?: Record<string, unknown>;
  readonly version?: SemanticVersion;
}

/** Version and identification for an Envoy extension. */
export interface Extension {
  readonly category?: string;
  readonly disabled?: boolean;
  readonly name?: string;
  readonly typeDescriptor?: string;
  readonly version?: BuildVersion;
}

/** Locality of an Envoy instance or upstream host. */
export interface Locality {
  readonly region?: string;
  readonly subZone?: string;
  readonly zone?: string;
}

/** Unix domain socket address. */
export interface Pipe {
  readonly mode?: number;
  readonly path?: string;
}

/** Socket address used to bind, listen or connect. */
export interface SocketAddress {
  readonly address?: string;
  readonly ipv4Compat?: boolean;
  readonly namedPort?: string;
  readonly portValue?: number;
  readonly protocol?: "TCP" | "UDP";
  readonly resolverName?: string;
}

/** Logical or physical address of an Envoy listener or upstream. */
export interface Address {
  readonly pipe?: Pipe;
  readonly socketAddress?: SocketAddress;
}

/** Identifies a specific Envoy instance. */
export interface Node {
  readonly buildVersion?: string;
  readonly clientFeatures?: readonly string[];
  readonly cluster?: string;
  readonly extensions?: readonly Extension[];
  readonly id?: string;
  readonly listeningAddresses?: readonly Address[];
  readonly locality?: Locality;
  readonly metadata?: Record<string, unknown>;
  readonly userAgentBuildVersion?: BuildVersion;
  readonly userAgentName?: string;
  readonly userAgentVersion?: string;
}

/** Google's RE2 regex engine configuration. */
export interface GoogleRE2 {
  readonly maxProgramSize?: number;
}

/** A regex matcher designed for safety with untrusted input. */
export interface RegexMatcher {
  readonly googleRe2?: GoogleRE2;
  readonly regex?: string;
}

/** Specifies the way to match a string. */
export interface StringMatcher {
  readonly exact?: string;
  readonly ignoreCase?: boolean;
  readonly prefix?: string;
  readonly regex?: string;
  readonly safeRegex?: RegexMatcher;
  readonly suffix?: string;
}

/** Half-open double range `[start, end)`. */
export interface DoubleRange {
  readonly end?: number;
  readonly start?: number;
}

/** Specifies the way to match a double value. */
export interface DoubleMatcher {
  readonly exact?: number;
  readonly range?: DoubleRange;
}

/** Empty message matching the null value. */
export interface NullMatch {
  readonly [field: string]: never;
}

/** Specifies the way to match a list value. */
export interface ListMatcher {
  readonly oneOf?: ValueMatcher;
}

/** Specifies the way to match a `google.protobuf.Value`. */
export interface ValueMatcher {
  readonly boolMatch?: boolean;
  readonly doubleMatch?: DoubleMatcher;
  readonly listMatch?: ListMatcher;
  readonly nullMatch?: NullMatch;
  readonly presentMatch?: boolean;
  readonly stringMatch?: StringMatcher;
}

/** One segment of a path used to retrieve a value from a Struct. */
export interface PathSegment {
  readonly key?: string;
}

/** Matches a value retrieved from a `google.protobuf.Struct` by path. */
export interface StructMatcher {
  readonly path?: readonly PathSegment[];
  readonly value?: ValueMatcher;
}

/** Specifies the way to match a Node (AND semantics). */
export interface NodeMatcher {
  readonly nodeId?: StringMatcher;
  readonly nodeMetadatas?: readonly StructMatcher[];
}

/** Request for client status of clients identified by a list of NodeMatchers. */
export interface ClientStatusRequest {
  readonly nodeMatchers?: readonly NodeMatcher[];
}

/** A dynamically loaded cluster. */
export interface DynamicCluster {
  readonly cluster?: Record<string, unknown>;
  readonly lastUpdated?: string;
  readonly versionInfo?: string;
}

/** A statically loaded cluster. */
export interface StaticCluster {
  readonly cluster?: Record<string, unknown>;
  readonly lastUpdated?: string;
}

/** Clusters configuration dump for one xDS client. */
export interface ClustersConfigDump {
  readonly dynamicActiveClusters?: readonly DynamicCluster[];
  readonly dynamicWarmingClusters?: readonly DynamicCluster[];
  readonly staticClusters?: readonly StaticCluster[];
  readonly versionInfo?: string;
}

/** State of a dynamically loaded listener. */
export interface DynamicListenerState {
  readonly lastUpdated?: string;
  readonly listener?: Record<string, unknown>;
  readonly versionInfo?: string;
}

/** Failure details for the last update attempt of a listener. */
export interface UpdateFailureState {
  readonly details?: string;
  readonly failedConfiguration?: Record<string, unknown>;
  readonly lastUpdateAttempt?: string;
}

/** A dynamically loaded listener. */
export interface DynamicListener {
  readonly activeState?: DynamicListenerState;
  readonly drainingState?: DynamicListenerState;
  readonly errorState?: UpdateFailureState;
  readonly name?: string;
  readonly warmingState?: DynamicListenerState;
}

/** A statically loaded listener. */
export interface StaticListener {
  readonly lastUpdated?: string;
  readonly listener?: Record<string, unknown>;
}

/** Listeners configuration dump for one xDS client. */
export interface ListenersConfigDump {
  readonly dynamicListeners?: readonly DynamicListener[];
  readonly staticListeners?: readonly StaticListener[];
  readonly versionInfo?: string;
}

/** A dynamically loaded route configuration. */
export interface DynamicRouteConfig {
  readonly lastUpdated?: string;
  readonly routeConfig?: Record<string, unknown>;
  readonly versionInfo?: string;
}

/** A statically loaded route configuration. */
export interface StaticRouteConfig {
  readonly lastUpdated?: string;
  readonly routeConfig?: Record<string, unknown>;
}

/** Routes configuration dump for one xDS client. */
export interface RoutesConfigDump {
  readonly dynamicRouteConfigs?: readonly DynamicRouteConfig[];
  readonly staticRouteConfigs?: readonly StaticRouteConfig[];
}

/** Dynamically loaded scoped route configurations. */
export interface DynamicScopedRouteConfigs {
  readonly lastUpdated?: string;
  readonly name?: string;
  readonly scopedRouteConfigs?: readonly Record<string, unknown>[];
  readonly versionInfo?: string;
}

/** Inline (statically loaded) scoped route configurations. */
export interface InlineScopedRouteConfigs {
  readonly lastUpdated?: string;
  readonly name?: string;
  readonly scopedRouteConfigs?: readonly Record<string, unknown>[];
}

/** Scoped routes configuration dump for one xDS client. */
export interface ScopedRoutesConfigDump {
  readonly dynamicScopedRouteConfigs?: readonly DynamicScopedRouteConfigs[];
  readonly inlineScopedRouteConfigs?: readonly InlineScopedRouteConfigs[];
}

/** Per-xDS configuration with synchronisation status. */
export interface PerXdsConfig {
  readonly clusterConfig?: ClustersConfigDump;
  readonly listenerConfig?: ListenersConfigDump;
  readonly routeConfig?: RoutesConfigDump;
  readonly scopedRouteConfig?: ScopedRoutesConfigDump;
  readonly status?: "UNKNOWN" | "SYNCED" | "NOT_SENT" | "STALE" | "ERROR";
}

/** All xDS configs for a particular client. */
export interface ClientConfig {
  readonly node?: Node;
  readonly xdsConfig?: readonly PerXdsConfig[];
}

/** Response listing the status of the requested clients. */
export interface ClientStatusResponse {
  readonly config?: readonly ClientConfig[];
}

/** Standard Google API query parameters shared by every operation. */
export interface GoogleQueryParams {
  /** V1 error format (`1` or `2`). */
  readonly xgafv?: "1" | "2";
  /** OAuth access token. */
  readonly accessToken?: string;
  /** Data format for the response. */
  readonly alt?: "json" | "media" | "proto";
  /** JSONP callback name. */
  readonly callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  readonly fields?: string;
  /** API key identifying your project. */
  readonly key?: string;
  /** OAuth 2.0 token for the current user. */
  readonly oauthToken?: string;
  /** Returns the response with indentations and line breaks. */
  readonly prettyPrint?: boolean;
  /** Arbitrary string (max 40 chars) used for quota purposes. */
  readonly quotaUser?: string;
  /** Upload protocol for media (e.g. `raw`, `multipart`). */
  readonly uploadProtocol?: string;
  /** Legacy upload protocol for media (e.g. `media`, `multipart`). */
  readonly uploadType?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional bearer token forwarded as the `access_token` query parameter. */
  accessToken?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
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

/** Parameters accepted by {@link OrchidClient.clientStatus}. */
export interface ClientStatusParams {
  /** Request body describing which clients to report on. */
  body?: ClientStatusRequest;
  /** Standard Google API query parameters. */
  query?: GoogleQueryParams;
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

const DEFAULT_BASE_URL = "https://trafficdirector.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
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

/** Convert Google-style query parameters to wire-level query names. */
function toQueryRecord(query: GoogleQueryParams | undefined): Record<string, QueryValue> {
  if (!query) {
    return {};
  }
  return {
    "$.xgafv": query.xgafv,
    access_token: query.accessToken,
    alt: query.alt,
    callback: query.callback,
    fields: query.fields,
    key: query.key,
    oauth_token: query.oauthToken,
    prettyPrint: query.prettyPrint,
    quotaUser: query.quotaUser,
    upload_protocol: query.uploadProtocol,
    uploadType: query.uploadType,
  };
}

/**
 * Typed client for the Traffic Director API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.GOOGLE_API_KEY });
 * const status = await client.clientStatus();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * `POST /v2/discovery:client_status` — report the xDS status of the clients
   * matching the supplied node matchers.
   */
  async clientStatus(
    params: ClientStatusParams = {},
    options: RequestOptions = {}
  ): Promise<ClientStatusResponse> {
    const incoming: GoogleQueryParams = params.query ?? {};
    const key = incoming.key ?? this.apiKey;
    const accessToken = incoming.accessToken ?? this.accessToken;
    const query: GoogleQueryParams = {
      ...incoming,
      ...(key === undefined ? {} : { key }),
      ...(accessToken === undefined ? {} : { accessToken }),
    };
    return this.request<ClientStatusResponse>(
      "POST",
      "/v2/discovery:client_status",
      toQueryRecord(query),
      params.body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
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
