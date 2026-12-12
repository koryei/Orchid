/**
 * Request engine of the Storage Sync SDK.
 *
 * One generic request function serves every operation: it expands the path
 * template, validates it, applies a per-attempt timeout, retries throttled or
 * transient failures with `Retry-After`-aware backoff and decodes JSON.
 */

import {
  assertSafeJson,
  assertSafePath,
  assertSafePathParameter,
  redactSecret,
  sanitizeHeader,
  sanitizeQuery,
  type QueryPrimitive,
} from "./security";
import { OPERATIONS, methodName, type OperationId } from "./routes";
import type {
  ClientCore,
  ClientOptions,
  FetchLike,
  GeneratedMethods,
  MethodParams,
  PathParams,
  QueryValue,
  RequestOptions,
} from "./client";
import type { Json } from "./models";

const DEFAULT_BASE_URL = "https://management.azure.com";

/** Typed client for the Microsoft Storage Sync Service API. */
export type OrchidClient = ClientCore & GeneratedMethods;

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: Json;

  constructor(message: string, status: number, body: Json) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): Json {
  if (!text) return undefined;
  try {
    return JSON.parse(text) as Json;
  } catch {
    if (ok) throw new ApiError("Malformed JSON response", 200, text);
    return text;
  }
}

class Sdk implements ClientCore {
  readonly baseUrl: string;
  private readonly o: ClientOptions;
  private token: Promise<string | undefined> | null = null;

  constructor(o: ClientOptions = {}) {
    this.o = o;
    this.baseUrl = o.baseUrl ?? DEFAULT_BASE_URL;
    attachMethods(this);
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   * Rejects non-HTTP protocols, origin overrides and traversal segments.
   */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/$/, "");
    const url = new URL(base + (path.startsWith("/") ? path : `/${path}`));
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) throw new Error("Origin mismatch");
    if (url.username || url.password) throw new Error("URL credentials blocked");
    assertSafePath(url.pathname);
    for (const [key, value] of Object.entries(sanitizeQuery(query ?? {}))) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Invoke any operation of the catalogue by its `operationId`. */
  async call<T = Json>(
    operationId: OperationId | string,
    params: PathParams = {},
    options: RequestOptions & { body?: Json } = {}
  ): Promise<T> {
    const operation = OPERATIONS.find((entry) => entry[0] === operationId);
    if (!operation) throw new Error(`Unknown operation: ${operationId}`);
    return this.request<T>(
      operation[1],
      this.expand(operation[2], params),
      { "api-version": this.o.apiVersion ?? "2019-06-01", ...options.query },
      options.body,
      options
    );
  }

  private expand(template: string, params: PathParams): string {
    return template.replace(/\{(\w+)\}/g, (_match, name: string) => {
      const value = params[name];
      if (value === undefined) throw new Error(`Missing required path parameter: ${name}`);
      assertSafePathParameter(name, value);
      return encodeURIComponent(value);
    });
  }

  /** Single-flight token resolution so concurrent callers never race a refresh. */
  private async resolveToken(forceRefresh = false): Promise<string | undefined> {
    const { accessToken, tokenProvider } = this.o;
    if (accessToken !== undefined) return accessToken;
    if (tokenProvider === undefined) return undefined;
    if (forceRefresh) this.token = null;
    if (this.token === null) {
      this.token = Promise.resolve()
        .then(() => tokenProvider())
        .catch((error: unknown) => {
          this.token = null;
          throw error;
        });
    }
    return this.token;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: Json,
    options: RequestOptions
  ): Promise<T> {
    const o = this.o;
    const { maxRetries = 2, baseDelayMs = 50, timeoutMs = 15_000 } = o;
    if (body !== undefined) assertSafeJson(body);
    const url = this.buildUrl(path, query);
    const fetchFn: FetchLike = o.fetch ?? fetch;
    let refreshed = false;

    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      const token = await this.resolveToken(refreshed);
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...o.headers, ...options.headers })) {
          headers.set(key, sanitizeHeader(key, value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeader("Authorization", token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) return parsed as T;
        const status = response.status;
        if (status === 401 && !refreshed && o.accessToken === undefined && o.tokenProvider) {
          refreshed = true;
          attempt -= 1;
          continue;
        }
        if ((status === 429 || (status > 501 && status < 505)) && attempt < maxRetries) {
          const after = Number(response.headers.get("Retry-After") ?? 0);
          await sleep(after > 0 ? Math.min(after * 1000, 2e3) : baseDelayMs * (attempt + 1));
          continue;
        }
        throw new ApiError(`HTTP ${status} for ${method} ${path}`, status, parsed);
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt < maxRetries) {
          await sleep(baseDelayMs * (attempt + 1));
          continue;
        }
        throw this.scrub(error, token);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }

    throw new Error("Request failed");
  }

  /** Strip bearer credentials from anything that may reach a log or error surface. */
  private scrub(error: unknown, token: string | undefined): unknown {
    if (!(error instanceof Error)) return error;
    const message = redactSecret(error.message, token).replace(
      /Bearer\s+[A-Za-z0-9._~+/-]+=*/gi,
      "Bearer [REDACTED]"
    );
    return message === error.message ? error : new Error(message);
  }
}

/** Bind one thin method per operation onto a client instance. */
function attachMethods(target: ClientCore): void {
  const self = target as ClientCore & Record<string, unknown>;
  for (const [id] of OPERATIONS) {
    self[methodName(id)] = (
      params: MethodParams = {},
      body?: Json,
      options: RequestOptions = {}
    ): Promise<Json> =>
      self.call(id, params as unknown as PathParams, {
        signal: options.signal ?? (params.signal as AbortSignal | undefined),
        query: options.query ?? (params.query as Record<string, QueryPrimitive> | undefined),
        headers: options.headers ?? (params.headers as Record<string, string> | undefined),
        body,
      });
  }
}

/** Client constructor exposing 100% of the OpenAPI operations as methods. */
export const OrchidClient = Sdk as unknown as new (options?: ClientOptions) => OrchidClient;

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
