/**
 * Zero-dependency TypeScript SDK for the Azure Network Available Endpoint
 * Services API (`apisguru-apis-azure.com-network-endpointservice-2018-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the endpointService OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/virtualNetworkAvailableEndpointServices",
    operationId: "AvailableEndpointServices_List",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Reference to another subresource (for example an endpoint service id). */
export interface SubResource {
  readonly id?: string;
}

/** An available endpoint service in a region. */
export interface EndpointServiceResult extends SubResource {
  readonly name?: string;
  readonly type?: string;
}

/** Response for the ListAvailableEndpointServices API service call. */
export interface EndpointServicesListResult {
  readonly value?: readonly EndpointServiceResult[];
  readonly nextLink?: string;
}

/** An error body returned by Azure Resource Manager. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** An error envelope returned by Azure Resource Manager. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** Parameters for `AvailableEndpointServices_List`. */
export interface AvailableEndpointServicesParams {
  /** The subscription credentials which uniquely identify the Azure subscription. */
  readonly subscriptionId: string;
  /** The location to check available endpoint services. */
  readonly location: string;
}

/** Constructor options for {@link NetworkEndpointServiceClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-01-01`. */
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-01-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

const ENDPOINT_SERVICES_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/virtualNetworkAvailableEndpointServices";

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly accept?: string;
  readonly signal?: AbortSignal;
}

function rejectUnsafe(value: string, what: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in ${what}`);
  }
  if (value.split(/[/\\]/).includes("..")) {
    throw new Error(`Path traversal segment rejected in ${what}`);
  }
  return value;
}

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key: string) => {
    const raw = values[key];
    if (raw === undefined || raw.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(rejectUnsafe(raw, `path parameter ${key}`));
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Typed client for the Azure Network available endpoint services API.
 *
 * @example
 * const client = new NetworkEndpointServiceClient({ token });
 * const services = await client.listAvailableEndpointServices({ subscriptionId, location: "westus" });
 */
export class NetworkEndpointServiceClient {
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
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = rejectUnsafe(path.startsWith("/") ? path : `/${path}`, "path");
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, rejectUnsafe(String(value), "query"));
      }
    }
    return url;
  }

  /**
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/virtualNetworkAvailableEndpointServices`
   * - lists what values of endpoint services are available for use.
   */
  async listAvailableEndpointServices(
    params: AvailableEndpointServicesParams,
    options: RequestOptions = {}
  ): Promise<EndpointServicesListResult> {
    const path = fillPath(ENDPOINT_SERVICES_PATH, {
      subscriptionId: params.subscriptionId,
      location: params.location,
    });
    return this.send<EndpointServicesListResult>("GET", path, { signal: options.signal });
  }

  /** Follow `nextLink` until the whole endpoint services list is collected. */
  async listAllAvailableEndpointServices(
    params: AvailableEndpointServicesParams,
    options: RequestOptions = {}
  ): Promise<readonly EndpointServiceResult[]> {
    const collected: EndpointServiceResult[] = [];
    let page: EndpointServicesListResult = await this.listAvailableEndpointServices(params, options);
    let guard = 0;
    for (;;) {
      collected.push(...(page.value ?? []));
      const next = page.nextLink;
      if (next === undefined || next.length === 0 || guard >= 100) {
        return collected;
      }
      guard += 1;
      page = await this.getNextPage<EndpointServicesListResult>(next, options.signal);
    }
  }

  /** Fetch an absolute `nextLink` returned by a previous page. */
  async getNextPage<T>(nextLink: string, signal?: AbortSignal): Promise<T> {
    const url = new URL(rejectUnsafe(nextLink, "nextLink"));
    if (url.origin !== new URL(this.baseUrl).origin) {
      throw new Error("nextLink origin mismatch (SSRF blocked)");
    }
    return this.sendAbsolute<T>(url, signal);
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    return this.sendAbsolute<T>(url, options.signal, method, path, options.accept);
  }

  private async sendAbsolute<T>(
    url: URL,
    signal?: AbortSignal,
    method = "GET",
    label?: string,
    accept?: string
  ): Promise<T> {
    const pathLabel = label ?? url.pathname;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, rejectUnsafe(value, "header"));
        }
        headers.set("Accept", accept ?? "application/json");
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${rejectUnsafe(this.token, "header")}`);
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathLabel}`, response.status, parsed);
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
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${pathLabel}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new NetworkEndpointServiceClient(options)`. */
export function createClient(options: ClientOptions = {}): NetworkEndpointServiceClient {
  return new NetworkEndpointServiceClient(options);
}
