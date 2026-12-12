/**
 * Zero-dependency TypeScript SDK for the Adyen Management API (v1).
 *
 * Transport is pure Web Standards: fetch, URL, Headers and AbortController.
 * Every operation is declared as one compact table row (see ./endpoints) and
 * expanded into {@link SDK_ENDPOINTS} at load time, which keeps the bundle
 * small while preserving 100% parity with the OpenAPI document.
 */
import { ENDPOINT_ROWS } from "./endpoints";
import { parseRow } from "./endpoints/parse";
import {
  assertBoundedJson,
  assertSafeBaseUrl,
  assertSafeHeaderName,
  createSingleFlight,
  encodePathParam,
  isSafePath,
  isSafeQueryValue,
  redactSecrets,
  sanitizeHeaderValue,
} from "./security";
import type { EndpointSpec, JsonObject } from "./types";

export type { EndpointSpec, JsonObject, ParameterSpec } from "./types";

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
  /** Signal that aborts every request of this client. */
  signal?: AbortSignal;
  /** Optional OAuth-style bearer token provider with single-flight refresh. */
  tokenProvider?: TokenProvider;
}

/** Error thrown for every non-2xx response. */
export class ManagementApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ManagementApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_BASE_URL = "https://management-test.adyen.com/v1";

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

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

/**
 * Caches a bearer token and collapses concurrent refreshes into a single
 * in-flight request, so parallel calls can never race a token refresh.
 */
export class TokenProvider {
  private token: string | null = null;
  private readonly refreshTask: () => Promise<string>;
  private readonly headerName: string;

  constructor(refresh: () => Promise<string>, headerName = "Authorization") {
    this.refreshTask = createSingleFlight(refresh);
    this.headerName = headerName;
  }

  /** Header name the token is sent under. */
  get header(): string {
    return this.headerName;
  }

  /** Returns the cached token, refreshing it at most once concurrently. */
  async getToken(): Promise<string> {
    if (this.token !== null) {
      return this.token;
    }
    const fresh = await this.refreshTask();
    this.token = fresh;
    return fresh;
  }

  /** Drops the cached token so the next call refreshes it. */
  invalidate(): void {
    this.token = null;
  }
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

function retryDelayMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return 50 * (attempt + 1);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Client for the Adyen Management API v1.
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
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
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

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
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
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelayMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new ManagementApiError(
          redactSecrets(`HTTP ${response.status} for ${verb} ${resolvedPath}`, this.secrets),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ManagementApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(retryDelayMs(attempt, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw new Error(`Request failed: ${verb} ${resolvedPath}`);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: ManagementServiceClientConfig = {}): ManagementServiceClient {
  return new ManagementServiceClient(config);
}

/** Returns the endpoint registered for an OpenAPI operationId, if any. */
export function findEndpointByOperationId(operationId: string): EndpointSpec | undefined {
  return SDK_ENDPOINTS.find((endpoint) => endpoint.operationId === operationId);
}

/**
 * Dispatches an operation by its OpenAPI operationId, so callers can use the
 * documented names instead of remembering each verb and path.
 */
export async function callOperation<T = unknown>(
  client: ManagementServiceClient,
  operationId: string,
  options: CallOptions = {}
): Promise<T> {
  const endpoint = findEndpointByOperationId(operationId);
  if (endpoint === undefined) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return client.call<T>(endpoint.method, endpoint.path, options);
}
