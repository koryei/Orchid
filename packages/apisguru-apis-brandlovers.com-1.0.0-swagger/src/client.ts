import {
  assertSafeHeaderName,
  assertSafeHeaderValue,
  assertSafePathValue,
  assertSafeQueryParam,
  createTokenLoader,
  parseBaseUrl,
  sanitizeJson,
  type TokenLoader,
  type TokenProvider,
} from "./security";
import { ROWS } from "./endpoints";
import type {
  GetOrders,
  GetOrdersShipments,
  GetProduct,
  GetProductsResponse,
  GetProductsStatusSelling,
  GetSellerProductsStatus,
  GetTicketMessages,
  GetTickets,
  Order,
} from "./models";

/**
 * Zero-dependency TypeScript SDK for the BrandLovers Marketplace API V1.
 *
 * Built from a compact route table instead of one handwritten method per
 * operation, so the minified bundle stays tiny while keeping 100% OpenAPI
 * endpoint parity. Uses only Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Constructor options for {@link BrandLoversClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Authorization token sent in the `authorization` header. */
  authorization?: string;
  /** Rotating OAuth token source; concurrent requests share one refresh. */
  tokenProvider?: TokenProvider;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
  authorization?: string;
}

/** Arguments of a generated operation: path params, query, body, then options. */
export interface CallArgs {
  path?: Record<string, PathValue>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  options?: RequestOptions;
}

/** Response model of every read operation, discriminated by `operationId`. */
export type SdkResults = {
  getOrder: Order;
  listOrders: GetOrders;
  listDeliveredShipments: GetOrdersShipments;
  listShippedShipments: GetOrdersShipments;
  listApprovedOrders: GetOrders;
  listCanceledOrders: GetOrders;
  listDeliveredOrders: GetOrders;
  listNewOrders: GetOrders;
  listPartiallyDeliveredOrders: GetOrders;
  listPartiallySentOrders: GetOrders;
  listSentOrders: GetOrders;
  getProduct: GetProduct;
  listProducts: GetProductsResponse;
  listProductStatuses: GetSellerProductsStatus;
  listSellingProducts: GetProductsStatusSelling;
  listTicketMessages: GetTicketMessages;
  listTickets: GetTickets;
};

/** Response model of `operationId`, or `void` for write operations. */
export type ResultOf<Id extends string> = Id extends keyof SdkResults ? SdkResults[Id] : void;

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

const DEFAULT_BASE_URL = "https://api.brandlovers.com/marketplace/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const WRITE_METHOD = /^(POST|PUT|PATCH)$/;

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error("Request aborted"));
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new Error("Request aborted"));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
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

/** Path parameter names of a route template, in order. */
function pathKeys(path: string): string[] {
  return path
    .split("{")
    .slice(1)
    .map((chunk) => chunk.slice(0, chunk.indexOf("}")));
}

/** One generated operation bound to a client instance. */
export interface Operation<Id extends string = string> {
  readonly method: string;
  readonly path: string;
  readonly operationId: Id;
  readonly pathParams: readonly string[];
  call(...args: unknown[]): Promise<ResultOf<Id>>;
}

interface Row extends EndpointSpec {
  readonly keys: readonly string[];
}

function parseRow(row: string): Row {
  const [head = "", operationId = ""] = row.split("|");
  const space = head.indexOf(" ");
  const path = head.slice(space + 1);
  return { method: head.slice(0, space), path, operationId, keys: pathKeys(path) };
}

/**
 * Typed client for the BrandLovers Marketplace API.
 *
 * Path parameters, query values, headers and JSON bodies are hardened before
 * they reach the network: traversal sequences, prototype pollution keys, CRLF
 * injection and oversized payloads are refused. Transient failures are retried
 * with `Retry-After` aware backoff, and a rotating OAuth token is refreshed at
 * most once for any number of concurrent requests.
 *
 * @example
 * const client = new BrandLoversClient({ tokenProvider: fetchOAuthToken });
 * const orders = await client.op("listOrders").call({ offset: 10, limit: 25 });
 */
export class BrandLoversClient {
  readonly baseUrl: string;
  private readonly auth: string | undefined;
  private readonly extra: Readonly<Record<string, string>>;
  private readonly timeout: number;
  private readonly retries: number;
  private readonly delay: number;
  private readonly fetchFn: FetchLike;
  private readonly loader: TokenLoader | undefined;
  private cachedToken: string | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.auth = options.authorization;
    this.extra = options.headers ?? {};
    this.timeout = options.timeoutMs ?? 30_000;
    this.retries = options.maxRetries ?? 2;
    this.delay = options.baseDelayMs ?? 100;
    this.fetchFn = options.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.loader = options.tokenProvider ? createTokenLoader(options.tokenProvider) : undefined;
  }

  /** Operation bound to this client, built from the route table. */
  op<Id extends string>(operationId: Id): Operation<Id> {
    const row = ENDPOINT_ROWS.find((entry) => entry.operationId === operationId);
    if (!row) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return {
      method: row.method,
      path: row.path,
      operationId,
      pathParams: row.keys,
      call: (...args: unknown[]) => this.dispatch(row, args) as Promise<ResultOf<Id>>,
    };
  }

  private dispatch(row: Row, args: unknown[]): Promise<unknown> {
    let index = 0;
    const path = row.keys.length > 0 ? (args[index++] as Record<string, PathValue>) : undefined;
    const query = row.method === "GET" ? (args[index++] as Record<string, QueryValue>) : undefined;
    const body = WRITE_METHOD.test(row.method) ? args[index++] : undefined;
    const options = (args[index] as RequestOptions | undefined) ?? {};
    return this.send(row.method, row.path, { options, path, query, body });
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams?: Record<string, PathValue>, query?: Record<string, QueryValue>): URL {
    let resolved = path;
    for (const [key, value] of Object.entries(pathParams ?? {})) {
      const raw = String(value);
      assertSafePathValue(key, raw);
      resolved = resolved.split(`{${key}}`).join(encodeURIComponent(raw));
    }
    if (/\{[^}]+\}/.test(resolved)) {
      throw new Error(`Missing path parameter for ${path}`);
    }
    const base = this.baseUrl.replace(/\/+$/, "");
    const origin = parseBaseUrl(base);
    const url = new URL(`${base}${resolved.startsWith("/") ? "" : "/"}${resolved}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        assertSafeQueryParam(key, text);
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** Token for the next attempt: explicit override, static auth, then OAuth cache. */
  private async resolveAuth(options: RequestOptions | undefined): Promise<string | undefined> {
    if (options?.authorization !== undefined) {
      return options.authorization;
    }
    if (this.auth !== undefined || this.loader === undefined) {
      return this.auth;
    }
    if (this.cachedToken === undefined) {
      this.cachedToken = await this.loader.load();
    }
    return this.cachedToken;
  }

  /** True when a 401 may be recovered by refreshing the OAuth token once. */
  private canRefresh(options: RequestOptions | undefined): boolean {
    return this.loader !== undefined && this.auth === undefined && options?.authorization === undefined;
  }

  private async send(method: string, path: string, o: CallArgs = {}): Promise<unknown> {
    const url = this.buildUrl(path, o.path, o.query);
    const signal = o.options?.signal;
    const body = o.body === undefined ? undefined : sanitizeJson(o.body);
    if (signal?.aborted) {
      throw new Error("Request aborted");
    }
    let attempt = 0;
    let refreshed = false;
    for (;;) {
      const auth = await this.resolveAuth(o.options);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeout);
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.extra)) {
          headers.set(assertSafeHeaderName(key), assertSafeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (auth !== undefined) {
          headers.set("authorization", assertSafeHeaderValue(auth));
        }
        const init: RequestInit = {
          method,
          headers,
          signal: signal ? AbortSignal.any([signal, controller.signal]) : controller.signal,
        };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed;
        }
        if (response.status === 401 && !refreshed && this.canRefresh(o.options)) {
          refreshed = true;
          this.cachedToken = undefined;
          continue;
        }
        if (!RETRYABLE_STATUS.has(response.status) || attempt >= this.retries) {
          throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
        }
        const backoff = this.retry(response, attempt);
        attempt += 1;
        await sleep(backoff, signal);
      } catch (error) {
        if (error instanceof ApiError || signal?.aborted) {
          throw error;
        }
        if (controller.signal.aborted) {
          throw new ApiError(`Request timed out after ${this.timeout}ms`, 0, undefined);
        }
        if (attempt >= this.retries) {
          throw error;
        }
        const backoff = this.delay * (attempt + 1);
        attempt += 1;
        await sleep(backoff, signal);
      } finally {
        clearTimeout(timer);
      }
    }
  }

  /** Backoff of the next attempt: `Retry-After` when present, linear otherwise. */
  private retry(response: Response, attempt: number): number {
    const after = Number(response.headers.get("Retry-After") ?? 0);
    return after > 0 ? Math.min(after * 1000, 2_000) : this.delay * (attempt + 1);
  }
}

const ENDPOINT_ROWS: readonly Row[] = ROWS.map(parseRow);

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_ROWS.map(({ method, path, operationId }) => ({
  method,
  path,
  operationId,
}));

/** Convenience factory mirroring `new BrandLoversClient(options)`. */
export function createClient(options: ClientOptions = {}): BrandLoversClient {
  return new BrandLoversClient(options);
}

export type * from "./models";
