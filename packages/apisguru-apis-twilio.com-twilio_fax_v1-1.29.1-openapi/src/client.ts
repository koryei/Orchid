/**
 * Zero-dependency TypeScript SDK for the Twilio Fax API
 * (`apisguru-apis-twilio.com-twilio_fax_v1-1.29.1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Authentication is HTTP Basic (`AccountSid:AuthToken`) as declared by the
 * `accountSid_authToken` security scheme of the OpenAPI document.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Where an OpenAPI parameter is carried on the wire. */
export type ParameterLocation = "path" | "query";

/** One OpenAPI parameter of an operation. */
export interface ParameterSpec {
  readonly name: string;
  readonly location: ParameterLocation;
  readonly required: boolean;
  readonly description: string;
}

/** An operation plus its OpenAPI parameter metadata. */
export interface OperationSpec extends EndpointSpec {
  readonly summary: string;
  readonly parameters: readonly ParameterSpec[];
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v1/Faxes", operationId: "ListFax" },
  { method: "GET", path: "/v1/Faxes/{FaxSid}/Media", operationId: "ListFaxMedia" },
  { method: "DELETE", path: "/v1/Faxes/{FaxSid}/Media/{Sid}", operationId: "DeleteFaxMedia" },
  { method: "GET", path: "/v1/Faxes/{FaxSid}/Media/{Sid}", operationId: "FetchFaxMedia" },
  { method: "DELETE", path: "/v1/Faxes/{Sid}", operationId: "DeleteFax" },
  { method: "GET", path: "/v1/Faxes/{Sid}", operationId: "FetchFax" },
];

/** Operation metadata used by the SDK and the MCP server. */
export const SDK_OPERATIONS: readonly OperationSpec[] = [
  {
    method: "GET",
    path: "/v1/Faxes",
    operationId: "ListFax",
    summary: "Retrieve a list of all faxes.",
    parameters: [
      { name: "From", location: "query", required: false, description: "Only faxes sent from this E.164 number." },
      { name: "To", location: "query", required: false, description: "Only faxes sent to this E.164 number." },
      {
        name: "DateCreatedOnOrBefore",
        location: "query",
        required: false,
        description: "Only faxes created on or before this ISO 8601 instant.",
      },
      {
        name: "DateCreatedAfter",
        location: "query",
        required: false,
        description: "Only faxes created after this ISO 8601 instant.",
      },
      { name: "PageSize", location: "query", required: false, description: "Resources per page (1-1000)." },
    ],
  },
  {
    method: "GET",
    path: "/v1/Faxes/{FaxSid}/Media",
    operationId: "ListFaxMedia",
    summary: "Retrieve a list of all fax media instances for the specified fax.",
    parameters: [
      { name: "FaxSid", location: "path", required: true, description: "The SID of the fax." },
      { name: "PageSize", location: "query", required: false, description: "Resources per page (1-1000)." },
    ],
  },
  {
    method: "DELETE",
    path: "/v1/Faxes/{FaxSid}/Media/{Sid}",
    operationId: "DeleteFaxMedia",
    summary: "Delete a specific fax media instance.",
    parameters: [
      { name: "FaxSid", location: "path", required: true, description: "The SID of the fax." },
      { name: "Sid", location: "path", required: true, description: "The SID of the FaxMedia resource." },
    ],
  },
  {
    method: "GET",
    path: "/v1/Faxes/{FaxSid}/Media/{Sid}",
    operationId: "FetchFaxMedia",
    summary: "Fetch a specific fax media instance.",
    parameters: [
      { name: "FaxSid", location: "path", required: true, description: "The SID of the fax." },
      { name: "Sid", location: "path", required: true, description: "The SID of the FaxMedia resource." },
    ],
  },
  {
    method: "DELETE",
    path: "/v1/Faxes/{Sid}",
    operationId: "DeleteFax",
    summary: "Delete a specific fax and its associated media.",
    parameters: [{ name: "Sid", location: "path", required: true, description: "The SID of the fax." }],
  },
  {
    method: "GET",
    path: "/v1/Faxes/{Sid}",
    operationId: "FetchFax",
    summary: "Fetch a specific fax.",
    parameters: [{ name: "Sid", location: "path", required: true, description: "The SID of the fax." }],
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Direction of a fax transmission. */
export type FaxDirection = "inbound" | "outbound";

/** Rendering quality requested for a fax. */
export type FaxQuality = "standard" | "fine" | "superfine";

/** Lifecycle status of a fax. */
export type FaxStatus =
  | "queued"
  | "processing"
  | "sending"
  | "delivered"
  | "receiving"
  | "received"
  | "no-answer"
  | "busy"
  | "failed"
  | "canceled";

/** Twilio list pagination metadata. */
export interface PageMeta {
  readonly first_page_url?: string;
  readonly key?: string;
  readonly next_page_url?: string;
  readonly page?: number;
  readonly page_size?: number;
  readonly previous_page_url?: string;
  readonly url?: string;
}

/** A `fax.v1.fax` resource. */
export interface Fax {
  readonly account_sid?: string | null;
  readonly api_version?: string | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly direction?: FaxDirection | null;
  readonly duration?: number | null;
  readonly from?: string | null;
  readonly links?: Record<string, string> | null;
  readonly media_sid?: string | null;
  readonly media_url?: string | null;
  readonly num_pages?: number | null;
  readonly price?: number | null;
  readonly price_unit?: string | null;
  readonly quality?: FaxQuality | null;
  readonly sid?: string | null;
  readonly status?: FaxStatus | null;
  readonly to?: string | null;
  readonly url?: string | null;
}

/** A `fax.v1.fax.fax_media` resource. */
export interface FaxMedia {
  readonly account_sid?: string | null;
  readonly content_type?: string | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly fax_sid?: string | null;
  readonly sid?: string | null;
  readonly url?: string | null;
}

/** Response body of `GET /v1/Faxes`. */
export interface FaxList {
  readonly faxes?: readonly Fax[];
  readonly meta?: PageMeta;
}

/** Response body of `GET /v1/Faxes/{FaxSid}/Media`. */
export interface FaxMediaList {
  readonly media?: readonly FaxMedia[];
  readonly meta?: PageMeta;
}

/** Parameters of `GET /v1/Faxes`. */
export interface ListFaxesParams {
  readonly from?: string;
  readonly to?: string;
  readonly dateCreatedOnOrBefore?: string;
  readonly dateCreatedAfter?: string;
  readonly pageSize?: number;
}

/** Parameters of `GET /v1/Faxes/{FaxSid}/Media`. */
export interface ListFaxMediaParams {
  readonly faxSid: string;
  readonly pageSize?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://fax.twilio.com`. */
  baseUrl?: string;
  /** Twilio Account SID used for HTTP Basic authentication. */
  accountSid?: string;
  /** Twilio Auth Token used for HTTP Basic authentication. */
  authToken?: string;
  /** Pre-encoded `Authorization` header value, used when no SID/token is set. */
  authorization?: string;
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
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://fax.twilio.com";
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

function encodeBase64(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

function fillPath(template: string, values: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (match: string, key: string): string => {
    const value = values[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter ${key} for ${template}`);
    }
    return encodeURIComponent(value);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Twilio Fax API.
 *
 * @example
 * const client = new OrchidClient({ accountSid, authToken });
 * const page = await client.listFaxes({ pageSize: 20 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly authorization: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.authorization =
      options.authorization ??
      (options.accountSid !== undefined && options.authToken !== undefined
        ? `Basic ${encodeBase64(`${options.accountSid}:${options.authToken}`)}`
        : undefined);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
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

  /** `GET /v1/Faxes` — list faxes, optionally filtered. */
  async listFaxes(params: ListFaxesParams = {}, options: RequestOptions = {}): Promise<FaxList> {
    return this.send<FaxList>(
      "GET",
      "/v1/Faxes",
      {},
      {
        From: params.from,
        To: params.to,
        DateCreatedOnOrBefore: params.dateCreatedOnOrBefore,
        DateCreatedAfter: params.dateCreatedAfter,
        PageSize: params.pageSize,
      },
      options
    );
  }

  /** `GET /v1/Faxes/{FaxSid}/Media` — list media of one fax. */
  async listFaxMedia(params: ListFaxMediaParams, options: RequestOptions = {}): Promise<FaxMediaList> {
    return this.send<FaxMediaList>(
      "GET",
      "/v1/Faxes/{FaxSid}/Media",
      { FaxSid: params.faxSid },
      { PageSize: params.pageSize },
      options
    );
  }

  /** `DELETE /v1/Faxes/{FaxSid}/Media/{Sid}` — delete one media instance. */
  async deleteFaxMedia(faxSid: string, sid: string, options: RequestOptions = {}): Promise<void> {
    await this.send<undefined>("DELETE", "/v1/Faxes/{FaxSid}/Media/{Sid}", { FaxSid: faxSid, Sid: sid }, {}, options);
  }

  /** `GET /v1/Faxes/{FaxSid}/Media/{Sid}` — fetch one media instance. */
  async fetchFaxMedia(faxSid: string, sid: string, options: RequestOptions = {}): Promise<FaxMedia> {
    return this.send<FaxMedia>("GET", "/v1/Faxes/{FaxSid}/Media/{Sid}", { FaxSid: faxSid, Sid: sid }, {}, options);
  }

  /** `DELETE /v1/Faxes/{Sid}` — delete a fax and its media. */
  async deleteFax(sid: string, options: RequestOptions = {}): Promise<void> {
    await this.send<undefined>("DELETE", "/v1/Faxes/{Sid}", { Sid: sid }, {}, options);
  }

  /** `GET /v1/Faxes/{Sid}` — fetch one fax. */
  async fetchFax(sid: string, options: RequestOptions = {}): Promise<Fax> {
    return this.send<Fax>("GET", "/v1/Faxes/{Sid}", { Sid: sid }, {}, options);
  }

  private async send<T>(
    method: string,
    pathTemplate: string,
    pathValues: Readonly<Record<string, string>>,
    query: Readonly<Record<string, QueryValue>>,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(pathTemplate, pathValues);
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
        if (this.authorization !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(this.authorization));
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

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
