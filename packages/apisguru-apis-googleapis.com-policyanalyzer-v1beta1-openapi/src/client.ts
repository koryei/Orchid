/**
 * Zero-dependency TypeScript SDK for the Policy Analyzer API
 * (`apisguru-apis-googleapis.com-policyanalyzer-v1beta1-openapi`).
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
    path: "/v1beta1/{parent}/activities:query",
    operationId: "policyanalyzer.projects.locations.activityTypes.activities.query",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Data observation period of an activity. */
export interface ObservationPeriod {
  readonly startTime?: string;
  readonly endTime?: string;
}

/** A single policy activity returned by the query endpoint. */
export interface Activity {
  readonly activityType?: string;
  readonly fullResourceName?: string;
  readonly activity?: Record<string, unknown>;
  readonly observationPeriod?: ObservationPeriod;
}

/** Response payload of the `activities.query` endpoint. */
export interface QueryActivityResponse {
  readonly activities?: readonly Activity[];
  readonly nextPageToken?: string;
}

/** The `$.xgafv` error format selector shared by every Google API method. */
export type XgafvFormat = "1" | "2";

/** The `alt` response format selector shared by every Google API method. */
export type AltFormat = "json" | "media" | "proto";

/** Global Google API system parameters accepted by every operation. */
export interface GlobalParams {
  /** `$.xgafv` — V1 error format. */
  xgafv?: XgafvFormat;
  /** `access_token` — OAuth access token. */
  accessToken?: string;
  /** `alt` — data format for the response. */
  alt?: AltFormat;
  /** `callback` — JSONP callback name. */
  callback?: string;
  /** `fields` — selector for a partial response. */
  fields?: string;
  /** `key` — API key. */
  key?: string;
  /** `oauth_token` — OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** `prettyPrint` — indent the response. */
  prettyPrint?: boolean;
  /** `quotaUser` — quota bucket for the request. */
  quotaUser?: string;
  /** `upload_protocol` — upload protocol. */
  uploadProtocol?: string;
  /** `uploadType` — legacy upload protocol. */
  uploadType?: string;
}

/** Parameters of `GET /v1beta1/{parent}/activities:query`. */
export interface QueryActivitiesParams extends GlobalParams {
  /**
   * Required. Container resource, e.g.
   * `projects/my-project/locations/global/activityTypes/serviceAccountLastAuthentication`.
   */
  parent: string;
  /** Optional filter expression restricting the returned activities. */
  filter?: string;
  /** Optional maximum number of results (max 1000). */
  pageSize?: number;
  /** Optional page token from a previous `nextPageToken`. */
  pageToken?: string;
}

/** Constructor options for {@link PolicyAnalyzerClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional OAuth bearer token sent as the `Authorization` header. */
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://policyanalyzer.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Reject header values carrying CRLF sequences (header injection). */
function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Encode a GCP resource name for use as a single path parameter.
 * Slashes stay structural, every other segment is percent-encoded and
 * traversal sequences are rejected.
 */
export function encodeResourceName(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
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
 * Typed client for the Policy Analyzer API.
 *
 * @example
 * const client = new PolicyAnalyzerClient({ accessToken });
 * const page = await client.queryActivities({ parent });
 */
export class PolicyAnalyzerClient {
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
   * `GET /v1beta1/{parent}/activities:query` — queries policy activities on
   * GCP resources.
   */
  async queryActivities(
    params: QueryActivitiesParams,
    options: RequestOptions = {}
  ): Promise<QueryActivityResponse> {
    const parent = encodeResourceName(params.parent);
    return this.request<QueryActivityResponse>(
      "GET",
      `/v1beta1/${parent}/activities:query`,
      {
        "$.xgafv": params.xgafv,
        access_token: params.accessToken,
        alt: params.alt,
        callback: params.callback,
        fields: params.fields,
        key: params.key ?? this.apiKey,
        oauth_token: params.oauthToken,
        prettyPrint: params.prettyPrint,
        quotaUser: params.quotaUser,
        upload_protocol: params.uploadProtocol,
        uploadType: params.uploadType,
        filter: params.filter,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        headers.set("Accept", "application/json");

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

/** Convenience factory mirroring `new PolicyAnalyzerClient(options)`. */
export function createClient(options: ClientOptions = {}): PolicyAnalyzerClient {
  return new PolicyAnalyzerClient(options);
}
