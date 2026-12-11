/**
 * Zero-dependency TypeScript SDK for the Adyen Management API (v3).
 *
 * Transport is pure Web Standards: fetch, URL, Headers and AbortController.
 * Every operation is declared as one compact table row (see ./endpoints) and
 * expanded into {@link SDK_ENDPOINTS} at load time, which keeps the bundle
 * small while preserving 100% parity with the OpenAPI document.
 */
import { ENDPOINT_ROWS } from "./endpoints";
import { parseRow } from "./endpoints/parse";
import { TokenProvider } from "./oauth";
import {
  assertBoundedJson,
  assertSafeBaseUrl,
  assertSafeHeaderName,
  encodePathParam,
  isSafePath,
  isSafeQueryValue,
  redactSecrets,
  sanitizeHeaderValue,
} from "./security";
import { isRetryableStatus, retryDelayMs, sleep } from "./retry";
import type { EndpointSpec, JsonObject } from "./types";

export type { EndpointSpec, JsonObject, ParameterSpec } from "./types";
export { TokenProvider } from "./oauth";
export { DEFAULT_MAX_RETRY_DELAY_MS, isRetryableStatus, retryDelayMs } from "./retry";

/** Per-call overrides accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link ManagementServiceClient}. */
export interface ManagementServiceClientConfig {
  /** Base URL of the API, including the version segment. */
  baseUrl?: string;
  /** API key sent as the `X-API-Key` header. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Per-attempt timeout in milliseconds. */
  timeoutMs?: number;
  /** Number of retries for retryable failures. */
  maxRetries?: number;
  /** Ceiling for a single backoff delay in milliseconds. */
  maxRetryDelayMs?: number;
  /** Signal that aborts every request of this client. */
  signal?: AbortSignal;
  /** Optional OAuth-style bearer token provider with single-flight refresh. */
  tokenProvider?: TokenProvider;
}

/** Error thrown for every non-2xx response. */
export class ManagementApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  /** Raw `Retry-After` header of the failed response, when the server sent one. */
  readonly retryAfter: string | null;

  constructor(message: string, status: number, body: unknown, retryAfter: string | null = null) {
    super(message);
    this.name = "ManagementApiError";
    this.status = status;
    this.body = body;
    this.retryAfter = retryAfter;
  }
}

export const DEFAULT_BASE_URL = "https://management-test.adyen.com/v3";

/** Default per-attempt timeout. */
export const DEFAULT_TIMEOUT_MS = 15_000;

/** Longest timeout a caller may configure (24 hours). */
export const MAX_TIMEOUT_MS = 86_400_000;

/** Default number of retries for transient failures. */
export const DEFAULT_MAX_RETRIES = 2;

/** Every (method, path) pair exposed by this SDK, mirroring the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_ROWS.map(parseRow);

/** Returns the endpoint metadata registered for a method and path. */
export function findEndpoint(method: string, path: string): EndpointSpec | undefined {
  const wanted = method.toUpperCase();
  return SDK_ENDPOINTS.find((endpoint) => endpoint.method === wanted && endpoint.path === path);
}

/** Input accepted by {@link ManagementServiceClient.call}. */
export interface CallOptions extends RequestOptions {
  /** Values for the path parameters of the operation. */
  pathParams?: Record<string, string>;
  /** Values for the query parameters of the operation. */
  query?: Record<string, string | number | boolean | undefined>;
  /** JSON request body. */
  body?: JsonObject;
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function abortError(): DOMException {
  return new DOMException("Aborted", "AbortError");
}

function clampTimeout(ms: number | undefined): number {
  if (ms === undefined || !Number.isFinite(ms)) {
    return DEFAULT_TIMEOUT_MS;
  }
  return Math.min(Math.max(Math.trunc(ms), 1), MAX_TIMEOUT_MS);
}

function clampRetries(value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value)) {
    return DEFAULT_MAX_RETRIES;
  }
  return Math.min(Math.max(Math.trunc(value), 0), 10);
}

/**
 * Client for the Adyen Management API v3.
 *
 * All transport concerns (URL building, timeouts, abort signals, retry with
 * backoff) live here, so operation metadata stays declarative. Every
 * attacker-controlled input (base URL, path, path parameters, query values,
 * headers, JSON body, error text) is validated or escaped before use.
 */
export class ManagementServiceClient {
  private readonly base: URL;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly maxRetryDelayMs: number;
  private readonly signal: AbortSignal | undefined;
  private readonly tokenProvider: TokenProvider | undefined;
  private readonly secrets: readonly string[];

  constructor(config: ManagementServiceClientConfig = {}) {
    this.base = assertSafeBaseUrl(config.baseUrl ?? DEFAULT_BASE_URL);
    const headers: Record<string, string> = {};
    const entries: ReadonlyArray<readonly [string, string | undefined]> = [
      ["Content-Type", "application/json"],
      ["Accept", "application/json"],
      ["X-API-Key", config.apiKey],
      ...Object.entries(config.headers ?? {}),
    ];
    for (const [name, value] of entries) {
      if (value === undefined) continue;
      assertSafeHeaderName(name);
      headers[name] = sanitizeHeaderValue(name, value);
    }
    this.defaultHeaders = headers;
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = clampTimeout(config.timeoutMs);
    this.maxRetries = clampRetries(config.maxRetries);
    this.maxRetryDelayMs = config.maxRetryDelayMs ?? 2_000;
    this.signal = config.signal;
    this.tokenProvider = config.tokenProvider;
    this.secrets = config.apiKey === undefined ? [] : [config.apiKey];
  }

  /** Origin this client is pinned to; requests can never leave it. */
  get origin(): string {
    return this.base.origin;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string, query?: Record<string, string | number | boolean | undefined>): string {
    if (!path.startsWith("/")) {
      throw new Error(`Endpoint path must start with "/": ${path}`);
    }
    if (!isSafePath(path)) {
      throw new Error("Refusing to build a URL from an unsafe endpoint path");
    }
    const prefix = this.base.pathname.replace(/\/+$/, "");
    const url = new URL(`${this.base.origin}${prefix}${path}`);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined) continue;
      if (!isSafeQueryValue(value)) {
        throw new Error(`Unsafe query parameter: ${key}`);
      }
      url.searchParams.set(key, String(value));
    }
    if (url.origin !== this.base.origin || !url.pathname.startsWith(prefix)) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    return url.toString();
  }

  /** Substitutes `{name}` path parameters and rejects missing or unsafe values. */
  static fillPath(path: string, params: Record<string, string>): string {
    const filled = path.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = params[name];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${name}`);
      }
      return encodePathParam(name, value);
    });
    if (!isSafePath(filled)) {
      throw new Error("Refusing to use a path that escapes the pinned origin");
    }
    return filled;
  }

  /** Runs exactly one network attempt, bounded by the per-attempt timeout. */
  private async attempt<T>(
    url: string,
    verb: string,
    path: string,
    payload: string | undefined,
    options: CallOptions
  ): Promise<T> {
    const external = options.signal ?? this.signal;
    if (external?.aborted === true) {
      throw abortError();
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const onAbort = (): void => controller.abort();
    external?.addEventListener("abort", onAbort);
    try {
      const headers = new Headers(this.defaultHeaders);
      if (this.tokenProvider !== undefined) {
        const { header } = this.tokenProvider;
        headers.set(header, sanitizeHeaderValue(header, await this.tokenProvider.getToken()));
      }
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        assertSafeHeaderName(key);
        headers.set(key, sanitizeHeaderValue(key, value));
      }
      const response = await this.fetchImpl(url, {
        method: verb,
        headers,
        ...(payload === undefined ? {} : { body: payload }),
        signal: controller.signal,
      });
      const parsed = parseBody(await response.text());
      if (response.ok) {
        return parsed as T;
      }
      throw new ManagementApiError(
        redactSecrets(`HTTP ${response.status} for ${verb} ${path}`, this.secrets),
        response.status,
        parsed,
        response.headers.get("Retry-After")
      );
    } finally {
      clearTimeout(timer);
      external?.removeEventListener("abort", onAbort);
    }
  }

  /** Performs one API request with retries and returns the parsed response body. */
  async call<T = unknown>(method: string, path: string, options: CallOptions = {}): Promise<T> {
    const resolvedPath = ManagementServiceClient.fillPath(path, options.pathParams ?? {});
    const url = this.buildUrl(resolvedPath, options.query);
    if (options.body !== undefined) {
      assertBoundedJson(options.body);
    }
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const verb = method.toUpperCase();
    const external = options.signal ?? this.signal;

    for (let attempt = 0; ; attempt += 1) {
      try {
        return await this.attempt<T>(url, verb, resolvedPath, payload, options);
      } catch (error) {
        const transient =
          error instanceof ManagementApiError ? isRetryableStatus(error.status) : external?.aborted !== true;
        if (!transient || attempt >= this.maxRetries) {
          throw error;
        }
        const retryAfter = error instanceof ManagementApiError ? error.retryAfter : null;
        await sleep(retryDelayMs(attempt, retryAfter, this.maxRetryDelayMs), external);
      }
    }
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: ManagementServiceClientConfig = {}): ManagementServiceClient {
  return new ManagementServiceClient(config);
}
