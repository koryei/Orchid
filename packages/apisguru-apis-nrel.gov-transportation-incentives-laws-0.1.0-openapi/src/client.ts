/**
 * Zero-dependency TypeScript SDK for the NREL Transportation Laws and Incentives
 * API (`apisguru-apis-nrel.gov-transportation-incentives-laws-0.1.0-openapi`).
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
  { method: "GET", path: "/v1.{output_format}", operationId: "transportation_incentives_laws_all" },
  {
    method: "GET",
    path: "/v1/category-list.{output_format}",
    operationId: "transportation_incentives_laws_categories",
  },
  { method: "GET", path: "/v1/pocs.{output_format}", operationId: "transportation_incentives_laws_pocs" },
  { method: "GET", path: "/v1/{id}.{output_format}", operationId: "transportation_incentives_laws_id" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Response serialization format supported by the API. */
export type OutputFormat = "json" | "xml" | "csv";

/** Response format allowed for the list endpoint. */
export type ListOutputFormat = "json" | "xml" | "csv";

/** Response format allowed for the category, contact and detail endpoints. */
export type DetailOutputFormat = "json" | "xml";

/** Version metadata returned with every payload. */
export interface Metadata {
  readonly count?: number;
  readonly version: string;
}

/** The parameters that were passed to the API. */
export type Inputs = Record<string, unknown>;

/** A category that a law applies to. */
export interface Category {
  readonly category_type: string;
  readonly code: string;
  readonly title: string;
}

/** A full law category with help text and sort order. */
export interface FullCategory {
  readonly category_type: string;
  readonly code: string;
  readonly help_text?: string;
  readonly sort_order: string;
  readonly title: string;
}

/** A topic assigned to a law. */
export interface LawTopics {
  readonly id: number;
  readonly sort_order: number;
  readonly title: string;
}

/** A law type descriptor. */
export interface LawType {
  readonly code: string;
  readonly id: number;
  readonly title: string;
}

/** A legislative or bill reference attached to a law. */
export interface LawReference {
  readonly description: string;
  readonly url: string;
}

/** A point of contact for a jurisdiction. */
export interface Poc {
  readonly agency?: string;
  readonly email?: string;
  readonly fax?: string;
  readonly name: string;
  readonly state: string;
  readonly telephone?: string;
  readonly title?: string;
  readonly web_page?: string;
}

/** A law, incentive or regulation record. */
export interface Law {
  readonly agency?: string;
  readonly amended_date?: string;
  readonly archived_date?: string;
  readonly categories: readonly Category[];
  readonly contacts?: readonly Poc[];
  readonly enacted_date?: string;
  readonly expired_date?: string;
  readonly id: number;
  readonly is_recent?: boolean;
  readonly plaintext: string;
  readonly recent_update_or_new?: string;
  readonly references: readonly LawReference[];
  readonly repealed_date?: string;
  readonly seq_num?: number;
  readonly significant_update_date?: string;
  readonly state: string;
  readonly text: string;
  readonly title: string;
  readonly topics: readonly LawTopics[];
  readonly type: string;
  readonly types: readonly LawType[];
}

/** Envelope returned by the laws list endpoint. */
export interface LawsResponse {
  readonly inputs: Inputs;
  readonly metadata: Metadata;
  readonly result: readonly Law[];
}

/** Envelope returned by the category list endpoint. */
export interface CategoryResults {
  readonly inputs: Inputs;
  readonly metadata: Metadata;
  readonly result: readonly FullCategory[];
}

/** Envelope returned by the points-of-contact endpoint. */
export interface PocResults {
  readonly inputs: Inputs;
  readonly metadata: Metadata;
  readonly result: readonly Poc[];
}

/** Envelope returned by the single law endpoint. */
export interface LawResult {
  readonly inputs: Inputs;
  readonly metadata: Metadata;
  readonly result: Law;
}

/** Category families accepted by the category list endpoint. */
export type CategoryType = "tech" | "user" | "regulation" | "incentive";

/** Base parameters shared by every operation. */
export interface CommonParams {
  /** API key issued by NREL (defaults to the server-side `DEMO_KEY`). */
  apiKey?: string;
}

/** Parameters accepted by {@link OrchidClient.listLaws}. */
export interface ListLawsParams extends CommonParams {
  /** Response format (default `json`). */
  outputFormat?: ListOutputFormat;
  /** Limit the number of laws returned. */
  limit?: number;
  /** Two character jurisdiction code(s), comma separated (`US`, `DC`, ...). */
  jurisdiction?: string;
  /** Technology type code(s), comma separated. */
  technology?: string;
  /** Incentive type code(s), comma separated. */
  incentiveType?: string;
  /** Regulation type code(s), comma separated. */
  regulationType?: string;
  /** User type code(s), comma separated. */
  userType?: string;
  /** Include points of contact in the response. */
  poc?: boolean;
  /** Return only recently added or updated laws and incentives. */
  recent?: boolean;
  /** Return only expired, repealed or archived entries. */
  expired?: boolean;
  /** Law type code(s), comma separated. */
  lawType?: string;
  /** Keyword searched in the title or text. */
  keyword?: string;
  /** Show only local examples of laws and incentives. */
  local?: boolean;
}

/** Parameters accepted by {@link OrchidClient.listCategories}. */
export interface ListCategoriesParams extends CommonParams {
  /** Response format (default `json`). */
  outputFormat?: DetailOutputFormat;
  /** Category family to return. */
  type?: CategoryType;
}

/** Parameters accepted by {@link OrchidClient.listPocs}. */
export interface ListPocsParams extends CommonParams {
  /** Response format (default `json`). */
  outputFormat?: DetailOutputFormat;
  /** Two character jurisdiction code(s), comma separated. */
  jurisdiction: string;
}

/** Parameters accepted by {@link OrchidClient.getLaw}. */
export interface GetLawParams extends CommonParams {
  /** Response format (default `json`). */
  outputFormat?: DetailOutputFormat;
  /** The id of the law being requested. */
  id: number;
  /** Include points of contact in the response. */
  poc?: boolean;
  /** Return the record no matter its status. */
  expired?: boolean;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the NREL Transportation Laws and Incentives service. */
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

const DEFAULT_BASE_URL = "https://developer.nrel.gov/api/transportation-incentives-laws";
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

function fillPath(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(String(value));
  });
}

/**
 * Typed client for the NREL Transportation Laws and Incentives API.
 *
 * @example
 * const client = new OrchidClient();
 * const laws = await client.listLaws({ jurisdiction: "CO", limit: 5 });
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

  /** `GET /v1.{output_format}` — full list of laws and incentives matching a query. */
  async listLaws(params: ListLawsParams = {}, options: RequestOptions = {}): Promise<LawsResponse> {
    const path = fillPath("/v1.{output_format}", { output_format: params.outputFormat ?? "json" });
    return this.request<LawsResponse>(
      "GET",
      path,
      {
        api_key: params.apiKey,
        limit: params.limit,
        jurisdiction: params.jurisdiction,
        technology: params.technology,
        incentive_type: params.incentiveType,
        regulation_type: params.regulationType,
        user_type: params.userType,
        poc: params.poc,
        recent: params.recent,
        expired: params.expired,
        law_type: params.lawType,
        keyword: params.keyword,
        local: params.local,
      },
      options
    );
  }

  /** `GET /v1/category-list.{output_format}` — law categories for a category type. */
  async listCategories(
    params: ListCategoriesParams = {},
    options: RequestOptions = {}
  ): Promise<CategoryResults> {
    const path = fillPath("/v1/category-list.{output_format}", {
      output_format: params.outputFormat ?? "json",
    });
    return this.request<CategoryResults>(
      "GET",
      path,
      { api_key: params.apiKey, type: params.type },
      options
    );
  }

  /** `GET /v1/pocs.{output_format}` — points of contact for a jurisdiction. */
  async listPocs(params: ListPocsParams, options: RequestOptions = {}): Promise<PocResults> {
    const path = fillPath("/v1/pocs.{output_format}", { output_format: params.outputFormat ?? "json" });
    return this.request<PocResults>(
      "GET",
      path,
      { api_key: params.apiKey, jurisdiction: params.jurisdiction },
      options
    );
  }

  /** `GET /v1/{id}.{output_format}` — details of a single law by id. */
  async getLaw(params: GetLawParams, options: RequestOptions = {}): Promise<LawResult> {
    const path = fillPath("/v1/{id}.{output_format}", {
      id: params.id,
      output_format: params.outputFormat ?? "json",
    });
    return this.request<LawResult>(
      "GET",
      path,
      { api_key: params.apiKey, poc: params.poc, expired: params.expired },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
