/**
 * Zero-dependency TypeScript SDK for the Azure Front Door management API
 * (`apisguru-apis-azure.com-frontdoor-2020-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation comes from the route table in `./endpoints`, so one generic
 * request path serves the whole API surface and keeps the bundle tiny.
 */
import { ROUTES, expand, type Route } from "./endpoints";
import type { ClientOptions, EndpointSpec, FetchLike, QueryValue } from "./types";

export * from "./types";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES;

/** API root used when no `baseUrl` option is given. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** ARM API version used when no `apiVersion` option is given. */
export const DEFAULT_API_VERSION = "2020-01-01";

const RETRYABLE = new Set([429, 502, 503, 504]);
const CRLF = /[\r\n]/;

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

/** Per-call arguments of {@link FrontDoorClient.call}. */
export interface CallInit {
  /** Concrete values of the route's path parameters. */
  params?: object;
  /** Extra query-string parameters merged with `api-version`. */
  query?: Readonly<Record<string, QueryValue>>;
  /** JSON request body. */
  body?: unknown;
  /** Caller abort signal. */
  signal?: AbortSignal;
}

/** Validate and encode one path segment. */
function segment(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence");
  }
  if (value.includes("..") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Typed client for the Azure Front Door management API.
 *
 * @example
 * const client = new FrontDoorClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const list = await client.endpoint("FrontDoors_List")();
 */
export class FrontDoorClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly h: Readonly<Record<string, string>>;
  private readonly t: number;
  private readonly r: number;
  private readonly d: number;
  private readonly f: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.h = options.headers ?? {};
    this.t = options.timeoutMs ?? 15_000;
    this.r = options.maxRetries ?? 2;
    this.d = options.baseDelayMs ?? 50;
    this.f = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Readonly<Record<string, QueryValue>> = {}): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const url = new URL(base + (path.startsWith("/") ? path : `/${path}`));
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== "") {
        url.searchParams.set(k, String(v));
      }
    }
    return url;
  }

  /** Look a route up by its OpenAPI `operationId`. */
  route(operationId: string): Route {
    const route = ROUTES.find((entry) => entry.operationId === operationId);
    if (!route) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return route;
  }

  /** Bind one operation into a reusable request function. */
  endpoint<T = unknown>(operationId: string): (init?: CallInit) => Promise<T> {
    return (init: CallInit = {}): Promise<T> => this.call<T>(operationId, init);
  }

  /** Execute any operation of {@link SDK_ENDPOINTS}. */
  async call<T = unknown>(operationId: string, init: CallInit = {}): Promise<T> {
    const route = this.route(operationId);
    const p = (init.params ?? {}) as Readonly<Record<string, unknown>>;
    const path = expand(route.path, (name) => {
      const v = p[name];
      const raw = typeof v === "string" && v.length > 0 ? v : name === "subscriptionId" ? this.subscriptionId : undefined;
      return raw === undefined ? undefined : segment(raw);
    });
    const url = this.buildUrl(path, { ...init.query, "api-version": this.apiVersion });
    const headers = new Headers();
    for (const [k, v] of Object.entries(this.h)) {
      if (CRLF.test(v)) {
        throw new Error("Invalid CRLF sequence");
      }
      headers.set(k, v);
    }
    headers.set("Accept", "application/json");
    const body = init.body === undefined ? undefined : JSON.stringify(init.body);
    if (body !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    const method = route.method;

    for (let attempt = 0; ; attempt += 1) {
      try {
        const response = await this.f(url, { method, headers, body, signal: init.signal });
        const text = await response.text();
        let data: unknown;
        try {
          data = text.length === 0 ? undefined : JSON.parse(text);
        } catch {
          if (response.ok) {
            throw new ApiError("Malformed JSON response", 200, text);
          }
          data = text;
        }
        if (response.ok) {
          return data as T;
        }
        const error = new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, data);
        if (!RETRYABLE.has(response.status) || attempt >= this.r) {
          throw error;
        }
        const after = Number(response.headers.get("Retry-After") ?? "0");
        await sleep(after > 0 ? Math.min(after * 1000, 2_000) : this.d * (attempt + 1));
      } catch (caught) {
        if (caught instanceof ApiError || attempt >= this.r) {
          throw caught;
        }
        await sleep(this.d * (attempt + 1));
      }
    }
  }
}

/** Convenience factory mirroring `new FrontDoorClient(options)`. */
export function createClient(options: ClientOptions = {}): FrontDoorClient {
  return new FrontDoorClient(options);
}
