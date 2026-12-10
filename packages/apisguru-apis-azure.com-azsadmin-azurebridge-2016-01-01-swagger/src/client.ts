/**
 * Zero-dependency TypeScript SDK for the AzureBridge Admin Client
 * (`apisguru-apis-azure.com-azsadmin-azurebridge-2016-01-01-swagger`).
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
    path: "/providers/Microsoft.AzureBridge.Admin/operations",
    operationId: "Operations_List",
  },
];

/** Default API version of the AzureBridge admin resource provider. */
export const DEFAULT_API_VERSION = "2016-01-01";

/** First server declared by the OpenAPI document. */
export const DEFAULT_BASE_URL = "https://adminmanagement.local.azurestack.external";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Localized display information for one REST operation. */
export interface OperationDisplay {
  readonly provider?: string;
  readonly resource?: string;
  readonly operation?: string;
  readonly description?: string;
}

/** A single supported REST operation. */
export interface Operation {
  readonly name?: string;
  readonly display?: OperationDisplay;
}

/** Paged list of supported REST operations. */
export interface OperationList {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** Product compatibility report returned by the AzureBridge admin API. */
export interface Compatibility {
  readonly isCompatible?: boolean;
  readonly message?: string;
  readonly description?: string;
  readonly issues?: readonly string[];
}

/** Provisioning states of an AzureBridge resource. */
export type ProvisioningState = "Stopped" | "Starting" | "Running" | "Stopping" | "Succeeded" | "Downloading";

/** Parameters accepted by {@link AzureBridgeClient.operationsList}. */
export interface OperationsListParams {
  /** Client API version, defaults to `2016-01-01`. */
  apiVersion?: string;
}

/** Constructor options for {@link AzureBridgeClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2016-01-01`). */
  apiVersion?: string;
  /** Bearer token or full `Authorization` header value. */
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
  readonly signal?: AbortSignal;
}

/** Options for {@link AzureBridgeClient.listAllOperations}. */
export interface ListAllOptions extends RequestOptions {
  /** Safety cap on followed `nextLink` pages (default 100). */
  maxPages?: number;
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

function trimTrailingSlash(value: string): string {
  return value.endsWith("/") ? value.slice(0, -1) : value;
}

/**
 * Typed client for the AzureBridge admin resource provider.
 *
 * @example
 * const client = new AzureBridgeClient({ accessToken: process.env.AZURE_TOKEN });
 * const operations = await client.operationsList();
 */
export class AzureBridgeClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = trimTrailingSlash(options.baseUrl ?? DEFAULT_BASE_URL);
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${this.baseUrl}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(this.baseUrl).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.AzureBridge.Admin/operations` — supported REST operations. */
  async operationsList(params: OperationsListParams = {}, options: RequestOptions = {}): Promise<OperationList> {
    return this.request<OperationList>(
      "GET",
      "/providers/Microsoft.AzureBridge.Admin/operations",
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** Follow every `nextLink` page of the operations list and flatten the results. */
  async listAllOperations(options: ListAllOptions = {}): Promise<readonly Operation[]> {
    const collected: Operation[] = [];
    const maxPages = options.maxPages ?? 100;
    const first = await this.operationsList({}, options);
    collected.push(...(first.value ?? []));
    let nextLink = first.nextLink;
    let pages = 1;
    while (nextLink !== undefined && nextLink.length > 0 && pages < maxPages) {
      const url = this.resolveSameOrigin(nextLink);
      const page = await this.requestUrl<OperationList>("GET", url, options.signal);
      collected.push(...(page.value ?? []));
      nextLink = page.nextLink;
      pages += 1;
    }
    return collected;
  }

  private resolveSameOrigin(href: string): URL {
    const url = new URL(href, this.baseUrl);
    if (url.origin !== new URL(this.baseUrl).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    return url;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    return this.requestUrl<T>(method, this.buildUrl(path, query), options.signal);
  }

  private async requestUrl<T>(method: string, url: URL, signal?: AbortSignal): Promise<T> {
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        headers.set("Accept", "application/json");
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined && this.accessToken.length > 0) {
          const raw = this.accessToken.startsWith("Bearer ") ? this.accessToken : `Bearer ${this.accessToken}`;
          headers.set("Authorization", sanitizeHeaderValue(raw));
        }

        const response = await this.fetchFn(url.toString(), { method, headers, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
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
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${url.pathname}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new AzureBridgeClient(options)`. */
export function createClient(options: ClientOptions = {}): AzureBridgeClient {
  return new AzureBridgeClient(options);
}
