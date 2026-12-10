/**
 * Zero-dependency TypeScript SDK for The SMS Works API
 * (`apisguru-apis-thesmsworks.co.uk-1.8.0-swagger`).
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
  { method: "POST", path: "/batch/any", operationId: "sendAnyBatch" },
  { method: "POST", path: "/batch/schedule", operationId: "scheduleBatch" },
  { method: "POST", path: "/batch/send", operationId: "sendBatch" },
  { method: "GET", path: "/batch/{batchid}", operationId: "getBatch" },
  { method: "DELETE", path: "/batches/schedule/{batchid}", operationId: "cancelScheduledBatch" },
  { method: "GET", path: "/credits/balance", operationId: "getCreditsBalance" },
  { method: "POST", path: "/message/flash", operationId: "sendFlashMessage" },
  { method: "POST", path: "/message/schedule", operationId: "scheduleMessage" },
  { method: "POST", path: "/message/send", operationId: "sendMessage" },
  { method: "POST", path: "/messages", operationId: "queryMessages" },
  { method: "POST", path: "/messages/failed", operationId: "queryFailedMessages" },
  { method: "POST", path: "/messages/inbox", operationId: "queryInboxMessages" },
  { method: "GET", path: "/messages/schedule", operationId: "listScheduledMessages" },
  { method: "DELETE", path: "/messages/schedule/{messageid}", operationId: "cancelScheduledMessage" },
  { method: "DELETE", path: "/messages/{messageid}", operationId: "deleteMessage" },
  { method: "GET", path: "/messages/{messageid}", operationId: "getMessage" },
  { method: "GET", path: "/utils/errors/{errorcode}", operationId: "getErrorSample" },
  { method: "GET", path: "/utils/test", operationId: "getCustomerId" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A key/value pair stored against a message. */
export interface MetaData {
  key?: string;
  value?: string;
}

/** SMS message payload accepted by the send/schedule/flash services. */
export interface Message {
  content: string;
  sender: string;
  destination: string;
  deliveryreporturl?: string;
  metadata?: MetaData[];
  responseemail?: string[];
  schedule?: string;
  tag?: string;
  ttl?: number;
  validity?: number;
}

/** SMS message batch payload accepted by the batch services. */
export interface BatchMessage {
  content: string;
  sender: string;
  destinations: string[];
  deliveryreporturl?: string;
  schedule?: string;
  tag?: string;
  ttl?: number;
  validity?: number;
}

/** Search parameters for querying the message database. */
export interface Query {
  credits?: number;
  destination?: string;
  from?: string;
  keyword?: string;
  limit?: number;
  metadata?: MetaData[];
  sender?: string;
  skip?: number;
  status?: string;
  to?: string;
  unread?: boolean;
}

/** A logged message returned by the message services. */
export interface MessageResponse {
  batchid?: string;
  content: string;
  created: string;
  customerid: string;
  deliveryreporturl?: string;
  destination: number;
  failurereason?: { code?: number; details?: string; permanent?: boolean };
  id?: string;
  identifier?: string;
  keyword?: string;
  messageid: string;
  modified: string;
  schedule: string;
  sender: string;
  status: string;
  tag: string;
}

/** Result of sending a single message. */
export interface SendMessageResponse {
  messageid: string;
  status: string;
  credits: number;
  creditsUsed: number;
}

/** Result of a batch submission. */
export interface BatchMessageResponse {
  batchid: string;
  status: string;
}

/** Result of scheduling a batch. */
export interface ScheduledBatchResponse {
  batchid: string;
  status: string;
}

/** Result of scheduling a single message. */
export interface ScheduledMessageResponse {
  messageid: string;
  status: string;
}

/** Content of a scheduled message. */
export interface ScheduledMessage {
  content?: string;
  destination?: string;
  destinations?: string[];
  schedule?: string;
  sender?: string;
}

/** Details of a message scheduled to be sent at a specified date and time. */
export interface ScheduledMessagesResponse {
  batch?: boolean;
  id?: string;
  message?: ScheduledMessage;
  status?: string;
}

/** Result of cancelling a scheduled message. */
export interface CancelledMessageResponse {
  messageid: string;
  status: string;
}

/** Result of deleting a message. */
export interface DeletedMessageResponse {
  messageid: string;
  status: string;
}

/** Remaining credit balance of the account. */
export interface CreditsResponse {
  credits: number;
}

/** Simple error payload. */
export interface ErrorModel {
  message: string;
}

/** Error payload with machine-readable fields. */
export interface ExtendedErrorModel extends ErrorModel {
  errorCode: number;
  status: string;
  permanent?: boolean;
}

/** Response of the customer-ID utility endpoint. */
export interface TestResponse {
  message: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** JWT sent in the `Authorization` header. */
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

const DEFAULT_BASE_URL = "https://api.thesmsworks.co.uk/v1";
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

function pathSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for The SMS Works API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.SMS_WORKS_TOKEN });
 * const balance = await client.getCreditsBalance();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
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

  /** `POST /batch/any` — send a collection of unique SMS messages. */
  sendAnyBatch(messages: Message[], options: RequestOptions = {}): Promise<BatchMessageResponse> {
    return this.request("POST", "/batch/any", {}, messages, options);
  }

  /** `POST /batch/schedule` — schedule a batch of SMS messages. */
  scheduleBatch(batch: BatchMessage, options: RequestOptions = {}): Promise<ScheduledBatchResponse> {
    return this.request("POST", "/batch/schedule", {}, batch, options);
  }

  /** `POST /batch/send` — send one SMS to multiple recipients. */
  sendBatch(batch: BatchMessage, options: RequestOptions = {}): Promise<BatchMessageResponse> {
    return this.request("POST", "/batch/send", {}, batch, options);
  }

  /** `GET /batch/{batchid}` — every message in a batch. */
  getBatch(batchid: string, options: RequestOptions = {}): Promise<MessageResponse[]> {
    return this.request("GET", `/batch/${pathSegment(batchid)}`, {}, undefined, options);
  }

  /** `DELETE /batches/schedule/{batchid}` — cancel a scheduled batch. */
  cancelScheduledBatch(
    batchid: string,
    options: RequestOptions = {}
  ): Promise<CancelledMessageResponse> {
    return this.request("DELETE", `/batches/schedule/${pathSegment(batchid)}`, {}, undefined, options);
  }

  /** `GET /credits/balance` — credits currently available on the account. */
  getCreditsBalance(options: RequestOptions = {}): Promise<CreditsResponse> {
    return this.request("GET", "/credits/balance", {}, undefined, options);
  }

  /** `POST /message/flash` — send an SMS flash message. */
  sendFlashMessage(message: Message, options: RequestOptions = {}): Promise<SendMessageResponse> {
    return this.request("POST", "/message/flash", {}, message, options);
  }

  /** `POST /message/schedule` — schedule an SMS message. */
  scheduleMessage(
    message: Message,
    options: RequestOptions = {}
  ): Promise<ScheduledMessageResponse[]> {
    return this.request("POST", "/message/schedule", {}, message, options);
  }

  /** `POST /message/send` — send an SMS message. */
  sendMessage(message: Message, options: RequestOptions = {}): Promise<SendMessageResponse> {
    return this.request("POST", "/message/send", {}, message, options);
  }

  /** `POST /messages` — retrieve messages matching a search. */
  queryMessages(query: Query, options: RequestOptions = {}): Promise<MessageResponse[]> {
    return this.request("POST", "/messages", {}, query, options);
  }

  /** `POST /messages/failed` — failed messages matching a search. */
  queryFailedMessages(query: Query, options: RequestOptions = {}): Promise<MessageResponse[]> {
    return this.request("POST", "/messages/failed", {}, query, options);
  }

  /** `POST /messages/inbox` — unread incoming messages matching a search. */
  queryInboxMessages(query: Query, options: RequestOptions = {}): Promise<MessageResponse[]> {
    return this.request("POST", "/messages/inbox", {}, query, options);
  }

  /** `GET /messages/schedule` — messages scheduled from the account. */
  listScheduledMessages(options: RequestOptions = {}): Promise<ScheduledMessagesResponse> {
    return this.request("GET", "/messages/schedule", {}, undefined, options);
  }

  /** `DELETE /messages/schedule/{messageid}` — cancel a scheduled message. */
  cancelScheduledMessage(
    messageid: string,
    options: RequestOptions = {}
  ): Promise<CancelledMessageResponse> {
    return this.request(
      "DELETE",
      `/messages/schedule/${pathSegment(messageid)}`,
      {},
      undefined,
      options
    );
  }

  /** `DELETE /messages/{messageid}` — delete a message. */
  deleteMessage(messageid: string, options: RequestOptions = {}): Promise<DeletedMessageResponse> {
    return this.request("DELETE", `/messages/${pathSegment(messageid)}`, {}, undefined, options);
  }

  /** `GET /messages/{messageid}` — retrieve a logged message. */
  getMessage(messageid: string, options: RequestOptions = {}): Promise<MessageResponse> {
    return this.request("GET", `/messages/${pathSegment(messageid)}`, {}, undefined, options);
  }

  /** `GET /utils/errors/{errorcode}` — sample error object for an error code. */
  getErrorSample(errorcode: string, options: RequestOptions = {}): Promise<ExtendedErrorModel> {
    return this.request("GET", `/utils/errors/${pathSegment(errorcode)}`, {}, undefined, options);
  }

  /** `GET /utils/test` — returns the customer ID to the caller. */
  getCustomerId(options: RequestOptions = {}): Promise<TestResponse> {
    return this.request("GET", "/utils/test", {}, undefined, options);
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
        if (this.token !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(this.token));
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
