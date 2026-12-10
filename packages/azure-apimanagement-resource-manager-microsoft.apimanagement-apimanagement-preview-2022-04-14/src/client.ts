/**
 * Zero-dependency TypeScript SDK for the Azure API Management connectivity
 * troubleshooting API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-14`).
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
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/connectivityCheck",
    operationId: "PerformConnectivityCheckAsync",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Default service root declared by the OpenAPI `servers` entry. */
const DEFAULT_BASE_URL = "https://management.azure.com";

/** Default API version of this preview API. */
export const DEFAULT_API_VERSION = "2022-04-01-preview";

/** Protocol used by a connectivity check source or destination. */
export type ConnectivityProtocol = "Http" | "Https" | "Tcp" | "Tls";

/** HTTP method used when probing an HTTP(S) destination. */
export type HttpMethod = "GET" | "POST" | "PUT" | "DELETE" | "PATCH" | "HEAD" | "OPTIONS";

/** Preferred IP version for a connectivity check. */
export type PreferredIpVersion = "IPv4" | "IPv6";

/** One HTTP header sent by the connectivity check. */
export interface CheckHeader {
  readonly name: string;
  readonly value: string;
}

/** Source definition of a connectivity check. */
export interface ConnectivityCheckSource {
  readonly region?: string;
  readonly serviceTag?: string;
}

/** Destination definition of a connectivity check. */
export interface ConnectivityCheckDestination {
  readonly endpoint: string;
  readonly protocol?: ConnectivityProtocol;
  readonly method?: HttpMethod;
  readonly body?: string;
  readonly headers?: readonly CheckHeader[];
  readonly path?: string;
  readonly preferredIpVersion?: PreferredIpVersion;
}

/** Request payload for `POST .../connectivityCheck`. */
export interface ConnectivityCheckRequest {
  readonly source: ConnectivityCheckSource;
  readonly destination: ConnectivityCheckDestination;
  readonly preferredIpVersion?: PreferredIpVersion;
}

/** One hop of the connection path observed by the check. */
export interface ConnectivityHop {
  readonly type?: string;
  readonly id?: string;
  readonly address?: string;
  readonly resourceId?: string;
  readonly nextHopIds?: readonly string[];
  readonly issues?: readonly ConnectivityIssue[];
}

/** One issue detected on a hop. */
export interface ConnectivityIssue {
  readonly origin?: string;
  readonly severity?: string;
  readonly type?: string;
  readonly context?: readonly { readonly key: string; readonly value: string }[];
}

/** Latency statistics reported for the check. */
export interface ConnectivityCheckLatency {
  readonly average?: number;
  readonly minimum?: number;
  readonly maximum?: number;
  readonly p50?: number;
  readonly p90?: number;
  readonly p99?: number;
}

/** Error details of a connectivity check. */
export interface ConnectivityCheckError {
  readonly code?: string;
  readonly message?: string;
}

/** Response payload of a connectivity check. */
export interface ConnectivityCheckResponse {
  readonly hops?: readonly ConnectivityHop[];
  readonly connectionStatus?: string;
  readonly avgLatencyInMs?: number;
  readonly minLatencyInMs?: number;
  readonly maxLatencyInMs?: number;
  readonly probesSent?: number;
  readonly probesFailed?: number;
  readonly latency?: ConnectivityCheckLatency;
  readonly error?: ConnectivityCheckError;
}

/** Path parameters identifying the API Management service. */
export interface ServiceScope {
  /** Subscription id owning the service. */
  subscriptionId: string;
  /** Resource group containing the service. */
  resourceGroupName: string;
  /** API Management service name. */
  serviceName: string;
}

/** Per-call parameters of {@link OrchidClient.performConnectivityCheck}. */
export interface ConnectivityCheckParams extends ServiceScope {
  /** Connectivity check request body. */
  body: ConnectivityCheckRequest;
  /** API version override (defaults to {@link DEFAULT_API_VERSION}). */
  apiVersion?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization`. */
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
  signal?: AbortSignal;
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

function requireSegment(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  if (value.includes("..") || value.includes("/") || value.includes("\\")) {
    throw new Error(`Invalid path parameter ${name}: path traversal rejected`);
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the Azure API Management management plane.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const result = await client.performConnectivityCheck({
 *   subscriptionId: "0000",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 *   body: { source: { region: "eastus" }, destination: { endpoint: "https://example.com" } },
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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

  /** Render the connectivity check path for a service scope. */
  connectivityCheckPath(scope: ServiceScope): string {
    const subscription = requireSegment("subscriptionId", scope.subscriptionId);
    const resourceGroup = requireSegment("resourceGroupName", scope.resourceGroupName);
    const service = requireSegment("serviceName", scope.serviceName);
    return `/subscriptions/${subscription}/resourceGroups/${resourceGroup}/providers/Microsoft.ApiManagement/service/${service}/connectivityCheck`;
  }

  /**
   * `POST .../connectivityCheck` — performs a connectivity check between the
   * API Management service and a destination, returning hop metrics and errors.
   */
  async performConnectivityCheck(
    params: ConnectivityCheckParams,
    options: RequestOptions = {}
  ): Promise<ConnectivityCheckResponse> {
    const path = this.connectivityCheckPath(params);
    return this.request<ConnectivityCheckResponse>(
      "POST",
      path,
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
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
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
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
