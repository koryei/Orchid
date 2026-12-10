/**
 * Zero-dependency TypeScript SDK for the HubSpot Business Units API
 * (`apisguru-apis-hubapi.com-business-units-v3-openapi`).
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
  {
    method: "GET",
    path: "/business-units/v3/business-units/user/{userId}",
    operationId: "get-/business-units/v3/business-units/user/{userId}_getByUserID",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Logo metadata attached to a Business Unit. */
export interface PublicBusinessUnitLogoMetadata {
  readonly logoAltText?: string;
  readonly logoUrl?: string;
  readonly resizedUrl?: string;
}

/** A Business Unit. */
export interface PublicBusinessUnit {
  readonly id: string;
  readonly name: string;
  readonly logoMetadata?: PublicBusinessUnitLogoMetadata;
}

/** Collection response without paging information. */
export interface CollectionResponsePublicBusinessUnitNoPaging {
  readonly results: readonly PublicBusinessUnit[];
}

/** Detailed error information. */
export interface ErrorDetail {
  readonly code?: string;
  readonly context?: Record<string, readonly string[]>;
  readonly in?: string;
  readonly message: string;
  readonly subCategory?: string;
}

/** Error payload returned by the API. */
export interface HubspotError {
  readonly category: string;
  readonly correlationId: string;
  readonly message: string;
  readonly context?: Record<string, readonly string[]>;
  readonly errors?: readonly ErrorDetail[];
  readonly links?: Record<string, string>;
  readonly subCategory?: string;
}

/** Parameters accepted by {@link OrchidClient.getBusinessUnitsByUserId}. */
export interface GetBusinessUnitsByUserIdParams {
  /** Identifier of the user whose Business Units are retrieved. */
  userId: string;
  /** Property names to include in the response; the only valid value is `logoMetadata`. */
  properties?: readonly string[];
  /** Business Unit names to retrieve; all associated units are returned when omitted. */
  name?: readonly string[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional bearer token sent as the `Authorization` header. */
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

const DEFAULT_BASE_URL = "https://api.hubapi.com";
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
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function appendList(url: URL, key: string, values: readonly string[] | undefined): void {
  for (const value of values ?? []) {
    url.searchParams.append(key, value);
  }
}

/**
 * Typed client for the HubSpot Business Units API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.HUBSPOT_TOKEN });
 * const units = await client.getBusinessUnitsByUserId({ userId: "12345" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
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

  /**
   * `GET /business-units/v3/business-units/user/{userId}` — Business Units for a user.
   *
   * The operation is described as `Get Business Units identified by userId`.
   */
  async getBusinessUnitsByUserId(
    params: GetBusinessUnitsByUserIdParams,
    options: RequestOptions = {}
  ): Promise<CollectionResponsePublicBusinessUnitNoPaging> {
    const userId = params.userId;
    if (userId.length === 0) {
      throw new Error("userId is required");
    }
    return this.request<CollectionResponsePublicBusinessUnitNoPaging>(
      "GET",
      `/business-units/v3/business-units/user/${encodeURIComponent(userId)}`,
      { properties: params.properties, name: params.name },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, readonly string[] | undefined>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    for (const [key, values] of Object.entries(query)) {
      appendList(url, key, values);
    }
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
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
