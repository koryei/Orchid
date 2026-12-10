/**
 * Zero-dependency TypeScript SDK for the EnteroBase API v2.0
 * (`apisguru-apis-warwick.ac.uk-enterobase-v2.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the EnteroBase OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/api/v2.0", operationId: "getInfo" },
  { method: "GET", path: "/api/v2.0/login", operationId: "login" },
  { method: "GET", path: "/api/v2.0/lookup", operationId: "lookupBarcodes" },
  { method: "GET", path: "/api/v2.0/lookup/{barcode}", operationId: "getLookup" },
  { method: "POST", path: "/api/v2.0/lookup/{barcode}", operationId: "postLookup" },
  { method: "GET", path: "/api/v2.0/{database}/assemblies", operationId: "listAssemblies" },
  { method: "GET", path: "/api/v2.0/{database}/assemblies/{barcode}", operationId: "getAssembly" },
  { method: "POST", path: "/api/v2.0/{database}/assemblies/{barcode}", operationId: "createAssembly" },
  { method: "PUT", path: "/api/v2.0/{database}/assemblies/{barcode}", operationId: "updateAssembly" },
  { method: "GET", path: "/api/v2.0/{database}/schemes", operationId: "listSchemes" },
  { method: "GET", path: "/api/v2.0/{database}/schemes/{barcode}", operationId: "getScheme" },
  { method: "POST", path: "/api/v2.0/{database}/schemes/{barcode}", operationId: "createScheme" },
  { method: "PUT", path: "/api/v2.0/{database}/schemes/{barcode}", operationId: "updateScheme" },
  { method: "GET", path: "/api/v2.0/{database}/straindata", operationId: "listStrainData" },
  { method: "GET", path: "/api/v2.0/{database}/strains", operationId: "listStrains" },
  { method: "GET", path: "/api/v2.0/{database}/strains/{barcode}", operationId: "getStrain" },
  { method: "POST", path: "/api/v2.0/{database}/strains/{barcode}", operationId: "createStrain" },
  { method: "PUT", path: "/api/v2.0/{database}/strains/{barcode}", operationId: "updateStrain" },
  { method: "GET", path: "/api/v2.0/{database}/strainsversion", operationId: "listStrainsVersions" },
  { method: "GET", path: "/api/v2.0/{database}/traces", operationId: "listTraces" },
  { method: "GET", path: "/api/v2.0/{database}/traces/{barcode}", operationId: "getTrace" },
  { method: "POST", path: "/api/v2.0/{database}/traces/{barcode}", operationId: "createTrace" },
  { method: "PUT", path: "/api/v2.0/{database}/traces/{barcode}", operationId: "updateTrace" },
  { method: "GET", path: "/api/v2.0/{database}/{scheme}/alleles", operationId: "listAlleles" },
  { method: "GET", path: "/api/v2.0/{database}/{scheme}/loci", operationId: "listLoci" },
  { method: "GET", path: "/api/v2.0/{database}/{scheme}/sts", operationId: "listSts" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Scalar value accepted as a query-string parameter. */
export type QueryScalar = string | number | boolean | null | undefined;

/** Query-string parameter value; arrays are exploded into repeated keys. */
export type QueryValue = QueryScalar | readonly string[] | readonly number[];

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Any JSON object returned by EnteroBase. */
export type JsonObject = Record<string, unknown>;

/** Sort direction accepted by the list endpoints. */
export type SortOrder = "asc" | "desc";

/** Pagination and projection shared by every list endpoint. */
export interface PageQuery {
  /** Cursor position in results. */
  offset?: number;
  /** Number of results per page. */
  limit?: number;
  /** Restrict the response to these fields. */
  only_fields?: readonly string[];
  /** Field to order by. */
  orderby?: string;
  /** Order of the search results. */
  sortorder?: SortOrder;
}

/** Metadata filter used by the strains, straindata, strainsversion and scheme endpoints. */
export interface StrainFilter extends PageQuery {
  barcode?: readonly string[];
  strain_name?: string;
  assembly_barcode?: string;
  antigenic_formulas?: string;
  serotype?: string;
  continent?: string;
  country?: string;
  region?: string;
  county?: string;
  city?: string;
  postcode?: string;
  latitude?: number;
  longitude?: number;
  collection_date?: number;
  collection_month?: number;
  collection_year?: number;
  collection_time?: string;
  lab_contact?: string;
  sample_accession?: string;
  secondary_sample_accession?: string;
  source_niche?: string;
  source_type?: string;
  source_details?: string;
  substrains?: boolean;
  my_strains?: boolean;
  return_all?: boolean;
  uberstrain?: string;
  version?: number;
  reldate?: number;
  comment?: string;
  assembly_status?: string;
}

/** Extra filters of `GET /api/v2.0/{database}/straindata`. */
export interface StrainDataFilter extends StrainFilter {
  email?: string;
  custom_fields?: string;
  top_species?: string;
}

/** Filters of `GET /api/v2.0/{database}/strains` and `.../strainsversion`. */
export interface StrainsFilter extends StrainFilter {
  n50?: number;
}

/** Filters of `GET /api/v2.0/{database}/assemblies`. */
export interface AssemblyFilter extends PageQuery {
  barcode?: readonly string[];
  n50?: number;
  assembly_status?: string;
  uberstrain?: string;
  top_species?: string;
  reldate?: number;
  version?: number;
}

/** Filters of `GET /api/v2.0/{database}/schemes`. */
export interface SchemeFilter extends PageQuery {
  barcode?: readonly string[];
  label?: string;
  created?: string;
  lastmodified?: string;
  scheme_name?: string;
  version?: number;
}

/** Filters of `GET /api/v2.0/{database}/traces`. */
export interface TraceFilter extends PageQuery {
  barcode?: readonly string[];
}

/** Filters of `GET /api/v2.0/{database}/{scheme}/alleles`. */
export interface AlleleFilter extends PageQuery {
  barcode?: readonly string[];
  /** Locus name; required by the API. */
  locus: string;
  allele_id?: string;
  seq?: string;
  reldate?: number;
}

/** Filters of `GET /api/v2.0/{database}/{scheme}/loci`. */
export interface LocusFilter extends PageQuery {
  barcode?: readonly string[];
  locus?: string;
  scheme?: string;
  create_time?: string;
}

/** Filters of `GET /api/v2.0/{database}/{scheme}/sts`. */
export interface SequenceTypeFilter extends PageQuery {
  barcode?: readonly string[];
  st_id?: string;
  scheme?: string;
  show_alleles?: boolean;
  reldate?: number;
}

/** Filters of `GET /api/v2.0/lookup`. */
export interface LookupQuery {
  /** Barcode such as `SAL_AA0001AA_ST`. */
  barcode?: string;
}

/** Filters of `GET /api/v2.0` describing a species database. */
export interface InfoQuery {
  name?: string;
  prefix?: string;
  description?: string;
}

/** Filters of `GET /api/v2.0/login`. */
export interface LoginQuery {
  username?: string;
  password?: string;
}

/** Body of `POST /api/v2.0/lookup/{barcode}`. */
export interface LookupBody {
  barcode?: string;
}

/** Body shared by the strain create/update operations. */
export interface StrainBody extends StrainFilter {
  [field: string]: unknown;
}

/** Body shared by the scheme create/update operations. */
export interface SchemeBody extends SchemeFilter {
  [field: string]: unknown;
}

/** Body shared by the assembly create/update operations. */
export interface AssemblyBody extends AssemblyFilter {
  [field: string]: unknown;
}

/** Body shared by the traces create/update operations. */
export interface TraceBody extends TraceFilter {
  [field: string]: unknown;
}

/** Constructor options for {@link EnterobaseClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://enterobase.warwick.ac.uk`. */
  baseUrl?: string;
  /** API token; sent as HTTP Basic credentials (`token:`). */
  token?: string;
  /** Username/password pair sent as HTTP Basic credentials. */
  credentials?: { readonly username: string; readonly password: string };
  /** Pre-built `Authorization` header value, overrides token/credentials. */
  authorization?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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

const DEFAULT_BASE_URL = "https://enterobase.warwick.ac.uk";
const RETRYABLE_STATUS = new Set<number>([408, 429, 502, 503, 504]);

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

function basicAuth(username: string, password: string): string {
  return `Basic ${btoa(`${username}:${password}`)}`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function appendQuery(url: URL, query: Record<string, QueryValue>): void {
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item !== undefined && item !== null && item !== "") {
          url.searchParams.append(key, String(item));
        }
      }
    } else {
      url.searchParams.set(key, String(value));
    }
  }
}

/**
 * Typed client for the EnteroBase API v2.0.
 *
 * @example
 * const client = new EnterobaseClient({ token: process.env.ENTEROBASE_TOKEN });
 * const strains = await client.listStrains("senterica", { limit: 10 });
 */
export class EnterobaseClient {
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
      (options.token !== undefined
        ? basicAuth(options.token, "")
        : options.credentials
          ? basicAuth(options.credentials.username, options.credentials.password)
          : undefined);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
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
    appendQuery(url, query);
    return url;
  }

  /** `GET /api/v2.0` — top level information about the EnteroBase databases. */
  async getInfo<T = JsonObject>(query: InfoQuery = {}, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("GET", "/api/v2.0", {}, { ...query }, undefined, options);
  }

  /** `GET /api/v2.0/login` — refresh an API token from username and password. */
  async login<T = JsonObject>(query: LoginQuery = {}, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("GET", "/api/v2.0/login", {}, { ...query }, undefined, options);
  }

  /** `GET /api/v2.0/lookup` — lookup list of barcodes. */
  async lookupBarcodes<T = JsonObject>(
    query: LookupQuery = {},
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>("GET", "/api/v2.0/lookup", {}, { ...query }, undefined, options);
  }

  /** `GET /api/v2.0/lookup/{barcode}` — lookup one barcode. */
  async getLookup<T = JsonObject>(barcode: string, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("GET", "/api/v2.0/lookup/{barcode}", { barcode }, {}, undefined, options);
  }

  /** `POST /api/v2.0/lookup/{barcode}` — lookup one barcode with a JSON body. */
  async postLookup<T = JsonObject>(
    barcode: string,
    body: LookupBody = {},
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "POST",
      "/api/v2.0/lookup/{barcode}",
      { barcode },
      {},
      body,
      options
    );
  }

  /** `GET /api/v2.0/{database}/assemblies` — genome assemblies. */
  async listAssemblies<T = JsonObject>(
    database: string,
    query: AssemblyFilter = {},
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "GET",
      "/api/v2.0/{database}/assemblies",
      { database },
      { ...query },
      undefined,
      options
    );
  }

  /** `GET /api/v2.0/{database}/assemblies/{barcode}` — one assembly record. */
  async getAssembly<T = JsonObject>(
    database: string,
    barcode: string,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "GET",
      "/api/v2.0/{database}/assemblies/{barcode}",
      { database, barcode },
      {},
      undefined,
      options
    );
  }

  /** `POST /api/v2.0/{database}/assemblies/{barcode}` — create assembly metadata. */
  async createAssembly<T = JsonObject>(
    database: string,
    barcode: string,
    body: AssemblyBody = {},
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "POST",
      "/api/v2.0/{database}/assemblies/{barcode}",
      { database, barcode },
      {},
      body,
      options
    );
  }

  /** `PUT /api/v2.0/{database}/assemblies/{barcode}` — replace assembly metadata. */
  async updateAssembly<T = JsonObject>(
    database: string,
    barcode: string,
    body: AssemblyBody = {},
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "PUT",
      "/api/v2.0/{database}/assemblies/{barcode}",
      { database, barcode },
      {},
      body,
      options
    );
  }

  /** `GET /api/v2.0/{database}/schemes` — genotyping schemes. */
  async listSchemes<T = JsonObject>(
    database: string,
    query: SchemeFilter = {},
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "GET",
      "/api/v2.0/{database}/schemes",
      { database },
      { ...query },
      undefined,
      options
    );
  }

  /** `GET /api/v2.0/{database}/schemes/{barcode}` — one scheme record. */
  async getScheme<T = JsonObject>(
    database: string,
    barcode: string,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "GET",
      "/api/v2.0/{database}/schemes/{barcode}",
      { database, barcode },
      {},
      undefined,
      options
    );
  }

  /** `POST /api/v2.0/{database}/schemes/{barcode}` — create scheme metadata. */
  async createScheme<T = JsonObject>(
    database: string,
    barcode: string,
    body: SchemeBody = {},
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "POST",
      "/api/v2.0/{database}/schemes/{barcode}",
      { database, barcode },
      {},
      body,
      options
    );
  }

  /** `PUT /api/v2.0/{database}/schemes/{barcode}` — replace scheme metadata. */
  async updateScheme<T = JsonObject>(
    database: string,
    barcode: string,
    body: SchemeBody = {},
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "PUT",
      "/api/v2.0/{database}/schemes/{barcode}",
      { database, barcode },
      {},
      body,
      options
    );
  }

  /** `GET /api/v2.0/{database}/straindata` — strain data. */
  async listStrainData<T = JsonObject>(
    database: string,
    query: StrainDataFilter = {},
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "GET",
      "/api/v2.0/{database}/straindata",
      { database },
      { ...query },
      undefined,
      options
    );
  }

  /** `GET /api/v2.0/{database}/strains` — strain metadata. */
  async listStrains<T = JsonObject>(
    database: string,
    query: StrainsFilter = {},
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "GET",
      "/api/v2.0/{database}/strains",
      { database },
      { ...query },
      undefined,
      options
    );
  }

  /** `GET /api/v2.0/{database}/strains/{barcode}` — one strain record. */
  async getStrain<T = JsonObject>(
    database: string,
    barcode: string,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "GET",
      "/api/v2.0/{database}/strains/{barcode}",
      { database, barcode },
      {},
      undefined,
      options
    );
  }

  /** `POST /api/v2.0/{database}/strains/{barcode}` — create strain metadata. */
  async createStrain<T = JsonObject>(
    database: string,
    barcode: string,
    body: StrainBody = {},
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "POST",
      "/api/v2.0/{database}/strains/{barcode}",
      { database, barcode },
      {},
      body,
      options
    );
  }

  /** `PUT /api/v2.0/{database}/strains/{barcode}` — replace strain metadata. */
  async updateStrain<T = JsonObject>(
    database: string,
    barcode: string,
    body: StrainBody = {},
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "PUT",
      "/api/v2.0/{database}/strains/{barcode}",
      { database, barcode },
      {},
      body,
      options
    );
  }

  /** `GET /api/v2.0/{database}/strainsversion` — previous strain metadata. */
  async listStrainsVersions<T = JsonObject>(
    database: string,
    query: StrainsFilter = {},
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "GET",
      "/api/v2.0/{database}/strainsversion",
      { database },
      { ...query },
      undefined,
      options
    );
  }

  /** `GET /api/v2.0/{database}/traces` — traces (sequence reads) metadata. */
  async listTraces<T = JsonObject>(
    database: string,
    query: TraceFilter = {},
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "GET",
      "/api/v2.0/{database}/traces",
      { database },
      { ...query },
      undefined,
      options
    );
  }

  /** `GET /api/v2.0/{database}/traces/{barcode}` — one traces record. */
  async getTrace<T = JsonObject>(
    database: string,
    barcode: string,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "GET",
      "/api/v2.0/{database}/traces/{barcode}",
      { database, barcode },
      {},
      undefined,
      options
    );
  }

  /** `POST /api/v2.0/{database}/traces/{barcode}` — create traces metadata. */
  async createTrace<T = JsonObject>(
    database: string,
    barcode: string,
    body: TraceBody = {},
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "POST",
      "/api/v2.0/{database}/traces/{barcode}",
      { database, barcode },
      {},
      body,
      options
    );
  }

  /** `PUT /api/v2.0/{database}/traces/{barcode}` — replace traces metadata. */
  async updateTrace<T = JsonObject>(
    database: string,
    barcode: string,
    body: TraceBody = {},
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "PUT",
      "/api/v2.0/{database}/traces/{barcode}",
      { database, barcode },
      {},
      body,
      options
    );
  }

  /** `GET /api/v2.0/{database}/{scheme}/alleles` — allele sequences of a scheme. */
  async listAlleles<T = JsonObject>(
    database: string,
    scheme: string,
    query: AlleleFilter,
    options: RequestOptions = {}
  ): Promise<T> {
    if (query.locus.trim().length === 0) {
      throw new Error("locus is required by /{database}/{scheme}/alleles");
    }
    return this.request<T>(
      "GET",
      "/api/v2.0/{database}/{scheme}/alleles",
      { database, scheme },
      { ...query },
      undefined,
      options
    );
  }

  /** `GET /api/v2.0/{database}/{scheme}/loci` — loci of a scheme. */
  async listLoci<T = JsonObject>(
    database: string,
    scheme: string,
    query: LocusFilter = {},
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "GET",
      "/api/v2.0/{database}/{scheme}/loci",
      { database, scheme },
      { ...query },
      undefined,
      options
    );
  }

  /** `GET /api/v2.0/{database}/{scheme}/sts` — sequence type profiles of a scheme. */
  async listSts<T = JsonObject>(
    database: string,
    scheme: string,
    query: SequenceTypeFilter = {},
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "GET",
      "/api/v2.0/{database}/{scheme}/sts",
      { database, scheme },
      { ...query },
      undefined,
      options
    );
  }

  /** Low-level typed request used by every method above. */
  async request<T = JsonObject>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
    const attempts = this.maxRetries + 1;

    for (let attempt = 0; attempt < attempts; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers({ Accept: "application/json" });
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.authorization !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(this.authorization));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const payload = this.parse(text, response.ok);
        if (response.ok) {
          return payload as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt + 1 < attempts) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, payload);
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt + 1 < attempts) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${method} ${path}`);
  }

  private parse(text: string, ok: boolean): unknown {
    if (text.length === 0) return undefined;
    try {
      return JSON.parse(text);
    } catch {
      if (ok) return text;
      return text;
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new EnterobaseClient(options)`. */
export function createClient(options: ClientOptions = {}): EnterobaseClient {
  return new EnterobaseClient(options);
}
