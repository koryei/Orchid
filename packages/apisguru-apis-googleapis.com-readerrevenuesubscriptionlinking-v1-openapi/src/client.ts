/**
 * Zero-dependency TypeScript SDK for the Reader Revenue Subscription Linking API
 * (`apisguru-apis-googleapis.com-readerrevenuesubscriptionlinking-v1-openapi`).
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
    method: "DELETE",
    path: "/v1/{name}",
    operationId: "readerrevenuesubscriptionlinking.publications.readers.delete",
  },
  {
    method: "GET",
    path: "/v1/{name}",
    operationId: "readerrevenuesubscriptionlinking.publications.readers.getEntitlements",
  },
  {
    method: "PATCH",
    path: "/v1/{name}",
    operationId: "readerrevenuesubscriptionlinking.publications.readers.updateEntitlements",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A single entitlement granted to a publication reader. */
export interface Entitlement {
  /** Opaque description of the SKU the reader was granted (max 80 characters). */
  readonly detail?: string;
  /** Expiration time of the entitlement (`google-datetime`). */
  readonly expireTime?: string;
  /** The publication product ID, e.g. `dailybugle.com:basic`. */
  readonly productId?: string;
  /** Publisher-provided, source-specific opaque subscription token. */
  readonly subscriptionToken?: string;
}

/** A reader of a publication. */
export interface Reader {
  /** Output only. Time the reader was created (`google-datetime`). */
  readonly createTime?: string;
  /** Output only. Resource name, `publications/{publication_id}/readers/{ppid}`. */
  readonly name?: string;
}

/** A singleton containing all of a reader's entitlements for a publication. */
export interface ReaderEntitlements {
  /** All of the entitlements for a publication reader. */
  readonly entitlements?: readonly Entitlement[];
  /** Output only. The resource name of the singleton. */
  readonly name?: string;
}

/** Response to deleting a reader of a publication. */
export type DeleteReaderResponse = Record<string, never>;

/** Shared Google API system parameters accepted by every operation. */
export interface CommonParams {
  /** API key identifying the project (required without an OAuth token). */
  key?: string;
  /** OAuth access token. */
  accessToken?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Quota bucket for the caller (max 40 characters). */
  quotaUser?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** JSON-P callback name. */
  callback?: string;
  /** Returns the response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Data format for the response. */
  alt?: "json" | "media" | "proto";
  /** V1 error format. */
  xgafv?: "1" | "2";
  /** Upload protocol for media requests. */
  uploadProtocol?: string;
  /** Legacy upload protocol for media requests. */
  uploadType?: string;
}

/** Parameters accepted by {@link OrchidClient.deleteReader}. */
export interface DeleteReaderParams extends CommonParams {
  /** If set to true, any entitlements under the reader will also be purged. */
  force?: boolean;
}

/** Parameters accepted by {@link OrchidClient.updateReaderEntitlements}. */
export interface UpdateReaderEntitlementsParams extends CommonParams {
  /** Optional. The list of fields to update. Defaults to all fields. */
  updateMask?: string;
  /** The new reader entitlements; the singleton is fully overwritten. */
  readerEntitlements?: ReaderEntitlements;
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

const DEFAULT_BASE_URL = "https://readerrevenuesubscriptionlinking.googleapis.com";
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

function commonQuery(params: CommonParams): Record<string, QueryValue> {
  return {
    key: params.key,
    access_token: params.accessToken,
    oauth_token: params.oauthToken,
    quotaUser: params.quotaUser,
    fields: params.fields,
    callback: params.callback,
    prettyPrint: params.prettyPrint,
    alt: params.alt,
    "$.xgafv": params.xgafv,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

/**
 * Typed client for the Reader Revenue Subscription Linking API.
 *
 * @example
 * const client = new OrchidClient({ key: process.env.GOOGLE_API_KEY });
 * const entitlements = await client.getReaderEntitlements("publications/pub/readers/ppid");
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

  /**
   * Encode a resource name for use as a single path segment, keeping the
   * `/` separators of `publications/{id}/readers/{ppid}` intact.
   */
  resourcePath(name: string): string {
    const trimmed = name.trim();
    if (trimmed.length === 0) {
      throw new Error("Resource name must not be empty");
    }
    if (trimmed.includes("..") || trimmed.includes("\\")) {
      throw new Error("Invalid resource name (path traversal blocked)");
    }
    const segments = trimmed
      .replace(/^\/+|\/+$/g, "")
      .split("/")
      .filter((segment) => segment.length > 0)
      .map((segment) => encodeURIComponent(segment));
    if (segments.length === 0) {
      throw new Error("Resource name must not be empty");
    }
    return `/v1/${segments.join("/")}`;
  }

  /** `DELETE /v1/{name}` — remove a publication reader, optionally purging entitlements. */
  async deleteReader(
    name: string,
    params: DeleteReaderParams = {},
    options: RequestOptions = {}
  ): Promise<DeleteReaderResponse> {
    return this.request<DeleteReaderResponse>(
      "DELETE",
      this.resourcePath(name),
      { force: params.force, ...commonQuery(params) },
      options
    );
  }

  /** `GET /v1/{name}` — fetch the reader entitlements singleton. */
  async getReaderEntitlements(
    name: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<ReaderEntitlements> {
    return this.request<ReaderEntitlements>("GET", this.resourcePath(name), commonQuery(params), options);
  }

  /** `PATCH /v1/{name}` — overwrite the reader entitlements singleton. */
  async updateReaderEntitlements(
    name: string,
    params: UpdateReaderEntitlementsParams = {},
    options: RequestOptions = {}
  ): Promise<ReaderEntitlements> {
    return this.request<ReaderEntitlements>(
      "PATCH",
      this.resourcePath(name),
      { updateMask: params.updateMask, ...commonQuery(params) },
      options,
      params.readerEntitlements
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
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
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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
