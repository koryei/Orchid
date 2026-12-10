/**
 * Zero-dependency TypeScript SDK for the Open Targets Platform REST API
 * (`apisguru-apis-opentargets.io-19.02.1-openapi`).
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
  { method: "GET", path: "/platform/docs", operationId: "getApiDocs" },
  { method: "GET", path: "/platform/docs/swagger-ui", operationId: "getApiSwaggerUI" },
  { method: "GET", path: "/platform/private/autocomplete", operationId: "getAutocomplete" },
  { method: "POST", path: "/platform/private/besthitsearch", operationId: "postBestHitSearch" },
  { method: "POST", path: "/platform/private/disease", operationId: "postDiseaseById" },
  { method: "GET", path: "/platform/private/disease/{disease}", operationId: "getDiseaseById" },
  { method: "GET", path: "/platform/private/drug/{DRUG_ID}", operationId: "getDrugByID" },
  { method: "GET", path: "/platform/private/eco/{ECO_ID}", operationId: "getECObyID" },
  { method: "POST", path: "/platform/private/enrichment/targets", operationId: "postEnrichmentTarget" },
  { method: "GET", path: "/platform/private/quicksearch", operationId: "getQuickSearch" },
  { method: "POST", path: "/platform/private/relation", operationId: "postRelation" },
  { method: "GET", path: "/platform/private/relation/disease/{disease}", operationId: "getRelationByEFOID" },
  { method: "GET", path: "/platform/private/relation/target/{target}", operationId: "getRelationByENSGID" },
  { method: "POST", path: "/platform/private/target", operationId: "postTargetByENSGID" },
  { method: "GET", path: "/platform/private/target/expression", operationId: "getTargetExpressionByENSGID" },
  { method: "POST", path: "/platform/private/target/expression", operationId: "postTargetExpressionByENSGID" },
  { method: "GET", path: "/platform/private/target/{target}", operationId: "getTargetByENSGID" },
  { method: "GET", path: "/platform/public/association", operationId: "getAssociationById" },
  { method: "GET", path: "/platform/public/association/filter", operationId: "getAssociationFilter" },
  { method: "POST", path: "/platform/public/association/filter", operationId: "postAssociationFilter" },
  { method: "GET", path: "/platform/public/evidence", operationId: "getEvidenceById" },
  { method: "POST", path: "/platform/public/evidence", operationId: "postEvidenceById" },
  { method: "GET", path: "/platform/public/evidence/filter", operationId: "getEvidenceFilter" },
  { method: "POST", path: "/platform/public/evidence/filter", operationId: "postEvidenceFilter" },
  { method: "GET", path: "/platform/public/search", operationId: "getSearch" },
  { method: "GET", path: "/platform/public/utils/metrics", operationId: "getDataMetrics" },
  { method: "GET", path: "/platform/public/utils/ping", operationId: "getPing" },
  { method: "GET", path: "/platform/public/utils/stats", operationId: "getDataStats" },
  { method: "GET", path: "/platform/public/utils/therapeuticareas", operationId: "getTherapeuticAreas" },
  { method: "GET", path: "/platform/public/utils/version", operationId: "getVersion" },
  { method: "GET", path: "/platform/swagger", operationId: "getSwagger" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Arbitrary JSON payload returned by the Open Targets Platform API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Query values allowed by the association filter endpoint. */
export interface AssociationFilterQuery {
  target?: string;
  disease?: string;
  therapeutic_area?: string;
  datasource?: string;
  datatype?: string;
  pathway?: string;
  target_class?: string;
  uniprotkw?: string;
  direct?: boolean;
  datastructure?: string;
  fields?: string;
  facets?: boolean;
  scorevalue_min?: number;
  scorevalue_max?: number;
  scorevalue_types?: string;
  size?: number;
  from?: number;
  format?: string;
  sort?: string;
  search?: string;
}

/** Query values allowed by the evidence filter endpoint. */
export interface EvidenceFilterQuery {
  target?: string;
  disease?: string;
  "data source"?: string;
  datatype?: string;
  pathway?: string;
  uniprotkw?: string;
  datastructure?: string;
  fields?: string;
  scorevalue_min?: number;
  scorevalue_max?: number;
  sort?: string;
  size?: number;
  from?: number;
  format?: string;
}

/** Query values allowed by the public search endpoint. */
export interface SearchQuery {
  q: string;
  size?: string;
  from?: string;
  filter?: string;
}

/** Constructor options for {@link OpenTargetsClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://platform-api.opentargets.io`. */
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

const DEFAULT_BASE_URL = "https://platform-api.opentargets.io";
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

/**
 * Typed client for the Open Targets Platform REST API.
 *
 * @example
 * const client = new OpenTargetsClient();
 * const version = await client.getVersion();
 */
export class OpenTargetsClient {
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /platform/docs` — Redoc API documentation. */
  async getApiDocs(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/platform/docs", {}, undefined, options);
  }

  /** `GET /platform/docs/swagger-ui` — interactive Swagger-UI documentation. */
  async getApiSwaggerUI(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/platform/docs/swagger-ui", {}, undefined, options);
  }

  /** `GET /platform/private/autocomplete` — closest terms for a query. */
  async getAutocomplete(
    params: { q: string; size?: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request<JsonValue>(
      "GET",
      "/platform/private/autocomplete",
      {},
      { q: params.q, size: params.size },
      options
    );
  }

  /** `POST /platform/private/besthitsearch` — best hit for a list of strings. */
  async postBestHitSearch(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/platform/private/besthitsearch", {}, undefined, options, body);
  }

  /** `POST /platform/private/disease` — diseases for a list of EFO identifiers. */
  async postDiseaseById(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/platform/private/disease", {}, undefined, options, body);
  }

  /** `GET /platform/private/disease/{disease}` — one disease by EFO identifier. */
  async getDiseaseById(disease: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/platform/private/disease/{disease}", { disease }, undefined, options);
  }

  /** `GET /platform/private/drug/{DRUG_ID}` — one drug by identifier. */
  async getDrugByID(
    drugId: string,
    params: { drug_id: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request<JsonValue>(
      "GET",
      "/platform/private/drug/{DRUG_ID}",
      { DRUG_ID: drugId },
      { drug_id: params.drug_id },
      options
    );
  }

  /** `GET /platform/private/eco/{ECO_ID}` — one evidence code by identifier. */
  async getEcoById(ecoId: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/platform/private/eco/{ECO_ID}", { ECO_ID: ecoId }, undefined, options);
  }

  /** `POST /platform/private/enrichment/targets` — enrichment analysis for targets. */
  async postEnrichmentTarget(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>(
      "POST",
      "/platform/private/enrichment/targets",
      {},
      undefined,
      options,
      body
    );
  }

  /** `GET /platform/private/quicksearch` — most relevant search results. */
  async getQuickSearch(
    params: { q: string; size?: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request<JsonValue>(
      "GET",
      "/platform/private/quicksearch",
      {},
      { q: params.q, size: params.size },
      options
    );
  }

  /** `POST /platform/private/relation` — related entities for a list of subjects. */
  async postRelation(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/platform/private/relation", {}, undefined, options, body);
  }

  /** `GET /platform/private/relation/disease/{disease}` — relations starting from a disease. */
  async getRelationByEFOID(disease: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>(
      "GET",
      "/platform/private/relation/disease/{disease}",
      { disease },
      undefined,
      options
    );
  }

  /** `GET /platform/private/relation/target/{target}` — relations starting from a target. */
  async getRelationByENSGID(target: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>(
      "GET",
      "/platform/private/relation/target/{target}",
      { target },
      undefined,
      options
    );
  }

  /** `POST /platform/private/target` — targets for a list of Ensembl identifiers. */
  async postTargetByENSGID(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/platform/private/target", {}, undefined, options, body);
  }

  /** `GET /platform/private/target/expression` — expression levels for one gene. */
  async getTargetExpressionByENSGID(
    params: { gene: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request<JsonValue>(
      "GET",
      "/platform/private/target/expression",
      {},
      { gene: params.gene },
      options
    );
  }

  /** `POST /platform/private/target/expression` — batch expression levels. */
  async postTargetExpressionByENSGID(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>(
      "POST",
      "/platform/private/target/expression",
      {},
      undefined,
      options,
      body
    );
  }

  /** `GET /platform/private/target/{target}` — one target by Ensembl gene ID. */
  async getTargetByENSGID(target: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/platform/private/target/{target}", { target }, undefined, options);
  }

  /** `GET /platform/public/association` — association by `TARGET_ID-DISEASE_ID`. */
  async getAssociationById(params: { id: string }, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>(
      "GET",
      "/platform/public/association",
      {},
      { id: params.id },
      options
    );
  }

  /** `GET /platform/public/association/filter` — filtered associations. */
  async getAssociationFilter(
    query: AssociationFilterQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request<JsonValue>(
      "GET",
      "/platform/public/association/filter",
      {},
      { ...query },
      options
    );
  }

  /** `POST /platform/public/association/filter` — batch filtered associations. */
  async postAssociationFilter(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>(
      "POST",
      "/platform/public/association/filter",
      {},
      undefined,
      options,
      body
    );
  }

  /** `GET /platform/public/evidence` — evidence by ID. */
  async getEvidenceById(params: { id: string }, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/platform/public/evidence", {}, { id: params.id }, options);
  }

  /** `POST /platform/public/evidence` — evidence for a list of IDs. */
  async postEvidenceById(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/platform/public/evidence", {}, undefined, options, body);
  }

  /** `GET /platform/public/evidence/filter` — filtered evidence. */
  async getEvidenceFilter(
    query: EvidenceFilterQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request<JsonValue>(
      "GET",
      "/platform/public/evidence/filter",
      {},
      { ...query },
      options
    );
  }

  /** `POST /platform/public/evidence/filter` — batch filtered evidence. */
  async postEvidenceFilter(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>(
      "POST",
      "/platform/public/evidence/filter",
      {},
      undefined,
      options,
      body
    );
  }

  /** `GET /platform/public/search` — free-text target or disease search. */
  async getSearch(query: SearchQuery, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/platform/public/search", {}, { ...query }, options);
  }

  /** `GET /platform/public/utils/metrics` — data release metrics. */
  async getDataMetrics(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/platform/public/utils/metrics", {}, undefined, options);
  }

  /** `GET /platform/public/utils/ping` — service liveness check. */
  async getPing(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/platform/public/utils/ping", {}, undefined, options);
  }

  /** `GET /platform/public/utils/stats` — data release statistics. */
  async getDataStats(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/platform/public/utils/stats", {}, undefined, options);
  }

  /** `GET /platform/public/utils/therapeuticareas` — therapeutic areas list. */
  async getTherapeuticAreas(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>(
      "GET",
      "/platform/public/utils/therapeuticareas",
      {},
      undefined,
      options
    );
  }

  /** `GET /platform/public/utils/version` — current API version. */
  async getVersion(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/platform/public/utils/version", {}, undefined, options);
  }

  /** `GET /platform/swagger` — OpenAPI schema of the API. */
  async getSwagger(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/platform/swagger", {}, undefined, options);
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue> | undefined,
    options: RequestOptions,
    body?: JsonValue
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
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = typeof body === "string" ? body : JSON.stringify(body);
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

/** Convenience factory mirroring `new OpenTargetsClient(options)`. */
export function createClient(options: ClientOptions = {}): OpenTargetsClient {
  return new OpenTargetsClient(options);
}
