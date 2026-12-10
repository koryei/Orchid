/**
 * Zero-dependency TypeScript SDK for the Digital Asset Links API
 * (`apisguru-apis-googleapis.com-digitalassetlinks-v1-openapi`).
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
  { method: "POST", path: "/v1/assetlinks:bulkCheck", operationId: "digitalassetlinks.assetlinks.bulkCheck" },
  { method: "GET", path: "/v1/assetlinks:check", operationId: "digitalassetlinks.assetlinks.check" },
  { method: "GET", path: "/v1/statements:list", operationId: "digitalassetlinks.statements.list" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Error codes shared by check, list and bulk responses. */
export type ErrorCode =
  | "ERROR_CODE_UNSPECIFIED"
  | "ERROR_CODE_INVALID_QUERY"
  | "ERROR_CODE_FETCH_ERROR"
  | "ERROR_CODE_FAILED_SSL_VALIDATION"
  | "ERROR_CODE_REDIRECT"
  | "ERROR_CODE_TOO_LARGE"
  | "ERROR_CODE_MALFORMED_HTTP_RESPONSE"
  | "ERROR_CODE_WRONG_CONTENT_TYPE"
  | "ERROR_CODE_MALFORMED_CONTENT"
  | "ERROR_CODE_SECURE_ASSET_INCLUDES_INSECURE"
  | "ERROR_CODE_FETCH_BUDGET_EXHAUSTED";

/** Describes an X509 certificate. */
export interface CertificateInfo {
  readonly sha256Fingerprint?: string;
}

/** Describes an android app asset. */
export interface AndroidAppAsset {
  readonly certificate?: CertificateInfo;
  readonly packageName?: string;
}

/** Describes a web asset. */
export interface WebAsset {
  readonly site?: string;
}

/** Uniquely identifies an asset. */
export interface Asset {
  readonly androidApp?: AndroidAppAsset;
  readonly web?: WebAsset;
}

/** A reliable statement made about the relationship between two assets. */
export interface Statement {
  readonly relation?: string;
  readonly source?: Asset;
  readonly target?: Asset;
}

/** A single statement to check in a bulk call. */
export interface StatementTemplate {
  readonly relation?: string;
  readonly source?: Asset;
  readonly target?: Asset;
}

/** Request body of `POST /v1/assetlinks:bulkCheck`. */
export interface BulkCheckRequest {
  readonly allowGoogleInternalDataSources?: boolean;
  readonly defaultRelation?: string;
  readonly defaultSource?: Asset;
  readonly defaultTarget?: Asset;
  readonly skipCacheLookup?: boolean;
  readonly statements?: readonly StatementTemplate[];
}

/** Response message for the Check call. */
export interface CheckResponse {
  readonly debugString?: string;
  readonly errorCode?: readonly ErrorCode[];
  readonly linked?: boolean;
  readonly maxAge?: string;
}

/** Response for BulkCheck call. */
export interface BulkCheckResponse {
  readonly bulkErrorCode?: ErrorCode;
  readonly checkResults?: readonly CheckResponse[];
}

/** Response message for the List call. */
export interface ListResponse {
  readonly debugString?: string;
  readonly errorCode?: readonly ErrorCode[];
  readonly maxAge?: string;
  readonly statements?: readonly Statement[];
}

/** Google discovery-style query parameters accepted by every operation. */
export interface CommonParams {
  /** V1 error format ("1" or "2"). */
  xgafv?: "1" | "2";
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying your project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary quota bucket, max 40 characters. */
  quotaUser?: string;
  /** Upload protocol (raw, multipart). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media. */
  uploadType?: string;
}

/** Identifies one side (source or target) of a check/list query. */
export interface AssetSelector {
  androidAppPackageName?: string;
  androidAppCertificateSha256Fingerprint?: string;
  webSite?: string;
}

/** Parameters accepted by {@link OrchidClient.check}. */
export interface CheckParams extends CommonParams {
  relation?: string;
  source?: AssetSelector;
  target?: AssetSelector;
}

/** Parameters accepted by {@link OrchidClient.listStatements}. */
export interface ListStatementsParams extends CommonParams {
  relation?: string;
  source?: AssetSelector;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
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

const DEFAULT_BASE_URL = "https://digitalassetlinks.googleapis.com";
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

function assignQuery(query: Record<string, QueryValue>, key: string, value: QueryValue): void {
  if (value !== undefined && value !== null && value !== "") {
    query[key] = value;
  }
}

function commonQuery(params: CommonParams, apiKey: string | undefined): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  assignQuery(query, "$.xgafv", params.xgafv);
  assignQuery(query, "access_token", params.accessToken);
  assignQuery(query, "alt", params.alt);
  assignQuery(query, "callback", params.callback);
  assignQuery(query, "fields", params.fields);
  assignQuery(query, "key", params.key ?? apiKey);
  assignQuery(query, "oauth_token", params.oauthToken);
  assignQuery(query, "prettyPrint", params.prettyPrint);
  assignQuery(query, "quotaUser", params.quotaUser);
  assignQuery(query, "upload_protocol", params.uploadProtocol);
  assignQuery(query, "uploadType", params.uploadType);
  return query;
}

function assetQuery(query: Record<string, QueryValue>, prefix: string, selector: AssetSelector | undefined): void {
  if (!selector) {
    return;
  }
  assignQuery(query, `${prefix}.androidApp.packageName`, selector.androidAppPackageName);
  assignQuery(
    query,
    `${prefix}.androidApp.certificate.sha256Fingerprint`,
    selector.androidAppCertificateSha256Fingerprint
  );
  assignQuery(query, `${prefix}.web.site`, selector.webSite);
}

/**
 * Typed client for the Digital Asset Links API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const result = await client.check({ relation: "delegate_permission/common.handle_all_urls" });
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

  /** `POST /v1/assetlinks:bulkCheck` — check a bundle of statements in one RPC. */
  async bulkCheck(
    request: BulkCheckRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<BulkCheckResponse> {
    return this.request<BulkCheckResponse>(
      "POST",
      "/v1/assetlinks:bulkCheck",
      commonQuery(params, this.apiKey),
      options,
      request
    );
  }

  /** `GET /v1/assetlinks:check` — does a directional relationship exist between two assets? */
  async check(params: CheckParams = {}, options: RequestOptions = {}): Promise<CheckResponse> {
    const query = commonQuery(params, this.apiKey);
    assignQuery(query, "relation", params.relation);
    assetQuery(query, "source", params.source);
    assetQuery(query, "target", params.target);
    return this.request<CheckResponse>("GET", "/v1/assetlinks:check", query, options);
  }

  /** `GET /v1/statements:list` — all statements from a source matching target and relation. */
  async listStatements(params: ListStatementsParams = {}, options: RequestOptions = {}): Promise<ListResponse> {
    const query = commonQuery(params, this.apiKey);
    assignQuery(query, "relation", params.relation);
    assetQuery(query, "source", params.source);
    return this.request<ListResponse>("GET", "/v1/statements:list", query, options);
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
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: body === undefined ? undefined : JSON.stringify(body),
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
