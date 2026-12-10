/**
 * Zero-dependency TypeScript SDK for the Public Certificate Authority API
 * (`apisguru-apis-googleapis.com-publicca-v1alpha1-openapi`).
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
    path: "/v1alpha1/{parent}/externalAccountKeys",
    operationId: "publicca.projects.locations.externalAccountKeys.create",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A representation of an ExternalAccountKey used for ACME external account binding. */
export interface ExternalAccountKey {
  /** Output only. Resource name. projects/{project}/locations/{location}/externalAccountKeys/{key_id} */
  readonly name?: string;
  /** Output only. Key ID, generated when the key is created. */
  readonly keyId?: string;
  /** Output only. Base64-URL-encoded HS256 key, generated when the key is created. */
  readonly b64MacKey?: string;
}

/** Google API "V1 error format" selector (`$.xgafv`). */
export type Xgafv = "1" | "2";

/** Response data format (`alt`). */
export type Alt = "json" | "media" | "proto";

/** Legacy upload protocol (`upload_protocol`). */
export type UploadProtocol = "raw" | "multipart";

/** Legacy upload protocol for media (`uploadType`). */
export type UploadType = "media" | "multipart" | "resumable";

/** Query parameters shared by every operation of the API. */
export interface GoogleQueryParams {
  /** V1 error format. */
  xgafv?: Xgafv;
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response. */
  alt?: Alt;
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key for the project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary quota string (max 40 characters). */
  quotaUser?: string;
  /** Upload protocol for media (e.g. "raw", "multipart"). */
  uploadProtocol?: UploadProtocol;
  /** Legacy upload protocol for media (e.g. "media", "multipart"). */
  uploadType?: UploadType;
}

/** Parameters accepted by {@link OrchidClient.createExternalAccountKey}. */
export interface CreateExternalAccountKeyParams extends GoogleQueryParams {
  /**
   * Required. The parent resource where this external_account_key will be created.
   * Format: `projects/[project_id]/locations/[location]` (only `global` is supported).
   */
  parent: string;
  /** Request body sent as JSON. */
  body?: ExternalAccountKey;
  /** Value for the `X-Goog-Request-Reason` header. */
  requestReason?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "https://publicca.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/**
 * Encode every segment of a resource name while preserving `/` separators.
 * Dot segments are rejected: the WHATWG URL parser would collapse them and
 * silently escape the intended resource path.
 */
function encodeResourceName(value: string): string {
  const segments = value.split("/").filter((segment) => segment.length > 0);
  return segments
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error("Invalid path segment (path traversal blocked)");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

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

function toQuery(params: GoogleQueryParams): Record<string, QueryValue> {
  return {
    "$.xgafv": params.xgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

/**
 * Typed client for the Public Certificate Authority API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.ACCESS_TOKEN });
 * const key = await client.createExternalAccountKey({
 *   parent: "projects/my-project/locations/global",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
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
   * `POST /v1alpha1/{parent}/externalAccountKeys` — creates a new
   * ExternalAccountKey bound to the project.
   */
  async createExternalAccountKey(
    params: CreateExternalAccountKeyParams,
    options: RequestOptions = {}
  ): Promise<ExternalAccountKey> {
    const parent = encodeResourceName(params.parent);
    if (parent.length === 0) {
      throw new Error("parent is required");
    }
    const query = toQuery({ ...params, key: params.key ?? this.apiKey });
    return this.request<ExternalAccountKey>(
      "POST",
      `/v1alpha1/${parent}/externalAccountKeys`,
      query,
      params.body,
      params.requestReason,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    requestReason: string | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (requestReason !== undefined) {
          headers.set("X-Goog-Request-Reason", sanitizeHeaderValue(requestReason));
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
