/**
 * Zero-dependency TypeScript SDK for The SureVoIP RESTful API
 * (`apisguru-apis-surevoip.co.uk-9dcb0dc8-openapi`).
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
  { method: "GET", path: "/", operationId: "listResources" },
  { method: "GET", path: "/announcements", operationId: "listAnnouncements" },
  { method: "POST", path: "/announcements", operationId: "createAnnouncement" },
  { method: "GET", path: "/areacodes", operationId: "listAreacodes" },
  { method: "GET", path: "/billing", operationId: "getBilling" },
  { method: "GET", path: "/calls", operationId: "listCalls" },
  { method: "POST", path: "/calls", operationId: "createCall" },
  { method: "GET", path: "/charges", operationId: "listCharges" },
  { method: "POST", path: "/charges", operationId: "createCharge" },
  { method: "GET", path: "/contacts", operationId: "listContacts" },
  { method: "GET", path: "/customers", operationId: "listCustomers" },
  { method: "GET", path: "/customers/{account}", operationId: "getCustomer" },
  { method: "GET", path: "/customers/{account}/announcements", operationId: "listCustomerAnnouncements" },
  {
    method: "DELETE",
    path: "/customers/{account}/announcements/{announcement_id}",
    operationId: "deleteCustomerAnnouncement",
  },
  {
    method: "GET",
    path: "/customers/{account}/announcements/{announcement_id}",
    operationId: "getCustomerAnnouncement",
  },
  { method: "GET", path: "/faxes", operationId: "listFaxes" },
  { method: "GET", path: "/hosted", operationId: "listHosted" },
  { method: "GET", path: "/ip-address", operationId: "getIpAddress" },
  { method: "GET", path: "/mobile", operationId: "listMobile" },
  { method: "GET", path: "/numbers", operationId: "listNumbers" },
  { method: "GET", path: "/numbers/areacodes", operationId: "listNumberAreacodes" },
  { method: "GET", path: "/partners", operationId: "listPartners" },
  { method: "GET", path: "/porting", operationId: "listPorting" },
  { method: "GET", path: "/service-status", operationId: "getServiceStatus" },
  { method: "GET", path: "/sip", operationId: "listSip" },
  { method: "GET", path: "/sms", operationId: "listSms" },
  { method: "POST", path: "/support/echo", operationId: "echo" },
  { method: "GET", path: "/support/ip-address", operationId: "getSupportIpAddress" },
  { method: "GET", path: "/support/service-status", operationId: "getSupportServiceStatus" },
  { method: "GET", path: "/topups", operationId: "listTopups" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameter values substituted into `{placeholder}` segments. */
export type PathParams = Record<string, string | number>;

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Full per-call options used by the generic {@link SureVoipClient.call}. */
export interface CallOptions extends RequestOptions {
  pathParams?: PathParams;
  query?: Record<string, QueryValue>;
  body?: unknown;
}

/** Constructor options for {@link SureVoipClient}. */
export interface ClientOptions {
  /** API root, defaults to the production server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request (auth, tracing, ...). */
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

/** One playable announcement entry for the a leg of a call. */
export interface PlayAudioItem {
  announcement_id: string;
}

/** Optional dial-plan knobs for `POST /calls`. */
export interface CreateCallOptions {
  a_leg_caller_id?: string;
  a_leg_only?: number;
  cancel_key?: number;
  connect_key?: number;
  play_audio?: PlayAudioItem[];
}

/** Request body accepted by `POST /calls`. */
export interface CreateCallPayload {
  to: string;
  from: string;
  caller_id: string;
  announcement_at?: string;
  announcement_id?: string;
  hangup_announcement_id?: string;
  hangup_at?: string;
  options?: CreateCallOptions;
}

/** Multipart payload accepted by `POST /announcements`. */
export interface CreateAnnouncementInput {
  description?: string;
  file?: Blob | string;
  filename?: string;
}

/** Query parameters accepted by `GET /`. */
export interface ListResourcesParams {
  hypermedia?: "yes" | "no";
  contentType?: "application/json" | "text/html" | "text/xml" | "application/xml";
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

const DEFAULT_BASE_URL = "https://api.surevoip.co.uk";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_BACKOFF_MS = 2_000;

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

function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

function encodeBody(body: unknown, headers: Headers): BodyInit | undefined {
  if (body === undefined || body === null) {
    return undefined;
  }
  if (typeof body === "string") {
    headers.set("Content-Type", "application/json");
    return body;
  }
  if (body instanceof FormData || body instanceof Blob || body instanceof URLSearchParams) {
    return body;
  }
  headers.set("Content-Type", "application/json");
  return JSON.stringify(body);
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
 * Typed client for The SureVoIP RESTful API.
 *
 * @example
 * const client = new SureVoipClient({ headers: { Authorization: "Basic ..." } });
 * const status = await client.getServiceStatus();
 */
export class SureVoipClient {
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

  /** Execute any OpenAPI operation by method and path template. */
  call<T = unknown>(method: string, path: string, options: CallOptions = {}): Promise<T> {
    return this.request<T>(method, path, options);
  }

  /** `GET /` — list global resources. */
  listResources(params: ListResourcesParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/", {
      query: { hypermedia: params.hypermedia, "content-type": params.contentType },
      signal: options.signal,
    });
  }

  /** `GET /announcements` — list global announcements. */
  listAnnouncements(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/announcements", { signal: options.signal });
  }

  /** `POST /announcements` — upload a wav announcement (multipart). */
  createAnnouncement(input: CreateAnnouncementInput = {}, options: RequestOptions = {}): Promise<unknown> {
    const form = new FormData();
    if (input.description !== undefined) {
      form.append("description", input.description);
    }
    if (input.file !== undefined) {
      if (typeof input.file === "string") {
        form.append("file", input.file);
      } else {
        form.append("file", input.file, input.filename ?? "announcement.wav");
      }
    }
    return this.request("POST", "/announcements", { body: form, signal: options.signal });
  }

  /** `GET /areacodes` — list areacodes. */
  listAreacodes(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/areacodes", { signal: options.signal });
  }

  /** `GET /billing` — list global billing detail. */
  getBilling(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/billing", { signal: options.signal });
  }

  /** `GET /calls` — validate a phone number by calling it once. */
  listCalls(params: { validate?: number } = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/calls", { query: { validate: params.validate }, signal: options.signal });
  }

  /** `POST /calls` — create a phone call with optional announcements. */
  createCall(payload: CreateCallPayload, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/calls", { body: payload, signal: options.signal });
  }

  /** `GET /charges` — list charges. */
  listCharges(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/charges", { signal: options.signal });
  }

  /** `POST /charges` — create charges for invoices. */
  createCharge(payload: unknown, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/charges", { body: payload, signal: options.signal });
  }

  /** `GET /contacts` — list contacts. */
  listContacts(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/contacts", { signal: options.signal });
  }

  /** `GET /customers` — list all customers or find your own account. */
  listCustomers(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/customers", { signal: options.signal });
  }

  /** `GET /customers/{account}` — represent a customer. */
  getCustomer(account: number, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/customers/{account}", {
      pathParams: { account },
      signal: options.signal,
    });
  }

  /** `GET /customers/{account}/announcements` — list a customer's audio files. */
  listCustomerAnnouncements(account: number, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/customers/{account}/announcements", {
      pathParams: { account },
      signal: options.signal,
    });
  }

  /** `GET /customers/{account}/announcements/{announcement_id}` — one audio file. */
  getCustomerAnnouncement(
    account: number,
    announcementId: string,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("GET", "/customers/{account}/announcements/{announcement_id}", {
      pathParams: { account, announcement_id: announcementId },
      signal: options.signal,
    });
  }

  /** `DELETE /customers/{account}/announcements/{announcement_id}` — delete an audio file. */
  deleteCustomerAnnouncement(
    account: number,
    announcementId: string,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("DELETE", "/customers/{account}/announcements/{announcement_id}", {
      pathParams: { account, announcement_id: announcementId },
      signal: options.signal,
    });
  }

  /** `GET /faxes` — list global ongoing faxes. */
  listFaxes(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/faxes", { signal: options.signal });
  }

  /** `GET /hosted` — list Hosted VoIP domains. */
  listHosted(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/hosted", { signal: options.signal });
  }

  /** `GET /ip-address` — the IP address this request originated from. */
  getIpAddress(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/ip-address", { signal: options.signal });
  }

  /** `GET /support/ip-address` — same operation exposed under /support. */
  getSupportIpAddress(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/support/ip-address", { signal: options.signal });
  }

  /** `GET /mobile` — list mobile accounts. */
  listMobile(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/mobile", { signal: options.signal });
  }

  /** `GET /numbers` — list available Ofcom number allocations. */
  listNumbers(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/numbers", { signal: options.signal });
  }

  /** `GET /numbers/areacodes` — search available numbers by areacode. */
  listNumberAreacodes(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/numbers/areacodes", { signal: options.signal });
  }

  /** `GET /partners` — list SureVoIP Partner accounts. */
  listPartners(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/partners", { signal: options.signal });
  }

  /** `GET /porting` — list ported numbers. */
  listPorting(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/porting", { signal: options.signal });
  }

  /** `GET /service-status` — list all service status messages. */
  getServiceStatus(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/service-status", { signal: options.signal });
  }

  /** `GET /support/service-status` — same operation exposed under /support. */
  getSupportServiceStatus(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/support/service-status", { signal: options.signal });
  }

  /** `GET /sip` — list all SIP accounts. */
  listSip(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/sip", { signal: options.signal });
  }

  /** `GET /sms` — list SMS. */
  listSms(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/sms", { signal: options.signal });
  }

  /** `POST /support/echo` — return the posted data for testing. */
  echo(payload: unknown, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/support/echo", { body: payload, signal: options.signal });
  }

  /** `GET /topups` — list all account credit topups. */
  listTopups(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/topups", { signal: options.signal });
  }

  private async request<T>(method: string, template: string, options: CallOptions = {}): Promise<T> {
    const path = fillPath(template, options.pathParams ?? {});
    const url = this.buildUrl(path, options.query);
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
        const body = encodeBody(options.body, headers);
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = body;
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
      return Math.min(retryAfter * 1000, MAX_BACKOFF_MS);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new SureVoipClient(options)`. */
export function createClient(options: ClientOptions = {}): SureVoipClient {
  return new SureVoipClient(options);
}
