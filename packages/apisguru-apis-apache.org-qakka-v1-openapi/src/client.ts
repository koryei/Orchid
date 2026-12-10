/**
 * Zero-dependency TypeScript SDK for the Apache Qakka Queue API
 * (`apisguru-apis-apache.org-qakka-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Qakka OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/queues", operationId: "getListOfQueues" },
  { method: "POST", path: "/queues", operationId: "createQueue" },
  { method: "DELETE", path: "/queues/{queueName}", operationId: "deleteQueue" },
  { method: "GET", path: "/queues/{queueName}/config", operationId: "getQueueConfig" },
  { method: "PUT", path: "/queues/{queueName}/config", operationId: "updateQueueConfig" },
  { method: "GET", path: "/queues/{queueName}/data/{queueMessageId}", operationId: "getMessageData" },
  { method: "GET", path: "/queues/{queueName}/messages", operationId: "getNextMessages" },
  { method: "POST", path: "/queues/{queueName}/messages", operationId: "sendMessageBinary" },
  { method: "DELETE", path: "/queues/{queueName}/messages/{queueMessageId}", operationId: "ackMessage" },
  { method: "GET", path: "/status", operationId: "status" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Configuration of a single queue. */
export interface Queue {
  /** Name of queue, must be unique. */
  readonly name: string;
}

/** A queue message as returned by the Qakka API. */
export interface QueueMessage {
  readonly queueName?: string;
  readonly queueMessageId?: string;
  readonly messageId?: string;
  readonly contentType?: string;
  readonly createDate?: number;
  readonly data?: string;
  readonly href?: string;
  readonly receivingRegion?: string;
  readonly sendingRegion?: string;
}

/** Response returned by most Qakka API calls. */
export interface ApiResponse {
  readonly count?: number;
  readonly message?: string;
  readonly queueMessages?: readonly QueueMessage[];
  readonly queues?: readonly Queue[];
}

/** Binary payload accepted when sending a queue message. */
export type MessagePayload = Uint8Array | ArrayBuffer | string;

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

/** Query parameters of `DELETE /queues/{queueName}`. */
export interface DeleteQueueParams {
  confirm?: boolean;
}

/** Query parameters of `GET /queues/{queueName}/messages`. */
export interface GetMessagesParams {
  count?: string;
}

/** Query and body parameters of `POST /queues/{queueName}/messages`. */
export interface SendMessageParams {
  /** Content type of the data to be sent with the queue message. */
  contentType: string;
  /** Regions to which the message is to be sent. */
  regions?: string;
  delay?: string;
  expiration?: string;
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

const DEFAULT_BASE_URL = "https://apache.local";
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

function encodePathValue(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Path parameter "${name}" must not be empty`);
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter "${key}"`);
    }
    return encodePathValue(key, value);
  });
}

function toBodyInit(payload: MessagePayload): BodyInit {
  if (typeof payload === "string") {
    return payload;
  }
  if (payload instanceof ArrayBuffer) {
    return payload;
  }
  const copy = new Uint8Array(payload.byteLength);
  copy.set(payload);
  return copy.buffer;
}

/**
 * Typed client for the Apache Qakka Queue API.
 *
 * @example
 * const client = new OrchidClient();
 * const queues = await client.getListOfQueues();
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

  /** `GET /queues` — list every queue. */
  getListOfQueues(options: RequestOptions = {}): Promise<ApiResponse> {
    return this.request<ApiResponse>("GET", "/queues", { signal: options.signal });
  }

  /** `POST /queues` — create a new queue. */
  createQueue(queue: Queue, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.request<ApiResponse>("POST", "/queues", { json: queue, signal: options.signal });
  }

  /** `DELETE /queues/{queueName}` — delete a queue (requires `confirm`). */
  deleteQueue(
    queueName: string,
    params: DeleteQueueParams = {},
    options: RequestOptions = {}
  ): Promise<ApiResponse> {
    return this.request<ApiResponse>("DELETE", fillPath("/queues/{queueName}", { queueName }), {
      query: { confirm: params.confirm },
      signal: options.signal,
    });
  }

  /** `GET /queues/{queueName}/config` — read a queue configuration. */
  getQueueConfig(queueName: string, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.request<ApiResponse>("GET", fillPath("/queues/{queueName}/config", { queueName }), {
      signal: options.signal,
    });
  }

  /** `PUT /queues/{queueName}/config` — update a queue configuration. */
  updateQueueConfig(
    queueName: string,
    queue: Queue,
    options: RequestOptions = {}
  ): Promise<ApiResponse> {
    return this.request<ApiResponse>("PUT", fillPath("/queues/{queueName}/config", { queueName }), {
      json: queue,
      signal: options.signal,
    });
  }

  /** `GET /queues/{queueName}/data/{queueMessageId}` — data of one message. */
  getMessageData(
    queueName: string,
    queueMessageId: string,
    options: RequestOptions = {}
  ): Promise<ApiResponse> {
    const path = fillPath("/queues/{queueName}/data/{queueMessageId}", { queueName, queueMessageId });
    return this.request<ApiResponse>("GET", path, { signal: options.signal });
  }

  /** `GET /queues/{queueName}/messages` — next messages of a queue. */
  getNextMessages(
    queueName: string,
    params: GetMessagesParams = {},
    options: RequestOptions = {}
  ): Promise<ApiResponse> {
    return this.request<ApiResponse>("GET", fillPath("/queues/{queueName}/messages", { queueName }), {
      query: { count: params.count },
      signal: options.signal,
    });
  }

  /** `POST /queues/{queueName}/messages` — send a binary message. */
  sendMessageBinary(
    queueName: string,
    payload: MessagePayload,
    params: SendMessageParams,
    options: RequestOptions = {}
  ): Promise<ApiResponse> {
    return this.request<ApiResponse>("POST", fillPath("/queues/{queueName}/messages", { queueName }), {
      query: {
        regions: params.regions,
        delay: params.delay,
        expiration: params.expiration,
        contentType: params.contentType,
      },
      body: toBodyInit(payload),
      contentType: params.contentType,
      signal: options.signal,
    });
  }

  /** `DELETE /queues/{queueName}/messages/{queueMessageId}` — acknowledge a message. */
  ackMessage(
    queueName: string,
    queueMessageId: string,
    options: RequestOptions = {}
  ): Promise<ApiResponse> {
    const path = fillPath("/queues/{queueName}/messages/{queueMessageId}", {
      queueName,
      queueMessageId,
    });
    return this.request<ApiResponse>("DELETE", path, { signal: options.signal });
  }

  /** `GET /status` — status of the webapp. */
  status(options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>("GET", "/status", { signal: options.signal });
  }

  private async request<T>(
    method: string,
    path: string,
    init: {
      query?: Record<string, QueryValue>;
      json?: unknown;
      body?: BodyInit;
      contentType?: string;
      signal?: AbortSignal;
    }
  ): Promise<T> {
    const url = this.buildUrl(path, init.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        let body: BodyInit | undefined = init.body;
        if (init.json !== undefined) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(init.json);
        } else if (init.contentType !== undefined) {
          headers.set("Content-Type", sanitizeHeaderValue(init.contentType));
        }

        const requestInit: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          requestInit.body = body;
        }
        const response = await this.fetchFn(url, requestInit);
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
        init.signal?.removeEventListener("abort", forwardAbort);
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
