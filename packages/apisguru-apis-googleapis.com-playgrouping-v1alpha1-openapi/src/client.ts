/**
 * Zero-dependency TypeScript SDK for the Google Play Grouping API
 * (`apisguru-apis-googleapis.com-playgrouping-v1alpha1-openapi`).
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
    method: "POST",
    path: "/v1alpha1/{appPackage}/{token}/tags:createOrUpdate",
    operationId: "playgrouping.apps.tokens.tags.createOrUpdate",
  },
  {
    method: "POST",
    path: "/v1alpha1/{appPackage}/{token}:verify",
    operationId: "playgrouping.apps.tokens.verify",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A tag is associated with exactly one package name and user. */
export interface Tag {
  readonly booleanValue?: boolean;
  readonly int64Value?: string;
  readonly key?: string;
  readonly stringValue?: string;
  readonly timeValue?: string;
}

/** Request message for `CreateOrUpdateTags`. */
export interface CreateOrUpdateTagsRequest {
  readonly tags?: readonly Tag[];
}

/** Response message for `CreateOrUpdateTags`. */
export interface CreateOrUpdateTagsResponse {
  readonly tags?: readonly Tag[];
}

/** Request message for `VerifyToken`. */
export interface VerifyTokenRequest {
  readonly persona?: string;
}

/** Response message for `VerifyToken`. */
export interface VerifyTokenResponse {
  readonly [key: string]: unknown;
}

/** Google discovery query parameters shared by every operation. */
export interface GlobalQueryParams {
  /** V1 error format (`$.xgafv`). */
  xgafv?: "1" | "2";
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket for server-side applications. */
  quotaUser?: string;
  /** Upload protocol (e.g. `raw`, `multipart`). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media. */
  uploadType?: string;
}

/** Parameters accepted by {@link OrchidClient.createOrUpdateTags}. */
export interface TagsCreateOrUpdateParams extends GlobalQueryParams {
  /** App whose tags are being manipulated. Format: `apps/{package_name}`. */
  appPackage: string;
  /** Token for which the tags are being inserted or updated. Format: `tokens/{token}`. */
  token: string;
  /** Tags to be inserted or updated. */
  body?: CreateOrUpdateTagsRequest;
}

/** Parameters accepted by {@link OrchidClient.verifyToken}. */
export interface TokenVerifyParams extends GlobalQueryParams {
  /** App the token belongs to. Format: `apps/{package_name}`. */
  appPackage: string;
  /** The token to be verified. Format: `tokens/{token}`. */
  token: string;
  /** Persona assertion payload. */
  body?: VerifyTokenRequest;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional OAuth access token sent as the `access_token` query parameter. */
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

const DEFAULT_BASE_URL = "https://playgrouping.googleapis.com";
const RETRYABLE_STATUS: readonly number[] = [429, 502, 503, 504];

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathParam(value: string): string {
  const raw = value.trim();
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(raw);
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

function globalQuery(params: GlobalQueryParams, apiKey?: string, accessToken?: string): Record<string, QueryValue> {
  return {
    "$.xgafv": params.xgafv,
    access_token: params.accessToken ?? accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key ?? apiKey,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

/**
 * Typed client for the Google Play Grouping API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const result = await client.verifyToken({ appPackage: "apps/com.example", token: "tokens/abc" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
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
   * `POST /v1alpha1/{appPackage}/{token}/tags:createOrUpdate` — create or update tags for
   * the user and app represented by the given token.
   */
  async createOrUpdateTags(
    params: TagsCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<CreateOrUpdateTagsResponse> {
    const path = `/v1alpha1/${encodePathParam(params.appPackage)}/${encodePathParam(
      params.token
    )}/tags:createOrUpdate`;
    return this.request<CreateOrUpdateTagsResponse>(
      "POST",
      path,
      globalQuery(params, this.apiKey, this.accessToken),
      params.body,
      options
    );
  }

  /**
   * `POST /v1alpha1/{appPackage}/{token}:verify` — verify an API token by asserting the app
   * and persona it belongs to.
   */
  async verifyToken(params: TokenVerifyParams, options: RequestOptions = {}): Promise<VerifyTokenResponse> {
    const path = `/v1alpha1/${encodePathParam(params.appPackage)}/${encodePathParam(params.token)}:verify`;
    return this.request<VerifyTokenResponse>(
      "POST",
      path,
      globalQuery(params, this.apiKey, this.accessToken),
      params.body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.includes(response.status) && attempt < this.maxRetries) {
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
