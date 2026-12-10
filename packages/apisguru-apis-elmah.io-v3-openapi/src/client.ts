/**
 * Zero-dependency TypeScript SDK for the elmah.io API v3
 * (`apisguru-apis-elmah.io-v3-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `FormData`, `Blob` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v3/deployments", operationId: "Deployments_GetAll" },
  { method: "POST", path: "/v3/deployments", operationId: "Deployments_Create" },
  { method: "DELETE", path: "/v3/deployments/{id}", operationId: "Deployments_Delete" },
  { method: "GET", path: "/v3/deployments/{id}", operationId: "Deployments_Get" },
  { method: "POST", path: "/v3/heartbeats/{logId}/{id}", operationId: "Heartbeats_Create" },
  { method: "GET", path: "/v3/logs", operationId: "Logs_GetAll" },
  { method: "POST", path: "/v3/logs", operationId: "Logs_Create" },
  { method: "GET", path: "/v3/logs/{id}", operationId: "Logs_Get" },
  { method: "GET", path: "/v3/logs/{id}/_diagnose", operationId: "Logs_Diagnose" },
  { method: "POST", path: "/v3/logs/{id}/_disable", operationId: "Logs_Disable" },
  { method: "POST", path: "/v3/logs/{id}/_enable", operationId: "Logs_Enable" },
  { method: "DELETE", path: "/v3/messages/{logId}", operationId: "Messages_DeleteAll" },
  { method: "GET", path: "/v3/messages/{logId}", operationId: "Messages_GetAll" },
  { method: "POST", path: "/v3/messages/{logId}", operationId: "Messages_Create" },
  { method: "POST", path: "/v3/messages/{logId}/_bulk", operationId: "Messages_CreateBulk" },
  { method: "POST", path: "/v3/messages/{logId}/_fix", operationId: "Messages_FixAll" },
  { method: "DELETE", path: "/v3/messages/{logId}/{id}", operationId: "Messages_Delete" },
  { method: "GET", path: "/v3/messages/{logId}/{id}", operationId: "Messages_Get" },
  { method: "POST", path: "/v3/messages/{logId}/{id}/_fix", operationId: "Messages_Fix" },
  { method: "POST", path: "/v3/messages/{logId}/{id}/_hide", operationId: "Messages_Hide" },
  { method: "POST", path: "/v3/sourcemaps/{logId}", operationId: "SourceMaps_CreateOrUpdate" },
  { method: "GET", path: "/v3/uptimechecks", operationId: "UptimeChecks_GetAll" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A key/value pair used by several elmah.io models. */
export interface Item {
  key?: string;
  value?: string;
}

/** A step preceding a log message. */
export interface Breadcrumb {
  action?: string;
  dateTime?: string;
  message?: string;
  severity?: string;
}

/** A deployment tracked by elmah.io. */
export interface Deployment {
  created?: string;
  createdBy?: string;
  description?: string;
  id?: string;
  logId?: string;
  userEmail?: string;
  userName?: string;
  version?: string;
}

/** A log (error bucket) on elmah.io. */
export interface Log {
  color?: string;
  disabled?: boolean;
  environmentName?: string;
  id?: string;
  name?: string;
}

/** A message as returned by the list endpoint (without the full payload). */
export interface MessageOverview {
  application?: string;
  breadcrumbs?: Breadcrumb[];
  category?: string;
  code?: string;
  cookies?: Item[];
  correlationId?: string;
  data?: Item[];
  dateTime?: string;
  detail?: string;
  form?: Item[];
  hostname?: string;
  id?: string;
  method?: string;
  queryString?: Item[];
  serverVariables?: Item[];
  severity?: string;
  source?: string;
  statusCode?: number;
  title?: string;
  titleTemplate?: string;
  type?: string;
  url?: string;
  user?: string;
  version?: string;
}

/** A single log message. */
export type Message = MessageOverview;

/** A page of messages plus the total number of matches. */
export interface MessagesResult {
  messages?: MessageOverview[];
  total?: number;
}

/** An uptime check. */
export interface UptimeCheck {
  id?: string;
  name?: string;
  status?: string;
  url?: string;
}

/** Payload for creating a deployment. */
export interface CreateDeployment {
  created?: string;
  description?: string;
  logId?: string;
  userEmail?: string;
  userName?: string;
  version: string;
}

/** Result of creating a deployment. */
export interface CreateDeploymentResult {
  location?: string;
}

/** Payload for creating a heartbeat. */
export interface CreateHeartbeat {
  application?: string;
  reason?: string;
  result?: string;
  took?: number;
  version?: string;
}

/** Payload for creating a log. */
export interface CreateLog {
  color?: string;
  disabled?: boolean;
  environmentName?: string;
  name: string;
}

/** Result of creating a log. */
export interface CreateLogResult {
  location?: string;
}

/** Payload for creating a message. */
export interface CreateMessage {
  application?: string;
  breadcrumbs?: Breadcrumb[];
  category?: string;
  code?: string;
  cookies?: Item[];
  correlationId?: string;
  data?: Item[];
  dateTime?: string;
  detail?: string;
  form?: Item[];
  hostname?: string;
  method?: string;
  queryString?: Item[];
  serverVariables?: Item[];
  severity?: string;
  source?: string;
  statusCode?: number;
  title?: string;
  titleTemplate?: string;
  type?: string;
  url?: string;
  user?: string;
  version?: string;
}

/** Result of creating a message. */
export interface CreateMessageResult {
  location?: string;
}

/** Per-message outcome of a bulk create. */
export interface CreateBulkMessageResult {
  location?: string;
  statusCode?: number;
}

/** Search filter shared by the bulk delete and bulk fix endpoints. */
export interface Search {
  from?: string;
  query?: string;
  to?: string;
}

/** Parameters for {@link ElmahClient.messagesGetAll}. */
export interface MessagesQuery {
  pageIndex?: number;
  pageSize?: number;
  query?: string;
  from?: string;
  to?: string;
  includeHeaders?: boolean;
}

/** Files uploaded by {@link ElmahClient.sourceMapsCreateOrUpdate}. */
export interface SourceMapUpload {
  path: string;
  sourceMap: Blob | string;
  minifiedJavaScript: Blob | string;
}

/** Constructor options for {@link ElmahClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://api.elmah.io`. */
  baseUrl?: string;
  /** elmah.io API key sent as the `api_key` query parameter. */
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

const DEFAULT_BASE_URL = "https://api.elmah.io";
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

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function toBlob(value: Blob | string, type: string): Blob {
  return typeof value === "string" ? new Blob([value], { type }) : value;
}

interface RequestInput {
  method: string;
  path: string;
  query?: Record<string, QueryValue>;
  body?: unknown;
  form?: FormData;
}

/**
 * Typed client for the elmah.io API v3.
 *
 * @example
 * const client = new ElmahClient({ apiKey: process.env.ELMAH_API_KEY });
 * const logs = await client.logsGetAll();
 */
export class ElmahClient {
  readonly baseUrl: string;
  readonly apiKey: string | undefined;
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (this.apiKey !== undefined && this.apiKey.length > 0) {
      url.searchParams.set("api_key", this.apiKey);
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /v3/deployments` — fetch a list of deployments. */
  async deploymentsGetAll(options: RequestOptions = {}): Promise<Deployment[]> {
    return this.request<Deployment[]>({ method: "GET", path: "/v3/deployments" }, options);
  }

  /** `POST /v3/deployments` — create a new deployment. */
  async deploymentsCreate(
    deployment: CreateDeployment,
    options: RequestOptions = {}
  ): Promise<CreateDeploymentResult> {
    return this.request<CreateDeploymentResult>(
      { method: "POST", path: "/v3/deployments", body: deployment },
      options
    );
  }

  /** `DELETE /v3/deployments/{id}` — delete a deployment by its ID. */
  async deploymentsDelete(id: string, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      { method: "DELETE", path: fillPath("/v3/deployments/{id}", { id }) },
      options
    );
  }

  /** `GET /v3/deployments/{id}` — fetch a deployment by its ID. */
  async deploymentsGet(id: string, options: RequestOptions = {}): Promise<Deployment> {
    return this.request<Deployment>(
      { method: "GET", path: fillPath("/v3/deployments/{id}", { id }) },
      options
    );
  }

  /** `POST /v3/heartbeats/{logId}/{id}` — create a new heartbeat. */
  async heartbeatsCreate(
    logId: string,
    id: string,
    heartbeat: CreateHeartbeat = {},
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      {
        method: "POST",
        path: fillPath("/v3/heartbeats/{logId}/{id}", { logId, id }),
        body: heartbeat,
      },
      options
    );
  }

  /** `GET /v3/logs` — fetch a list of logs. */
  async logsGetAll(options: RequestOptions = {}): Promise<Log[]> {
    return this.request<Log[]>({ method: "GET", path: "/v3/logs" }, options);
  }

  /** `POST /v3/logs` — create a new log. */
  async logsCreate(log: CreateLog, options: RequestOptions = {}): Promise<CreateLogResult> {
    return this.request<CreateLogResult>({ method: "POST", path: "/v3/logs", body: log }, options);
  }

  /** `GET /v3/logs/{id}` — fetch a log by its ID. */
  async logsGet(id: string, options: RequestOptions = {}): Promise<Log> {
    return this.request<Log>({ method: "GET", path: fillPath("/v3/logs/{id}", { id }) }, options);
  }

  /** `GET /v3/logs/{id}/_diagnose` — help diagnose logging problems. */
  async logsDiagnose(id: string, options: RequestOptions = {}): Promise<string[]> {
    return this.request<string[]>(
      { method: "GET", path: fillPath("/v3/logs/{id}/_diagnose", { id }) },
      options
    );
  }

  /** `POST /v3/logs/{id}/_disable` — disable a log by its ID. */
  async logsDisable(id: string, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      { method: "POST", path: fillPath("/v3/logs/{id}/_disable", { id }) },
      options
    );
  }

  /** `POST /v3/logs/{id}/_enable` — enable a log by its ID. */
  async logsEnable(id: string, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      { method: "POST", path: fillPath("/v3/logs/{id}/_enable", { id }) },
      options
    );
  }

  /** `DELETE /v3/messages/{logId}` — delete messages by log ID and query. */
  async messagesDeleteAll(
    logId: string,
    search: Search = {},
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      { method: "DELETE", path: fillPath("/v3/messages/{logId}", { logId }), body: search },
      options
    );
  }

  /** `GET /v3/messages/{logId}` — fetch messages from a log. */
  async messagesGetAll(
    logId: string,
    params: MessagesQuery = {},
    options: RequestOptions = {}
  ): Promise<MessagesResult> {
    return this.request<MessagesResult>(
      {
        method: "GET",
        path: fillPath("/v3/messages/{logId}", { logId }),
        query: {
          pageIndex: params.pageIndex,
          pageSize: params.pageSize,
          query: params.query,
          from: params.from,
          to: params.to,
          includeHeaders: params.includeHeaders,
        },
      },
      options
    );
  }

  /** `POST /v3/messages/{logId}` — create a new message. */
  async messagesCreate(
    logId: string,
    message: CreateMessage,
    options: RequestOptions = {}
  ): Promise<CreateMessageResult> {
    return this.request<CreateMessageResult>(
      { method: "POST", path: fillPath("/v3/messages/{logId}", { logId }), body: message },
      options
    );
  }

  /** `POST /v3/messages/{logId}/_bulk` — create one or more new messages. */
  async messagesCreateBulk(
    logId: string,
    messages: CreateMessage[],
    options: RequestOptions = {}
  ): Promise<CreateBulkMessageResult[]> {
    return this.request<CreateBulkMessageResult[]>(
      { method: "POST", path: fillPath("/v3/messages/{logId}/_bulk", { logId }), body: messages },
      options
    );
  }

  /** `POST /v3/messages/{logId}/_fix` — mark messages as fixed by log ID and query. */
  async messagesFixAll(
    logId: string,
    search: Search = {},
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      { method: "POST", path: fillPath("/v3/messages/{logId}/_fix", { logId }), body: search },
      options
    );
  }

  /** `DELETE /v3/messages/{logId}/{id}` — delete a message by its ID. */
  async messagesDelete(logId: string, id: string, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      { method: "DELETE", path: fillPath("/v3/messages/{logId}/{id}", { logId, id }) },
      options
    );
  }

  /** `GET /v3/messages/{logId}/{id}` — fetch a message by its ID. */
  async messagesGet(logId: string, id: string, options: RequestOptions = {}): Promise<Message> {
    return this.request<Message>(
      { method: "GET", path: fillPath("/v3/messages/{logId}/{id}", { logId, id }) },
      options
    );
  }

  /** `POST /v3/messages/{logId}/{id}/_fix` — fix a message by its ID. */
  async messagesFix(
    logId: string,
    id: string,
    markAllAsFixed = false,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      {
        method: "POST",
        path: fillPath("/v3/messages/{logId}/{id}/_fix", { logId, id }),
        query: { markAllAsFixed },
      },
      options
    );
  }

  /** `POST /v3/messages/{logId}/{id}/_hide` — hide a message by its ID. */
  async messagesHide(logId: string, id: string, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      { method: "POST", path: fillPath("/v3/messages/{logId}/{id}/_hide", { logId, id }) },
      options
    );
  }

  /** `POST /v3/sourcemaps/{logId}` — create or update a source map translation. */
  async sourceMapsCreateOrUpdate(
    logId: string,
    upload: SourceMapUpload,
    options: RequestOptions = {}
  ): Promise<void> {
    const form = new FormData();
    form.set("Path", upload.path);
    form.set("SourceMap", toBlob(upload.sourceMap, "application/json"), "source.map");
    form.set(
      "MinifiedJavaScript",
      toBlob(upload.minifiedJavaScript, "text/javascript"),
      "minified.js"
    );
    await this.request<undefined>(
      { method: "POST", path: fillPath("/v3/sourcemaps/{logId}", { logId }), form },
      options
    );
  }

  /** `GET /v3/uptimechecks` — fetch a list of uptime checks. */
  async uptimeChecksGetAll(options: RequestOptions = {}): Promise<UptimeCheck[]> {
    return this.request<UptimeCheck[]>({ method: "GET", path: "/v3/uptimechecks" }, options);
  }

  private async request<T>(input: RequestInput, options: RequestOptions): Promise<T> {
    const url = this.buildUrl(input.path, input.query);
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

        let payload: string | FormData | undefined;
        if (input.form !== undefined) {
          payload = input.form;
        } else if (input.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(input.body);
        }

        const response = await this.fetchFn(url, {
          method: input.method,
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
        throw new ApiError(
          `HTTP ${response.status} for ${input.method} ${input.path}`,
          response.status,
          parsed
        );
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
    throw new Error(`Request failed: ${input.method} ${input.path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new ElmahClient(options)`. */
export function createClient(options: ClientOptions = {}): ElmahClient {
  return new ElmahClient(options);
}
