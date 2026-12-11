import { ENDPOINT_TABLE, toEndpointRow } from "./endpoints/index";
import type { EndpointRow } from "./endpoints/types";

export type { EndpointRow } from "./endpoints/types";
export { WORKSPACE_PREFIX, pathParamNames, queryParamNames } from "./endpoints/index";

/**
 * Zero-dependency TypeScript SDK for the Azure API Management workspace
 * resource provider (`2023-09-01-preview`).
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers` and
 * `AbortController`. Every operation of the OpenAPI document is described by
 * one row of the endpoint table and dispatched through a single generic
 * request function.
 */

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointRow[] = ENDPOINT_TABLE.map(toEndpointRow);

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Management endpoint root (default `https://management.azure.com`). */
  baseUrl?: string;
  /** Subscription id used when a call does not supply one. */
  subscriptionId?: string;
  /** Resource group used when a call does not supply one. */
  resourceGroupName?: string;
  /** API Management service name used when a call does not supply one. */
  serviceName?: string;
  /** Workspace id used when a call does not supply one. */
  workspaceId?: string;
  /** Optional bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** API version query parameter (default `2023-09-01-preview`). */
  apiVersion?: string;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options shared by every generated method. */
export interface RequestOptions {
  /** Path template parameters, e.g. `{ workspaceId: "ws1" }`. */
  pathParams?: Record<string, string>;
  /** Query-string parameters. */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
  /** Caller abort signal. */
  signal?: AbortSignal;
  /** Overrides the client defaults for this call. */
  subscriptionId?: string;
  resourceGroupName?: string;
  serviceName?: string;
  workspaceId?: string;
}

/** Result of a successful call: decoded body plus response metadata. */
export interface ApiResponse<T = unknown> {
  readonly status: number;
  readonly headers: Headers;
  readonly data: T;
}

/** Generically typed operation descriptor. */
export interface EndpointHandle {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly pathParams: readonly string[];
  readonly queryParams: Readonly<Record<string, string>>;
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
const DEFAULT_API_VERSION = "2023-09-01-preview";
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

function encodeSegment(value: string): string {
  return encodeURIComponent(value);
}

function templateParams(path: string): string[] {
  const params: string[] = [];
  const template = path.split("?")[0] ?? path;
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !params.includes(name)) {
      params.push(name);
    }
  }
  return params;
}

function inlineQuery(path: string): Record<string, string> {
  const queryAt = path.indexOf("?");
  if (queryAt < 0) {
    return {};
  }
  const out: Record<string, string> = {};
  for (const pair of path.slice(queryAt + 1).split("&")) {
    const [key, value] = pair.split("=");
    if (key !== undefined && key.length > 0) {
      out[key] = value ?? "";
    }
  }
  return out;
}

function describeEndpoint(row: EndpointRow): EndpointHandle {
  return {
    method: row.method,
    path: row.path,
    operationId: row.operationId,
    pathParams: templateParams(row.path),
    queryParams: inlineQuery(row.path),
  };
}

/**
 * Typed client for the Azure API Management workspace resource provider.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: sub, token });
 * const workspaces = await client.call("Workspace_ListByService", {
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly defaults: Readonly<{
    subscriptionId?: string;
    resourceGroupName?: string;
    serviceName?: string;
    workspaceId?: string;
  }>;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.defaults = {
      subscriptionId: options.subscriptionId,
      resourceGroupName: options.resourceGroupName,
      serviceName: options.serviceName,
      workspaceId: options.workspaceId,
    };
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Look up an operation descriptor by OpenAPI `operationId`. */
  endpoint(operationId: string): EndpointHandle {
    const row = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!row) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return describeEndpoint(row);
  }

  /** Every operation descriptor exposed by this client. */
  listEndpoints(): readonly EndpointHandle[] {
    return SDK_ENDPOINTS.map(describeEndpoint);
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
   * Execute any operation of the OpenAPI document by `operationId`.
   * Path template parameters are taken from {@link RequestOptions.pathParams}
   * with per-resource fallbacks from the client defaults.
   */
  async call<T = unknown>(operationId: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
    const handle = this.endpoint(operationId);
    const resolved = this.resolvePathParams(handle, options);
    const template = handle.path.split("?")[0] ?? handle.path;
    const path = template.replace(/\{([^}]+)\}/g, (_match, name: string) => encodeSegment(resolved[name] ?? ""));
    const query: Record<string, QueryValue> = {
      "api-version": this.apiVersion,
      ...handle.queryParams,
      ...options.query,
    };
    return this.request<T>(handle.method, path, query, options);
  }

  private resolvePathParams(handle: EndpointHandle, options: RequestOptions): Record<string, string> {
    const values: Record<string, string> = {
      ...(options.pathParams ?? {}),
    };
    const fallbacks: Record<string, string | undefined> = {
      subscriptionId: options.subscriptionId ?? this.defaults.subscriptionId,
      resourceGroupName: options.resourceGroupName ?? this.defaults.resourceGroupName,
      serviceName: options.serviceName ?? this.defaults.serviceName,
      workspaceId: options.workspaceId ?? this.defaults.workspaceId,
    };
    for (const name of handle.pathParams) {
      if (values[name] === undefined && fallbacks[name] !== undefined) {
        values[name] = fallbacks[name];
      }
      if (values[name] === undefined || values[name] === "") {
        throw new Error(`Missing path parameter "${name}" for ${handle.operationId}`);
      }
    }
    return values;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<ApiResponse<T>> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...(options.headers ?? {}) })) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.token !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.token}`));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed as T };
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
