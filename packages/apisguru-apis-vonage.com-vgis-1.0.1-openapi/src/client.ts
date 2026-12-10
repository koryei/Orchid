/**
 * Zero-dependency TypeScript SDK for the Vonage Integration Suite API
 * (`apisguru-apis-vonage.com-vgis-1.0.1-openapi`).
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
  { method: "GET", path: "/self", operationId: "getUser" },
  { method: "GET", path: "/self/account", operationId: "getAccount" },
  { method: "GET", path: "/self/calls", operationId: "listCalls" },
  { method: "POST", path: "/self/calls", operationId: "createCall" },
  { method: "GET", path: "/self/calls/count", operationId: "getCallsCount" },
  { method: "DELETE", path: "/self/calls/{id}", operationId: "destroyCall" },
  { method: "GET", path: "/self/calls/{id}", operationId: "getRoles" },
  { method: "PUT", path: "/self/calls/{id}/answer", operationId: "callAnswer" },
  { method: "DELETE", path: "/self/calls/{id}/hold", operationId: "callUnold" },
  { method: "PUT", path: "/self/calls/{id}/hold", operationId: "callHold" },
  { method: "POST", path: "/self/calls/{id}/transfer", operationId: "callTransfer" },
  { method: "PUT", path: "/self/calls/{id}/vmtransfer", operationId: "callVMTransfer" },
  { method: "GET", path: "/self/events", operationId: "listEvents" },
  { method: "GET", path: "/self/events/count", operationId: "getEventsCount" },
  { method: "GET", path: "/self/events/{id}", operationId: "getEvent" },
  { method: "GET", path: "/self/webhooks", operationId: "listWebhooks" },
  { method: "POST", path: "/self/webhooks", operationId: "createWebhook" },
  { method: "DELETE", path: "/self/webhooks/{id}", operationId: "destroyWebhook" },
  { method: "GET", path: "/self/webhooks/{id}", operationId: "viewWebhook" },
  { method: "PUT", path: "/self/webhooks/{id}/renew", operationId: "renewWebhook" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Account/user lifecycle status. */
export type AccountStatus = "PENDING" | "ACTIVE" | "DELETED" | "ARCHIVED";

/** Direction of a call or event. */
export type CallDirection = "INBOUND" | "OUTBOUND";

/** Lifecycle state of a call or event. */
export type CallState =
  | "INITIALIZING"
  | "RINGING"
  | "ACTIVE"
  | "HELD"
  | "REMOTE_HELD"
  | "DETACHED"
  | "REJECTED"
  | "CANCELLED"
  | "ANSWERED"
  | "MISSED";

/** Sort order for list endpoints. */
export type SortOrder = "ASC" | "DESC";

/** Record type discriminator. */
export type RecordType = "CALL";

/** Subscribed webhook event. */
export type WebhookEvent = "CALL";

/**
 * A filter value: one criterion or several comma separated criteria,
 * e.g. `"ACTIVE"` or `"ACTIVE,RINGING"`.
 */
export type FilterValue = string;

/** Health of a unified communications identifier. */
export interface UciHealth {
  message?: string;
  status?: string;
}

/** Unified communications identifier attached to an account or user. */
export interface Uci {
  id?: number;
  type?: string;
  ucpAccountId?: string;
  ucpLabel?: string;
  health?: UciHealth;
}

/** Role granted to a user. */
export interface UserRole {
  code?: string;
  name?: string;
}

/** `User` schema returned by `GET /self`. */
export interface User {
  id?: number;
  accountId?: number;
  acountLabel?: string;
  contactNumber?: string;
  emailAddress?: string;
  firstName?: string;
  lastName?: string;
  status?: AccountStatus;
  roles?: readonly UserRole[];
  ucis?: readonly Uci[];
}

/** `Account` schema returned by `GET /self/account`. */
export interface Account {
  id?: number;
  name?: string;
  org?: string;
  status?: AccountStatus;
  ucis?: readonly Uci[];
}

/** `Call` schema. */
export interface Call {
  id?: number;
  accountId?: number;
  userId?: number;
  uciId?: number;
  type?: RecordType;
  direction?: CallDirection;
  state?: CallState;
  duration?: number;
  phoneNumber?: string;
  callerId?: string;
  externalId?: string;
  startTime?: string;
  answerTime?: string;
  endTime?: string;
}

/** `Event` schema. */
export interface Event {
  id?: number;
  accountId?: number;
  userId?: number;
  uciId?: number;
  type?: RecordType;
  direction?: CallDirection;
  state?: CallState;
  duration?: number;
  phoneNumber?: string;
  callerId?: string;
  externalId?: string;
  smsData?: string;
  startTime?: string;
  answerTime?: string;
  endTime?: string;
}

/** `EventsCount` schema. */
export interface EventsCount {
  count?: number;
}

/** `Webhook` delivery statistics. */
export interface WebhookStatistics {
  failed?: boolean;
  totalAttempts?: number;
  totalFailures?: number;
  totalSuccesses?: number;
}

/** `Webhook` schema. */
export interface Webhook {
  id?: string;
  accountId?: string;
  userId?: string;
  url?: string;
  events?: readonly WebhookEvent[];
  metadataPolicy?: "NONE" | "HEADER" | "BODY";
  signingAlgo?: "HMAC_SHA256" | "NONE";
  signingKey?: string;
  status?: "ACTIVE" | "PAUSED";
  createdAt?: string;
  expireAt?: string;
  purgeAt?: string;
  renewedAt?: string;
  statistics?: WebhookStatistics;
}

/** Request body of `POST /self/calls`. */
export interface CallCreate {
  phoneNumber: string;
}

/** Request body of `POST /self/calls/{id}/transfer`. */
export interface CallTransfer {
  phoneNumber: string;
}

/** Request body of `POST /self/webhooks`. */
export interface WebhookCreate {
  events?: readonly WebhookEvent[];
  metadataPolicy?: "NONE" | "HEADER" | "BODY";
  signingAlgo?: "HMAC_SHA256";
  signingKey?: string;
  url?: string;
}

/** One field level error inside an {@link ErrorResponse}. */
export interface ErrorDetail {
  field?: string;
  message?: string;
}

/** `ErrorResponse` schema returned for 400/422 bodies. */
export interface ErrorResponse {
  errorCode?: string;
  errorMessage?: string;
  errors?: readonly ErrorDetail[];
}

/** Time-window filter shared by the call and event list endpoints. */
export interface TimeRangeParams {
  fromDate?: number;
  toDate?: number;
}

/** Query parameters of `GET /self/calls`. */
export interface ListCallsParams extends TimeRangeParams {
  /** `INBOUND`, `OUTBOUND` or a comma separated combination. */
  direction?: FilterValue;
  /** Call states, comma separated for multiple criteria. */
  states?: FilterValue;
  offset?: number;
  size?: number;
  order?: SortOrder;
  sort?: string;
}

/** Query parameters of `GET /self/calls/count`. */
export interface CallsCountParams extends TimeRangeParams {
  direction?: FilterValue;
  states?: FilterValue;
}

/** Query parameters of `GET /self/events`. */
export interface ListEventsParams extends TimeRangeParams {
  types?: RecordType;
  direction?: FilterValue;
  states?: FilterValue;
  offset?: number;
  size?: number;
  order?: SortOrder;
  sort?: string;
}

/** Query parameters of `GET /self/events/count`. */
export interface EventsCountParams extends TimeRangeParams {
  direction?: FilterValue;
  states?: FilterValue;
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

const DEFAULT_BASE_URL = "https://api.vonage.com/t/vbc.prod/vis/v1";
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

/** Encode a path parameter, rejecting traversal and separator characters. */
function segment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (value.includes("/") || value.includes("\\") || value.includes("..")) {
    throw new Error("Invalid path parameter");
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the Vonage Integration Suite API.
 *
 * @example
 * const client = new OrchidClient();
 * const me = await client.getUser();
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

  /** `GET /self` — information about the authenticated user. */
  async getUser(options: RequestOptions = {}): Promise<User> {
    return this.request<User>("GET", "/self", {}, undefined, options);
  }

  /** `GET /self/account` — information about the account of the user. */
  async getAccount(options: RequestOptions = {}): Promise<Account> {
    return this.request<Account>("GET", "/self/account", {}, undefined, options);
  }

  /** `GET /self/calls` — list currently active calls. */
  async listCalls(params: ListCallsParams = {}, options: RequestOptions = {}): Promise<Call[]> {
    return this.request<Call[]>("GET", "/self/calls", { ...params }, undefined, options);
  }

  /** `POST /self/calls` — place a call. */
  async createCall(body: CallCreate, options: RequestOptions = {}): Promise<Call[]> {
    return this.request<Call[]>("POST", "/self/calls", {}, body, options);
  }

  /** `GET /self/calls/count` — count calls matching the filter. */
  async getCallsCount(params: CallsCountParams = {}, options: RequestOptions = {}): Promise<EventsCount> {
    return this.request<EventsCount>("GET", "/self/calls/count", { ...params }, undefined, options);
  }

  /** `DELETE /self/calls/{id}` — end a call. */
  async destroyCall(id: string, options: RequestOptions = {}): Promise<Call[]> {
    return this.request<Call[]>("DELETE", `/self/calls/${segment(id)}`, {}, undefined, options);
  }

  /** `GET /self/calls/{id}` — details of a single call. */
  async getCall(id: string, options: RequestOptions = {}): Promise<Call[]> {
    return this.request<Call[]>("GET", `/self/calls/${segment(id)}`, {}, undefined, options);
  }

  /** `PUT /self/calls/{id}/answer` — answer a call on supported devices. */
  async callAnswer(id: string, options: RequestOptions = {}): Promise<Call> {
    return this.request<Call>("PUT", `/self/calls/${segment(id)}/answer`, {}, undefined, options);
  }

  /** `DELETE /self/calls/{id}/hold` — take a call off hold. */
  async callUnhold(id: string, options: RequestOptions = {}): Promise<Call> {
    return this.request<Call>("DELETE", `/self/calls/${segment(id)}/hold`, {}, undefined, options);
  }

  /** `PUT /self/calls/{id}/hold` — put a call on hold. */
  async callHold(id: string, options: RequestOptions = {}): Promise<Call> {
    return this.request<Call>("PUT", `/self/calls/${segment(id)}/hold`, {}, undefined, options);
  }

  /** `POST /self/calls/{id}/transfer` — transfer a call. */
  async callTransfer(id: string, body: CallTransfer, options: RequestOptions = {}): Promise<Call> {
    return this.request<Call>("POST", `/self/calls/${segment(id)}/transfer`, {}, body, options);
  }

  /** `PUT /self/calls/{id}/vmtransfer` — send a call to voicemail. */
  async callVmTransfer(id: string, options: RequestOptions = {}): Promise<Call> {
    return this.request<Call>("PUT", `/self/calls/${segment(id)}/vmtransfer`, {}, undefined, options);
  }

  /** `GET /self/events` — list call events. */
  async listEvents(params: ListEventsParams = {}, options: RequestOptions = {}): Promise<Event[]> {
    return this.request<Event[]>("GET", "/self/events", { ...params }, undefined, options);
  }

  /** `GET /self/events/count` — count events matching the filter. */
  async getEventsCount(params: EventsCountParams = {}, options: RequestOptions = {}): Promise<EventsCount> {
    return this.request<EventsCount>("GET", "/self/events/count", { ...params }, undefined, options);
  }

  /** `GET /self/events/{id}` — details of a single event. */
  async getEvent(id: string, options: RequestOptions = {}): Promise<Event[]> {
    return this.request<Event[]>("GET", `/self/events/${segment(id)}`, {}, undefined, options);
  }

  /** `GET /self/webhooks` — list webhook subscriptions. */
  async listWebhooks(options: RequestOptions = {}): Promise<Webhook[]> {
    return this.request<Webhook[]>("GET", "/self/webhooks", {}, undefined, options);
  }

  /** `POST /self/webhooks` — create a webhook subscription. */
  async createWebhook(body: WebhookCreate, options: RequestOptions = {}): Promise<Webhook> {
    return this.request<Webhook>("POST", "/self/webhooks", {}, body, options);
  }

  /** `DELETE /self/webhooks/{id}` — remove a webhook subscription. */
  async destroyWebhook(id: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", `/self/webhooks/${segment(id)}`, {}, undefined, options);
  }

  /** `GET /self/webhooks/{id}` — details of a webhook subscription. */
  async viewWebhook(id: string, options: RequestOptions = {}): Promise<Webhook> {
    return this.request<Webhook>("GET", `/self/webhooks/${segment(id)}`, {}, undefined, options);
  }

  /** `PUT /self/webhooks/{id}/renew` — renew a webhook subscription. */
  async renewWebhook(id: string, options: RequestOptions = {}): Promise<Webhook> {
    return this.request<Webhook>("PUT", `/self/webhooks/${segment(id)}/renew`, {}, undefined, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);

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
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);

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
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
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
