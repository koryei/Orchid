/**
 * Zero-dependency TypeScript SDK for the Reverse Planning Permission API
 * (`apisguru-apis-reversepp.com-1.0-swagger`).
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
  { method: "POST", path: "/applicant_multi", operationId: "post_applicant_single_/applicant_multi" },
  { method: "POST", path: "/applicant_single", operationId: "post_applicant_single_/applicant_single" },
  { method: "POST", path: "/free", operationId: "post_free_end_point_/free" },
  { method: "POST", path: "/partial_address_multi", operationId: "post_partial_address_multi_/partial_address_multi" },
  { method: "POST", path: "/partial_address_single", operationId: "post_partial_addres_single_/partial_address_single" },
  { method: "POST", path: "/postcode_multi", operationId: "post_postcode_multi_/postcode_multi" },
  { method: "POST", path: "/postcode_single", operationId: "post_postcode_single_/postcode_single" },
  { method: "POST", path: "/proposal", operationId: "post_proposal_multi_/proposal" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Any JSON value the API may return. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Search criteria sent as the JSON request body of every operation. */
export type SearchCriteria = { [key: string]: JsonValue };

/** Response payload of a planning-application search. */
export type SearchResponse = JsonValue;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the origin of the documented Swagger host. */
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

const DEFAULT_BASE_URL = "https://dev.reversepp.com";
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

/**
 * Typed client for the Reverse Planning Permission API.
 *
 * @example
 * const client = new OrchidClient();
 * const results = await client.postcodeMulti({ postcode: "SW1A 1AA" });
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
  buildUrl(path: string): URL {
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
    return url;
  }

  /** `POST /applicant_multi` — up to 50 applications for an applicant name. */
  applicantMulti(criteria: SearchCriteria, options: RequestOptions = {}): Promise<SearchResponse> {
    return this.request("/applicant_multi", criteria, options);
  }

  /** `POST /applicant_single` — a single application for an applicant name. */
  applicantSingle(criteria: SearchCriteria, options: RequestOptions = {}): Promise<SearchResponse> {
    return this.request("/applicant_single", criteria, options);
  }

  /** `POST /free` — a single application for a free-text proposal keyword. */
  freeSearch(criteria: SearchCriteria, options: RequestOptions = {}): Promise<SearchResponse> {
    return this.request("/free", criteria, options);
  }

  /** `POST /partial_address_multi` — up to 50 applications for a partial address. */
  partialAddressMulti(criteria: SearchCriteria, options: RequestOptions = {}): Promise<SearchResponse> {
    return this.request("/partial_address_multi", criteria, options);
  }

  /** `POST /partial_address_single` — a single application for a partial address. */
  partialAddressSingle(criteria: SearchCriteria, options: RequestOptions = {}): Promise<SearchResponse> {
    return this.request("/partial_address_single", criteria, options);
  }

  /** `POST /postcode_multi` — up to 50 applications for a postcode. */
  postcodeMulti(criteria: SearchCriteria, options: RequestOptions = {}): Promise<SearchResponse> {
    return this.request("/postcode_multi", criteria, options);
  }

  /** `POST /postcode_single` — a single application for a postcode. */
  postcodeSingle(criteria: SearchCriteria, options: RequestOptions = {}): Promise<SearchResponse> {
    return this.request("/postcode_single", criteria, options);
  }

  /** `POST /proposal` — up to 50 applications for a proposal keyword. */
  proposal(criteria: SearchCriteria, options: RequestOptions = {}): Promise<SearchResponse> {
    return this.request("/proposal", criteria, options);
  }

  private async request(
    path: string,
    body: SearchCriteria,
    options: RequestOptions
  ): Promise<SearchResponse> {
    const url = this.buildUrl(path);
    const payload = JSON.stringify(body);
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
        headers.set("Accept", "application/json");
        headers.set("Content-Type", "application/json");

        const response = await this.fetchFn(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as SearchResponse;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for POST ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: POST ${path}`);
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
