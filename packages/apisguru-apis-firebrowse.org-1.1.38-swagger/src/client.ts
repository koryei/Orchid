/**
 * Zero-dependency TypeScript SDK for the FireBrowse Beta API
 * (`apisguru-apis-firebrowse.org-1.1.38-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document (30 operations). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/Analyses/CopyNumber/Genes/All", operationId: "All" },
  { method: "GET", path: "/Analyses/CopyNumber/Genes/Amplified", operationId: "Amplified" },
  { method: "GET", path: "/Analyses/CopyNumber/Genes/Deleted", operationId: "Deleted" },
  { method: "GET", path: "/Analyses/CopyNumber/Genes/Focal", operationId: "Focal" },
  { method: "GET", path: "/Analyses/CopyNumber/Genes/Thresholded", operationId: "Thresholded" },
  { method: "GET", path: "/Analyses/FeatureTable", operationId: "FeatureTable" },
  { method: "GET", path: "/Analyses/Mutation/MAF", operationId: "MAF" },
  { method: "GET", path: "/Analyses/Mutation/SMG", operationId: "SMG" },
  { method: "GET", path: "/Analyses/Reports", operationId: "Reports" },
  { method: "GET", path: "/Analyses/mRNASeq/Quartiles", operationId: "mRNASeq/Quartiles" },
  { method: "GET", path: "/Archives/StandardData", operationId: "StandardData" },
  { method: "GET", path: "/Metadata/Centers", operationId: "Centers" },
  { method: "GET", path: "/Metadata/ClinicalNames", operationId: "ClinicalNames" },
  { method: "GET", path: "/Metadata/ClinicalNames_FH", operationId: "ClinicalNames_FH" },
  { method: "GET", path: "/Metadata/Cohorts", operationId: "Cohorts" },
  { method: "GET", path: "/Metadata/Counts", operationId: "Counts" },
  { method: "GET", path: "/Metadata/Dates", operationId: "Dates" },
  { method: "GET", path: "/Metadata/HeartBeat", operationId: "HeartBeat" },
  { method: "GET", path: "/Metadata/MAFColNames", operationId: "MAFColNames" },
  { method: "GET", path: "/Metadata/Patients", operationId: "Patients" },
  { method: "GET", path: "/Metadata/Platforms", operationId: "Platforms" },
  { method: "GET", path: "/Metadata/SampleType/Barcode/{TCGA_Barcode}", operationId: "Barcode" },
  { method: "GET", path: "/Metadata/SampleType/Code/{code}", operationId: "Code" },
  { method: "GET", path: "/Metadata/SampleType/ShortLetterCode/{short_letter_code}", operationId: "ShortLetterCode" },
  { method: "GET", path: "/Metadata/SampleTypes", operationId: "SampleTypes" },
  { method: "GET", path: "/Metadata/TSSites", operationId: "TSSites" },
  { method: "GET", path: "/Samples/Clinical", operationId: "Clinical" },
  { method: "GET", path: "/Samples/Clinical_FH", operationId: "Clinical_FH" },
  { method: "GET", path: "/Samples/mRNASeq", operationId: "mRNASeq" },
  { method: "GET", path: "/Samples/miRSeq", operationId: "miRSeq" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Recursive JSON value returned by FireBrowse endpoints. */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly (string | number)[] | null | undefined;

/** Query parameters shared by the FireBrowse operations. */
export interface QueryParams {
  format?: "json" | "tsv" | "csv";
  cohort?: string | readonly string[];
  gene?: string | readonly string[];
  tcga_participant_barcode?: string | readonly string[];
  page?: number | readonly number[];
  page_size?: number | readonly number[];
  sort_by?: string;
  q?: number;
  tool?: string | readonly string[];
  column?: string | readonly string[];
  date?: string | readonly string[];
  name?: string | readonly string[];
  type?: string | readonly string[];
  protocol?: string | readonly string[];
  sample_type?: string | readonly string[];
  Exclude?: string | readonly string[];
  rank?: number;
  data_type?: string | readonly string[];
  platform?: string | readonly string[];
  center?: string | readonly string[];
  level?: number | readonly number[];
  tss_code?: string | readonly string[];
  cde_name?: string | readonly string[];
  fh_cde_name?: string | readonly string[];
  mir?: string | readonly string[];
  totals?: boolean;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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

const DEFAULT_BASE_URL = "http://firebrowse.org/api/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const JSON_SHAPE = /^[[{"]|^-?\d|^true\b|^false\b|^null\b/;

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

function looksLikeJson(text: string): boolean {
  return JSON_SHAPE.test(text.trimStart());
}

function parseBody(text: string, ok: boolean, contentType: string): Json {
  if (text.length === 0) {
    return null;
  }
  try {
    return JSON.parse(text) as Json;
  } catch {
    const declaredJson = contentType.toLowerCase().includes("json");
    if (ok && (declaredJson || (contentType.length === 0 && looksLikeJson(text)))) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function serialize(value: QueryValue): string | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  if (typeof value === "object") {
    const items = value.map((item) => String(item));
    return items.length > 0 ? items.join(",") : undefined;
  }
  return String(value);
}

/**
 * Typed client for the FireBrowse Beta API.
 *
 * @example
 * const client = new OrchidClient();
 * const cohorts = await client.cohorts({ format: "json" });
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
  buildUrl(path: string, query: QueryParams = {}): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const baseUrl = new URL(base);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin || !url.pathname.startsWith(baseUrl.pathname)) {
      throw new Error("URL escapes the API root (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      const serialized = serialize(value);
      if (serialized !== undefined) {
        url.searchParams.set(key, serialized);
      }
    }
    return url;
  }

  /** Expand a path template such as `/Metadata/SampleType/Code/{code}`. */
  fillPath(template: string, values: Readonly<Record<string, string | readonly string[]>>): string {
    return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match: string, name: string): string => {
      const value = values[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      const parts = typeof value === "string" ? [value] : value;
      if (parts.length === 0) {
        throw new Error(`Empty path parameter: ${name}`);
      }
      return parts
        .map((part) => {
          if (part.length === 0 || /[\r\n]/.test(part)) {
            throw new Error(`Invalid path parameter: ${name}`);
          }
          return encodeURIComponent(part);
        })
        .join(",");
    });
  }

  /** `GET /Analyses/CopyNumber/Genes/All` */
  copyNumberGenesAll(params: QueryParams = {}, options: RequestOptions = {}): Promise<Json> {
    return this.get("/Analyses/CopyNumber/Genes/All", params, options);
  }

  /** `GET /Analyses/CopyNumber/Genes/Amplified` */
  copyNumberGenesAmplified(params: QueryParams = {}, options: RequestOptions = {}): Promise<Json> {
    return this.get("/Analyses/CopyNumber/Genes/Amplified", params, options);
  }

  /** `GET /Analyses/CopyNumber/Genes/Deleted` */
  copyNumberGenesDeleted(params: QueryParams = {}, options: RequestOptions = {}): Promise<Json> {
    return this.get("/Analyses/CopyNumber/Genes/Deleted", params, options);
  }

  /** `GET /Analyses/CopyNumber/Genes/Focal` */
  copyNumberGenesFocal(params: QueryParams = {}, options: RequestOptions = {}): Promise<Json> {
    return this.get("/Analyses/CopyNumber/Genes/Focal", params, options);
  }

  /** `GET /Analyses/CopyNumber/Genes/Thresholded` */
  copyNumberGenesThresholded(params: QueryParams = {}, options: RequestOptions = {}): Promise<Json> {
    return this.get("/Analyses/CopyNumber/Genes/Thresholded", params, options);
  }

  /** `GET /Analyses/FeatureTable` */
  featureTable(params: QueryParams = {}, options: RequestOptions = {}): Promise<Json> {
    return this.get("/Analyses/FeatureTable", params, options);
  }

  /** `GET /Analyses/Mutation/MAF` */
  mutationMaf(params: QueryParams = {}, options: RequestOptions = {}): Promise<Json> {
    return this.get("/Analyses/Mutation/MAF", params, options);
  }

  /** `GET /Analyses/Mutation/SMG` */
  mutationSmg(params: QueryParams = {}, options: RequestOptions = {}): Promise<Json> {
    return this.get("/Analyses/Mutation/SMG", params, options);
  }

  /** `GET /Analyses/Reports` */
  analysisReports(params: QueryParams = {}, options: RequestOptions = {}): Promise<Json> {
    return this.get("/Analyses/Reports", params, options);
  }

  /** `GET /Analyses/mRNASeq/Quartiles` */
  mrnaSeqQuartiles(params: QueryParams = {}, options: RequestOptions = {}): Promise<Json> {
    return this.get("/Analyses/mRNASeq/Quartiles", params, options);
  }

  /** `GET /Archives/StandardData` */
  standardDataArchives(params: QueryParams = {}, options: RequestOptions = {}): Promise<Json> {
    return this.get("/Archives/StandardData", params, options);
  }

  /** `GET /Metadata/Centers` */
  centers(params: QueryParams = {}, options: RequestOptions = {}): Promise<Json> {
    return this.get("/Metadata/Centers", params, options);
  }

  /** `GET /Metadata/ClinicalNames` */
  clinicalNames(params: QueryParams = {}, options: RequestOptions = {}): Promise<Json> {
    return this.get("/Metadata/ClinicalNames", params, options);
  }

  /** `GET /Metadata/ClinicalNames_FH` */
  clinicalNamesFh(params: QueryParams = {}, options: RequestOptions = {}): Promise<Json> {
    return this.get("/Metadata/ClinicalNames_FH", params, options);
  }

  /** `GET /Metadata/Cohorts` */
  cohorts(params: QueryParams = {}, options: RequestOptions = {}): Promise<Json> {
    return this.get("/Metadata/Cohorts", params, options);
  }

  /** `GET /Metadata/Counts` */
  counts(params: QueryParams = {}, options: RequestOptions = {}): Promise<Json> {
    return this.get("/Metadata/Counts", params, options);
  }

  /** `GET /Metadata/Dates` */
  dates(params: QueryParams = {}, options: RequestOptions = {}): Promise<Json> {
    return this.get("/Metadata/Dates", params, options);
  }

  /** `GET /Metadata/HeartBeat` */
  heartBeat(params: QueryParams = {}, options: RequestOptions = {}): Promise<Json> {
    return this.get("/Metadata/HeartBeat", params, options);
  }

  /** `GET /Metadata/MAFColNames` */
  mafColumnNames(params: QueryParams = {}, options: RequestOptions = {}): Promise<Json> {
    return this.get("/Metadata/MAFColNames", params, options);
  }

  /** `GET /Metadata/Patients` */
  patients(params: QueryParams = {}, options: RequestOptions = {}): Promise<Json> {
    return this.get("/Metadata/Patients", params, options);
  }

  /** `GET /Metadata/Platforms` */
  platforms(params: QueryParams = {}, options: RequestOptions = {}): Promise<Json> {
    return this.get("/Metadata/Platforms", params, options);
  }

  /** `GET /Metadata/SampleType/Barcode/{TCGA_Barcode}` */
  sampleTypeByBarcode(
    tcgaBarcode: string,
    params: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<Json> {
    return this.get(
      this.fillPath("/Metadata/SampleType/Barcode/{TCGA_Barcode}", { TCGA_Barcode: tcgaBarcode }),
      params,
      options
    );
  }

  /** `GET /Metadata/SampleType/Code/{code}` */
  sampleTypeByCode(
    code: readonly string[],
    params: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<Json> {
    return this.get(this.fillPath("/Metadata/SampleType/Code/{code}", { code }), params, options);
  }

  /** `GET /Metadata/SampleType/ShortLetterCode/{short_letter_code}` */
  sampleTypeByShortLetterCode(
    shortLetterCode: readonly string[],
    params: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<Json> {
    return this.get(
      this.fillPath("/Metadata/SampleType/ShortLetterCode/{short_letter_code}", {
        short_letter_code: shortLetterCode,
      }),
      params,
      options
    );
  }

  /** `GET /Metadata/SampleTypes` */
  sampleTypes(params: QueryParams = {}, options: RequestOptions = {}): Promise<Json> {
    return this.get("/Metadata/SampleTypes", params, options);
  }

  /** `GET /Metadata/TSSites` */
  tssSites(params: QueryParams = {}, options: RequestOptions = {}): Promise<Json> {
    return this.get("/Metadata/TSSites", params, options);
  }

  /** `GET /Samples/Clinical` */
  clinicalSamples(params: QueryParams = {}, options: RequestOptions = {}): Promise<Json> {
    return this.get("/Samples/Clinical", params, options);
  }

  /** `GET /Samples/Clinical_FH` */
  clinicalSamplesFh(params: QueryParams = {}, options: RequestOptions = {}): Promise<Json> {
    return this.get("/Samples/Clinical_FH", params, options);
  }

  /** `GET /Samples/mRNASeq` */
  mrnaSeqSamples(params: QueryParams = {}, options: RequestOptions = {}): Promise<Json> {
    return this.get("/Samples/mRNASeq", params, options);
  }

  /** `GET /Samples/miRSeq` */
  mirSeqSamples(params: QueryParams = {}, options: RequestOptions = {}): Promise<Json> {
    return this.get("/Samples/miRSeq", params, options);
  }

  private get(path: string, params: QueryParams, options: RequestOptions): Promise<Json> {
    return this.request("GET", path, params, options);
  }

  private async request(
    method: string,
    path: string,
    query: QueryParams,
    options: RequestOptions
  ): Promise<Json> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        if (options.signal?.aborted) {
          throw new Error("Request aborted by caller");
        }
        const headers = new Headers({ Accept: "application/json" });
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.headers.get("Content-Type") ?? "");
        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || options.signal?.aborted) {
          throw error;
        }
        lastError = error;
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw lastError instanceof Error ? lastError : new Error(`Request failed: ${method} ${path}`);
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
