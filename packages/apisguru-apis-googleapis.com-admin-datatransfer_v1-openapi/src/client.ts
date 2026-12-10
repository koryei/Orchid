/**
 * Zero-dependency TypeScript SDK for the Google Workspace Admin SDK
 * Data Transfer API (`apisguru-apis-googleapis.com-admin-datatransfer_v1-openapi`).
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
  { method: "GET", path: "/admin/datatransfer/v1/applications", operationId: "datatransfer.applications.list" },
  {
    method: "GET",
    path: "/admin/datatransfer/v1/applications/{applicationId}",
    operationId: "datatransfer.applications.get",
  },
  { method: "GET", path: "/admin/datatransfer/v1/transfers", operationId: "datatransfer.transfers.list" },
  { method: "POST", path: "/admin/datatransfer/v1/transfers", operationId: "datatransfer.transfers.insert" },
  {
    method: "GET",
    path: "/admin/datatransfer/v1/transfers/{dataTransferId}",
    operationId: "datatransfer.transfers.get",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Template for application transfer parameters. */
export interface ApplicationTransferParam {
  key?: string;
  value?: string[];
}

/** An application installed on the domain that supports data transfer. */
export interface Application {
  etag?: string;
  id?: string;
  kind?: string;
  name?: string;
  transferParams?: ApplicationTransferParam[];
}

/** Per-application slice of a data transfer request. */
export interface ApplicationDataTransfer {
  applicationId?: string;
  applicationTransferParams?: ApplicationTransferParam[];
  applicationTransferStatus?: string;
}

/** Collection of applications supporting data transfer. */
export interface ApplicationsListResponse {
  applications?: Application[];
  etag?: string;
  kind?: string;
  nextPageToken?: string;
}

/** A transfer of the ownership of user data between users. */
export interface DataTransfer {
  applicationDataTransfers?: ApplicationDataTransfer[];
  etag?: string;
  id?: string;
  kind?: string;
  newOwnerUserId?: string;
  oldOwnerUserId?: string;
  overallTransferStatusCode?: string;
  requestTime?: string;
}

/** Collection of data transfer requests. */
export interface DataTransfersListResponse {
  dataTransfers?: DataTransfer[];
  etag?: string;
  kind?: string;
  nextPageToken?: string;
}

/** Google-standard query parameters accepted by every operation. */
export interface CommonParams {
  accessToken?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
  xgafv?: "1" | "2";
}

/** Parameters accepted by {@link OrchidClient.applicationsList}. */
export interface ApplicationsListParams extends CommonParams {
  customerId?: string;
  maxResults?: number;
  pageToken?: string;
}

/** Parameters accepted by {@link OrchidClient.applicationsGet}. */
export interface ApplicationsGetParams extends CommonParams {
  applicationId: string;
}

/** Parameters accepted by {@link OrchidClient.transfersList}. */
export interface TransfersListParams extends CommonParams {
  customerId?: string;
  maxResults?: number;
  newOwnerUserId?: string;
  oldOwnerUserId?: string;
  pageToken?: string;
  status?: string;
}

/** Parameters accepted by {@link OrchidClient.transfersInsert}. */
export interface TransfersInsertParams extends CommonParams {
  body: DataTransfer;
}

/** Parameters accepted by {@link OrchidClient.transfersGet}. */
export interface TransfersGetParams extends CommonParams {
  dataTransferId: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional OAuth 2.0 bearer token. */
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

const DEFAULT_BASE_URL = "https://admin.googleapis.com";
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

function pathSegment(name: string, value: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  if (trimmed.includes("/") || trimmed.includes("\\")) {
    throw new Error(`Invalid path parameter ${name}: separators are not allowed`);
  }
  return encodeURIComponent(trimmed);
}

function commonQuery(params: CommonParams): Record<string, QueryValue> {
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
 * Typed client for the Google Workspace Admin SDK Data Transfer API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const apps = await client.applicationsList({ customerId: "C0123456" });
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

  /** `GET /admin/datatransfer/v1/applications` — lists transferable applications. */
  async applicationsList(
    params: ApplicationsListParams = {},
    options: RequestOptions = {}
  ): Promise<ApplicationsListResponse> {
    return this.request<ApplicationsListResponse>(
      "GET",
      "/admin/datatransfer/v1/applications",
      {
        ...commonQuery(this.withDefaults(params)),
        customerId: params.customerId,
        maxResults: params.maxResults,
        pageToken: params.pageToken,
      },
      undefined,
      options
    );
  }

  /** `GET /admin/datatransfer/v1/applications/{applicationId}` — retrieves one application. */
  async applicationsGet(
    params: ApplicationsGetParams,
    options: RequestOptions = {}
  ): Promise<Application> {
    const id = pathSegment("applicationId", params.applicationId);
    return this.request<Application>(
      "GET",
      `/admin/datatransfer/v1/applications/${id}`,
      commonQuery(this.withDefaults(params)),
      undefined,
      options
    );
  }

  /** `GET /admin/datatransfer/v1/transfers` — lists transfers for a customer. */
  async transfersList(
    params: TransfersListParams = {},
    options: RequestOptions = {}
  ): Promise<DataTransfersListResponse> {
    return this.request<DataTransfersListResponse>(
      "GET",
      "/admin/datatransfer/v1/transfers",
      {
        ...commonQuery(this.withDefaults(params)),
        customerId: params.customerId,
        maxResults: params.maxResults,
        newOwnerUserId: params.newOwnerUserId,
        oldOwnerUserId: params.oldOwnerUserId,
        pageToken: params.pageToken,
        status: params.status,
      },
      undefined,
      options
    );
  }

  /** `POST /admin/datatransfer/v1/transfers` — inserts a data transfer request. */
  async transfersInsert(
    params: TransfersInsertParams,
    options: RequestOptions = {}
  ): Promise<DataTransfer> {
    return this.request<DataTransfer>(
      "POST",
      "/admin/datatransfer/v1/transfers",
      commonQuery(this.withDefaults(params)),
      params.body,
      options
    );
  }

  /** `GET /admin/datatransfer/v1/transfers/{dataTransferId}` — retrieves one transfer. */
  async transfersGet(
    params: TransfersGetParams,
    options: RequestOptions = {}
  ): Promise<DataTransfer> {
    const id = pathSegment("dataTransferId", params.dataTransferId);
    return this.request<DataTransfer>(
      "GET",
      `/admin/datatransfer/v1/transfers/${id}`,
      commonQuery(this.withDefaults(params)),
      undefined,
      options
    );
  }

  private withDefaults(params: CommonParams): CommonParams {
    return {
      ...params,
      key: params.key ?? this.apiKey,
      accessToken: params.accessToken ?? this.accessToken,
    };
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
