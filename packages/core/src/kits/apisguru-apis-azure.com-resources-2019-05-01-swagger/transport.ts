/**
 * Request plumbing shared by the Azure Resource Management SDK client:
 * origin-pinned URL building, bounded JSON payloads, per-attempt timeouts with
 * abort forwarding, retry with `Retry-After` backoff and bearer-token
 * redaction. Every package-specific operation is a one-line call into
 * {@link ResourceClient.request}.
 */
import {
  MAX_PARAM_LENGTH,
  assertSafePayload,
  parseBaseUrl,
  redactError,
  safeStringify,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathParam,
} from "./security";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for the generated client. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure API version appended as `api-version` when not supplied explicitly. */
  apiVersion?: string;
  /** Bearer token used for `Authorization` (Azure AD `user_impersonation`). */
  accessToken?: string;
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

/** Generic JSON payload returned by the Azure Resource Manager. */
export type JsonObject = Record<string, unknown>;

/** One OpenAPI operation exposed by the SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Defaults of the OpenAPI document this client was generated from. */
export interface ClientDefaults {
  readonly baseUrl: string;
  readonly apiVersion: string;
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

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function retryDelay(response: Response, attempt: number, baseDelayMs: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Transport shared by every operation of one Azure Resource Manager API. */
export class ResourceClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions, defaults: ClientDefaults) {
    this.baseUrl = options.baseUrl ?? defaults.baseUrl;
    this.apiVersion = options.apiVersion ?? defaults.apiVersion;
    this.accessToken = options.accessToken;
    this.headers = { ...(options.headers ?? {}) };
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Secrets that must never appear in an error message or log line. */
  private secrets(): string[] {
    const list: string[] = [];
    if (this.accessToken !== undefined) {
      list.push(this.accessToken);
    }
    for (const [key, value] of Object.entries(this.headers)) {
      if (key.toLowerCase() === "authorization") {
        list.push(value.replace(/^Bearer\s+/i, ""));
      }
    }
    return list;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = parseBaseUrl(this.baseUrl);
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = Object.prototype.hasOwnProperty.call(pathParams, key)
        ? pathParams[key]
        : undefined;
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = (resolved.startsWith("/") ? resolved : `/${resolved}`).replace(/^\/{2,}/, "/");
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin || url.protocol !== base.protocol) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (!url.searchParams.has("api-version")) {
      url.searchParams.set("api-version", this.apiVersion);
    }
    for (const [key, value] of Object.entries(query)) {
      if (key === "__proto__" || key === "constructor" || key === "prototype") {
        continue;
      }
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        if (text.length > MAX_PARAM_LENGTH) {
          throw new Error("Query parameter too long");
        }
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** Issue one operation with timeout, abort forwarding and bounded retries. */
  protected async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue> | undefined,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
    const secrets = this.secrets();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          assertSafePayload(body);
          headers.set("Content-Type", "application/json");
          init.body = safeStringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelay(response, attempt, this.baseDelayMs));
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
        throw redactError(error, secrets);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw redactError(lastError, secrets);
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  /** HEAD existence probe: true for 2xx, false for 404. */
  protected async requestExistence(
    path: string,
    pathParams: Record<string, PathValue>,
    options: RequestOptions
  ): Promise<boolean> {
    try {
      await this.request<unknown>("HEAD", path, pathParams, undefined, options);
      return true;
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        return false;
      }
      throw error;
    }
  }
}
