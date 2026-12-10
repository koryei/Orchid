/**
 * Zero-dependency TypeScript SDK for the Socrata OpenDataNetwork (ODN) API
 * (`apisguru-apis-opendatanetwork.com-1.0.0-openapi`).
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
  { method: "GET", path: "/data/v1/availability/", operationId: "Find all available data for some entities" },
  { method: "GET", path: "/data/v1/constraint/{variable}", operationId: "Get constraint permutations for entities" },
  { method: "GET", path: "/data/v1/map/new", operationId: "Create a map" },
  { method: "GET", path: "/data/v1/values", operationId: "Get values for variables" },
  { method: "GET", path: "/entity/v1", operationId: "Get Entities" },
  { method: "GET", path: "/entity/v1/{relation}", operationId: "Find the relatives of an entity" },
  { method: "GET", path: "/search/v1/dataset", operationId: "Get datasets" },
  { method: "GET", path: "/search/v1/question", operationId: "Get questions" },
  { method: "GET", path: "/suggest/v1/{type}", operationId: "Get suggestions" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A JSON object as returned by the ODN API. */
export type JsonObject = Record<string, unknown>;

/** An entity (geographic region, agency, ...) known to the ODN. */
export interface Entity {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** A dataset advertised by the dataset search endpoint. */
export interface Dataset {
  readonly attribution?: string;
  readonly categories?: readonly string[];
  readonly created_at?: string;
  readonly dataset_url?: string;
  readonly description?: string;
  readonly dev_docs_url?: string;
  readonly domain?: string;
  readonly domain_url?: string;
  readonly name?: string;
  readonly updated_at?: string;
}

/** A narrative question returned by the question search endpoint. */
export interface Question {
  readonly entity?: Entity;
  readonly metric?: string;
  readonly text?: string;
  readonly variable_name?: string;
  readonly vector?: string;
}

/** An autosuggest option. */
export interface Suggestion {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Response of `GET /data/v1/availability/`. */
export interface DataAvailability {
  readonly topics?: Record<string, JsonObject>;
}

/** Response of `GET /data/v1/constraint/{variable}`. */
export interface ConstraintPermutations {
  readonly permutations?: readonly { readonly constraint_value?: string }[];
}

/** Response of `GET /data/v1/map/new`. */
export interface MapCreation {
  readonly bounds?: readonly (readonly number[])[];
  readonly session_id?: string;
  readonly summary_statistics?: JsonObject;
}

/** Response of `GET /data/v1/values`. */
export interface DataValues {
  readonly data?: readonly (readonly (string | number | boolean | null)[])[];
  readonly forecast_info?: JsonObject;
}

/** Response of `GET /entity/v1`. */
export interface EntityLookup {
  readonly entities?: readonly Entity[];
}

/** Response of `GET /entity/v1/{relation}`. */
export interface EntityRelationships {
  readonly relatives?: readonly { readonly entities?: readonly Entity[]; readonly type?: string }[];
}

/** Response of `GET /search/v1/dataset`. */
export interface SearchDatasets {
  readonly datasets?: readonly Dataset[];
}

/** Response of `GET /search/v1/question`. */
export interface SearchQuestions {
  readonly questions?: readonly Question[];
}

/** Response of `GET /suggest/v1/{type}`. */
export interface Suggestions {
  readonly options?: readonly Suggestion[];
}

/** Relation kinds accepted by `GET /entity/v1/{relation}`. */
export type Relation = "parent" | "child" | "sibling" | "peer";

/** Suggestion kinds accepted by `GET /suggest/v1/{type}`. */
export type SuggestionType = "entity" | "category" | "publisher" | "dataset" | "question";

/** Value format accepted by `GET /data/v1/values`. */
export type ValuesFormat = "google";

/** Shared parameters accepted by every operation. */
export interface CommonParams {
  /**
   * Socrata application token sent as the `app_token` query parameter.
   * Use {@link ClientOptions.appToken} to send it as `X-App-Token` instead.
   */
  appToken?: string;
}

/** Parameters accepted by {@link OrchidClient.getAvailability}. */
export interface AvailabilityParams extends CommonParams {
  /** Comma separated list of entity IDs. */
  entityId: string;
}

/** Parameters accepted by {@link OrchidClient.getConstraintPermutations}. */
export interface ConstraintParams extends CommonParams {
  /** Comma separated list of entity IDs. */
  entityId: string;
  /** Constraint to use, e.g. `year`. */
  constraint: string;
}

/** Parameters accepted by {@link OrchidClient.createMap}. */
export interface MapParams extends CommonParams {
  /** A single variable ID. */
  variable: string;
  /** Comma separated list of entity IDs of the same geographic type. */
  entityId: string;
  /** Constraint values, e.g. `year=2013`. */
  constraint?: string;
}

/** Parameters accepted by {@link OrchidClient.getValues}. */
export interface ValuesParams extends CommonParams {
  /** Comma separated list of variable IDs (or a topic / dataset ID). */
  variable: string;
  /** Comma separated list of entity IDs. */
  entityId?: string;
  /** Number of forecast steps, an integer between 0 and 20. */
  forecast?: number;
  /** Produce a description of the data. */
  describe?: boolean;
  /** Output format; `google` yields a Google Visualizations data table. */
  format?: ValuesFormat;
}

/** Parameters accepted by {@link OrchidClient.getEntities}. */
export interface EntitiesParams extends CommonParams {
  /** ID of the entity. */
  entityId?: string;
  /** Name of the entity. */
  entityName?: string;
  /** Type of the entity. */
  entityType?: string;
}

/** Parameters accepted by {@link OrchidClient.getRelatives}. */
export interface RelativesParams extends CommonParams {
  /** ID of the target entity. */
  entityId: string;
  /** Only return entities with data for this variable. */
  variableId?: string;
  /** Maximum number of entities in each group (1-1000, default 10). */
  limit?: number;
}

/** Parameters accepted by {@link OrchidClient.searchDatasets}. */
export interface DatasetSearchParams extends CommonParams {
  /** Entities to use in formulating the query. */
  entityId?: string;
  /** Dataset whose search terms are used in the query. */
  datasetId?: string;
  /** Maximum number of results (0-50000, default 10). */
  limit?: number;
  /** Number of results to skip. */
  offset?: number;
}

/** Parameters accepted by {@link OrchidClient.searchQuestions}. */
export interface QuestionSearchParams extends CommonParams {
  /** String to search against. */
  query: string;
  /** Maximum number of results (0-50000, default 10). */
  limit?: number;
  /** Number of results to skip. */
  offset?: number;
}

/** Parameters accepted by {@link OrchidClient.getSuggestions}. */
export interface SuggestParams extends CommonParams {
  /** Query to match. */
  query: string;
  /** Maximum number of results (0-100, default 5). */
  limit?: number;
  /** Only suggest entities that have data for this variable. */
  variableId?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Socrata application token sent as the `X-App-Token` header. */
  appToken?: string;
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

const DEFAULT_BASE_URL = "http://api.opendatanetwork.com";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = values[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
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
 * Typed client for the Socrata OpenDataNetwork API.
 *
 * @example
 * const client = new OrchidClient({ appToken: process.env.ODN_APP_TOKEN });
 * const entities = await client.getEntities({ entityName: "washington" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly appToken: string | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.appToken = options.appToken;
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

  /** `GET /data/v1/availability/` — all available data for some entities. */
  async getAvailability(params: AvailabilityParams, options: RequestOptions = {}): Promise<DataAvailability> {
    return this.request<DataAvailability>(
      "/data/v1/availability/",
      { entity_id: params.entityId, app_token: params.appToken },
      options
    );
  }

  /** `GET /data/v1/constraint/{variable}` — constraint permutations for entities. */
  async getConstraintPermutations(
    variable: string,
    params: ConstraintParams,
    options: RequestOptions = {}
  ): Promise<ConstraintPermutations> {
    const path = fillPath("/data/v1/constraint/{variable}", { variable });
    return this.request<ConstraintPermutations>(
      path,
      { entity_id: params.entityId, constraint: params.constraint, app_token: params.appToken },
      options
    );
  }

  /** `GET /data/v1/map/new` — create a map for a variable across entities. */
  async createMap(params: MapParams, options: RequestOptions = {}): Promise<MapCreation> {
    return this.request<MapCreation>(
      "/data/v1/map/new",
      { variable: params.variable, entity_id: params.entityId, constraint: params.constraint, app_token: params.appToken },
      options
    );
  }

  /** `GET /data/v1/values` — values for variables. */
  async getValues(params: ValuesParams, options: RequestOptions = {}): Promise<DataValues> {
    return this.request<DataValues>(
      "/data/v1/values",
      {
        variable: params.variable,
        entity_id: params.entityId,
        forecast: params.forecast,
        describe: params.describe,
        format: params.format,
        app_token: params.appToken,
      },
      options
    );
  }

  /** `GET /entity/v1` — look up entities. */
  async getEntities(params: EntitiesParams = {}, options: RequestOptions = {}): Promise<EntityLookup> {
    return this.request<EntityLookup>(
      "/entity/v1",
      {
        entity_id: params.entityId,
        entity_name: params.entityName,
        entity_type: params.entityType,
        app_token: params.appToken,
      },
      options
    );
  }

  /** `GET /entity/v1/{relation}` — relatives of an entity. */
  async getRelatives(
    relation: Relation,
    params: RelativesParams,
    options: RequestOptions = {}
  ): Promise<EntityRelationships> {
    const path = fillPath("/entity/v1/{relation}", { relation });
    return this.request<EntityRelationships>(
      path,
      { entity_id: params.entityId, variable_id: params.variableId, limit: params.limit, app_token: params.appToken },
      options
    );
  }

  /** `GET /search/v1/dataset` — search datasets. */
  async searchDatasets(params: DatasetSearchParams = {}, options: RequestOptions = {}): Promise<SearchDatasets> {
    return this.request<SearchDatasets>(
      "/search/v1/dataset",
      {
        entity_id: params.entityId,
        dataset_id: params.datasetId,
        limit: params.limit,
        offset: params.offset,
        app_token: params.appToken,
      },
      options
    );
  }

  /** `GET /search/v1/question` — search narrative questions. */
  async searchQuestions(params: QuestionSearchParams, options: RequestOptions = {}): Promise<SearchQuestions> {
    return this.request<SearchQuestions>(
      "/search/v1/question",
      { query: params.query, limit: params.limit, offset: params.offset, app_token: params.appToken },
      options
    );
  }

  /** `GET /suggest/v1/{type}` — autosuggest for a given object type. */
  async getSuggestions(
    type: SuggestionType,
    params: SuggestParams,
    options: RequestOptions = {}
  ): Promise<Suggestions> {
    const path = fillPath("/suggest/v1/{type}", { type });
    return this.request<Suggestions>(
      path,
      { query: params.query, limit: params.limit, variable_id: params.variableId, app_token: params.appToken },
      options
    );
  }

  private async request<T>(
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
        if (this.appToken !== undefined) {
          headers.set("X-App-Token", sanitizeHeaderValue(this.appToken));
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, { method: "GET", headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for GET ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: GET ${path}`);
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
