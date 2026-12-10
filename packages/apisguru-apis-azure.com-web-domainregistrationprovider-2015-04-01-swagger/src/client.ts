/**
 * Zero-dependency TypeScript SDK for the Azure DomainRegistrationProvider API
 * (`apisguru-apis-azure.com-web-domainregistrationprovider-2015-04-01-swagger`).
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
    method: "GET",
    path: "/providers/Microsoft.DomainRegistration/operations",
    operationId: "DomainRegistrationProvider_ListOperations",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Human readable metadata attached to one Azure operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** One entry of the Azure resource-provider operation catalogue. */
export interface Operation {
  readonly name?: string;
  readonly origin?: string;
  readonly display?: OperationDisplay;
  readonly properties?: Record<string, unknown>;
}

/** Paged collection returned by `GET /providers/Microsoft.DomainRegistration/operations`. */
export interface OperationListResult {
  readonly value: readonly Operation[];
  readonly nextLink?: string;
}

/** Parameters accepted by {@link OrchidClient.listOperations}. */
export interface ListOperationsParams {
  /** Azure API version, defaults to `2015-04-01` from the OpenAPI document. */
  apiVersion?: string;
  /** Continuation link returned as `nextLink` by a previous page. */
  nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2015-04-01";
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

function isOperationListResult(value: unknown): value is OperationListResult {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const candidate = value as { value?: unknown };
  return Array.isArray(candidate.value);
}

/**
 * Typed client for the Azure DomainRegistrationProvider API.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const operations = await client.listOperations();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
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
   * `GET /providers/Microsoft.DomainRegistration/operations` — list the Csm
   * operations available under the Microsoft.DomainRegistration provider.
   */
  async listOperations(
    params: ListOperationsParams = {},
    options: RequestOptions = {}
  ): Promise<OperationListResult> {
    const target = params.nextLink;
    if (target !== undefined && target !== "") {
      const url = this.verifiedUrl(target);
      return this.request<OperationListResult>("GET", url, options, (body) => {
        if (!isOperationListResult(body)) {
          throw new ApiError("Unexpected operations payload", 200, body);
        }
        return body;
      });
    }
    return this.request<OperationListResult>(
      "GET",
      this.buildUrl("/providers/Microsoft.DomainRegistration/operations", {
        "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
      }),
      options,
      (body) => {
        if (!isOperationListResult(body)) {
          throw new ApiError("Unexpected operations payload", 200, body);
        }
        return body;
      }
    );
  }

  /** Follow `nextLink` until the catalogue is exhausted. */
  async listAllOperations(
    params: ListOperationsParams = {},
    options: RequestOptions = {}
  ): Promise<Operation[]> {
    const collected: Operation[] = [];
    let page = await this.listOperations(params, options);
    collected.push(...page.value);
    let guard = 0;
    while (page.nextLink !== undefined && page.nextLink !== "" && guard < 1000) {
      guard += 1;
      page = await this.listOperations({ nextLink: page.nextLink }, options);
      collected.push(...page.value);
    }
    return collected;
  }

  private verifiedUrl(raw: string): URL {
    const url = new URL(raw, this.baseUrl);
    const origin = new URL(this.baseUrl).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    return url;
  }

  private async request<T>(
    method: string,
    url: URL,
    options: RequestOptions,
    decode: (body: unknown) => T
  ): Promise<T> {
    const path = url.pathname;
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
        if (this.accessToken !== undefined && this.accessToken !== "") {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return decode(parsed);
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
