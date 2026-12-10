/**
 * Zero-dependency TypeScript SDK for the eNanoMapper database API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Database identifiers accepted by the `{db}` path parameter. */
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

/** Top level endpoint category filter. */
export type TopCategory = "P-CHEM" | "ECOTOX" | "ENV FATE" | "TOX" | "EXPOSURE";

export interface Dataset {
  dataEntry?: Record<string, unknown>;
  feature?: Record<string, unknown>;
  model_uri?: string;
  query?: Record<string, unknown>;
}

export interface Facet {
  facet?: Record<string, unknown>;
}

export interface Investigation {
  document_uuid?: string;
  investigation?: string;
  assay?: string;
  substanceType?: string;
  topcategory?: string;
  endpointcategory?: string;
  effectendpoint?: string;
  loValue?: number;
  upValue?: number;
  loQualifier?: string;
  upQualifier?: string;
  unit?: string;
  err?: number;
  errQualifier?: string;
  textValue?: string;
  resulttype?: string;
  studyResultType?: string;
  owner_name?: string;
  publicname?: string;
  name?: string;
  reference?: string;
  reference_owner?: string;
  reference_year?: string;
  updated?: string;
  s_uuid?: string;
  type_s?: string;
  guidance?: string;
  endpoint?: string;
  _childDocuments_?: Record<string, unknown>;
}

export interface Substance {
  substance?: Record<string, unknown>;
}

export interface SubstanceComposition {
  composition?: Record<string, unknown>;
  feature?: Record<string, unknown>;
}

export interface SubstanceStudy {
  study?: Record<string, unknown>;
}

export interface SubstanceStudySummary {
  facet?: Record<string, unknown>;
}

export interface SolrResponse {
  response?: {
    docs?: Record<string, unknown>[];
    maxScore?: number;
    numFound?: number;
    start?: number;
  };
  responseHeader?: {
    QTime?: number;
    params?: Record<string, unknown>;
    status?: number;
    zkConnected?: boolean;
  };
}

/** JSON body accepted by the Solr powered POST /select endpoint. */
export interface SolrQueryBody {
  params?: {
    fl?: string[];
    rows?: number;
    [key: string]: unknown;
  };
  facet?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface PageParams {
  page?: number;
  pagesize?: number;
}

export type InvestigationSearchType =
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

export interface InvestigationParams extends PageParams {
  type: InvestigationSearchType;
  search: string;
  inchikey?: string;
  id?: string;
}

export type CompoundTerm = "search" | "url" | "inchikey";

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

export interface CompoundSearchParams extends PageParams {
  term: CompoundTerm;
  representation: CompoundRepresentation;
  search?: string;
  b64search?: string;
  casesens?: boolean;
  bundle_uri?: string;
  sameas?: string;
}

export interface StructureSearchParams extends PageParams {
  search?: string;
  b64search?: string;
  type?: "smiles" | "mol" | "url";
  threshold?: number;
  dataset_uri?: string;
  filterBySubstance?: boolean;
  bundle_uri?: string;
  sameas?: string;
  mol?: boolean;
}

export interface EndpointSummaryParams {
  top?: TopCategory;
  category?: string;
}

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

export interface SubstancesParams extends PageParams {
  search?: string;
  type?: SubstanceSearchType;
  compound_uri?: string;
  bundle_uri?: string;
  addDummySubstance?: boolean;
  studysummary?: boolean;
}

export interface SubstanceParams extends PageParams {
  property_uris?: string[];
}

export interface CompositionParams extends PageParams {
  all?: boolean;
}

export interface SubstanceStudyParams extends PageParams {
  top?: TopCategory;
  category?: string;
  property_uri?: string;
  property?: string;
  investigation_uuid?: string;
}

export interface SubstanceStudySummaryParams extends PageParams {
  top?: TopCategory;
  category?: string;
  property_uri?: string;
  property?: string;
  result?: boolean;
}

export interface SolrGetParams {
  q?: string;
  fq?: string;
  fl?: string;
  start?: number;
  rows?: number;
  wt?: "json" | "xml" | "csv";
}

export interface SolrPostParams {
  wt?: "json" | "xml";
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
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

const DEFAULT_BASE_URL = "https://api.ideaconsult.net/enanomapper";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

type QueryValue = string | number | boolean | undefined | null;

function buildQuery(entries: Array<[string, QueryValue]>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of entries) {
    if (value === undefined || value === null || value === "") continue;
    out[key] = String(value);
  }
  return out;
}

function structureQuery(params: StructureSearchParams, withThreshold: boolean): Record<string, string> {
  const entries: Array<[string, QueryValue]> = [
    ["search", params.search],
    ["b64search", params.b64search],
    ["type", params.type],
  ];
  if (withThreshold) entries.push(["threshold", params.threshold]);
  entries.push(
    ["dataset_uri", params.dataset_uri],
    ["filterBySubstance", params.filterBySubstance],
    ["bundle_uri", params.bundle_uri],
    ["sameas", params.sameas],
    ["mol", params.mol],
    ["page", params.page],
    ["pagesize", params.pagesize]
  );
  return buildQuery(entries);
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string>): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    url.searchParams.set(key, value);
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class EnanoMapperClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string>,
    body?: unknown
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      let payload: string | undefined;
      if (body !== undefined) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Multiple studies in tabular form (GET /enm/{db}/investigation). */
  async getInvestigationResults(db: DatabaseId | string, params: InvestigationParams): Promise<Investigation> {
    const path = fillPath("/enm/{db}/investigation", { db });
    const query = buildQuery([
      ["type", params.type],
      ["search", params.search],
      ["inchikey", params.inchikey],
      ["id", params.id],
      ["page", params.page],
      ["pagesize", params.pagesize],
    ]);
    return this.request<Investigation>("GET", path, query);
  }

  /** Exact chemical structure search (GET /enm/{db}/query/compound/{term}/{representation}). */
  async searchByIdentifier(db: DatabaseId | string, params: CompoundSearchParams): Promise<Dataset> {
    const path = fillPath("/enm/{db}/query/compound/{term}/{representation}", {
      db,
      term: params.term,
      representation: params.representation,
    });
    const query = buildQuery([
      ["search", params.search],
      ["b64search", params.b64search],
      ["casesens", params.casesens],
      ["bundle_uri", params.bundle_uri],
      ["sameas", params.sameas],
      ["page", params.page],
      ["pagesize", params.pagesize],
    ]);
    return this.request<Dataset>("GET", path, query);
  }

  /** Similarity search (GET /enm/{db}/query/similarity). */
  async searchBySimilarity(db: DatabaseId | string, params: StructureSearchParams = {}): Promise<Dataset> {
    const path = fillPath("/enm/{db}/query/similarity", { db });
    return this.request<Dataset>("GET", path, structureQuery(params, true));
  }

  /** Substructure search (GET /enm/{db}/query/smarts). */
  async searchBySmarts(db: DatabaseId | string, params: StructureSearchParams = {}): Promise<Dataset> {
    const path = fillPath("/enm/{db}/query/smarts", { db });
    return this.request<Dataset>("GET", path, structureQuery(params, false));
  }

  /** Endpoint summary (GET /enm/{db}/query/study). */
  async getEndpointSummary(db: DatabaseId | string, params: EndpointSummaryParams = {}): Promise<Facet> {
    const path = fillPath("/enm/{db}/query/study", { db });
    const query = buildQuery([
      ["top", params.top],
      ["category", params.category],
    ]);
    return this.request<Facet>("GET", path, query);
  }

  /** List substances (GET /enm/{db}/substance). */
  async getSubstances(db: DatabaseId | string, params: SubstancesParams = {}): Promise<Substance> {
    const path = fillPath("/enm/{db}/substance", { db });
    const query = buildQuery([
      ["search", params.search],
      ["type", params.type],
      ["compound_uri", params.compound_uri],
      ["bundle_uri", params.bundle_uri],
      ["addDummySubstance", params.addDummySubstance],
      ["studysummary", params.studysummary],
      ["page", params.page],
      ["pagesize", params.pagesize],
    ]);
    return this.request<Substance>("GET", path, query);
  }

  /** Get a substance by UUID (GET /enm/{db}/substance/{uuid}). */
  async getSubstanceByUUID(
    db: DatabaseId | string,
    uuid: string,
    params: SubstanceParams = {}
  ): Promise<Substance> {
    const path = fillPath("/enm/{db}/substance/{uuid}", { db, uuid });
    const query = buildQuery([
      ["page", params.page],
      ["pagesize", params.pagesize],
    ]);
    const uris = params.property_uris ?? [];
    if (uris.length > 0) {
      query["property_uris[]"] = uris.join(",");
    }
    return this.request<Substance>("GET", path, query);
  }

  /** Substance composition (GET /enm/{db}/substance/{uuid}/composition). */
  async getSubstanceComposition(
    db: DatabaseId | string,
    uuid: string,
    params: CompositionParams = {}
  ): Promise<SubstanceComposition> {
    const path = fillPath("/enm/{db}/substance/{uuid}/composition", { db, uuid });
    const query = buildQuery([
      ["all", params.all],
      ["page", params.page],
      ["pagesize", params.pagesize],
    ]);
    return this.request<SubstanceComposition>("GET", path, query);
  }

  /** Substance composition as a dataset (GET /enm/{db}/substance/{uuid}/structures). */
  async getSubstanceStructures(db: DatabaseId | string, uuid: string, params: PageParams = {}): Promise<Dataset> {
    const path = fillPath("/enm/{db}/substance/{uuid}/structures", { db, uuid });
    const query = buildQuery([
      ["page", params.page],
      ["pagesize", params.pagesize],
    ]);
    return this.request<Dataset>("GET", path, query);
  }

  /** Substance study representation (GET /enm/{db}/substance/{uuid}/study). */
  async getSubstanceStudy(
    db: DatabaseId | string,
    uuid: string,
    params: SubstanceStudyParams = {}
  ): Promise<SubstanceStudy> {
    const path = fillPath("/enm/{db}/substance/{uuid}/study", { db, uuid });
    const query = buildQuery([
      ["top", params.top],
      ["category", params.category],
      ["property_uri", params.property_uri],
      ["property", params.property],
      ["investigation_uuid", params.investigation_uuid],
      ["page", params.page],
      ["pagesize", params.pagesize],
    ]);
    return this.request<SubstanceStudy>("GET", path, query);
  }

  /** Study summary for a substance (GET /enm/{db}/substance/{uuid}/studySummary). */
  async getSubstanceStudySummary(
    db: DatabaseId | string,
    uuid: string,
    params: SubstanceStudySummaryParams = {}
  ): Promise<SubstanceStudySummary> {
    const path = fillPath("/enm/{db}/substance/{uuid}/studySummary", { db, uuid });
    const query = buildQuery([
      ["top", params.top],
      ["category", params.category],
      ["property_uri", params.property_uri],
      ["property", params.property],
      ["result", params.result],
      ["page", params.page],
      ["pagesize", params.pagesize],
    ]);
    return this.request<SubstanceStudySummary>("GET", path, query);
  }

  /** Solr powered search via GET (GET /select). */
  async solrQueryGet(params: SolrGetParams = {}): Promise<SolrResponse> {
    const query = buildQuery([
      ["q", params.q],
      ["fq", params.fq],
      ["fl", params.fl],
      ["start", params.start],
      ["rows", params.rows],
      ["wt", params.wt],
    ]);
    return this.request<SolrResponse>("GET", "/select", query);
  }

  /** Solr powered search via POST (POST /select). */
  async solrQueryPost(body: SolrQueryBody, params: SolrPostParams = {}): Promise<SolrResponse> {
    const query = buildQuery([["wt", params.wt]]);
    return this.request<SolrResponse>("POST", "/select", query, body);
  }
}

export function createClient(options: ClientOptions = {}): EnanoMapperClient {
  return new EnanoMapperClient(options);
}
