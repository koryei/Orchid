/**
 * Zero-dependency TypeScript SDK for the Google Traffic Director API (v3).
 * Only Web Standards are used at runtime: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Generic JSON object used for free-form protobuf payloads. */
export type JsonObject = Record<string, unknown>;

export interface SemanticVersion {
  majorNumber?: number;
  minorNumber?: number;
  patch?: number;
}

export interface BuildVersion {
  metadata?: JsonObject;
  version?: SemanticVersion;
}

export interface Locality {
  region?: string;
  subZone?: string;
  zone?: string;
}

export interface EnvoyInternalAddress {
  endpointId?: string;
  serverListenerName?: string;
}

export interface Pipe {
  mode?: number;
  path?: string;
}

export interface SocketAddress {
  address?: string;
  ipv4Compat?: boolean;
  namedPort?: string;
  portValue?: number;
  protocol?: "TCP" | "UDP";
  resolverName?: string;
}

export interface Address {
  envoyInternalAddress?: EnvoyInternalAddress;
  pipe?: Pipe;
  socketAddress?: SocketAddress;
}

export interface Extension {
  category?: string;
  disabled?: boolean;
  name?: string;
  typeDescriptor?: string;
  typeUrls?: string[];
  version?: BuildVersion;
}

export interface ContextParams {
  params?: Record<string, string>;
}

export interface Node {
  clientFeatures?: string[];
  cluster?: string;
  dynamicParameters?: Record<string, ContextParams>;
  extensions?: Extension[];
  id?: string;
  listeningAddresses?: Address[];
  locality?: Locality;
  metadata?: JsonObject;
  userAgentBuildVersion?: BuildVersion;
  userAgentName?: string;
  userAgentVersion?: string;
}

export interface RegexMatcher {
  googleRe2?: { maxProgramSize?: number };
  regex?: string;
}

export interface StringMatcher {
  contains?: string;
  exact?: string;
  ignoreCase?: boolean;
  prefix?: string;
  safeRegex?: RegexMatcher;
  suffix?: string;
}

export interface PathSegment {
  key?: string;
}

export interface DoubleRange {
  end?: number;
  start?: number;
}

export interface DoubleMatcher {
  exact?: number;
  range?: DoubleRange;
}

export interface ValueMatcher {
  boolMatch?: boolean;
  doubleMatch?: DoubleMatcher;
  listMatch?: { oneOf?: ValueMatcher };
  nullMatch?: JsonObject;
  orMatch?: { valueMatchers?: ValueMatcher[] };
  presentMatch?: boolean;
  stringMatch?: StringMatcher;
}

export interface StructMatcher {
  path?: PathSegment[];
  value?: ValueMatcher;
}

export interface NodeMatcher {
  nodeId?: StringMatcher;
  nodeMetadatas?: StructMatcher[];
}

export interface UpdateFailureState {
  details?: string;
  failedConfiguration?: JsonObject;
  lastUpdateAttempt?: string;
  versionInfo?: string;
}

export interface GenericXdsConfig {
  clientStatus?: "UNKNOWN" | "REQUESTED" | "DOES_NOT_EXIST" | "ACKED" | "NACKED";
  configStatus?: "UNKNOWN" | "SYNCED" | "NOT_SENT" | "STALE" | "ERROR";
  errorState?: UpdateFailureState;
  isStaticResource?: boolean;
  lastUpdated?: string;
  name?: string;
  typeUrl?: string;
  versionInfo?: string;
  xdsConfig?: JsonObject;
}

export interface PerXdsConfig {
  clientStatus?: "CLIENT_UNKNOWN" | "CLIENT_REQUESTED" | "CLIENT_ACKED" | "CLIENT_NACKED";
  clusterConfig?: JsonObject;
  endpointConfig?: JsonObject;
  listenerConfig?: JsonObject;
  routeConfig?: JsonObject;
  scopedRouteConfig?: JsonObject;
  status?: "UNKNOWN" | "SYNCED" | "NOT_SENT" | "STALE" | "ERROR";
}

export interface ClientConfig {
  clientScope?: string;
  genericXdsConfigs?: GenericXdsConfig[];
  node?: Node;
  xdsConfig?: PerXdsConfig[];
}

export interface ClientStatusRequest {
  excludeResourceContents?: boolean;
  node?: Node;
  nodeMatchers?: NodeMatcher[];
}

export interface ClientStatusResponse {
  config?: ClientConfig[];
}

/** Google API system query parameters shared by every operation. */
export interface RequestOptions {
  xgafv?: "1" | "2";
  accessToken?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
  signal?: AbortSignal;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  bearerToken?: string;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "POST",
    path: "/v3/discovery:client_status",
    operationId: "trafficdirector.discovery.client_status",
  },
];

export const DEFAULT_BASE_URL = "https://trafficdirector.googleapis.com";

const QUERY_NAMES: ReadonlyArray<readonly [keyof RequestOptions, string]> = [
  ["xgafv", "$.xgafv"],
  ["accessToken", "access_token"],
  ["alt", "alt"],
  ["callback", "callback"],
  ["fields", "fields"],
  ["key", "key"],
  ["oauthToken", "oauth_token"],
  ["prettyPrint", "prettyPrint"],
  ["quotaUser", "quotaUser"],
  ["uploadProtocol", "upload_protocol"],
  ["uploadType", "uploadType"],
];

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

export function buildUrl(baseUrl: string, path: string, query?: RequestOptions): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  if (query) {
    for (const [optionKey, paramName] of QUERY_NAMES) {
      const value = query[optionKey];
      if (value === undefined || value === null || value === "") continue;
      url.searchParams.set(paramName, String(value));
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class TrafficDirectorClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly bearerToken: string | undefined;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.bearerToken = options.bearerToken;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  private async request<T>(
    method: string,
    path: string,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, options);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (this.bearerToken) {
        headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.bearerToken)}`);
      }
      if (body !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const outerSignal = options.signal;
      const onAbort = (): void => controller.abort();
      outerSignal?.addEventListener("abort", onAbort);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = JSON.stringify(body);
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait =
            retryAfter > 0 ? Math.min(retryAfter * 1000, 5000) : this.baseDelayMs * 2 ** attempt;
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * 2 ** attempt);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        outerSignal?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /**
   * Get client status for the clients identified by a list of NodeMatchers.
   * POST /v3/discovery:client_status
   */
  async clientStatus(
    request: ClientStatusRequest = {},
    options: RequestOptions = {}
  ): Promise<ClientStatusResponse> {
    return this.request<ClientStatusResponse>(
      "POST",
      "/v3/discovery:client_status",
      options,
      request
    );
  }
}

export function createClient(options: ClientOptions = {}): TrafficDirectorClient {
  return new TrafficDirectorClient(options);
}
