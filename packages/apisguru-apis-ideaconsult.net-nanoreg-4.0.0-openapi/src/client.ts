/**
 * Zero-dependency TypeScript SDK for the eNanoMapper database API
 * (`apisguru-apis-ideaconsult.net-nanoreg-4.0.0-openapi`).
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
  { method: "GET", path: "/enm/{db}/investigation", operationId: "getInvestigationResults" },
  { method: "GET", path: "/enm/{db}/query/compound/{term}/{representation}", operationId: "searchByIdentifier" },
  { method: "GET", path: "/enm/{db}/query/similarity", operationId: "searchBySimilarity" },
  { method: "GET", path: "/enm/{db}/query/smarts", operationId: "searchBySmarts" },
  { method: "GET", path: "/enm/{db}/query/study", operationId: "getEndpointSummary" },
  { method: "GET", path: "/enm/{db}/substance", operationId: "getSubstances" },
  { method: "GET", path: "/enm/{db}/substance/{uuid}", operationId: "getSubstanceByUUID" },
  { method: "GET", path: "/enm/{db}/substance/{uuid}/composition", operationId: "getSubstanceComposition" },
  { method: "GET", path: "/enm/{db}/substance/{uuid}/structures", operationId: "getSubstanceStructures" },
  { method: "GET", path: "/enm/{db}/substance/{uuid}/study", operationId: "getSubstanceStudy" },
  { method: "GET", path: "/enm/{db}/substance/{uuid}/studySummary", operationId: "getSubstanceStudySummary" },
  { method: "GET", path: "/select", operationId: "solrquery_get" },
  { method: "POST", path: "/select", operationId: "solrquery_post" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Scalar accepted as a query-string parameter. */
export type QueryScalar = string | number | boolean;

/** Value accepted as a query-string parameter (arrays repeat the key). */
export type QueryValue = QueryScalar | readonly QueryScalar[] | null | undefined;

/** Loosely typed JSON object returned by the eNanoMapper endpoints. */
export type JsonRecord = Record<string, unknown>;

/** Database identifiers accepted in the `{db}` path segment. */
export type DatabaseId =
  | "calibrate"
  | "enanomapper"
  | "enpra"
  | "marina"
  | "nanogenotox"
  | "nanoinformatix"
  | "nanoreg1"
  | "nanoreg2"
  | "nanotest";

/** Top level endpoint categories. */
export type TopCategory = "P-CHEM" | "ECOTOX" | "ENV FATE" | "TOX" | "EXPOSURE";

/** Investigation result grouping mode. */
export type InvestigationType =
  | "byinvestigation"
  | "byassay"
  | "bysubstance"
  | "byprovider"
  | "bycitation"
  | "bystudytype"
  | "bystructure_inchikey"
  | "bystructure_smiles"
  | "bystructure_name"
  | "bysubstance_name"
  | "bysubstance_type";

/** Compound search term selector. */
export type CompoundTerm = "search" | "url" | "inchikey";

/** Compound representation selector. */
export type CompoundRepresentation =
  | "all"
  | "smiles"
  | "reach"
  | "stdinchi"
  | "stdinchikey"
  | "names"
  | "iupac_name"
  | "synonym"
  | "cas"
  | "einecs";

/** Structure input format for similarity and substructure searches. */
export type StructureInputType = "smiles" | "mol" | "url";

/** Substance listing selector. */
export type SubstanceSearchType =
  | "substancetype"
  | "name"
  | "like"
  | "regexp"
  | "uuif"
  | "CompTox"
  | "DOI"
  | "reliability"
  | "purposeFlag"
  | "studyResultType"
  | "isRobustStudy"
  | "citation"
  | "citationowner"
  | "topcategory"
  | "endpointcategory"
  | "params"
  | "owner_name"
  | "owner_uuid"
  | "related"
  | "reference"
  | "facet";

/** Solr response format. */
export type SolrWriterType = "json" | "xml";

/** Pagination shared by most endpoints. */
export interface PagingParams {
  /** Starting page (default 0). */
  page?: number;
  /** Page size (default 10). */
  pagesize?: number;
}

/** Parameters carrying an optional database override. */
export interface DatabaseParams {
  /** Database identifier, defaults to the client database (nanoreg1). */
  db?: DatabaseId;
}

/** Parameters accepted by {@link OrchidClient.getInvestigationResults}. */
export interface InvestigationParams extends DatabaseParams, PagingParams {
  /** Query type. */
  type: InvestigationType;
  /** UUID of the investigation or a substance. */
  search: string;
  /** InChI key(s) of the substance component(s), comma delimited. */
  inchikey?: string;
  /** Chemical structure or substance identifier(s), comma delimited. */
  id?: string;
}

/** Parameters accepted by {@link OrchidClient.searchByIdentifier}. */
export interface CompoundSearchParams extends DatabaseParams, PagingParams {
  /** Search term type. */
  term: CompoundTerm;
  /** Requested compound representation. */
  representation: CompoundRepresentation;
  /** Compound identifier (SMILES, InChI, name, registry identifiers). */
  search?: string;
  /** Base64 encoded mol file, used instead of `search`. */
  b64search?: string;
  /** Case sensitive search if true. */
  casesens?: boolean;
  /** Bundle URI. */
  bundle_uri?: string;
  /** Ontology URI to define groups of columns. */
  sameas?: string;
}

/** Parameters accepted by {@link OrchidClient.searchBySimilarity}. */
export interface SimilarityParams extends DatabaseParams, PagingParams {
  /** Compound identifier (SMILES, InChI, name, registry identifiers). */
  search?: string;
  /** Base64 encoded mol file, used instead of `search`. */
  b64search?: string;
  /** Expected content of the search parameter. */
  type?: StructureInputType;
  /** Similarity threshold. */
  threshold?: number;
  /** Restrict the search within the AMBIT dataset URI. */
  dataset_uri?: string;
  /** Restrict to structures with assigned substances. */
  filterBySubstance?: boolean;
  /** Bundle URI used to compute the selection tag. */
  bundle_uri?: string;
  /** Ontology URI to define groups of columns. */
  sameas?: string;
  /** Include the mol file as a JSON field. */
  mol?: boolean;
}

/** Parameters accepted by {@link OrchidClient.searchBySmarts}. */
export interface SmartsParams extends DatabaseParams, PagingParams {
  /** SMARTS or structure identifier. */
  search?: string;
  /** Base64 encoded mol file, used instead of `search`. */
  b64search?: string;
  /** Expected content of the search parameter. */
  type?: StructureInputType;
  /** Restrict the search within the AMBIT dataset URI. */
  dataset_uri?: string;
  /** Restrict to structures with assigned substances. */
  filterBySubstance?: boolean;
  /** Bundle URI used to compute the selection tag. */
  bundle_uri?: string;
  /** Ontology URI to define groups of columns. */
  sameas?: string;
  /** Include the mol file as a JSON field. */
  mol?: boolean;
}

/** Parameters accepted by {@link OrchidClient.getEndpointSummary}. */
export interface EndpointSummaryParams extends DatabaseParams {
  /** Top endpoint category. */
  top?: TopCategory;
  /** Endpoint category (protocol.category.code). */
  category?: string;
}

/** Parameters accepted by {@link OrchidClient.getSubstances}. */
export interface SubstanceListParams extends DatabaseParams, PagingParams {
  /** Search parameter. */
  search?: string;
  /** Selector for the search parameter. */
  type?: SubstanceSearchType;
  /** Compound URI for `related` / `reference` searches. */
  compound_uri?: string;
  /** Retrieves if selected in this bundle. */
  bundle_uri?: string;
  /** Adds a compound record as substance in JSON (only if type=related). */
  addDummySubstance?: boolean;
  /** Retrieves study summary for each substance. */
  studysummary?: boolean;
}

/** Parameters accepted by {@link OrchidClient.getSubstanceByUUID}. */
export interface SubstanceByUuidParams extends DatabaseParams, PagingParams {
  /** Substance UUID. */
  uuid: string;
  /** Property URIs. */
  property_uris?: readonly string[];
}

/** Parameters accepted by {@link OrchidClient.getSubstanceComposition}. */
export interface SubstanceCompositionParams extends DatabaseParams, PagingParams {
  /** Substance UUID. */
  uuid: string;
  /** Show all compositions, including hidden ones. */
  all?: boolean;
}

/** Parameters accepted by {@link OrchidClient.getSubstanceStructures}. */
export interface SubstanceStructuresParams extends DatabaseParams, PagingParams {
  /** Substance UUID. */
  uuid: string;
}

/** Parameters accepted by {@link OrchidClient.getSubstanceStudy}. */
export interface SubstanceStudyParams extends DatabaseParams, PagingParams {
  /** Substance UUID. */
  uuid: string;
  /** Top endpoint category. */
  top?: TopCategory;
  /** Endpoint category (protocol.category.code). */
  category?: string;
  /** Property URI. */
  property_uri?: string;
  /** Property UUID. */
  property?: string;
  /** Investigation UUID, linking different studies. */
  investigation_uuid?: string;
}

/** Parameters accepted by {@link OrchidClient.getSubstanceStudySummary}. */
export interface SubstanceStudySummaryParams extends DatabaseParams, PagingParams {
  /** Substance UUID. */
  uuid: string;
  /** Top endpoint category. */
  top?: TopCategory;
  /** Endpoint category (protocol.category.code). */
  category?: string;
  /** Property URI. */
  property_uri?: string;
  /** Property UUID. */
  property?: string;
  /** Group by topcategory, endpointcategory and interpretation result. */
  result?: boolean;
}

/** Parameters accepted by {@link OrchidClient.solrQueryGet}. */
export interface SolrGetParams {
  /** The query, e.g. `*:*`. */
  q?: string;
  /** Starting page. */
  start?: number;
  /** Page size. */
  rows?: number;
  /** Response format. */
  wt?: SolrWriterType;
}

/** Solr query body accepted by {@link OrchidClient.solrQueryPost}. */
export interface SolrQueryBody {
  /** Query parameters, e.g. `fl` and `rows`. */
  params?: {
    /** Field list. */
    fl?: readonly string[];
    /** Page size. */
    rows?: number;
  };
  /** Facet configuration object. */
  facet?: JsonRecord;
  /** Raw query string. */
  query?: string;
  /** Filter query. */
  filter?: string;
  /** Sort clause. */
  sort?: string;
  /** Starting page. */
  start?: number;
}

/** Parameters accepted by {@link OrchidClient.solrQueryPost}. */
export interface SolrPostParams {
  /** Response format. */
  wt?: SolrWriterType;
  /** Solr query body. */
  body?: SolrQueryBody;
}

/** Document header of a Solr response. */
export interface SolrResponseHeader {
  readonly status?: number;
  readonly QTime?: number;
  readonly params?: JsonRecord;
  readonly zkConnected?: boolean;
}

/** Payload of a Solr response. */
export interface SolrResponsePayload {
  readonly numFound?: number;
  readonly start?: number;
  readonly maxScore?: number;
  readonly docs?: readonly JsonRecord[];
}

/** Response of the `/select` endpoints. */
export interface SolrResponse {
  readonly responseHeader?: SolrResponseHeader;
  readonly response?: SolrResponsePayload;
  readonly facet_counts?: JsonRecord;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default database identifier used in the `{db}` path segment. */
  database?: DatabaseId;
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

const DEFAULT_BASE_URL = "https://api.ideaconsult.net/nanoreg1";
const DEFAULT_DATABASE: DatabaseId = "nanoreg1";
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

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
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
 * Typed client for the eNanoMapper database API.
 *
 * @example
 * const client = new OrchidClient();
 * const substances = await client.getSubstances({ search: "titanium", type: "name" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly database: DatabaseId;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.database = options.database ?? DEFAULT_DATABASE;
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
    const origin = new URL(base).origin;
    const url = new URL(`${origin}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
        continue;
      }
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** `GET /enm/{db}/investigation` — multiple studies in tabular form. */
  async getInvestigationResults(
    params: InvestigationParams,
    options: RequestOptions = {}
  ): Promise<JsonRecord> {
    return this.request<JsonRecord>(
      "GET",
      fillPath("/enm/{db}/investigation", { db: params.db ?? this.database }),
      {
        type: params.type,
        search: params.search,
        inchikey: params.inchikey,
        id: params.id,
        page: params.page,
        pagesize: params.pagesize,
      },
      undefined,
      options
    );
  }

  /** `GET /enm/{db}/query/compound/{term}/{representation}` — exact structure search. */
  async searchByIdentifier(params: CompoundSearchParams, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.request<JsonRecord>(
      "GET",
      fillPath("/enm/{db}/query/compound/{term}/{representation}", {
        db: params.db ?? this.database,
        term: params.term,
        representation: params.representation,
      }),
      {
        search: params.search,
        b64search: params.b64search,
        casesens: params.casesens,
        bundle_uri: params.bundle_uri,
        sameas: params.sameas,
        page: params.page,
        pagesize: params.pagesize,
      },
      undefined,
      options
    );
  }

  /** `GET /enm/{db}/query/similarity` — similarity search. */
  async searchBySimilarity(params: SimilarityParams = {}, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.request<JsonRecord>(
      "GET",
      fillPath("/enm/{db}/query/similarity", { db: params.db ?? this.database }),
      {
        search: params.search,
        b64search: params.b64search,
        type: params.type,
        threshold: params.threshold,
        dataset_uri: params.dataset_uri,
        filterBySubstance: params.filterBySubstance,
        bundle_uri: params.bundle_uri,
        sameas: params.sameas,
        mol: params.mol,
        page: params.page,
        pagesize: params.pagesize,
      },
      undefined,
      options
    );
  }

  /** `GET /enm/{db}/query/smarts` — substructure search. */
  async searchBySmarts(params: SmartsParams = {}, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.request<JsonRecord>(
      "GET",
      fillPath("/enm/{db}/query/smarts", { db: params.db ?? this.database }),
      {
        search: params.search,
        b64search: params.b64search,
        type: params.type,
        dataset_uri: params.dataset_uri,
        filterBySubstance: params.filterBySubstance,
        bundle_uri: params.bundle_uri,
        sameas: params.sameas,
        mol: params.mol,
        page: params.page,
        pagesize: params.pagesize,
      },
      undefined,
      options
    );
  }

  /** `GET /enm/{db}/query/study` — endpoint summary. */
  async getEndpointSummary(params: EndpointSummaryParams = {}, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.request<JsonRecord>(
      "GET",
      fillPath("/enm/{db}/query/study", { db: params.db ?? this.database }),
      { top: params.top, category: params.category },
      undefined,
      options
    );
  }

  /** `GET /enm/{db}/substance` — list substances. */
  async getSubstances(params: SubstanceListParams = {}, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.request<JsonRecord>(
      "GET",
      fillPath("/enm/{db}/substance", { db: params.db ?? this.database }),
      {
        search: params.search,
        type: params.type,
        compound_uri: params.compound_uri,
        bundle_uri: params.bundle_uri,
        addDummySubstance: params.addDummySubstance,
        studysummary: params.studysummary,
        page: params.page,
        pagesize: params.pagesize,
      },
      undefined,
      options
    );
  }

  /** `GET /enm/{db}/substance/{uuid}` — get a substance. */
  async getSubstanceByUUID(params: SubstanceByUuidParams, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.request<JsonRecord>(
      "GET",
      fillPath("/enm/{db}/substance/{uuid}", { db: params.db ?? this.database, uuid: params.uuid }),
      { "property_uris[]": params.property_uris, page: params.page, pagesize: params.pagesize },
      undefined,
      options
    );
  }

  /** `GET /enm/{db}/substance/{uuid}/composition` — substance composition. */
  async getSubstanceComposition(
    params: SubstanceCompositionParams,
    options: RequestOptions = {}
  ): Promise<JsonRecord> {
    return this.request<JsonRecord>(
      "GET",
      fillPath("/enm/{db}/substance/{uuid}/composition", {
        db: params.db ?? this.database,
        uuid: params.uuid,
      }),
      { all: params.all, page: params.page, pagesize: params.pagesize },
      undefined,
      options
    );
  }

  /** `GET /enm/{db}/substance/{uuid}/structures` — composition as a dataset. */
  async getSubstanceStructures(
    params: SubstanceStructuresParams,
    options: RequestOptions = {}
  ): Promise<JsonRecord> {
    return this.request<JsonRecord>(
      "GET",
      fillPath("/enm/{db}/substance/{uuid}/structures", {
        db: params.db ?? this.database,
        uuid: params.uuid,
      }),
      { page: params.page, pagesize: params.pagesize },
      undefined,
      options
    );
  }

  /** `GET /enm/{db}/substance/{uuid}/study` — substance study representation. */
  async getSubstanceStudy(params: SubstanceStudyParams, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.request<JsonRecord>(
      "GET",
      fillPath("/enm/{db}/substance/{uuid}/study", { db: params.db ?? this.database, uuid: params.uuid }),
      {
        top: params.top,
        category: params.category,
        property_uri: params.property_uri,
        property: params.property,
        investigation_uuid: params.investigation_uuid,
        page: params.page,
        pagesize: params.pagesize,
      },
      undefined,
      options
    );
  }

  /** `GET /enm/{db}/substance/{uuid}/studySummary` — study summary for the substance. */
  async getSubstanceStudySummary(
    params: SubstanceStudySummaryParams,
    options: RequestOptions = {}
  ): Promise<JsonRecord> {
    return this.request<JsonRecord>(
      "GET",
      fillPath("/enm/{db}/substance/{uuid}/studySummary", {
        db: params.db ?? this.database,
        uuid: params.uuid,
      }),
      {
        top: params.top,
        category: params.category,
        property_uri: params.property_uri,
        property: params.property,
        result: params.result,
        page: params.page,
        pagesize: params.pagesize,
      },
      undefined,
      options
    );
  }

  /** `GET /select` — Apache Solr powered search (query string parameters). */
  async solrQueryGet(params: SolrGetParams = {}, options: RequestOptions = {}): Promise<SolrResponse> {
    return this.request<SolrResponse>(
      "GET",
      "/select",
      { q: params.q, start: params.start, rows: params.rows, wt: params.wt },
      undefined,
      options
    );
  }

  /** `POST /select` — Apache Solr powered search (JSON query body). */
  async solrQueryPost(params: SolrPostParams = {}, options: RequestOptions = {}): Promise<SolrResponse> {
    return this.request<SolrResponse>(
      "POST",
      "/select",
      { wt: params.wt },
      params.body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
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
