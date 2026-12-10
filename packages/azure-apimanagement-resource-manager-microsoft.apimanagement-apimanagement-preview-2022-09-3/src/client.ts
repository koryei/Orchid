/**
 * Zero-dependency TypeScript SDK for the Azure API Management outbound
 * network dependencies API (`2022-09-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the ApiManagement OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/outboundNetworkDependenciesEndpoints",
    operationId: "OutboundNetworkDependenciesEndpoints_ListByService",
  },
];

/** Default API version of the `2022-09-01-preview` service. */
export const API_VERSION = "2022-09-01-preview";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** TCP connectivity information for a single endpoint. */
export interface EndpointDetail {
  /** The port an endpoint is connected to. */
  readonly port?: number;
  /** The region of the dependency. */
  readonly region?: string;
}

/** A domain name that the service is reached at. */
export interface EndpointDependency {
  /** The domain name of the dependency. */
  readonly domainName?: string;
  /** The ports used when connecting to the domain name. */
  readonly endpointDetails?: readonly EndpointDetail[];
}

/** Endpoints accessed for a common purpose during outbound calls. */
export interface OutboundEnvironmentEndpoint {
  /** The type of service accessed, e.g. Azure Storage or Azure Active Directory. */
  readonly category?: string;
  /** The endpoints the service reaches the dependency at. */
  readonly endpoints?: readonly EndpointDependency[];
}

/** Paged collection of outbound environment endpoints. */
export interface OutboundEnvironmentEndpointList {
  /** Collection of outbound environment endpoints. */
  readonly value: readonly OutboundEnvironmentEndpoint[];
  /** Link to the next page of results. */
  readonly nextLink?: string;
}

/** Path parameters shared by every operation of this API. */
export interface ServiceScope {
  /** The ID of the target subscription. */
  readonly subscriptionId: string;
  /** The name of the resource group. */
  readonly resourceGroupName: string;
  /** The name of the API Management service. */
  readonly serviceName: string;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  /** Overrides the default `api-version` query parameter. */
  readonly apiVersion?: string;
  /** Caller owned cancellation signal. */
  readonly signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the Azure Resource Manager endpoint. */
  baseUrl?: string;
  /** Bearer token or other static headers sent with every request. */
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
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const OUTBOUND_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/outboundNetworkDependenciesEndpoints";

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

function encodePathValue(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Path parameter "${name}" must not be empty`);
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter "${key}"`);
    }
    return encodePathValue(key, value);
  });
}

/**
 * Typed client for the Azure API Management outbound network dependencies API.
 *
 * @example
 * const client = new OrchidClient({ headers: { authorization: "Bearer <token>" } });
 * const list = await client.outboundNetworkDependenciesEndpointsListByService({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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
   * `GET .../outboundNetworkDependenciesEndpoints` — gets the network endpoints
   * of all outbound dependencies of an API Management service.
   */
  outboundNetworkDependenciesEndpointsListByService(
    scope: ServiceScope,
    options: RequestOptions = {}
  ): Promise<OutboundEnvironmentEndpointList> {
    const path = fillPath(OUTBOUND_PATH, {
      subscriptionId: scope.subscriptionId,
      resourceGroupName: scope.resourceGroupName,
      serviceName: scope.serviceName,
    });
    return this.request<OutboundEnvironmentEndpointList>("GET", path, {
      query: { "api-version": options.apiVersion ?? API_VERSION },
      signal: options.signal,
    });
  }

  /**
   * Follows `nextLink` until the collection is exhausted and returns every
   * outbound environment endpoint of the service.
   */
  async listAllOutboundNetworkDependencies(
    scope: ServiceScope,
    options: RequestOptions = {}
  ): Promise<readonly OutboundEnvironmentEndpoint[]> {
    const collected: OutboundEnvironmentEndpoint[] = [];
    let page = await this.outboundNetworkDependenciesEndpointsListByService(scope, options);
    collected.push(...page.value);
    let guard = 0;
    while (page.nextLink !== undefined && page.nextLink.length > 0 && guard < 1_000) {
      guard += 1;
      const nextUrl = new URL(page.nextLink);
      if (nextUrl.origin !== new URL(this.baseUrl).origin) {
        throw new Error("URL origin mismatch (SSRF blocked)");
      }
      page = await this.request<OutboundEnvironmentEndpointList>("GET", nextUrl.pathname, {
        query: Object.fromEntries(nextUrl.searchParams.entries()),
        signal: options.signal,
      });
      collected.push(...page.value);
    }
    return collected;
  }

  private async request<T>(
    method: string,
    path: string,
    init: {
      query?: Record<string, QueryValue>;
      json?: unknown;
      body?: BodyInit;
      contentType?: string;
      signal?: AbortSignal;
    }
  ): Promise<T> {
    const url = this.buildUrl(path, init.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        let body: BodyInit | undefined = init.body;
        if (init.json !== undefined) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(init.json);
        } else if (init.contentType !== undefined) {
          headers.set("Content-Type", sanitizeHeaderValue(init.contentType));
        }

        const requestInit: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          requestInit.body = body;
        }
        const response = await this.fetchFn(url, requestInit);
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
        init.signal?.removeEventListener("abort", forwardAbort);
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
