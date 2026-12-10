/**
 * Zero-dependency TypeScript SDK for the Azure Network operations API
 * (`apisguru-apis-azure.com-network-operation-2018-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Network operations OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/providers/Microsoft.Network/operations",
    operationId: "Operations_List",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Availability of a metric. */
export interface Availability {
  readonly blobDuration?: string;
  readonly retention?: string;
  readonly timeGrain?: string;
}

/** Dimension of a metric. */
export interface Dimension {
  readonly displayName?: string;
  readonly internalName?: string;
  readonly name?: string;
}

/** Description of a logging specification. */
export interface LogSpecification {
  readonly blobDuration?: string;
  readonly displayName?: string;
  readonly name?: string;
}

/** Description of a metrics specification. */
export interface MetricSpecification {
  readonly aggregationType?: string;
  readonly availabilities?: readonly Availability[];
  readonly dimensions?: readonly Dimension[];
  readonly displayDescription?: string;
  readonly displayName?: string;
  readonly enableRegionalMdmAccount?: boolean;
  readonly fillGapWithZero?: boolean;
  readonly isInternal?: boolean;
  readonly metricFilterPattern?: string;
  readonly name?: string;
  readonly resourceIdDimensionNameOverride?: string;
  readonly sourceMdmAccount?: string;
  readonly sourceMdmNamespace?: string;
  readonly unit?: string;
}

/** Service specification of an operation. */
export interface OperationPropertiesFormatServiceSpecification {
  readonly logSpecifications?: readonly LogSpecification[];
  readonly metricSpecifications?: readonly MetricSpecification[];
}

/** Description of the operation properties format. */
export interface OperationPropertiesFormat {
  readonly serviceSpecification?: OperationPropertiesFormatServiceSpecification;
}

/** Display metadata associated with an operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Network REST API operation definition. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
  readonly origin?: string;
  readonly properties?: OperationPropertiesFormat;
}

/** Result of the request to list Network operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** Constructor options for {@link NetworkOperationsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-06-01`. */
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
const DEFAULT_API_VERSION = "2018-06-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const OPERATIONS_PATH = "/providers/Microsoft.Network/operations";

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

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

/**
 * Typed client for the Azure Network operations API.
 *
 * @example
 * const client = new NetworkOperationsClient({ token: process.env.AZURE_TOKEN });
 * const operations = await client.listOperations();
 */
export class NetworkOperationsClient {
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

  /**
   * Resolve a server-supplied link (absolute or relative) against the API root,
   * preserving its raw query string. Absolute links are only accepted when they
   * stay on the configured origin.
   */
  resolveUrl(link: string): URL {
    if (link.length === 0) {
      throw new Error("Empty link");
    }
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(link)) {
      const absolute = new URL(link);
      if (absolute.protocol !== "https:" && absolute.protocol !== "http:") {
        throw new Error(`Unsupported protocol: ${absolute.protocol}`);
      }
      if (absolute.origin !== new URL(this.baseUrl).origin) {
        throw new Error("URL origin mismatch (SSRF blocked)");
      }
      return absolute;
    }
    const queryIndex = link.indexOf("?");
    const pathPart = queryIndex < 0 ? link : link.slice(0, queryIndex);
    const searchPart = queryIndex < 0 ? "" : link.slice(queryIndex);
    const url = this.buildUrl(pathPart.length > 0 ? pathPart : "/");
    if (searchPart.length > 1) {
      url.search = searchPart;
    }
    if (!url.searchParams.has("api-version")) {
      url.searchParams.set("api-version", this.apiVersion);
    }
    return url;
  }

  /**
   * `GET /providers/Microsoft.Network/operations`
   *
   * Lists all of the available Network Rest API operations.
   */
  async listOperations(
    params: { apiVersion?: string } = {},
    options: RequestOptions = {}
  ): Promise<OperationListResult> {
    const query: Record<string, QueryValue> = {};
    if (params.apiVersion !== undefined) {
      query["api-version"] = params.apiVersion;
    }
    return this.send<OperationListResult>("GET", OPERATIONS_PATH, {
      query,
      signal: options.signal,
    });
  }

  /**
   * Follows `nextLink` pagination of `Operations_List` until every page is collected.
   *
   * Only same-origin links are followed, so a hostile `nextLink` cannot redirect
   * the request (and the bearer token) to another host.
   */
  async listAllOperations(
    params: { apiVersion?: string; maxPages?: number } = {},
    options: RequestOptions = {}
  ): Promise<readonly Operation[]> {
    const maxPages = params.maxPages ?? 100;
    const collected: Operation[] = [];
    let page = await this.listOperations({ apiVersion: params.apiVersion }, options);
    let pages = 1;
    for (;;) {
      if (page.value !== undefined) {
        collected.push(...page.value);
      }
      const nextLink = page.nextLink;
      if (nextLink === undefined || nextLink.length === 0 || pages >= maxPages) {
        return collected;
      }
      const result = await this.requestRaw("GET", this.resolveUrl(nextLink), {
        signal: options.signal,
      });
      page = (result.data ?? {}) as OperationListResult;
      pages += 1;
    }
  }

  private async requestRaw(method: string, url: URL, options: SendOptions): Promise<RawResult> {
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${url.pathname}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${url.pathname}`);
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const query: Record<string, QueryValue> = { "api-version": this.apiVersion, ...options.query };
    const url = this.buildUrl(path, query);
    const result = await this.requestRaw(method, url, options);
    return result.data as T;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new NetworkOperationsClient(options)`. */
export function createClient(options: ClientOptions = {}): NetworkOperationsClient {
  return new NetworkOperationsClient(options);
}
