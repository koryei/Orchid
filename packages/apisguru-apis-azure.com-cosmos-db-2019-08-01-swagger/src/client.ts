/**
 * Zero-dependency TypeScript SDK for the Azure Cosmos DB resource-provider API
 * (`apisguru-apis-azure.com-cosmos-db-2019-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is described by one short row in the endpoint table and
 * executed by a single generic request function.
 */
import { PART_1 } from "./endpoints/part-1";
import { PART_2 } from "./endpoints/part-2";
import { PART_3 } from "./endpoints/part-3";
import { PART_4 } from "./endpoints/part-4";
import { PART_5 } from "./endpoints/part-5";
import type { EndpointRow } from "./endpoints/shared";

export type { EndpointRow } from "./endpoints/shared";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointRow[] = [...PART_1, ...PART_2, ...PART_3, ...PART_4, ...PART_5];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path and query parameters for one call, keyed by OpenAPI parameter name. */
export type CallParams = Readonly<Record<string, QueryValue>>;

/** Per-call options. */
export interface RequestOptions {
  /** Extra query parameters (for example `$filter`). */
  query?: CallParams;
  /** JSON request body for POST/PUT/PATCH operations. */
  body?: unknown;
  /** Caller cancellation signal. */
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Bearer token sent as the `Authorization` header. */
  token?: string;
  /** Default `api-version` query parameter (2019-08-01). */
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2019-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const HAS_BODY = new Set<string>(["POST", "PUT", "PATCH"]);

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

/** Parameter names (`{name}`) used by a templated path, in order of appearance. */
export function pathParams(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

function fillPath(path: string, params: CallParams): string {
  return path.replace(/\{([^}]+)\}/g, (whole, name: string) => {
    const value = params[name];
    if (value === undefined || value === null) {
      return whole;
    }
    return encodeURIComponent(String(value));
  });
}

/**
 * Typed client for the Cosmos DB resource provider.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const operations = await client.call("Operations_List");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: CallParams): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//")) {
      throw new Error("Protocol-relative paths are not allowed (SSRF blocked)");
    }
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

  /** Execute an operation by its OpenAPI `operationId`. */
  async call(operationId: string, params: CallParams = {}, options: RequestOptions = {}): Promise<unknown> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.invoke(endpoint, params, options);
  }

  /** Execute one endpoint row directly. */
  async invoke(endpoint: EndpointRow, params: CallParams = {}, options: RequestOptions = {}): Promise<unknown> {
    const query: Record<string, QueryValue> = { "api-version": this.apiVersion, ...params, ...options.query };
    return this.request(endpoint.method, fillPath(endpoint.path, params), query, options);
  }

  /** `HEAD /providers/Microsoft.DocumentDB/databaseAccountNames/{accountName}`. */
  checkAccountNameExists(accountName: string, options: RequestOptions = {}): Promise<unknown> {
    return this.call("DatabaseAccounts_CheckNameExists", { accountName }, options);
  }

  /** `GET /providers/Microsoft.DocumentDB/operations`. */
  listOperations(options: RequestOptions = {}): Promise<unknown> {
    return this.call("Operations_List", {}, options);
  }

  /** `GET` a database account resource. */
  getAccount(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call("DatabaseAccounts_Get", { subscriptionId, resourceGroupName, accountName }, options);
  }

  /** `GET` the SQL databases of an account. */
  listSqlDatabases(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call("SqlResources_ListSqlDatabases", { subscriptionId, resourceGroupName, accountName }, options);
  }

  /** `GET` the account usages. */
  listUsages(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call("DatabaseAccounts_ListUsages", { subscriptionId, resourceGroupName, accountName }, options);
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<unknown> {
    const url = this.buildUrl(path, query);
    const payload = HAS_BODY.has(method) && options.body !== undefined ? JSON.stringify(options.body) : undefined;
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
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
