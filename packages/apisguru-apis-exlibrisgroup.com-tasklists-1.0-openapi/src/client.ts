/**
 * Zero-dependency TypeScript SDK for the Ex Libris Alma Task Lists API
 * (`apisguru-apis-exlibrisgroup.com-tasklists-1.0-openapi`).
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
  { method: "GET", path: "/almaws/v1/task-lists/printouts", operationId: "getPrintouts" },
  { method: "POST", path: "/almaws/v1/task-lists/printouts", operationId: "actOnPrintouts" },
  { method: "GET", path: "/almaws/v1/task-lists/printouts/{printout_id}", operationId: "getPrintout" },
  { method: "POST", path: "/almaws/v1/task-lists/printouts/{printout_id}", operationId: "actOnPrintout" },
  { method: "GET", path: "/almaws/v1/task-lists/requested-resources", operationId: "getRequestedResources" },
  { method: "POST", path: "/almaws/v1/task-lists/requested-resources", operationId: "actOnRequestedResources" },
  { method: "GET", path: "/almaws/v1/task-lists/rs/lending-requests", operationId: "getLendingRequests" },
  { method: "POST", path: "/almaws/v1/task-lists/rs/lending-requests", operationId: "actOnLendingRequests" },
  { method: "GET", path: "/almaws/v1/task-lists/test", operationId: "getTest" },
  { method: "POST", path: "/almaws/v1/task-lists/test", operationId: "postTest" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Ex Libris code-table style value with a description attribute. */
export interface CodeValue {
  readonly desc?: string;
  readonly value?: string;
}

/** Printout status (Pending/Printed/Canceled). */
export interface PrintoutStatus {
  readonly desc?: string;
  readonly value?: string;
}

/** A single letter queued for printing. */
export interface Printout {
  readonly id?: string;
  readonly printout?: string;
  readonly letter?: string;
  readonly date?: string;
  readonly size?: string;
  readonly source?: string;
  readonly link?: string;
  readonly printer?: CodeValue;
  readonly status?: PrintoutStatus;
}

/** Envelope returned by the printout endpoints. */
export interface PrintoutList {
  readonly printout?: readonly Printout[];
  readonly total_record_count?: number;
}

/** A copy of a requested resource. */
export interface RequestedResourceCopy {
  readonly pid?: string;
  readonly barcode?: string;
  readonly alternative_call_number?: string;
  readonly storage_location_id?: string;
  readonly base_status?: CodeValue;
  readonly link?: string;
}

/** The location of a requested resource. */
export interface RequestedResourceLocation {
  readonly call_number?: string;
  readonly shelving_location?: string;
  readonly library?: CodeValue;
  readonly holding_id?: CodeValue;
  readonly copy?: readonly RequestedResourceCopy[];
}

/** A user request attached to a requested resource. */
export interface RequestedResourceRequest {
  readonly id?: string;
  readonly request_type?: string;
  readonly request_sub_type?: CodeValue;
  readonly request_date?: string;
  readonly request_time?: string;
  readonly destination?: CodeValue;
  readonly requester?: CodeValue;
  readonly comment?: string;
  readonly printed?: boolean;
  readonly reported?: boolean;
}

/** Bibliographic metadata about a requested resource. */
export interface ResourceMetadata {
  readonly mms_id?: CodeValue;
  readonly title?: string;
  readonly author?: string;
  readonly publisher?: string;
  readonly publication_place?: string;
  readonly publication_year?: string;
  readonly isbn?: string;
  readonly issn?: string;
}

/** A resource waiting on the shelf to be picked. */
export interface RequestedResource {
  readonly location?: RequestedResourceLocation;
  readonly request?: readonly RequestedResourceRequest[];
  readonly resource_metadata?: ResourceMetadata;
}

/** Envelope returned by the requested-resources endpoints. */
export interface RequestedResourceList {
  readonly requested_resource?: readonly RequestedResource[];
  readonly total_record_count?: number;
}

/** Monetary amount with currency code. */
export interface Amount {
  readonly sum?: number;
  readonly currency?: CodeValue;
}

/** A note attached to a resource sharing request. */
export interface RsNote {
  readonly content?: string;
  readonly created_by?: string;
  readonly created_date?: string;
}

/** A resource sharing (lending/borrowing) request. */
export interface ResourceSharingRequest {
  readonly request_id?: string;
  readonly external_id?: string;
  readonly title?: string;
  readonly author?: string;
  readonly author_initials?: string;
  readonly barcode?: string;
  readonly additional_barcode?: readonly string[];
  readonly additional_person_name?: string;
  readonly agree_to_copyright_terms?: boolean;
  readonly allow_other_formats?: boolean;
  readonly bib_note?: string;
  readonly call_number?: string;
  readonly chapter?: string;
  readonly chapter_author?: string;
  readonly chapter_title?: string;
  readonly citation_type?: CodeValue;
  readonly copyright_status?: CodeValue;
  readonly created_date?: string;
  readonly created_time?: string;
  readonly doi?: string;
  readonly edition?: string;
  readonly editor?: string;
  readonly end_page?: string;
  readonly format?: CodeValue;
  readonly fund?: CodeValue;
  readonly has_active_notes?: boolean;
  readonly isbn?: string;
  readonly issn?: string;
  readonly issue?: string;
  readonly journal_title?: string;
  readonly last_interest_date?: string;
  readonly last_modified_date?: string;
  readonly last_modified_time?: string;
  readonly lcc_number?: string;
  readonly level_of_service?: CodeValue;
  readonly lost_damaged_fee?: Amount;
  readonly maximum_fee?: number;
  readonly mms_id?: string;
  readonly need_patron_info?: boolean;
  readonly note?: string;
  readonly oclc_number?: string;
  readonly other_standard_id?: string;
  readonly owner?: string;
  readonly pages?: string;
  readonly part?: string;
  readonly partner?: CodeValue;
  readonly pickup_location?: CodeValue;
  readonly pickup_location_type?: string;
  readonly place_of_publication?: string;
  readonly pmid?: string;
  readonly preferred_send_method?: CodeValue;
  readonly printed?: boolean;
  readonly publisher?: string;
  readonly reading_room?: CodeValue;
  readonly receive_cost?: Amount;
  readonly remote_record_id?: string;
  readonly reported?: boolean;
  readonly request_cost?: Amount;
  readonly requested_language?: CodeValue;
  readonly requested_media?: string;
  readonly requester?: CodeValue;
  readonly rs_note?: readonly RsNote[];
  readonly series_title_number?: string;
  readonly shipping_cost?: Amount;
  readonly source?: string;
  readonly specific_edition?: boolean;
  readonly start_page?: string;
  readonly status?: CodeValue;
  readonly supplied_format?: CodeValue;
  readonly text_email?: string;
  readonly text_postal_1?: string;
  readonly text_postal_2?: string;
  readonly text_postal_3?: string;
  readonly text_postal_4?: string;
  readonly use_alternative_address?: boolean;
  readonly user_request?: CodeValue;
  readonly volume?: string;
  readonly willing_to_pay?: boolean;
  readonly year?: string;
}

/** Envelope returned by the lending-requests endpoints. */
export interface ResourceSharingRequestList {
  readonly user_resource_sharing_request?: readonly ResourceSharingRequest[];
  readonly total_record_count?: number;
}

/** Query filters accepted by `GET /task-lists/printouts`. */
export interface PrintoutQuery {
  letter?: string;
  status?: string;
  printer_id?: string;
  printout_id?: string;
  limit?: number;
  offset?: number;
}

/** Query filters accepted by `POST /task-lists/printouts`. */
export interface PrintoutActionQuery extends PrintoutQuery {
  op: string;
}

/** Query filters accepted by `GET /task-lists/requested-resources`. */
export interface RequestedResourcesQuery {
  library: string;
  circ_desk: string;
  location?: string;
  order_by?: string;
  direction?: string;
  pickup_inst?: string;
  reported?: string;
  printed?: string;
  limit?: number;
  offset?: number;
}

/** Query filters accepted by `POST /task-lists/requested-resources`. */
export interface RequestedResourcesActionQuery {
  library?: string;
  circ_desk?: string;
  op?: string;
  location?: string;
  pickup_inst?: string;
  reported?: string;
  printed?: string;
}

/** Query filters accepted by the lending-request endpoints. */
export interface LendingRequestsQuery {
  library?: string;
  status?: string;
  printed?: string;
  reported?: string;
  partner?: string;
  requested_format?: string;
  supplied_format?: string;
}

/** Query filters accepted by `POST /task-lists/rs/lending-requests`. */
export interface LendingRequestsActionQuery extends LendingRequestsQuery {
  op?: string;
}

/** Constructor options for {@link TaskListsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Alma API key sent as the `apikey` query parameter (ApiKeyAuth). */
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

const DEFAULT_BASE_URL = "https://api-eu.hosted.exlibrisgroup.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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

function toQuery(record: object | undefined): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  if (!record) {
    return out;
  }
  for (const [key, value] of Object.entries(record)) {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Typed client for the Ex Libris Alma Task Lists API.
 *
 * @example
 * const client = new TaskListsClient({ apiKey: process.env.ALMA_API_KEY });
 * const printouts = await client.getPrintouts({ limit: 10 });
 */
export class TaskListsClient {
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
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (this.apiKey !== undefined && this.apiKey.length > 0) {
      url.searchParams.set("apikey", this.apiKey);
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /almaws/v1/task-lists/printouts` — retrieve printouts. */
  async getPrintouts(
    query: PrintoutQuery = {},
    options: RequestOptions = {}
  ): Promise<PrintoutList> {
    return this.request<PrintoutList>("GET", "/almaws/v1/task-lists/printouts", {}, toQuery(query), options);
  }

  /** `POST /almaws/v1/task-lists/printouts` — act on printouts. */
  async actOnPrintouts(
    query: PrintoutActionQuery,
    options: RequestOptions = {}
  ): Promise<PrintoutList> {
    return this.request<PrintoutList>("POST", "/almaws/v1/task-lists/printouts", {}, toQuery(query), options);
  }

  /** `GET /almaws/v1/task-lists/printouts/{printout_id}` — retrieve a printout. */
  async getPrintout(
    printoutId: string,
    options: RequestOptions = {}
  ): Promise<Printout> {
    return this.request<Printout>(
      "GET",
      "/almaws/v1/task-lists/printouts/{printout_id}",
      { printout_id: printoutId },
      undefined,
      options
    );
  }

  /** `POST /almaws/v1/task-lists/printouts/{printout_id}` — operate on a printout. */
  async actOnPrintout(
    printoutId: string,
    op: string,
    options: RequestOptions = {}
  ): Promise<Printout> {
    return this.request<Printout>(
      "POST",
      "/almaws/v1/task-lists/printouts/{printout_id}",
      { printout_id: printoutId },
      { op },
      options
    );
  }

  /** `GET /almaws/v1/task-lists/requested-resources` — get requested resources. */
  async getRequestedResources(
    query: RequestedResourcesQuery,
    options: RequestOptions = {}
  ): Promise<RequestedResourceList> {
    return this.request<RequestedResourceList>(
      "GET",
      "/almaws/v1/task-lists/requested-resources",
      {},
      toQuery(query),
      options
    );
  }

  /** `POST /almaws/v1/task-lists/requested-resources` — act on requested resources. */
  async actOnRequestedResources(
    query: RequestedResourcesActionQuery = {},
    options: RequestOptions = {}
  ): Promise<RequestedResourceList> {
    return this.request<RequestedResourceList>(
      "POST",
      "/almaws/v1/task-lists/requested-resources",
      {},
      toQuery(query),
      options
    );
  }

  /** `GET /almaws/v1/task-lists/rs/lending-requests` — get lending requests. */
  async getLendingRequests(
    query: LendingRequestsQuery = {},
    options: RequestOptions = {}
  ): Promise<ResourceSharingRequestList> {
    return this.request<ResourceSharingRequestList>(
      "GET",
      "/almaws/v1/task-lists/rs/lending-requests",
      {},
      toQuery(query),
      options
    );
  }

  /** `POST /almaws/v1/task-lists/rs/lending-requests` — act on lending requests. */
  async actOnLendingRequests(
    query: LendingRequestsActionQuery = {},
    options: RequestOptions = {}
  ): Promise<ResourceSharingRequest> {
    return this.request<ResourceSharingRequest>(
      "POST",
      "/almaws/v1/task-lists/rs/lending-requests",
      {},
      toQuery(query),
      options
    );
  }

  /** `GET /almaws/v1/task-lists/test` — task-lists test API. */
  async getTest(options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      "GET",
      "/almaws/v1/task-lists/test",
      {},
      undefined,
      options
    );
  }

  /** `POST /almaws/v1/task-lists/test` — task-lists test API with write permissions. */
  async postTest(options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      "POST",
      "/almaws/v1/task-lists/test",
      {},
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue> | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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

/** Convenience factory mirroring `new TaskListsClient(options)`. */
export function createClient(options: ClientOptions = {}): TaskListsClient {
  return new TaskListsClient(options);
}
