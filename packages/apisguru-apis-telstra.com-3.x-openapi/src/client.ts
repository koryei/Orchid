/**
 * Zero-dependency TypeScript SDK for the Telstra Messaging API v3.x
 * (`apisguru-apis-telstra.com-3.x-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import type {
  JsonBody,
  MessageInput,
  MessageTagsInput,
  MessagesReportInput,
  TrialNumbersInput,
  VirtualNumberInput,
} from "./_body";

export type {
  JsonBody,
  MessageInput,
  MessageTagsInput,
  MessagesReportInput,
  Multimedia,
  MultimediaGet,
  TrialNumbersInput,
  VirtualNumberInput,
} from "./_body";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/free-trial-numbers", operationId: "getTrialNumbers" },
  { method: "POST", path: "/free-trial-numbers", operationId: "createTrialNumbers" },
  { method: "GET", path: "/health-check", operationId: "healthCheck" },
  { method: "GET", path: "/messages", operationId: "getMessages" },
  { method: "POST", path: "/messages", operationId: "sendMessages" },
  { method: "DELETE", path: "/messages/{messageId}", operationId: "deleteMessageById" },
  { method: "GET", path: "/messages/{messageId}", operationId: "getMessageById" },
  { method: "PATCH", path: "/messages/{messageId}", operationId: "updateMessageTags" },
  { method: "PUT", path: "/messages/{messageId}", operationId: "updateMessageById" },
  { method: "GET", path: "/reports", operationId: "getReports" },
  { method: "POST", path: "/reports/messages", operationId: "messagesReport" },
  { method: "GET", path: "/reports/{reportId}", operationId: "getReport" },
  { method: "GET", path: "/virtual-numbers", operationId: "getNumbers" },
  { method: "POST", path: "/virtual-numbers", operationId: "assignNumber" },
  { method: "DELETE", path: "/virtual-numbers/{virtual-number}", operationId: "deleteNumber" },
  { method: "GET", path: "/virtual-numbers/{virtual-number}", operationId: "getVirtualNumber" },
  { method: "PUT", path: "/virtual-numbers/{virtual-number}", operationId: "updateNumber" },
  {
    method: "GET",
    path: "/virtual-numbers/{virtual-number}/optouts",
    operationId: "getRecipientOptouts",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query parameters accepted by `GET /messages`. */
export interface MessagesQuery {
  limit?: number;
  offset?: number;
  direction?: "outgoing" | "incoming";
  status?: "queued" | "sent" | "delivered" | "expired";
  filter?: string;
}

/** Query parameters accepted by `GET /virtual-numbers` and optouts listings. */
export interface PagedQuery {
  limit?: number;
  offset?: number;
  filter?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 bearer access token sent in the `Authorization` header. */
  accessToken?: string;
  /** Value for the optional `Telstra-api-version` header. */
  apiVersion?: string;
  /** Value for the required `Content-Language` header (default `en-au`). */
  contentLanguage?: string;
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

const DEFAULT_BASE_URL = "https://products.api.telstra.com/messaging/v3";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathSegment(value: string): string {
  return encodeURIComponent(value.replace(/[\r\n]/g, ""));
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

function compactQuery(query: Record<string, QueryValue>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Typed client for the Telstra Messaging API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.TELSTRA_TOKEN });
 * const numbers = await client.getNumbers();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string | undefined;
  private readonly contentLanguage: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion;
    this.contentLanguage = options.contentLanguage ?? "en-au";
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
    for (const [key, value] of Object.entries(compactQuery(query ?? {}))) {
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** `GET /free-trial-numbers` — fetch the Free Trial Numbers of the account. */
  getTrialNumbers(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/free-trial-numbers", {}, undefined, options);
  }

  /** `POST /free-trial-numbers` — register Free Trial Numbers. */
  createTrialNumbers(body: TrialNumbersInput, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/free-trial-numbers", {}, body, options);
  }

  /** `GET /health-check` — check the operational status of the messaging service. */
  healthCheck(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/health-check", {}, undefined, options);
  }

  /** `GET /messages` — fetch messages sent from/to the account in the last 30 days. */
  getMessages(params: MessagesQuery = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/messages", { ...params }, undefined, options);
  }

  /** `POST /messages` — send an SMS/MMS to one or many numbers. */
  sendMessages(body: MessageInput, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/messages", {}, body, options);
  }

  /** `DELETE /messages/{messageId}` — delete a scheduled, unsent message. */
  deleteMessageById(messageId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("DELETE", `/messages/${encodePathSegment(messageId)}`, {}, undefined, options);
  }

  /** `GET /messages/{messageId}` — fetch a specific message. */
  getMessageById(messageId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", `/messages/${encodePathSegment(messageId)}`, {}, undefined, options);
  }

  /** `PATCH /messages/{messageId}` — replace the tags of a message. */
  updateMessageTags(
    messageId: string,
    body: MessageTagsInput,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("PATCH", `/messages/${encodePathSegment(messageId)}`, {}, body, options);
  }

  /** `PUT /messages/{messageId}` — update a message that has not been sent yet. */
  updateMessageById(
    messageId: string,
    body: MessageInput,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("PUT", `/messages/${encodePathSegment(messageId)}`, {}, body, options);
  }

  /** `GET /reports` — fetch all reports generated for the account. */
  getReports(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/reports", {}, undefined, options);
  }

  /** `POST /reports/messages` — request a CSV messages report. */
  messagesReport(body: MessagesReportInput, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/reports/messages", {}, body, options);
  }

  /** `GET /reports/{reportId}` — fetch a specific report and its download link. */
  getReport(reportId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", `/reports/${encodePathSegment(reportId)}`, {}, undefined, options);
  }

  /** `GET /virtual-numbers` — fetch all Virtual Numbers assigned to the account. */
  getNumbers(params: PagedQuery = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/virtual-numbers", { ...params }, undefined, options);
  }

  /** `POST /virtual-numbers` — assign a Virtual Number to the account. */
  assignNumber(body: VirtualNumberInput, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/virtual-numbers", {}, body, options);
  }

  /** `DELETE /virtual-numbers/{virtual-number}` — release a Virtual Number. */
  deleteNumber(virtualNumber: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request(
      "DELETE",
      `/virtual-numbers/${encodePathSegment(virtualNumber)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /virtual-numbers/{virtual-number}` — fetch a Virtual Number. */
  getVirtualNumber(virtualNumber: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request(
      "GET",
      `/virtual-numbers/${encodePathSegment(virtualNumber)}`,
      {},
      undefined,
      options
    );
  }

  /** `PUT /virtual-numbers/{virtual-number}` — update tags and reply callback URL. */
  updateNumber(
    virtualNumber: string,
    body: VirtualNumberInput,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "PUT",
      `/virtual-numbers/${encodePathSegment(virtualNumber)}`,
      {},
      body,
      options
    );
  }

  /** `GET /virtual-numbers/{virtual-number}/optouts` — list recipients that opted out. */
  getRecipientOptouts(
    virtualNumber: string,
    params: PagedQuery = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      `/virtual-numbers/${encodePathSegment(virtualNumber)}/optouts`,
      { ...params },
      undefined,
      options
    );
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: JsonBody | undefined,
    options: RequestOptions
  ): Promise<unknown> {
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
        headers.set("Accept-Charset", "utf-8");
        headers.set("Content-Language", sanitizeHeaderValue(this.contentLanguage));
        if (this.apiVersion) {
          headers.set("Telstra-api-version", sanitizeHeaderValue(this.apiVersion));
        }
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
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
