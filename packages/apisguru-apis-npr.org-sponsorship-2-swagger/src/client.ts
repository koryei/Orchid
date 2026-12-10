/**
 * Zero-dependency TypeScript SDK for the NPR Sponsorship Service
 * (`apisguru-apis-npr.org-sponsorship-2-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v2/ads", operationId: "getAds" },
  { method: "POST", path: "/v2/ads", operationId: "receiveAdTracking" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The user-interaction event a tracking document reports. */
export type AdTrackingEvent = "start" | "firstQuartile" | "midpoint" | "thirdQuartile" | "complete";

/** Tracking payload sent back to the sponsorship provider. */
export interface AdTrackingData {
  /** The VAST Ad node `id` attribute value, e.g. `AdswizzAd12345`. */
  adId: string;
  /** The user-interaction event to submit tracking for (defaults to `start`). */
  event: AdTrackingEvent;
}

/** A Collection.Doc+JSON tracking document for a single ad. */
export interface AdTrackingDocument {
  version?: string;
  href?: string;
  attributes: AdTrackingData;
  items?: readonly Record<string, unknown>[];
  links?: Record<string, unknown>;
  errors?: readonly Record<string, unknown>[];
}

/** Information about the user requesting sponsorship or submitting tracking. */
export interface UserAdData {
  /** TCP/IP address of the client; the server normally derives it from headers. */
  ipAddress?: string;
  /** Identifying User-Agent string; the server normally derives it from headers. */
  userAgent?: string;
}

/** The Collection.Doc+JSON body accepted by `POST /v2/ads`. */
export interface UserAdDocument {
  version?: string;
  href?: string;
  attributes: UserAdData;
  items?: readonly AdTrackingDocument[];
  links?: Record<string, unknown>;
  errors?: readonly Record<string, unknown>[];
}

/** Parameters accepted by {@link OrchidClient.getAds}. */
export interface GetAdsParams {
  /** Force a synchronous call to the external sponsorship provider. */
  forceResult?: boolean;
  /** How many sponsorship units to request (1-5, default 1). */
  adCount?: number;
}

/** The VAST document (or empty accepted response) returned by `GET /v2/ads`. */
export interface AdsResponse {
  /** HTTP status: `200` when VAST units are returned, `202` when queued. */
  readonly status: number;
  /** Response media type, e.g. `application/xml`. */
  readonly contentType: string;
  /** Raw VAST XML document (empty for a `202` accepted response). */
  readonly xml: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://sponsorship.api.npr.org";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Typed client for the NPR Sponsorship Service.
 *
 * @example
 * const client = new OrchidClient({ headers: { Authorization: "Bearer token" } });
 * const ads = await client.getAds({ forceResult: true });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /v2/ads` — request VAST sponsorship units for the current user. */
  async getAds(params: GetAdsParams = {}, options: RequestOptions = {}): Promise<AdsResponse> {
    const response = await this.send(
      "GET",
      "/v2/ads",
      { forceResult: params.forceResult, adCount: params.adCount },
      undefined,
      options
    );
    return {
      status: response.status,
      contentType: response.contentType,
      xml: response.text,
    };
  }

  /** `POST /v2/ads` — submit tracking data for previously served VAST units. */
  async receiveAdTracking(document: UserAdDocument, options: RequestOptions = {}): Promise<void> {
    await this.send("POST", "/v2/ads", {}, document, options);
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: UserAdDocument | undefined,
    options: RequestOptions
  ): Promise<{ status: number; contentType: string; text: string }> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/xml, application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const contentType = response.headers.get("Content-Type") ?? "";

        if (response.ok) {
          return { status: response.status, contentType, text };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, text);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
