/**
 * Zero-dependency TypeScript SDK for the Azure HDInsight management API
 * (`apisguru-apis-azure.com-hdinsight-operations-2015-03-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the HDInsight operations OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/providers/Microsoft.HDInsight/operations",
    operationId: "Operations_List",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The object that represents a single HDInsight REST operation. */
export interface OperationDisplay {
  /** The operation type: read, write, delete, etc. */
  readonly operation?: string;
  /** The service provider: Microsoft.HDInsight. */
  readonly provider?: string;
  /** The resource on which the operation is performed: Cluster, Applications, etc. */
  readonly resource?: string;
}

/** The HDInsight REST API operation. */
export interface Operation {
  /** The object that represents the operation. */
  readonly display?: OperationDisplay;
  /** The operation name: {provider}/{resource}/{operation}. */
  readonly name?: string;
}

/** Result of the request to list HDInsight operations. */
export interface OperationListResult {
  /** The URL to get the next set of operation list results if there are any. */
  readonly nextLink?: string;
  /** The list of HDInsight operations supported by the HDInsight resource provider. */
  readonly value?: readonly Operation[];
}

/** Describes the format of an Azure error response. */
export interface ErrorResponse {
  /** Error code. */
  readonly code?: string;
  /** Error message indicating why the operation failed. */
  readonly message?: string;
}

/** Constructor options for {@link HDInsightClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2015-03-01-preview`. */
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

/** Parameters of {@link HDInsightClient.listOperations}. */
export interface ListOperationsParams extends RequestOptions {
  /** Overrides the client `api-version` for this call. */
  readonly apiVersion?: string;
}

/** Parameters of {@link HDInsightClient.listAllOperations}. */
export interface ListAllOperationsParams extends ListOperationsParams {
  /** Safety cap on followed `nextLink` pages (default 10). */
  readonly maxPages?: number;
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
const DEFAULT_API_VERSION = "2015-03-01-preview";
const OPERATIONS_PATH = "/providers/Microsoft.HDInsight/operations";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function optionalString(source: Record<string, unknown>, key: string): string | undefined {
  const value = source[key];
  return typeof value === "string" ? value : undefined;
}

function toDisplay(value: unknown): OperationDisplay | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const operation = optionalString(value, "operation");
  const provider = optionalString(value, "provider");
  const resource = optionalString(value, "resource");
  return {
    ...(operation === undefined ? {} : { operation }),
    ...(provider === undefined ? {} : { provider }),
    ...(resource === undefined ? {} : { resource }),
  };
}

function toOperation(value: unknown): Operation {
  if (!isRecord(value)) {
    throw new ApiError("Malformed operation payload", 200, value);
  }
  const name = optionalString(value, "name");
  const display = toDisplay(value.display);
  return {
    ...(name === undefined ? {} : { name }),
    ...(display === undefined ? {} : { display }),
  };
}

function toOperationList(data: unknown): OperationListResult {
  if (!isRecord(data)) {
    throw new ApiError("Malformed operation list payload", 200, data);
  }
  const nextLink = optionalString(data, "nextLink");
  const rawValue = data.value;
  if (rawValue !== undefined && !Array.isArray(rawValue)) {
    throw new ApiError("Malformed operation list payload", 200, data);
  }
  const value = rawValue === undefined ? undefined : rawValue.map((entry) => toOperation(entry));
  return {
    ...(nextLink === undefined ? {} : { nextLink }),
    ...(value === undefined ? {} : { value }),
  };
}

/**
 * Typed client for the Azure HDInsight management API.
 *
 * @example
 * const client = new HDInsightClient({ token: process.env.AZURE_TOKEN });
 * const operations = await client.listOperations();
 */
export class HDInsightClient {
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
   * `GET /providers/Microsoft.HDInsight/operations` - lists all of the available
   * HDInsight REST API operations.
   */
  async listOperations(params: ListOperationsParams = {}): Promise<OperationListResult> {
    const url = this.buildUrl(OPERATIONS_PATH, {
      "api-version": params.apiVersion ?? this.apiVersion,
    });
    const result = await this.sendRaw("GET", url, params.signal);
    return toOperationList(result.data);
  }

  /**
   * Follows `nextLink` across pages and returns every HDInsight operation.
   */
  async listAllOperations(params: ListAllOperationsParams = {}): Promise<readonly Operation[]> {
    const maxPages = params.maxPages ?? 10;
    if (!Number.isInteger(maxPages) || maxPages < 1) {
      throw new Error("maxPages must be a positive integer");
    }
    const collected: Operation[] = [];
    let page = await this.listOperations(params);
    collected.push(...(page.value ?? []));
    let pages = 1;
    while (page.nextLink !== undefined && pages < maxPages) {
      const nextUrl = this.resolveNextLink(page.nextLink);
      const result = await this.sendRaw("GET", nextUrl, params.signal);
      page = toOperationList(result.data);
      collected.push(...(page.value ?? []));
      pages += 1;
    }
    return collected;
  }

  /** Validate that a server-provided `nextLink` stays on the configured origin. */
  resolveNextLink(nextLink: string): URL {
    const url = new URL(nextLink, this.baseUrl);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(this.baseUrl).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return url;
  }

  private async sendRaw(method: string, url: URL, signal?: AbortSignal): Promise<RawResult> {
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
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

/** Convenience factory mirroring `new HDInsightClient(options)`. */
export function createClient(options: ClientOptions = {}): HDInsightClient {
  return new HDInsightClient(options);
}
