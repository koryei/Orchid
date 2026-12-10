/**
 * Zero-dependency TypeScript SDK for the apispot.io Bulk WHOIS API
 * (`apisguru-apis-apispot.io-whois-2.0-openapi`).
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
  { method: "GET", path: "/batch", operationId: "getBatches" },
  { method: "POST", path: "/batch", operationId: "createBatch" },
  { method: "DELETE", path: "/batch/{id}", operationId: "deleteBatch" },
  { method: "GET", path: "/batch/{id}", operationId: "getBatch" },
  { method: "GET", path: "/db", operationId: "queryDb" },
  { method: "GET", path: "/domains/{domain}/check", operationId: "checkDomain" },
  { method: "GET", path: "/domains/{domain}/rank", operationId: "domainRank" },
  { method: "GET", path: "/domains/{domain}/whois", operationId: "whois" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Output format accepted by WHOIS and batch requests. */
export type WhoisFormat = "raw" | "formatted" | "json";

/** Operation kind a batch can run. */
export type BatchOperation = "whois" | "check";

/** Options applied to every item of a batch. */
export interface BatchOptions {
  readonly format?: WhoisFormat;
}

/** Request body of `POST /batch`. */
export interface CreateBatchRequest {
  readonly operation: BatchOperation;
  readonly domains: readonly string[];
  readonly options?: BatchOptions;
}

/** One processed batch. */
export interface Batch {
  readonly id?: string;
  readonly status?: string;
  readonly operation?: string;
  readonly completed?: boolean;
  readonly count?: number;
  readonly created_at?: string;
  readonly results?: readonly unknown[];
}

/** Envelope returned by `GET /batch`. */
export interface ArrayOfBatch {
  readonly batches?: readonly Batch[];
}

/** Result of `GET /domains/{domain}/check`. */
export interface DomainCheck {
  readonly isAvailable?: boolean;
}

/** Result of `GET /domains/{domain}/rank`. */
export interface DomainRank {
  readonly rank?: number;
}

/** Arbitrary JSON object returned by the database query endpoint. */
export type DbQueryResult = Record<string, unknown>;

/** Constructor options for {@link BulkWhoisClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as `X-API-KEY`. */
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

const DEFAULT_BASE_URL = "https://apispot.io/api/v2";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const DOMAIN_PATTERN =
  /^(?=.{1,253}$)[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$/;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sanitizeDomain(domain: string): string {
  if (!DOMAIN_PATTERN.test(domain)) {
    throw new Error(`Invalid domain: ${domain}`);
  }
  return domain.toLowerCase();
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, allowText: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok && !allowText) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the apispot.io Bulk WHOIS API.
 *
 * @example
 * const client = new BulkWhoisClient({ apiKey: process.env.APISPOT_KEY });
 * const whois = await client.whois("example.com", { format: "json" });
 */
export class BulkWhoisClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /batch` — list the batches of the account. */
  async getBatches(options: RequestOptions = {}): Promise<ArrayOfBatch> {
    return this.request<ArrayOfBatch>("GET", "/batch", {}, undefined, undefined, false, options);
  }

  /** `POST /batch` — create a batch processing domains with WHOIS or availability checks. */
  async createBatch(body: CreateBatchRequest, options: RequestOptions = {}): Promise<Batch> {
    if (body.domains.length === 0) {
      throw new Error("A batch needs at least one domain");
    }
    const domains = body.domains.map((domain) => sanitizeDomain(domain));
    const payload: CreateBatchRequest = {
      operation: body.operation,
      domains,
      ...(body.options ? { options: body.options } : {}),
    };
    return this.request<Batch>("POST", "/batch", {}, undefined, payload, false, options);
  }

  /** `DELETE /batch/{id}` — delete a batch. */
  async deleteBatch(id: string, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", "/batch/{id}", { id }, undefined, undefined, false, options);
  }

  /** `GET /batch/{id}` — read one batch with its current status and results. */
  async getBatch(id: string, options: RequestOptions = {}): Promise<Batch> {
    return this.request<Batch>("GET", "/batch/{id}", { id }, undefined, undefined, false, options);
  }

  /** `GET /db` — query the domain database. */
  async queryDb(query: string, options: RequestOptions = {}): Promise<DbQueryResult> {
    if (query.trim().length === 0) {
      throw new Error("Query must not be empty");
    }
    return this.request<DbQueryResult>("GET", "/db", {}, { query }, undefined, false, options);
  }

  /** `GET /domains/{domain}/check` — check whether a domain is available. */
  async checkDomain(domain: string, options: RequestOptions = {}): Promise<DomainCheck> {
    return this.request<DomainCheck>(
      "GET",
      "/domains/{domain}/check",
      { domain: sanitizeDomain(domain) },
      undefined,
      undefined,
      false,
      options
    );
  }

  /** `GET /domains/{domain}/rank` — read the authority rank of a domain. */
  async domainRank(domain: string, options: RequestOptions = {}): Promise<DomainRank> {
    return this.request<DomainRank>(
      "GET",
      "/domains/{domain}/rank",
      { domain: sanitizeDomain(domain) },
      undefined,
      undefined,
      false,
      options
    );
  }

  /**
   * `GET /domains/{domain}/whois` — run a WHOIS query, optionally formatted.
   * The response is free-form: JSON when `format` is `json`, plain text otherwise.
   */
  async whois(
    domain: string,
    params: { format?: WhoisFormat } = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request<unknown>(
      "GET",
      "/domains/{domain}/whois",
      { domain: sanitizeDomain(domain) },
      { format: params.format },
      undefined,
      true,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue> | undefined,
    body: unknown,
    allowText: boolean,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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
        if (this.apiKey !== undefined) {
          headers.set("X-API-KEY", sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok, allowText);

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

/** Convenience factory mirroring `new BulkWhoisClient(options)`. */
export function createClient(options: ClientOptions = {}): BulkWhoisClient {
  return new BulkWhoisClient(options);
}
