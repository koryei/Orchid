/**
 * Zero-dependency TypeScript SDK for the Azure Customer Lockbox Resource
 * Provider (`apisguru-apis-azure.com-customerlockbox-2018-02-28-preview-swagger`).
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
    path: "/providers/Microsoft.CustomerLockbox/operations",
    operationId: "Operations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.CustomerLockbox/requests",
    operationId: "Requests_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.CustomerLockbox/requests/{requestId}",
    operationId: "Requests_Get",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.CustomerLockbox/requests/{requestId}/UpdateApproval",
    operationId: "Requests_UpdateStatus",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The status of a Lockbox request. */
export type LockboxRequestStatus =
  | "Initializing"
  | "Pending"
  | "Approving"
  | "Denying"
  | "Approved"
  | "Denied"
  | "Expired"
  | "Revoking"
  | "Revoked"
  | "Error"
  | "Unknown"
  | "Completed"
  | "Completing";

/** Approval decision applied to a Lockbox request. */
export type Decision = "Approve" | "Deny";

/** Request content object, in the use of Approve or Deny a Lockbox request. */
export interface Approval {
  readonly decision?: Decision;
  readonly reason?: string;
}

/** Display metadata of one Customer Lockbox operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Operation result model for the ARM resource provider. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly isDataAction?: string;
  readonly name?: string;
  readonly origin?: string;
  readonly properties?: string;
}

/** Result of the request to list Customer Lockbox operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** Properties associated with a Lockbox request. */
export interface LockboxRequestResponseProperties {
  readonly createdDateTime?: string;
  readonly duration?: number;
  readonly expirationDateTime?: string;
  readonly justification?: string;
  readonly requestId?: string;
  readonly requestedResourceIds?: readonly string[];
  readonly resourceType?: string;
  readonly status?: LockboxRequestStatus;
  readonly subscriptionId?: string;
  readonly supportCaseUrl?: string;
  readonly supportRequest?: string;
}

/** A Lockbox request response object. */
export interface LockboxRequestResponse {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: LockboxRequestResponseProperties;
  readonly type?: string;
}

/** Object containing a list of Lockbox requests. */
export interface RequestListResult {
  readonly nextLink?: string;
  readonly value?: readonly LockboxRequestResponse[];
}

/** Additional information about a Lockbox service error. */
export interface ErrorAdditionalInfo {
  readonly info?: { readonly currentStatus?: LockboxRequestStatus };
  readonly type?: string;
}

/** An error response body from the Lockbox service. */
export interface ErrorBody {
  readonly additionalInfo?: readonly ErrorAdditionalInfo[];
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** An error response from the Lockbox service. */
export interface ErrorResponse {
  readonly error?: ErrorBody;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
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

/** Options accepted by `Operations_List`. */
export interface OperationsListParams {
  apiVersion?: string;
}

/** Options accepted by `Requests_List`. */
export interface RequestsListParams {
  subscriptionId: string;
  filter?: string;
}

/** Options accepted by `Requests_Get`. */
export interface RequestsGetParams {
  subscriptionId: string;
  requestId: string;
  apiVersion?: string;
}

/** Options accepted by `Requests_UpdateStatus`. */
export interface RequestsUpdateStatusParams {
  subscriptionId: string;
  requestId: string;
  body: Approval;
  apiVersion?: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-02-28-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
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
 * Typed client for the Azure Customer Lockbox Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const requests = await client.requestsList({ subscriptionId: sub });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.CustomerLockbox/operations` — list all available REST API operations. */
  async operationsList(
    params: OperationsListParams = {},
    options: RequestOptions = {}
  ): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.CustomerLockbox/operations",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.CustomerLockbox/requests`
   * — list every Lockbox request in the subscription, optionally filtered
   * (only request status filtering is supported, e.g.
   * `properties/status eq 'Pending'`).
   */
  async requestsList(
    params: RequestsListParams,
    options: RequestOptions = {}
  ): Promise<RequestListResult> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      "/providers/Microsoft.CustomerLockbox/requests";
    return this.request<RequestListResult>(
      "GET",
      path,
      { "$filter": params.filter },
      undefined,
      options
    );
  }

  /** `GET .../requests/{requestId}` — get a single Customer Lockbox request. */
  async requestsGet(
    params: RequestsGetParams,
    options: RequestOptions = {}
  ): Promise<LockboxRequestResponse> {
    return this.request<LockboxRequestResponse>(
      "GET",
      this.requestPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `POST .../requests/{requestId}/UpdateApproval` — approve or deny a
   * Customer Lockbox request.
   */
  async requestsUpdateStatus(
    params: RequestsUpdateStatusParams,
    options: RequestOptions = {}
  ): Promise<Approval> {
    return this.request<Approval>(
      "POST",
      `${this.requestPath(params)}/UpdateApproval`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  private requestPath(params: { subscriptionId: string; requestId: string }): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/providers/Microsoft.CustomerLockbox/requests/${encodeSegment(params.requestId, "requestId")}`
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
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
