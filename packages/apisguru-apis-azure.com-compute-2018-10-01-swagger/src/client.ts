/**
 * Zero-dependency TypeScript SDK for the Azure Compute Management API
 * (`apisguru-apis-azure.com-compute-2018-10-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `AbortController` and plain
 * header records. Every operation is one compact table row
 * (`METHOD path operationId`), so the surface is data, not hand-written code.
 */
import { PART_1 } from "./endpoints/part-1";
import { PART_2 } from "./endpoints/part-2";
import { PART_3 } from "./endpoints/part-3";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Async bearer token source; concurrent callers share one refresh. */
export type TokenProvider = () => Promise<string>;

/** Request options shared by every SDK method. */
export interface RequestOptions {
  signal?: AbortSignal;
  query?: Record<string, QueryValue>;
  body?: unknown;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Static bearer token or a single-flight refresh provider. */
  accessToken?: string | TokenProvider;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound for a single backoff sleep in milliseconds (default 2000). */
  maxDelayMs?: number;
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

function toSpec(row: string): EndpointSpec {
  const a = row.indexOf(" ");
  const b = row.indexOf(" ", a + 1);
  return { method: row.slice(0, a), path: row.slice(a + 1, b), operationId: row.slice(b + 1) };
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = PART_1.concat(PART_2, PART_3).map(toSpec);

const RETRYABLE = [429, 502, 503, 504];
const SSRF = "SSRF blocked";

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Delay before the next attempt: `Retry-After` (seconds or HTTP date) capped
 * by `capMs`, else linear exponential-ish backoff.
 */
export function retryDelay(header: string | null, attempt: number, baseMs: number, capMs: number): number {
  const fallback = baseMs * (attempt + 1);
  if (header === null || header.length === 0) {
    return fallback;
  }
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, capMs);
  }
  const at = Date.parse(header);
  if (!Number.isNaN(at)) {
    const delta = at - Date.now();
    return delta > 0 ? Math.min(delta, capMs) : 0;
  }
  return fallback;
}

/**
 * Typed client for the Azure Compute Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const vms = await client.requestOperation("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/virtualMachines", { subscriptionId: sub });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly origin: string;
  private readonly cfg: ClientOptions;
  private readonly fetchFn: FetchLike;
  private token: string | null = null;
  private refresh: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.cfg = options;
    this.baseUrl = (options.baseUrl ?? "https://management.azure.com").replace(/\/+$/, "");
    this.origin = new URL(this.baseUrl).origin;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    if (/^[a-z][a-z0-9+.-]*:|^\/\//i.test(path)) {
      throw new Error(SSRF);
    }
    const url = new URL(this.baseUrl + `/${path}`.replace(/\/{2,}/g, "/"));
    if (!/^https?:$/.test(url.protocol)) {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.origin) {
      throw new Error(SSRF);
    }
    for (const key in query) {
      const value = query[key];
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Substitute `{param}` tokens of an OpenAPI path template. */
  expandPath(template: string, params: Record<string, string>): string {
    return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = params[name];
      if (!value) {
        throw new Error(`Missing required path parameter: ${name}`);
      }
      return encodeURIComponent(value);
    });
  }

  /**
   * Resolve the bearer token. Concurrent callers awaiting a refresh share the
   * same in-flight promise, so an OAuth rotation happens exactly once.
   */
  private async authToken(): Promise<string | undefined> {
    const source = this.cfg.accessToken;
    if (source === undefined) {
      return undefined;
    }
    if (typeof source === "string") {
      return source;
    }
    if (this.token !== null) {
      return this.token;
    }
    if (this.refresh === null) {
      this.refresh = source()
        .then((value) => {
          this.token = value;
          return value;
        })
        .finally(() => {
          this.refresh = null;
        });
    }
    return this.refresh;
  }

  /** Drop a cached token so the next request performs a fresh refresh. */
  invalidateToken(): void {
    this.token = null;
    this.refresh = null;
  }

  /**
   * Execute any operation of {@link SDK_ENDPOINTS} by method and path template.
   * `api-version` is added automatically unless already provided.
   */
  async requestOperation(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string> = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    const url = this.buildUrl(this.expandPath(pathTemplate, pathParams), {
      "api-version": this.cfg.apiVersion ?? "2018-10-01",
      ...options.query,
    });
    const { headers: extra, timeoutMs = 15_000, maxRetries = 2, baseDelayMs = 50, maxDelayMs = 2_000 } = this.cfg;

    for (let attempt = 0; ; attempt += 1) {
      if (options.signal?.aborted) {
        throw new Error("Request aborted by caller");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const token = await this.authToken();
        const headers: Record<string, string> = { ...extra, Accept: "application/json" };
        if (token !== undefined) {
          headers.Authorization = `Bearer ${token}`;
        }
        if (options.body !== undefined) {
          headers["Content-Type"] = "application/json";
        }
        for (const value of Object.values(headers)) {
          if (/[\r\n]/.test(value)) {
            throw new Error("Invalid CRLF sequence in header value");
          }
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          init.body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown;
        try {
          parsed = text.length === 0 ? undefined : JSON.parse(text);
        } catch {
          if (response.ok) {
            throw new ApiError("Malformed JSON response", 200, text);
          }
          parsed = text;
        }

        if (response.ok) {
          return parsed;
        }
        if (response.status === 401) {
          this.invalidateToken();
        }
        if (attempt < maxRetries && RETRYABLE.includes(response.status)) {
          const delay = retryDelay(response.headers.get("Retry-After"), attempt, baseDelayMs, maxDelayMs);
          if (delay > 0) {
            await wait(delay);
          }
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || options.signal?.aborted) {
          throw error;
        }
        if (attempt >= maxRetries) {
          throw error;
        }
        await wait(baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
