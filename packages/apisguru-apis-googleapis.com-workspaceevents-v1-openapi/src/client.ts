/**
 * Zero-dependency TypeScript SDK for the Google Workspace Events API
 * (`apisguru-apis-googleapis.com-workspaceevents-v1-openapi`).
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
  { method: "GET", path: "/v1/subscriptions", operationId: "workspaceevents.subscriptions.list" },
  { method: "POST", path: "/v1/subscriptions", operationId: "workspaceevents.subscriptions.create" },
  { method: "DELETE", path: "/v1/{name}", operationId: "workspaceevents.subscriptions.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "workspaceevents.subscriptions.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "workspaceevents.subscriptions.patch" },
  { method: "POST", path: "/v1/{name}:reactivate", operationId: "workspaceevents.subscriptions.reactivate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by templated endpoints. */
export type PathParams = Record<string, string>;

/** Options about what data to include in an event payload. */
export interface PayloadOptions {
  fieldMask?: string;
  includeResource?: boolean;
}

/** The endpoint where a subscription delivers events. */
export interface NotificationEndpoint {
  pubsubTopic?: string;
}

/** A subscription to receive events about a Google Workspace resource. */
export interface Subscription {
  authority?: string;
  createTime?: string;
  etag?: string;
  eventTypes?: string[];
  expireTime?: string;
  name?: string;
  notificationEndpoint?: NotificationEndpoint;
  payloadOptions?: PayloadOptions;
  reconciling?: boolean;
  state?: "STATE_UNSPECIFIED" | "ACTIVE" | "SUSPENDED" | "DELETED";
  suspensionReason?: string;
  targetResource?: string;
  ttl?: string;
  uid?: string;
  updateTime?: string;
}

/** A google.rpc.Status error detail. */
export interface Status {
  code?: number;
  details?: Record<string, unknown>[];
  message?: string;
}

/** A long-running operation returned by mutating subscription calls. */
export interface Operation {
  done?: boolean;
  error?: Status;
  metadata?: Record<string, unknown>;
  name?: string;
  response?: Record<string, unknown>;
}

/** Response of `GET /v1/subscriptions`. */
export interface ListSubscriptionsResponse {
  nextPageToken?: string;
  subscriptions?: Subscription[];
}

/** Body of `POST /v1/{name}:reactivate`. */
export interface ReactivateSubscriptionRequest {
  [key: string]: never;
}

/** Parameters accepted by {@link OrchidClient.listSubscriptions}. */
export interface ListSubscriptionsParams {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters accepted by {@link OrchidClient.createSubscription}. */
export interface CreateSubscriptionParams {
  validateOnly?: boolean;
  body?: Subscription;
}

/** Parameters accepted by {@link OrchidClient.getSubscription}. */
export interface GetSubscriptionParams {
  name: string;
}

/** Parameters accepted by {@link OrchidClient.deleteSubscription}. */
export interface DeleteSubscriptionParams {
  name: string;
  allowMissing?: boolean;
  etag?: string;
  validateOnly?: boolean;
}

/** Parameters accepted by {@link OrchidClient.patchSubscription}. */
export interface PatchSubscriptionParams {
  name: string;
  updateMask?: string;
  validateOnly?: boolean;
  body?: Subscription;
}

/** Parameters accepted by {@link OrchidClient.reactivateSubscription}. */
export interface ReactivateSubscriptionParams {
  name: string;
  body?: ReactivateSubscriptionRequest;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as the `Authorization` header. */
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

const DEFAULT_BASE_URL = "https://workspaceevents.googleapis.com";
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

/**
 * Expand `{name}` style placeholders, encoding each path segment but keeping
 * the `/` separators of Google resource names (`subscriptions/{subscription}`).
 */
export function expandPath(template: string, params: PathParams): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return value
      .split("/")
      .map((segment) => encodeURIComponent(segment))
      .join("/");
  });
}

/**
 * Typed client for the Google Workspace Events API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const page = await client.listSubscriptions({ filter: 'event_types:"google.workspace.chat.message.v1.created"' });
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

  /** `GET /v1/subscriptions` — list Google Workspace subscriptions. */
  listSubscriptions(
    params: ListSubscriptionsParams = {},
    options: RequestOptions = {}
  ): Promise<ListSubscriptionsResponse> {
    return this.request<ListSubscriptionsResponse>(
      "GET",
      "/v1/subscriptions",
      { filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `POST /v1/subscriptions` — create a Google Workspace subscription. */
  createSubscription(
    params: CreateSubscriptionParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1/subscriptions",
      { validateOnly: params.validateOnly },
      params.body,
      options
    );
  }

  /** `GET /v1/{name}` — get details about a subscription. */
  getSubscription(params: GetSubscriptionParams, options: RequestOptions = {}): Promise<Subscription> {
    return this.request<Subscription>(
      "GET",
      expandPath("/v1/{name}", { name: params.name }),
      {},
      undefined,
      options
    );
  }

  /** `DELETE /v1/{name}` — delete a subscription. */
  deleteSubscription(params: DeleteSubscriptionParams, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>(
      "DELETE",
      expandPath("/v1/{name}", { name: params.name }),
      { allowMissing: params.allowMissing, etag: params.etag, validateOnly: params.validateOnly },
      undefined,
      options
    );
  }

  /** `PATCH /v1/{name}` — update or renew a subscription. */
  patchSubscription(params: PatchSubscriptionParams, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>(
      "PATCH",
      expandPath("/v1/{name}", { name: params.name }),
      { updateMask: params.updateMask, validateOnly: params.validateOnly },
      params.body,
      options
    );
  }

  /** `POST /v1/{name}:reactivate` — reactivate a suspended subscription. */
  reactivateSubscription(
    params: ReactivateSubscriptionParams,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      expandPath("/v1/{name}:reactivate", { name: params.name }),
      {},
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const payload = body === undefined ? undefined : JSON.stringify(body);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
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
