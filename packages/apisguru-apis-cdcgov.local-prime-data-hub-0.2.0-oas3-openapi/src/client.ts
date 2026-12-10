/**
 * Zero-dependency TypeScript SDK for the Prime ReportStream data hub
 * (`apisguru-apis-cdcgov.local-prime-data-hub-0.2.0-oas3-openapi`).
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
  { method: "POST", path: "/reports", operationId: "post_report" },
  { method: "GET", path: "/settings/organizations", operationId: "get_organizations" },
  { method: "HEAD", path: "/settings/organizations", operationId: "head_organizations" },
  { method: "DELETE", path: "/settings/organizations/{organizationName}", operationId: "delete_organization" },
  { method: "GET", path: "/settings/organizations/{organizationName}", operationId: "get_organization" },
  { method: "PUT", path: "/settings/organizations/{organizationName}", operationId: "put_organization" },
  {
    method: "GET",
    path: "/settings/organizations/{organizationName}/receivers",
    operationId: "get_receivers",
  },
  {
    method: "DELETE",
    path: "/settings/organizations/{organizationName}/receivers/{receiverName}",
    operationId: "delete_receiver",
  },
  {
    method: "GET",
    path: "/settings/organizations/{organizationName}/receivers/{receiverName}",
    operationId: "get_receiver",
  },
  {
    method: "PUT",
    path: "/settings/organizations/{organizationName}/receivers/{receiverName}",
    operationId: "put_receiver",
  },
  {
    method: "GET",
    path: "/settings/organizations/{organizationName}/senders",
    operationId: "get_senders",
  },
  {
    method: "DELETE",
    path: "/settings/organizations/{organizationName}/senders/{senderName}",
    operationId: "delete_sender",
  },
  {
    method: "GET",
    path: "/settings/organizations/{organizationName}/senders/{senderName}",
    operationId: "get_sender",
  },
  {
    method: "PUT",
    path: "/settings/organizations/{organizationName}/senders/{senderName}",
    operationId: "put_sender",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Metadata attached to a settings revision. */
export interface SettingMetadata {
  readonly createdAt?: string;
  readonly createdBy?: string;
  readonly version?: number;
}

/** An organization connected to the data hub. */
export interface Organization {
  readonly name: string;
  readonly description: string;
  readonly jurisdiction: "National" | "State" | "County";
  readonly stateCode?: string;
  readonly countyName?: string;
  readonly meta?: SettingMetadata;
}

/** A receiver of reports from the data hub. */
export interface Receiver {
  readonly name: string;
  readonly description: string;
  readonly topic: string;
  readonly organizationName?: string;
  readonly meta?: SettingMetadata;
  readonly jurisdictionalFilters?: readonly Record<string, unknown>[];
  readonly timing?: { readonly frequency: "REAL_TIME" | "HOURLY" | "DAILY"; readonly dailyAt?: number };
  readonly translations?: readonly Record<string, unknown>[];
}

/** A sender of reports to the data hub. */
export interface Sender {
  readonly name: string;
  readonly description: string;
  readonly topic: string;
  readonly schema: string;
  readonly format: "CSV";
  readonly organizationName?: string;
  readonly meta?: SettingMetadata;
}

/** A single validation detail attached to a report. */
export interface Detail {
  readonly scope?: "Parameter" | "Report" | "Item";
  readonly id?: string;
  readonly detail?: string;
}

/** A destination of a submitted report. */
export interface Destination {
  readonly organization?: string;
  readonly organization_id?: string;
  readonly service?: string;
  readonly itemCount?: number;
  readonly sending_at?: string;
}

/** Per-item routing information. */
export interface ItemRouting {
  readonly reportIndex?: number;
  readonly trackingId?: string;
  readonly destinations?: readonly string[];
}

/** The hub's response envelope for a submitted report. */
export interface Report {
  readonly id: string;
  readonly topic?: string;
  readonly timestamp?: string;
  readonly reportItemCount?: number;
  readonly errorCount?: number;
  readonly warningCount?: number;
  readonly destinationCount?: number;
  readonly errors?: readonly Detail[];
  readonly warnings?: readonly Detail[];
  readonly destinations?: readonly Destination[];
  readonly routing?: readonly ItemRouting[];
}

/** Ways to process a submitted report. */
export type ReportOption =
  | "ValidatePayload"
  | "CheckConnections"
  | "SendImmediately"
  | "SkipSend"
  | "SkipInvalidItems";

/** Parameters accepted by {@link OrchidClient.postReport}. */
export interface PostReportParams {
  /** The client's name that matches the client name in metadata. */
  client: string;
  /** The CSV payload being routed to public health receivers. */
  body: string;
  option?: ReportOption;
  /** Dynamic default values, e.g. `["processing_mode_code:D"]`. */
  default?: string | readonly string[];
  /** Limit the possible receivers to these names. */
  routeTo?: string | readonly string[];
}

/** Metadata returned by body-less operations such as `HEAD /settings/organizations`. */
export interface ResponseMeta {
  readonly status: number;
  readonly headers: Headers;
  readonly lastModified: string | null;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent in the `x-functions-key` header. */
  apiKey?: string;
  /** OAuth2 access token sent as a bearer credential. */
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

interface RequestInit_ {
  readonly query?: Record<string, QueryValue>;
  readonly body?: string;
  readonly contentType?: string;
  readonly signal?: AbortSignal;
  readonly expectBody?: boolean;
}

const DEFAULT_BASE_URL = "https://reportstream.cdc.gov";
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

function joinList(value: string | readonly string[] | undefined): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  return typeof value === "string" ? value : value.join(",");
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
 * Typed client for the Prime ReportStream data hub.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const organizations = await client.getOrganizations();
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

  /** `POST /reports` — submit a CSV report for routing to public health receivers. */
  async postReport(params: PostReportParams, options: RequestOptions = {}): Promise<Report> {
    return this.request<Report>("POST", "/reports", {
      query: {
        client: params.client,
        option: params.option,
        default: joinList(params.default),
        routeTo: joinList(params.routeTo),
      },
      body: params.body,
      contentType: "text/csv",
      signal: options.signal,
    });
  }

  /** `GET /settings/organizations` — every organization setting (admin access). */
  async getOrganizations(options: RequestOptions = {}): Promise<Organization[]> {
    return this.request<Organization[]>("GET", "/settings/organizations", { signal: options.signal });
  }

  /** `HEAD /settings/organizations` — last-modified metadata for all settings. */
  async headOrganizations(options: RequestOptions = {}): Promise<ResponseMeta> {
    return this.requestMeta("/settings/organizations", options);
  }

  /** `GET /settings/organizations/{organizationName}` — a single organization. */
  async getOrganization(organizationName: string, options: RequestOptions = {}): Promise<Organization> {
    return this.request<Organization>("GET", `/settings/organizations/${encodeURIComponent(organizationName)}`, {
      signal: options.signal,
    });
  }

  /** `PUT /settings/organizations/{organizationName}` — create or update an organization. */
  async putOrganization(
    organizationName: string,
    organization: Organization,
    options: RequestOptions = {}
  ): Promise<Organization> {
    return this.request<Organization>("PUT", `/settings/organizations/${encodeURIComponent(organizationName)}`, {
      body: JSON.stringify(organization),
      contentType: "application/json",
      signal: options.signal,
    });
  }

  /** `DELETE /settings/organizations/{organizationName}` — delete an organization. */
  async deleteOrganization(organizationName: string, options: RequestOptions = {}): Promise<Organization> {
    return this.request<Organization>("DELETE", `/settings/organizations/${encodeURIComponent(organizationName)}`, {
      signal: options.signal,
    });
  }

  /** `GET /settings/organizations/{organizationName}/receivers` — receivers of an organization. */
  async getReceivers(organizationName: string, options: RequestOptions = {}): Promise<Receiver[]> {
    return this.request<Receiver[]>(
      "GET",
      `/settings/organizations/${encodeURIComponent(organizationName)}/receivers`,
      { signal: options.signal }
    );
  }

  /** `GET /settings/organizations/{organizationName}/receivers/{receiverName}`. */
  async getReceiver(
    organizationName: string,
    receiverName: string,
    options: RequestOptions = {}
  ): Promise<Receiver> {
    return this.request<Receiver>("GET", this.receiverPath(organizationName, receiverName), {
      signal: options.signal,
    });
  }

  /** `PUT /settings/organizations/{organizationName}/receivers/{receiverName}`. */
  async putReceiver(
    organizationName: string,
    receiverName: string,
    receiver: Receiver,
    options: RequestOptions = {}
  ): Promise<Receiver> {
    return this.request<Receiver>("PUT", this.receiverPath(organizationName, receiverName), {
      body: JSON.stringify(receiver),
      contentType: "application/json",
      signal: options.signal,
    });
  }

  /** `DELETE /settings/organizations/{organizationName}/receivers/{receiverName}`. */
  async deleteReceiver(
    organizationName: string,
    receiverName: string,
    options: RequestOptions = {}
  ): Promise<Receiver> {
    return this.request<Receiver>("DELETE", this.receiverPath(organizationName, receiverName), {
      signal: options.signal,
    });
  }

  /** `GET /settings/organizations/{organizationName}/senders` — senders of an organization. */
  async getSenders(organizationName: string, options: RequestOptions = {}): Promise<Sender[]> {
    return this.request<Sender[]>(
      "GET",
      `/settings/organizations/${encodeURIComponent(organizationName)}/senders`,
      { signal: options.signal }
    );
  }

  /** `GET /settings/organizations/{organizationName}/senders/{senderName}`. */
  async getSender(organizationName: string, senderName: string, options: RequestOptions = {}): Promise<Sender> {
    return this.request<Sender>("GET", this.senderPath(organizationName, senderName), {
      signal: options.signal,
    });
  }

  /** `PUT /settings/organizations/{organizationName}/senders/{senderName}`. */
  async putSender(
    organizationName: string,
    senderName: string,
    sender: Sender,
    options: RequestOptions = {}
  ): Promise<Sender[]> {
    return this.request<Sender[]>("PUT", this.senderPath(organizationName, senderName), {
      body: JSON.stringify(sender),
      contentType: "application/json",
      signal: options.signal,
    });
  }

  /** `DELETE /settings/organizations/{organizationName}/senders/{senderName}`. */
  async deleteSender(organizationName: string, senderName: string, options: RequestOptions = {}): Promise<Sender> {
    return this.request<Sender>("DELETE", this.senderPath(organizationName, senderName), {
      signal: options.signal,
    });
  }

  private receiverPath(organizationName: string, receiverName: string): string {
    return `/settings/organizations/${encodeURIComponent(organizationName)}/receivers/${encodeURIComponent(
      receiverName
    )}`;
  }

  private senderPath(organizationName: string, senderName: string): string {
    return `/settings/organizations/${encodeURIComponent(organizationName)}/senders/${encodeURIComponent(
      senderName
    )}`;
  }

  private buildHeaders(contentType: string | undefined): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (contentType !== undefined) {
      headers.set("Content-Type", contentType);
    }
    if (this.apiKey !== undefined) {
      headers.set("x-functions-key", sanitizeHeaderValue(this.apiKey));
    }
    if (this.accessToken !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
    }
    return headers;
  }

  private async send(method: string, path: string, init: RequestInit_): Promise<Response> {
    const url = this.buildUrl(path, init.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const requestInit: RequestInit = {
          method,
          headers: this.buildHeaders(init.contentType),
          signal: controller.signal,
        };
        if (init.body !== undefined && method !== "GET" && method !== "HEAD") {
          requestInit.body = init.body;
        }
        const response = await this.fetchFn(url, requestInit);
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        const parsed = parseBody(text, false);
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

  private async request<T>(method: string, path: string, init: RequestInit_): Promise<T> {
    const response = await this.send(method, path, init);
    const text = await response.text();
    const parsed = parseBody(text, true);
    return parsed as T;
  }

  private async requestMeta(path: string, options: RequestOptions): Promise<ResponseMeta> {
    const response = await this.send("HEAD", path, { signal: options.signal });
    return {
      status: response.status,
      headers: response.headers,
      lastModified: response.headers.get("Last-Modified"),
    };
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
