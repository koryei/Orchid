/**
 * HTTP transport of the Ad Exchange Buyer API II SDK.
 *
 * One generic request function handles every endpoint: URL building from a
 * path template, query encoding, timeouts, abort signals and retry with
 * backoff. Endpoint methods are one-liners over the route table.
 */
import type {
  AdExchangeBuyerClientConfig,
  CallParams,
  JsonObject,
  RequestOptions,
} from "./types";

/** One route of the API: HTTP method plus path template. */
export type Route = readonly [method: string, path: string];

/** Error thrown for every non-2xx response. */
export class AdExchangeBuyerApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "AdExchangeBuyerApiError";
    this.status = status;
    this.body = body;
  }
}

/** Default API origin taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://adexchangebuyer.googleapis.com";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Path parameter names of a path template, in order of appearance. */
export function pathNames(template: string): string[] {
  return (template.match(/\{[^}]+\}/g) ?? []).map((name) => name.slice(1, -1));
}

/**
 * Derives the canonical operation id of a route from its path segments, for
 * example `/v2beta1/accounts/{accountId}/clients` becomes
 * `adexchangebuyer2.accounts.clients.get`.
 */
export function operationId(method: string, path: string): string {
  const segments = path
    .slice(8)
    .split("/")
    .filter((segment) => segment.length > 0 && !segment.startsWith("{"))
    .map((segment) => segment.replace(":", "."));
  return `adexchangebuyer2.${segments.join(".") || "root"}.${method.toLowerCase()}`;
}

/**
 * Encodes one path parameter, keeping `/` separators so that Google resource
 * names such as `bidders/123/filterSets/abc` stay valid path segments while
 * dot segments are rejected to block path traversal.
 */
export function encodePathValue(value: string): string {
  return value
    .split("/")
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error(`Invalid path parameter segment: ${segment}`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

/** Parses a response body, keeping non-JSON text as a string. */
export function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/** Delay before the next attempt, honouring a bounded `Retry-After` header. */
export function backoffMs(
  attempt: number,
  baseDelayMs: number,
  retryAfter: string | null
): number {
  const seconds = retryAfter === null ? 0 : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Promise-based delay used between retry attempts. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Client for the Ad Exchange Buyer API II.
 *
 * All transport concerns (URL building, timeouts, abort signals, retry with
 * backoff) live in {@link AdExchangeBuyerClient.call} so each endpoint method
 * stays a one-liner over its entry of the route table.
 */
export class AdExchangeBuyerClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: AdExchangeBuyerClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    const base = new URL(this.baseUrl);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    return url.toString();
  }

  /** Builds the request URL for a path template and its parameters. */
  resolveUrl(template: string, pathParams: readonly string[], params?: CallParams): URL {
    const used = new Set(pathParams);
    const path = template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = params?.[name];
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodePathValue(String(value));
    });
    const url = new URL(this.buildUrl(path));
    for (const [key, value] of Object.entries(params ?? {})) {
      if (used.has(key) || value === undefined) {
        continue;
      }
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** Performs one request against a route, retrying transient failures. */
  async call<T>(
    route: Route,
    params: CallParams | undefined,
    options?: RequestOptions,
    body?: JsonObject
  ): Promise<T> {
    const [method, template] = route;
    const url = this.resolveUrl(template, pathNames(template), params).toString();
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new AdExchangeBuyerApiError(
          `HTTP ${response.status} for ${method} ${template}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof AdExchangeBuyerApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }
}
