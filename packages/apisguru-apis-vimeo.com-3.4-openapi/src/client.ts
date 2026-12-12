import type { Body, OperationInfo, PathParams, PathValue, Query, RequestOptions } from "./types";
import { ENDPOINT_TABLE } from "./endpoints";
import { ENDPOINT_TABLE_2 } from "./endpoints2";
import {
  assertSafeHeader,
  assertSafeJson,
  redactError,
  redactSecrets,
  safePathSegment,
  sanitizeQuery,
  singleFlight,
} from "./security";

/** A single OpenAPI operation exposed by this SDK. */
export type SdkEndpoint = OperationInfo;

/** Configuration for {@link VimeoClient}. */
export interface VimeoClientOptions {
  baseUrl?: string;
  token?: string;
  getToken?: () => Promise<string | undefined> | string | undefined;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

/** Error thrown for any non-2xx response or transport failure. */
export class VimeoApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "VimeoApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://api.vimeo.com";
const RETRYABLE = new Set([429, 502, 503, 504]);
const ALLOWED_PROTOCOLS = new Set(["https:", "http:"]);

function headerValue(value: string): string {
  assertSafeHeader("x-check", value);
  return value;
}

function pathValue(raw: string): string {
  return safePathSegment(raw);
}

/** Resolves a templated path against the base URL, rejecting SSRF/path traversal. */
export function buildUrl(baseUrl: string, pathTemplate: string, pathParams?: PathParams, query?: Query): string {
  const base = new URL(baseUrl);
  if (!ALLOWED_PROTOCOLS.has(base.protocol)) throw new Error("Unsupported protocol rejected");
  if (base.username.length > 0 || base.password.length > 0) {
    throw new Error("Credentials in the base URL are not allowed");
  }
  if (!pathTemplate.startsWith("/")) throw new Error("Path template must be absolute");
  const path = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value: PathValue | undefined = pathParams?.[name];
    if (value === undefined) throw new Error(`Missing required path parameter: ${name}`);
    return pathValue(String(value));
  });
  const root = base.origin + base.pathname.replace(/\/+$/, "");
  const url = new URL(root + path);
  if (url.origin !== base.origin) throw new Error("URL escaped the configured origin");
  const safeQuery = sanitizeQuery(query);
  if (safeQuery) {
    for (const [key, value] of Object.entries(safeQuery)) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  return err instanceof VimeoApiError ? RETRYABLE.has(err.status) : err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Builds a token provider whose concurrent callers share one refresh. */
export function coalescedTokenProvider(
  getToken: () => Promise<string | undefined> | string | undefined
): () => Promise<string | undefined> {
  return singleFlight(async () => await getToken());
}

/** Typed client for the Vimeo API v3.4. */
export class VimeoClient {
  readonly baseUrl: string;
  private readonly options: VimeoClientOptions;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly tokenProvider: () => Promise<string | undefined>;

  constructor(options: VimeoClientOptions = {}) {
    this.options = options;
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const getToken = options.getToken;
    if (options.token !== undefined) {
      this.tokenProvider = async (): Promise<string | undefined> => options.token;
    } else if (getToken) {
      this.tokenProvider = coalescedTokenProvider(getToken);
    } else {
      this.tokenProvider = async (): Promise<string | undefined> => undefined;
    }
  }

  /** Returns the bearer token, coalescing concurrent refreshes. */
  async getToken(): Promise<string | undefined> {
    return await this.tokenProvider();
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    if (opts.body !== undefined) assertSafeJson(opts.body);
    const maxRetries = this.options.maxRetries ?? 2;
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.send<T>(method, url, opts);
      } catch (err) {
        if (attempt >= maxRetries || !isRetryable(err)) throw err;
        const delay =
          err instanceof VimeoApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : (this.options.baseDelayMs ?? 50) * (attempt + 1);
        await sleep(delay);
      }
    }
  }

  private async send<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries({ ...this.options.headers, ...opts.headers })) {
      assertSafeHeader(key, value);
      headers.set(key, headerValue(value));
    }
    const token = await this.getToken();
    if (token !== undefined && token.length > 0) {
      assertSafeHeader("authorization", token);
      headers.set("Authorization", `Bearer ${token}`);
    }
    let payload: Body;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.options.timeoutMs ?? 15_000);
    try {
      const response = await this.fetchFn(url, {
        method,
        headers,
        body: payload as RequestInit["body"],
        signal: controller.signal,
      });
      const parsed = parseBody(await response.text());
      if (response.ok) return parsed as T;
      const error = new VimeoApiError(
        redactSecrets(`HTTP ${response.status} for ${method} ${url}`, token),
        response.status,
        parsed
      );
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE.has(response.status) && retryAfter > 0) error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      throw error;
    } catch (err) {
      throw redactError(err, token);
    } finally {
      clearTimeout(timer);
    }
  }
}

const RAW = `${ENDPOINT_TABLE}\n${ENDPOINT_TABLE_2}`;

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = RAW.split("\n").map((line) => {
  const [method, path, operationId] = line.split(" ");
  return { method: method ?? "", path: path ?? "", operationId: operationId ?? "" };
});
