/**
 * Zero-dependency TypeScript SDK for the Nexmo Pricing API 0.0.3.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-nexmo.com-pricing-0.0.3-openapi.json`.
 */
import type {
  BadRequestErrorBody,
  PricingCountriesResponse,
  PricingCountryResponse,
  PricingServiceType,
  UnauthorizedErrorBody,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Credentials and behaviour for {@link PricingClient}. */
export interface PricingClientOptions {
  /** API root, defaults to `https://rest.nexmo.com/account`. */
  baseUrl?: string;
  /** Nexmo API key, sent as the `api_key` query parameter. */
  apiKey?: string;
  /** Nexmo API secret, sent as the `api_secret` query parameter. */
  apiSecret?: string;
  /** Async credential supplier, resolved before every request. */
  getCredentials?: () =>
    | Promise<{ apiKey?: string; apiSecret?: string } | undefined>
    | { apiKey?: string; apiSecret?: string }
    | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class PricingApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "PricingApiError";
    this.status = status;
    this.body = body;
  }

  /** The parsed 400 payload, when the response carried one. */
  asBadRequest(): BadRequestErrorBody | undefined {
    return this.status === 400 ? (this.body as BadRequestErrorBody) : undefined;
  }

  /** The parsed 401 payload, when the response carried one. */
  asUnauthorized(): UnauthorizedErrorBody | undefined {
    return this.status === 401 ? (this.body as UnauthorizedErrorBody) : undefined;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://rest.nexmo.com/account";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof PricingApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Nexmo Pricing API. */
export class PricingClient {
  readonly baseUrl: string;
  private readonly apiKey?: string;
  private readonly apiSecret?: string;
  private readonly getCredentials?: PricingClientOptions["getCredentials"];
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: PricingClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.apiSecret = options.apiSecret;
    this.getCredentials = options.getCredentials;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Resolves the credentials used for a single request. */
  private async credentials(): Promise<{ apiKey?: string; apiSecret?: string }> {
    if (this.getCredentials) {
      return (await this.getCredentials()) ?? {};
    }
    return { apiKey: this.apiKey, apiSecret: this.apiSecret };
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof PricingApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    headers.set("Accept", "application/json");
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, {
        method,
        headers,
        signal: controller.signal,
      });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new PricingApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  /** Merges caller credentials into the query string, caller values winning. */
  private async withCredentials(
    query: Record<string, string | number | boolean | undefined> = {}
  ): Promise<Record<string, string | number | boolean | undefined>> {
    const creds = await this.credentials();
    return {
      api_key: creds.apiKey,
      api_secret: creds.apiSecret,
      ...query,
    };
  }

  // ---- pricing ------------------------------------------------------------

  /** `GET /get-full-pricing/outbound/{type}` - Outbound pricing for all countries. */
  async retrievePricingAllCountries(
    type: PricingServiceType,
    query: Record<string, string | undefined> = {}
  ): Promise<PricingCountriesResponse> {
    return this.request<PricingCountriesResponse>("GET", "/get-full-pricing/outbound/{type}", {
      pathParams: { type },
      query: await this.withCredentials(query),
    });
  }

  /** `GET /get-prefix-pricing/outbound/{type}` - Outbound pricing for a dialing prefix. */
  async retrievePrefixPricing(
    type: PricingServiceType,
    prefix: string,
    query: Record<string, string | undefined> = {}
  ): Promise<PricingCountriesResponse> {
    return this.request<PricingCountriesResponse>("GET", "/get-prefix-pricing/outbound/{type}", {
      pathParams: { type },
      query: await this.withCredentials({ prefix, ...query }),
    });
  }

  /** `GET /get-pricing/outbound/{type}` - Outbound pricing for a specific country. */
  async retrievePricingCountry(
    type: PricingServiceType,
    country: string,
    query: Record<string, string | undefined> = {}
  ): Promise<PricingCountryResponse> {
    return this.request<PricingCountryResponse>("GET", "/get-pricing/outbound/{type}", {
      pathParams: { type },
      query: await this.withCredentials({ country, ...query }),
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/get-full-pricing/outbound/{type}", operationId: "retrievePricingAllCountries" },
  { method: "GET", path: "/get-prefix-pricing/outbound/{type}", operationId: "retrievePrefixPricing" },
  { method: "GET", path: "/get-pricing/outbound/{type}", operationId: "retrievePricingCountry" },
];
