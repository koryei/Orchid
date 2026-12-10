/**
 * Zero-dependency TypeScript SDK for the WinSMS REST API
 * (`apisguru-apis-winsms.co.za-1.0.0-swagger`).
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
  { method: "GET", path: "/credits/balance", operationId: "getCreditBalance" },
  { method: "POST", path: "/credits/transfer", operationId: "transferCredits" },
  { method: "GET", path: "/shortcode/incoming", operationId: "getShortCodeMessages" },
  { method: "GET", path: "/sms/incoming", operationId: "getIncomingMessages" },
  { method: "GET", path: "/sms/incoming/optout", operationId: "getOptoutMessages" },
  { method: "POST", path: "/sms/outgoing/send", operationId: "smsSend" },
  { method: "POST", path: "/sms/outgoing/sendmulti", operationId: "smsSendBatch" },
  { method: "POST", path: "/sms/outgoing/status", operationId: "smsStatus" },
  { method: "GET", path: "/sms/scheduled", operationId: "getScheduledMessages" },
  { method: "POST", path: "/sms/scheduled/delete", operationId: "deleteScheduledMessages" },
  { method: "GET", path: "/subaccounts", operationId: "getSubAccounts" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a JSON request body (an object or an array). */
export type JsonBody = object;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** WinSMS API key sent in the `AUTHORIZATION` header. */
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

/** Pagination parameters shared by the list endpoints. */
export interface PageParams {
  /** Items to skip before returning results (default 0). */
  offset?: number;
  /** Items to return (1-1000, default 100). */
  limit?: number;
}

/** Envelope properties present on every WinSMS response body. */
export interface Envelope {
  readonly statusCode?: number;
  readonly timeStamp?: string;
  readonly version?: string;
}

/** Credit balance response. */
export interface CreditBalanceResponse extends Envelope {
  readonly creditBalance?: number;
}

/** Credit transfer request payload. */
export interface CreditTransferDetails {
  sendingAccountNumber: number;
  receivingAccountNumber: number;
  transferQuantity: number;
}

/** Credit transfer response. */
export interface CreditTransferResponse extends Envelope {
  readonly transferSuccessful?: boolean;
}

/** One incoming short/long code message. */
export interface ShortcodeMessage {
  readonly incomingApiMessageId?: number;
  readonly messageText?: string;
  readonly mobileNumber?: string;
  readonly receiveTime?: string;
}

/** Incoming short/long code message list response. */
export interface ShortcodeMessageResponse extends Envelope {
  readonly shortcodeMessages?: readonly ShortcodeMessage[];
  readonly resultsOffset?: number;
  readonly resultsLimit?: number;
  readonly resultsTotalAvailable?: number;
}

/** One incoming SMS message. */
export interface IncomingMessage {
  readonly incomingApiMessageId?: number;
  readonly outgoingApiMessageId?: number;
  readonly messageText?: string;
  readonly mobileNumber?: string;
  readonly receiveTime?: string;
}

/** Incoming SMS message list response. */
export interface IncomingMessageResponse extends Envelope {
  readonly incomingMessages?: readonly IncomingMessage[];
  readonly resultsOffset?: number;
  readonly resultsLimit?: number;
  readonly resultsTotalAvailable?: number;
}

/** One incoming opt-out message. */
export interface IncomingOptoutMessage {
  readonly incomingApiMessageId?: number | null;
  readonly messageText?: string;
  readonly mobileNumber?: string;
  readonly receiveTime?: string;
}

/** Opt-out message list response. */
export interface OptoutMessageResponse extends Envelope {
  readonly incomingOptoutMessages?: readonly IncomingOptoutMessage[];
}

/** A message recipient in a send request. */
export interface MessageRecipientDetails {
  mobileNumber: string;
  clientMessageId?: string;
}

/** One message to send via the single-message endpoint. */
export interface NewMessageDetails {
  message: string;
  recipients: MessageRecipientDetails[];
  maxSegments?: number;
  scheduledTime?: string;
}

/** One message to send via the multi-message endpoint. */
export interface MessageDetails {
  message: string;
  recipients: MessageRecipientDetails[];
  maxSegments?: number;
  scheduledTime?: string;
}

/** Payload of the multi-message endpoint. */
export interface MultiMessageDetails {
  messages: MessageDetails[];
}

/** Per-recipient send result. */
export interface MessageRecipientResponse {
  readonly acceptError?: string;
  readonly accepted?: boolean;
  readonly apiMessageId?: number | null;
  readonly clientMessageId?: string | null;
  readonly creditCost?: number | null;
  readonly mobileNumber?: string;
  readonly newCreditBalance?: number;
  readonly scheduledTime?: string | null;
}

/** Send response for the single-message endpoint. */
export interface NewMessageResponse extends Envelope {
  readonly recipients?: readonly MessageRecipientResponse[];
}

/** One sent message inside the multi-message response. */
export interface MessageDetailsResponse {
  readonly message?: string;
  readonly recipients?: readonly MessageRecipientResponse[];
}

/** Send response for the multi-message endpoint. */
export interface MultiMessageResponse extends Envelope {
  readonly messages?: readonly MessageDetailsResponse[];
}

/** Per-message delivery status. */
export interface MessageStatus {
  readonly apiMessageId?: number;
  readonly creditCost?: number;
  readonly mobileNumber?: string;
  readonly statusDelivered?: boolean;
  readonly statusErrorCode?: string | number;
  readonly statusTime?: string;
}

/** Delivery status response. */
export interface MessageStatusResponse extends Envelope {
  readonly messageStatuses?: readonly MessageStatus[];
}

/** One scheduled message. */
export interface ScheduledMessage {
  readonly apiMessageId?: number;
  readonly creditCost?: number;
  readonly mobileNumber?: string;
  readonly scheduledSendTime?: string;
  readonly submitTime?: string;
}

/** Scheduled message list response. */
export interface ScheduledMessageResponse extends Envelope {
  readonly scheduledMessages?: readonly ScheduledMessage[];
  readonly resultsOffset?: number;
  readonly resultsLimit?: number;
  readonly resultsTotalAvailable?: number;
}

/** Per-message deletion status. */
export interface DeletedMessageStatus {
  readonly apiMessageId?: number;
  readonly creditCost?: number;
  readonly deleteError?: string;
  readonly deleted?: boolean;
  readonly mobileNumber?: string;
}

/** Scheduled deletion response. */
export interface DeleteScheduledResponse extends Envelope {
  readonly deletedMessageStatuses?: readonly DeletedMessageStatus[];
}

/** One sub account owned by the main account. */
export interface SubAccount {
  readonly accountNumber?: number;
  readonly creditBalance?: number;
  readonly firstName?: string;
  readonly loginName?: string;
  readonly surname?: string;
}

/** Sub account list response. */
export interface SubAccountsResponse extends Envelope {
  readonly subAccounts?: readonly SubAccount[];
}

/** Error envelope returned by the API for failures. */
export interface ApiErrorBody {
  readonly errorMessage?: string;
  readonly statusCode?: number;
  readonly timeStamp?: string;
  readonly version?: string;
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

const DEFAULT_BASE_URL = "https://www.winsms.co.za/api/rest/v1";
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
 * Typed client for the WinSMS REST API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.WINSMS_API_KEY });
 * const balance = await client.getCreditBalance();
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

  /** `GET /credits/balance` — remaining credit balance for the account. */
  async getCreditBalance(options: RequestOptions = {}): Promise<CreditBalanceResponse> {
    return this.request<CreditBalanceResponse>("GET", "/credits/balance", {}, undefined, options);
  }

  /** `POST /credits/transfer` — transfer credits between accounts. */
  async transferCredits(
    body: CreditTransferDetails,
    options: RequestOptions = {}
  ): Promise<CreditTransferResponse> {
    return this.request<CreditTransferResponse>("POST", "/credits/transfer", {}, body, options);
  }

  /** `GET /shortcode/incoming` — incoming short/long code messages. */
  async getShortCodeMessages(
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ShortcodeMessageResponse> {
    return this.request<ShortcodeMessageResponse>(
      "GET",
      "/shortcode/incoming",
      { offset: params.offset, limit: params.limit },
      undefined,
      options
    );
  }

  /** `GET /sms/incoming` — incoming SMS messages. */
  async getIncomingMessages(
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<IncomingMessageResponse> {
    return this.request<IncomingMessageResponse>(
      "GET",
      "/sms/incoming",
      { offset: params.offset, limit: params.limit },
      undefined,
      options
    );
  }

  /** `GET /sms/incoming/optout` — incoming opt-out messages. */
  async getOptoutMessages(options: RequestOptions = {}): Promise<OptoutMessageResponse> {
    return this.request<OptoutMessageResponse>("GET", "/sms/incoming/optout", {}, undefined, options);
  }

  /** `POST /sms/outgoing/send` — send one SMS to many recipients. */
  async smsSend(
    body: NewMessageDetails,
    options: RequestOptions = {}
  ): Promise<NewMessageResponse> {
    return this.request<NewMessageResponse>("POST", "/sms/outgoing/send", {}, body, options);
  }

  /** `POST /sms/outgoing/sendmulti` — send many different SMS messages. */
  async smsSendBatch(
    body: MultiMessageDetails,
    options: RequestOptions = {}
  ): Promise<MultiMessageResponse> {
    return this.request<MultiMessageResponse>("POST", "/sms/outgoing/sendmulti", {}, body, options);
  }

  /** `POST /sms/outgoing/status` — delivery statuses for API message ids. */
  async smsStatus(apiIds: number[], options: RequestOptions = {}): Promise<MessageStatusResponse> {
    return this.request<MessageStatusResponse>("POST", "/sms/outgoing/status", {}, apiIds, options);
  }

  /** `GET /sms/scheduled` — scheduled messages not yet sent. */
  async getScheduledMessages(
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ScheduledMessageResponse> {
    return this.request<ScheduledMessageResponse>(
      "GET",
      "/sms/scheduled",
      { offset: params.offset, limit: params.limit },
      undefined,
      options
    );
  }

  /** `POST /sms/scheduled/delete` — delete scheduled messages, refunding credits. */
  async deleteScheduledMessages(
    apiIds: number[],
    options: RequestOptions = {}
  ): Promise<DeleteScheduledResponse> {
    return this.request<DeleteScheduledResponse>(
      "POST",
      "/sms/scheduled/delete",
      {},
      apiIds,
      options
    );
  }

  /** `GET /subaccounts` — all sub accounts owned by the main account. */
  async getSubAccounts(options: RequestOptions = {}): Promise<SubAccountsResponse> {
    return this.request<SubAccountsResponse>("GET", "/subaccounts", {}, undefined, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: JsonBody | undefined,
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
        if (this.apiKey !== undefined) {
          headers.set("AUTHORIZATION", sanitizeHeaderValue(this.apiKey));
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
