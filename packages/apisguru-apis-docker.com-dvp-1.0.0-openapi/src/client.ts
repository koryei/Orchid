/**
 * Zero-dependency TypeScript SDK for the Docker DVP Data API
 * (`apisguru-apis-docker.com-dvp-1.0.0-openapi`).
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
  { method: "GET", path: "/", operationId: "getNamespaces" },
  { method: "GET", path: "/namespaces/{namespace}", operationId: "getNamespace" },
  { method: "GET", path: "/namespaces/{namespace}/pulls/exports/years", operationId: "getNamespaceYears" },
  {
    method: "GET",
    path: "/namespaces/{namespace}/pulls/exports/years/{year}/{timespantype}",
    operationId: "getNamespaceTimespans",
  },
  {
    method: "GET",
    path: "/namespaces/{namespace}/pulls/exports/years/{year}/{timespantype}/{timespan}",
    operationId: "getNamespaceTimespanMetadata",
  },
  {
    method: "GET",
    path: "/namespaces/{namespace}/pulls/exports/years/{year}/{timespantype}/{timespan}/{dataview}",
    operationId: "getNamespaceDataByTimespan",
  },
  { method: "POST", path: "/v2/users/2fa-login", operationId: "PostUsers2FALogin" },
  { method: "POST", path: "/v2/users/login", operationId: "PostUsersLogin" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Granularity of an exported pull-data timespan. */
export type TimespanType = "months" | "weeks";

/** Shape of a downloadable pull-data view. */
export type DataviewType = "raw" | "summary" | "repo-summary";

/** Dataset name available for a namespace. */
export type DatasetType = "pulls";

/** Namespaces (and repos) that have pull data available. */
export interface NamespaceData {
  readonly namespaces?: readonly string[];
}

/** A dataset exposed for a namespace. */
export interface DatasetModel {
  readonly name?: DatasetType;
  readonly timespans?: readonly TimespanType[];
  readonly views?: readonly DataviewType[];
}

/** Metadata associated with a namespace. */
export interface NamespaceMetadata {
  readonly datasets?: readonly DatasetModel[];
  readonly extraRepos?: readonly string[];
  readonly namespace?: string;
}

/** A year holding pull data. */
export interface YearModel {
  readonly year?: number;
}

/** Years with data for a namespace. */
export interface YearData {
  readonly years?: readonly YearModel[];
}

/** A month holding pull data. */
export interface MonthModel {
  readonly month?: number;
}

/** Weeks with data for a namespace. */
export interface WeekData {
  readonly weeks?: readonly WeekModel[];
}

/** A week holding pull data. */
export interface WeekModel {
  readonly week?: number;
}

/** Months with data for a namespace. */
export interface MonthData {
  readonly months?: readonly MonthModel[];
}

/** Timespan listing for a namespace, month- or week-granular. */
export type TimespanData = MonthData | WeekData;

/** Timespan metadata, month- or week-granular. */
export type TimespanModel = MonthModel | WeekModel;

/** A single downloadable data file. */
export interface ResponseDataFile {
  readonly size?: number;
  readonly url?: string;
}

/** Download URLs for a namespace timespan. */
export interface ResponseData {
  readonly data?: readonly ResponseDataFile[];
}

/** Credentials for `POST /v2/users/login`. */
export interface UsersLoginRequest {
  readonly username: string;
  readonly password: string;
}

/** Second-factor payload for `POST /v2/users/2fa-login`. */
export interface Users2FALoginRequest {
  readonly login_2fa_token: string;
  readonly code: string;
}

/** Successful authentication response. */
export interface PostUsersLoginSuccessResponse {
  readonly token?: string;
}

/** Failed login response (may carry a short-lived 2FA token). */
export interface PostUsersLoginErrorResponse {
  readonly detail: string;
  readonly login_2fa_token?: string | null;
}

/** Failed second-factor login response. */
export interface PostUsers2FALoginErrorResponse {
  readonly detail?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root for analytics operations (defaults to the OpenAPI server). */
  baseUrl?: string;
  /** API root for the authentication operations (defaults to `https://hub.docker.com`). */
  authBaseUrl?: string;
  /** JWT bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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

const DEFAULT_BASE_URL = "https://hub.docker.com/api/publisher/analytics/v1";
const DEFAULT_AUTH_BASE_URL = "https://hub.docker.com";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathParam(value: string | number): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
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

interface SendRequest {
  readonly method: string;
  readonly path: string;
  readonly pathParams?: Record<string, string | number>;
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly options?: RequestOptions;
  readonly baseUrl?: string;
  readonly authenticated?: boolean;
}

/**
 * Typed client for the Docker DVP Data API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.DOCKER_JWT });
 * const { namespaces } = await client.getNamespaces();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly authBaseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.authBaseUrl = options.authBaseUrl ?? DEFAULT_AUTH_BASE_URL;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>, baseUrl?: string): URL {
    const base = new URL(baseUrl ?? this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /` — namespaces and repos that have pull data available. */
  async getNamespaces(options: RequestOptions = {}): Promise<NamespaceData> {
    return this.send<NamespaceData>({ method: "GET", path: "/", options, authenticated: true });
  }

  /** `GET /namespaces/{namespace}` — metadata for one namespace. */
  async getNamespace(namespace: string, options: RequestOptions = {}): Promise<NamespaceMetadata> {
    return this.send<NamespaceMetadata>({
      method: "GET",
      path: "/namespaces/{namespace}",
      pathParams: { namespace },
      options,
      authenticated: true,
    });
  }

  /** `GET /namespaces/{namespace}/pulls/exports/years` — years with data. */
  async getNamespaceYears(namespace: string, options: RequestOptions = {}): Promise<YearData> {
    return this.send<YearData>({
      method: "GET",
      path: "/namespaces/{namespace}/pulls/exports/years",
      pathParams: { namespace },
      options,
      authenticated: true,
    });
  }

  /** `GET /namespaces/{namespace}/pulls/exports/years/{year}/{timespantype}` — timespans with data. */
  async getNamespaceTimespans(
    namespace: string,
    year: number,
    timespantype: TimespanType,
    options: RequestOptions = {}
  ): Promise<TimespanData> {
    return this.send<TimespanData>({
      method: "GET",
      path: "/namespaces/{namespace}/pulls/exports/years/{year}/{timespantype}",
      pathParams: { namespace, year, timespantype },
      options,
      authenticated: true,
    });
  }

  /** `GET .../{timespan}` — metadata for one namespace timespan. */
  async getNamespaceTimespanMetadata(
    namespace: string,
    year: number,
    timespantype: TimespanType,
    timespan: number,
    options: RequestOptions = {}
  ): Promise<TimespanModel> {
    return this.send<TimespanModel>({
      method: "GET",
      path: "/namespaces/{namespace}/pulls/exports/years/{year}/{timespantype}/{timespan}",
      pathParams: { namespace, year, timespantype, timespan },
      options,
      authenticated: true,
    });
  }

  /** `GET .../{timespan}/{dataview}` — download URLs for a namespace timespan. */
  async getNamespaceDataByTimespan(
    namespace: string,
    year: number,
    timespantype: TimespanType,
    timespan: number,
    dataview: DataviewType,
    options: RequestOptions = {}
  ): Promise<ResponseData> {
    return this.send<ResponseData>({
      method: "GET",
      path: "/namespaces/{namespace}/pulls/exports/years/{year}/{timespantype}/{timespan}/{dataview}",
      pathParams: { namespace, year, timespantype, timespan, dataview },
      options,
      authenticated: true,
    });
  }

  /** `POST /v2/users/login` — create an authentication token. */
  async postUsersLogin(
    body: UsersLoginRequest,
    options: RequestOptions = {}
  ): Promise<PostUsersLoginSuccessResponse> {
    return this.send<PostUsersLoginSuccessResponse>({
      method: "POST",
      path: "/v2/users/login",
      body,
      options,
      baseUrl: this.authBaseUrl,
    });
  }

  /** `POST /v2/users/2fa-login` — second factor authentication. */
  async postUsers2FALogin(
    body: Users2FALoginRequest,
    options: RequestOptions = {}
  ): Promise<PostUsersLoginSuccessResponse> {
    return this.send<PostUsersLoginSuccessResponse>({
      method: "POST",
      path: "/v2/users/2fa-login",
      body,
      options,
      baseUrl: this.authBaseUrl,
    });
  }

  private resolvePath(path: string, pathParams: Record<string, string | number>): string {
    return path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathParam(value);
    });
  }

  private async send<T>(request: SendRequest): Promise<T> {
    const { method, path } = request;
    const resolved = this.resolvePath(path, request.pathParams ?? {});
    const url = this.buildUrl(resolved, request.query, request.baseUrl);
    const bodyText = request.body === undefined ? undefined : JSON.stringify(request.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const signal = request.options?.signal;
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (request.authenticated === true && this.token !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.token}`));
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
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
        signal?.removeEventListener("abort", forwardAbort);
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
