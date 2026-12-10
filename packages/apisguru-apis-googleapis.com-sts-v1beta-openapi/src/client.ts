/**
 * Zero-dependency TypeScript SDK for the Google Security Token Service API
 * (`v1beta`).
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
  { method: "POST", path: "/v1beta/token", operationId: "sts.token" },
];

/** API root taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://sts.googleapis.com";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Google API "common parameters" shared by every operation of the document. */
export interface CommonParams {
  /** `$.xgafv` — V1 error format. */
  xgafv?: "1" | "2";
  /** `access_token` — OAuth access token. */
  accessToken?: string;
  /** `alt` — data format for the response. */
  alt?: "json" | "media" | "proto";
  /** `callback` — JSONP callback name. */
  callback?: string;
  /** `fields` — selector for a partial response. */
  fields?: string;
  /** `key` — API key. */
  key?: string;
  /** `oauth_token` — OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** `prettyPrint` — return indented responses. */
  prettyPrint?: boolean;
  /** `quotaUser` — arbitrary string used for quota purposes. */
  quotaUser?: string;
  /** `upload_protocol` — upload protocol for media requests. */
  uploadProtocol?: string;
  /** `uploadType` — legacy upload protocol for media requests. */
  uploadType?: string;
}

/** Body of `POST /v1beta/token` (`GoogleIdentityStsV1betaExchangeTokenRequest`). */
export interface ExchangeTokenRequest {
  /** Full resource name of the identity provider. */
  audience?: string;
  /** Must be `urn:ietf:params:oauth:grant-type:token-exchange`. */
  grantType?: string;
  /** Serialized JSON object of `Options`. */
  options?: string;
  /** Must be `urn:ietf:params:oauth:token-type:access_token`. */
  requestedTokenType?: string;
  /** Space-delimited OAuth 2.0 scopes for the resulting token. */
  scope?: string;
  /** The input token being exchanged. */
  subjectToken?: string;
  /** Identifier of the type of `subjectToken`. */
  subjectTokenType?: string;
}

/** Response of `POST /v1beta/token` (`GoogleIdentityStsV1betaExchangeTokenResponse`). */
export interface ExchangeTokenResponse {
  /** OAuth 2.0 security token issued by Google. */
  access_token?: string;
  /** Seconds between issuance and expiry of the access token. */
  expires_in?: number;
  /** Token type, always matching `requested_token_type`. */
  issued_token_type?: string;
  /** Type of access token, always `Bearer`. */
  token_type?: string;
}

/** Access-boundary rule accepted inside a serialized `Options` value. */
export interface AccessBoundaryRule {
  availabilityCondition?: {
    description?: string;
    expression?: string;
    location?: string;
    title?: string;
  };
  availablePermissions?: string[];
  availableResource?: string;
}

/** Features supported by the Security Token Service beyond RFC 8693. */
export interface StsOptions {
  accessBoundary?: { accessBoundaryRules?: AccessBoundaryRule[] };
  audiences?: string[];
  userProject?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI `servers` value. */
  baseUrl?: string;
  /** API key sent as the `key` query parameter when provided. */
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

/** Map camelCase common parameters onto their OpenAPI query names. */
function toQuery(params: CommonParams): Record<string, QueryValue> {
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

/** Serialize an {@link StsOptions} value into the `options` string field. */
function serializeOptions(options: StsOptions): string {
  const payload: Record<string, unknown> = {};
  if (options.accessBoundary !== undefined) {
    payload.accessBoundary = options.accessBoundary;
  }
  if (options.audiences !== undefined) {
    payload.audiences = options.audiences;
  }
  if (options.userProject !== undefined) {
    payload.userProject = options.userProject;
  }
  return JSON.stringify(payload);
}

/**
 * Typed client for the Google Security Token Service API.
 *
 * @example
 * const client = new OrchidClient();
 * const token = await client.exchangeToken({
 *   grantType: "urn:ietf:params:oauth:grant-type:token-exchange",
 *   requestedTokenType: "urn:ietf:params:oauth:token-type:access_token",
 *   subjectToken: jwt,
 *   subjectTokenType: "urn:ietf:params:oauth:token-type:jwt",
 *   audience: "//iam.googleapis.com/projects/1/locations/global/workloadIdentityPools/p/providers/x",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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
   * `POST /v1beta/token` (`sts.token`) — exchanges a credential for a Google
   * OAuth 2.0 access token. No `Authorization` header is sent: the document
   * states that using it can make the request fail.
   */
  async exchangeToken(
    request: ExchangeTokenRequest = {},
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<ExchangeTokenResponse> {
    const query = toQuery(params);
    if (query.key === undefined && this.apiKey !== undefined) {
      query.key = this.apiKey;
    }
    return this.request<ExchangeTokenResponse>("POST", "/v1beta/token", query, request, options);
  }

  /** Apply a Credential Access Boundary to an existing Google access token. */
  async exchangeAccessToken(
    subjectToken: string,
    stsOptions: StsOptions,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<ExchangeTokenResponse> {
    return this.exchangeToken(
      {
        grantType: "urn:ietf:params:oauth:grant-type:token-exchange",
        requestedTokenType: "urn:ietf:params:oauth:token-type:access_token",
        subjectToken,
        subjectTokenType: "urn:ietf:params:oauth:token-type:access_token",
        options: serializeOptions(stsOptions),
      },
      params,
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
