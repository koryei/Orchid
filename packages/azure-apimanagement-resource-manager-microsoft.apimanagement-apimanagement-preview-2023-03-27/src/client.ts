/**
 * Zero-dependency TypeScript SDK for the Azure API Management resource manager
 * (api-version 2023-03-01-preview).
 *
 * Only Web Standards are used (`fetch`, `URL`, `Headers`, `AbortController`), so
 * the same code runs in browsers, Bun, Deno and Node 18+ without polyfills.
 */
import { API_VERSION, type EndpointSpec, type HttpMethod } from "./endpoints/types";
import { SDK_ENDPOINTS as TABLE_ENDPOINTS, fullPath, pathParamsOf } from "./endpoints";

export type { EndpointSpec, HttpMethod } from "./endpoints/types";
export { API_VERSION, BASE_PATH } from "./endpoints/types";

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type QueryValue = string | number | boolean | undefined | null;
export type QueryParams = { readonly [key: string]: QueryValue };

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface RequestOptions {
  readonly pathParams?: { readonly [key: string]: string };
  readonly query?: QueryParams;
  readonly body?: unknown;
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly subscriptionId?: string;
  readonly resourceGroupName?: string;
  readonly serviceName?: string;
  /** Returns a bearer token for the Authorization header. */
  readonly tokenProvider?: () => string | Promise<string>;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [key: string]: string };
  readonly apiVersion?: string;
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
}

/** Endpoint manifest covering 100% of the OpenAPI operations. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = TABLE_ENDPOINTS;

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
const RETRYABLE_STATUS = new Set<number>([408, 429, 500, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;

function assertSafe(value: string, what: string): string {
  if (UNSAFE_CHARS.test(value)) throw new Error(`Unsafe characters in ${what}`);
  return value;
}

function encodeSegment(value: string): string {
  if (value.length === 0 || value.includes("..") || value.includes("/") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(assertSafe(value, "path parameter"));
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Resolve a path template against parameters and append query parameters. */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: { readonly [key: string]: string },
  query?: QueryParams
): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return encodeSegment(value);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) throw new Error("Resolved URL escaped the configured origin");
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }
  }
  return url;
}

/** Azure API Management client built on one generic request function. */
export class ApiManagementClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly fetchImpl: FetchLike;
  private readonly baseHeaders: { readonly [key: string]: string };
  private readonly tokenProvider: (() => string | Promise<string>) | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = config.apiVersion ?? API_VERSION;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.tokenProvider = config.tokenProvider;
    this.timeoutMs = config.timeoutMs ?? 30_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 25;

    const headers: { [key: string]: string } = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) headers[key] = assertSafe(value, `header ${key}`);
    this.baseHeaders = headers;
    this.pathDefaults = {
      subscriptionId: config.subscriptionId,
      resourceGroupName: config.resourceGroupName,
      serviceName: config.serviceName,
    };
  }

  private readonly pathDefaults: { readonly [key: string]: string | undefined };

  /** Perform one operation of the catalogue. */
  async request(method: HttpMethod, pathTemplate: string, options: RequestOptions = {}): Promise<unknown> {
    const pathParams: { [key: string]: string } = {};
    for (const key of pathParamsOf(pathTemplate)) {
      const value = options.pathParams?.[key] ?? this.pathDefaults[key];
      if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
      pathParams[key] = value;
    }
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, {
      ...options.query,
      "api-version": this.apiVersion,
    });

    for (let attempt = 0; ; attempt += 1) {
      const headers = new Headers(this.baseHeaders);
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        headers.set(key, assertSafe(value, `header ${key}`));
      }
      if (this.tokenProvider) {
        const token = await this.tokenProvider();
        headers.set("Authorization", `Bearer ${assertSafe(token, "Authorization")}`);
      }
      let body: string | undefined;
      if (options.body !== undefined) {
        headers.set("Content-Type", "application/json");
        body = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      if (options.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
      try {
        const response = await this.fetchImpl(url.toString(), { method, headers, body, signal: controller.signal });
        const text = await response.text();
        if (response.ok) return parseBody(text);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          continue;
        }
        throw new ApiError(`Azure request failed with status ${response.status}`, response.status, parseBody(text));
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt >= this.maxRetries) throw error;
        await sleep(this.baseDelayMs * 2 ** attempt);
      } finally {
        clearTimeout(timer);
      }
    }
  }

  /** Perform an operation by its OpenAPI operationId. */
  async call(operationId: string, options: RequestOptions = {}): Promise<unknown> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) throw new Error(`Unknown operationId: ${operationId}`);
    return this.request(endpoint.method, endpoint.path, options);
  }

  /** Typed helper: operation row index -> generic request (table-driven parity). */
  async callAt(index: number, options: RequestOptions = {}): Promise<unknown> {
    const endpoint = SDK_ENDPOINTS[index];
    if (!endpoint) throw new Error(`Endpoint index out of range: ${index}`);
    return this.request(endpoint.method, endpoint.path, options);
  }
}

export function createClient(config: ClientConfig = {}): ApiManagementClient {
  return new ApiManagementClient(config);
}

/** Convenience wrapper: full ARM path for a catalogue suffix. */
export function endpointPath(suffix: string): string {
  return fullPath(suffix);
}
