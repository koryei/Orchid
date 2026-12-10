/**
 * Zero-dependency TypeScript SDK for the Stripe API
 * (`apisguru-apis-stripe.com-2022-11-15-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. Every operation of the OpenAPI document is exposed through
 * the {@link SDK_ENDPOINTS} manifest and the generic typed request helpers, so
 * the whole API surface is reachable without a single runtime dependency.
 */
import { ENDPOINT_TABLE } from "./endpoints";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Build a stable camelCase operation id from a method and path template. */
export function operationIdFor(method: string, path: string): string {
  const segments = path.split("/").filter((segment) => segment.length > 0);
  const parts = segments.map((segment) =>
    segment.replace(/[{}]/g, "").replace(/[^A-Za-z0-9]+(.)?/g, (_match: string, next: string | undefined) =>
      next ? next.toUpperCase() : ""
    )
  );
  const head = parts.map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join("");
  return `${method.toLowerCase()}${head}`;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_TABLE.map(([method, path]) => ({
  method,
  path,
  operationId: operationIdFor(method, path),
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a form-encoded request body field. */
export type FormValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly (string | number)[]
  | { readonly [key: string]: FormValue };

/** Per-call parameters: path template values, query string and form body. */
export interface RequestParams {
  path?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  body?: Record<string, FormValue>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Secret API key sent as a Bearer token. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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

const DEFAULT_BASE_URL = "https://api.stripe.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([^{}]+)\}/g;

/** Names of the `{placeholder}` segments of a path template. */
export function pathParamNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(PATH_PARAM)) {
    const name = match[1];
    if (name && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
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

function encodeForm(body: Record<string, FormValue>): URLSearchParams {
  const out = new URLSearchParams();
  const add = (key: string, value: FormValue): void => {
    if (value === null || value === undefined) {
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        out.append(`${key}[]`, String(item));
      }
      return;
    }
    if (typeof value === "object") {
      for (const [nestedKey, nestedValue] of Object.entries(value)) {
        add(`${key}[${nestedKey}]`, nestedValue);
      }
      return;
    }
    out.append(key, String(value));
  };
  for (const [key, value] of Object.entries(body)) {
    add(key, value);
  }
  return out;
}

/** Fill a path template with encoded parameter values. */
export function fillPath(template: string, values: Record<string, string | number> | undefined): string {
  return template.replace(PATH_PARAM, (_match: string, name: string) => {
    const value = values?.[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

/**
 * Typed client for the Stripe API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.STRIPE_API_KEY });
 * const account = await client.get("/v1/account");
 */
export class OrchidClient {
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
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

  /** `GET` request against an endpoint path template. */
  get<T = unknown>(path: string, params: Omit<RequestParams, "body"> = {}, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("GET", path, params, options);
  }

  /** `POST` request against an endpoint path template. */
  post<T = unknown>(path: string, params: RequestParams = {}, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("POST", path, params, options);
  }

  /** `DELETE` request against an endpoint path template. */
  delete<T = unknown>(path: string, params: Omit<RequestParams, "body"> = {}, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("DELETE", path, params, options);
  }

  /** Dispatch any OpenAPI operation by method and path template. */
  async request<T = unknown>(
    method: string,
    path: string,
    params: RequestParams = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const resolvedPath = fillPath(path, params.path);
    const url = this.buildUrl(resolvedPath, params.query);
    const upperMethod = method.toUpperCase();
    const hasBody = params.body !== undefined && upperMethod !== "GET" && upperMethod !== "HEAD";
    const encodedBody = hasBody ? encodeForm(params.body ?? {}) : undefined;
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
        if (this.apiKey) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.apiKey)}`);
        }
        if (encodedBody) {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
        }

        const init: RequestInit = { method: upperMethod, headers, signal: controller.signal };
        if (encodedBody) {
          init.body = encodedBody.toString();
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${upperMethod} ${resolvedPath}`, response.status, parsed);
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
    throw new Error(`Request failed: ${upperMethod} ${resolvedPath}`);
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
