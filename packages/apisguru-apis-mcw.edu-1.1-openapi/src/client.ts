/**
 * Zero-dependency TypeScript SDK for the Rat Genome Database (RGD) REST API.
 *
 * Only Web Standards are used (`fetch`, `URL`, `Headers`, `AbortController`), so
 * the same code runs in browsers, Bun, Deno and Node 18+ without polyfills.
 */

/** Any JSON value returned by the RGD service. */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** A single `(method, path)` pair described by the OpenAPI document. */
export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

/** Runtime description of one operation, used for validation and discovery. */
export interface OperationSpec extends EndpointSpec {
  /** Comma separated names of path parameters that must be integers. */
  readonly ints?: string;
  /** True when the operation accepts a JSON request body. */
  readonly body?: boolean;
}

/** Values supplied for the templated parameters of an operation. */
export type Params = { readonly [key: string]: string | number | boolean | undefined | null };

export interface RequestOptions {
  readonly params?: Params;
  readonly query?: Params;
  readonly body?: unknown;
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [key: string]: string };
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
}

/** Error thrown for non-2xx responses and exhausted retries. */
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

const DEFAULT_BASE_URL = "https://rest.rgd.mcw.edu/rgdws";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const TEMPLATE_PARAM = /\{([^}]+)\}/g;

function assertSafeHeader(name: string, value: string): string {
  if (!HEADER_NAME.test(name) || UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe header: ${name}`);
  }
  return value;
}

function encodePathSegment(value: string): string {
  if (
    value.length === 0 ||
    value.includes("..") ||
    value.includes("/") ||
    value.includes("\\") ||
    UNSAFE_CHARS.test(value)
  ) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

/** Names of the `{placeholder}` segments of a path template. */
export function pathParamNames(pathTemplate: string): string[] {
  return [...pathTemplate.matchAll(TEMPLATE_PARAM)].map((match) => match[1] as string);
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Builds a request URL from a path template, path parameters and query values. */
export function buildUrl(baseUrl: string, pathTemplate: string, params?: Params, query?: Params): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(TEMPLATE_PARAM, (_match, key: string) => {
    const value = params?.[key];
    if (value === undefined || value === null) throw new Error(`Missing path parameter: ${key}`);
    return encodePathSegment(String(value));
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }
  }
  return url;
}

const op = (method: HttpMethod, path: string, operationId: string, ints?: string, body?: boolean): OperationSpec => ({
  method,
  path,
  operationId,
  ...(ints ? { ints } : {}),
  ...(body ? { body } : {}),
});

const ints = (...names: string[]): string => names.join(",");

const MAP_POSITION_INTS = ints("start", "stop", "mapKey");

const mapPosition = (prefix: string, id: string): OperationSpec =>
  op("GET", `${prefix}/{chr}/{start}/{stop}/{mapKey}`, id, MAP_POSITION_INTS);

const mapPositionGroup = (prefix: string, id: string): readonly OperationSpec[] => [mapPosition(prefix, id)];

/** External identifier namespaces served by `/lookup/id/map/{source}`. */
export const XDB_SOURCES: readonly string[] = [
  "EnsemblGene",
  "EnsemblProtein",
  "EnsemblTranscript",
  "GTEx",
  "GenBankNucleotide",
  "GenBankProtein",
  "HGNC",
  "MGI",
  "NCBIGene",
  "UniProt",
];

const xdbOps: readonly OperationSpec[] = XDB_SOURCES.flatMap((source) => [
  op("POST", `/lookup/id/map/${source}`, `get${source}MappingUsingPOST`, undefined, true),
  op("GET", `/lookup/id/map/${source}/{rgdId}`, `get${source}MappingUsingGET`, "rgdId"),
]);

/** Every operation declared by the RGD OpenAPI document. */
export const ALL_OPERATIONS: readonly OperationSpec[] = [
  op("GET", "/agr/affectedGenomicModels/{taxonId}", "getAffectedGenomicModelsUsingGET"),
  op("GET", "/agr/alleles/{taxonId}", "getAllelesForTaxonUsingGET"),
  op("GET", "/agr/expression/{taxonId}", "getExpressionForTaxonUsingGET"),
  op("GET", "/agr/phenotypes/{taxonId}", "getPhenotypesForTaxonUsingGET"),
  op("GET", "/agr/variants/{taxonId}", "getVariantsForTaxonUsingGET"),
  op("GET", "/agr/{taxonId}", "getGenesForLatestAssemblyUsingGET"),
  op("POST", "/annotations/", "getAnnotationsUsingPOST", undefined, true),
  op("GET", "/annotations/accId/{rgdId}", "getTermAccIdsUsingGET", "rgdId"),
  op("GET", "/annotations/count/{accId}/{includeChildren}", "getAnnotationCountByAccIdUsingGET"),
  op("GET", "/annotations/count/{accId}/{speciesTypeKey}/{includeChildren}", "getAnnotationCountByAccIdAndSpeciesUsingGET", "speciesTypeKey"),
  op("GET", "/annotations/count/{accId}/{speciesTypeKey}/{includeChildren}/{objectType}", "getAnnotationCountByAccIdAndObjectTypeUsingGET", ints("speciesTypeKey", "objectType")),
  op("GET", "/annotations/reference/{refRgdId}", "getAnnotsByRefrerenceUsingGET", "refRgdId"),
  op("GET", "/annotations/rgdId/{rgdId}", "getAnnotationsByRgdIdUsingGET", "rgdId"),
  op("GET", "/annotations/rgdId/{rgdId}/{ontologyPrefix}", "getAnnotationsByRgdIdAndOntologyUsingGET", "rgdId"),
  op("GET", "/annotations/{accId}/{rgdId}", "getAnnotationsByAccIdAndRgdIdUsingGET", "rgdId"),
  op("GET", "/annotations/{accId}/{speciesTypeKey}/{includeChildren}", "getAnnotationsUsingGET", "speciesTypeKey"),
  op("POST", "/enrichment/annotatedGenes", "getEnrichmentDataUsingPOST", undefined, true),
  op("POST", "/enrichment/data", "getEnrichmentDataUsingPOST_1", undefined, true),
  op("GET", "/genes/affyId/{affyId}/{speciesTypeKey}", "getGenesByAffyIdUsingGET", "speciesTypeKey"),
  op("GET", "/genes/alias/{aliasSymbol}/{speciesTypeKey}", "getGenesByAliasSymbolUsingGET", "speciesTypeKey"),
  op("GET", "/genes/allele/{rgdId}", "getGeneAllelesUsingGET", "rgdId"),
  op("POST", "/genes/annotation", "getAnnotatedGenesUsingPOST", undefined, true),
  op("GET", "/genes/annotation/{accId}", "getAllAnnotatedGenesUsingGET"),
  op("GET", "/genes/annotation/{accId}/{speciesTypeKey}", "getGenesAnnotatedUsingGET", "speciesTypeKey"),
  op("GET", "/genes/keyword/{keyword}/{speciesTypeKey}", "getGenesByKeywordUsingGET", "speciesTypeKey"),
  op("GET", "/genes/map/{mapKey}", "getGeneByMapKeyUsingGET", "mapKey"),
  ...mapPositionGroup("/genes/mapped", "getMappedGenesByPositionUsingGET"),
  op("POST", "/genes/orthologs", "getOrthologsByListUsingPOST", undefined, true),
  op("GET", "/genes/orthologs/{rgdId}", "getGeneOrthologsUsingGET", "rgdId"),
  ...mapPositionGroup("/genes/region", "getGenesInRegionUsingGET"),
  op("GET", "/genes/species/{speciesTypeKey}", "getGenesBySpeciesUsingGET", "speciesTypeKey"),
  ...mapPositionGroup("/genes", "getGenesByPositionUsingGET"),
  op("GET", "/genes/{rgdId}", "getGeneByRgdIdUsingGET", "rgdId"),
  op("GET", "/genes/{symbol}/{speciesTypeKey}", "getGeneBySymbolUsingGET", "speciesTypeKey"),
  op("GET", "/lookup/geneTypes", "getGeneTypesUsingGET"),
  ...xdbOps,
  op("GET", "/lookup/maps/{speciesTypeKey}", "getMapsUsingGET", "speciesTypeKey"),
  op("GET", "/lookup/speciesTypeKeys", "getSpeciesTypesUsingGET"),
  op("GET", "/lookup/standardUnit/{accId}", "getMapsUsingGET_1"),
  op("GET", "/maps/chr/{chromosome}/{mapKey}", "getChromosomeByAssemblyUsingGET", "mapKey"),
  op("GET", "/maps/chr/{mapKey}", "getChromosomesByAssemblyUsingGET", "mapKey"),
  op("GET", "/maps/{speciesTypeKey}", "getMapsBySpeciesUsingGET", "speciesTypeKey"),
  op("GET", "/ontology/ont/{accId}", "getOntDagsUsingGET"),
  op("GET", "/ontology/term/{accId1}/{accId2}", "isDescendantOfUsingGET"),
  op("GET", "/ontology/term/{accId}", "getTermUsingGET"),
  op("GET", "/pathways/diagrams/search/{searchString}", "searchPathwaysUsingGET"),
  op("GET", "/pathways/diagramsForCategory/{category}", "getPathwaysWithDiagramsForCategoryUsingGET"),
  op("GET", "/phenotype/phenominer/chart/{speciesTypeKey}/{refRgdId}/{termString}", "getChartInfoUsingGET", ints("speciesTypeKey", "refRgdId")),
  op("GET", "/phenotype/phenominer/chart/{speciesTypeKey}/{termString}", "getChartInfoUsingGET_1", "speciesTypeKey"),
  ...mapPositionGroup("/qtls/mapped", "getMappedQTLByPositionUsingGET"),
  ...mapPositionGroup("/qtls", "getQtlListByPositionUsingGET"),
  op("GET", "/qtls/{rgdId}", "getQTLByRgdIdUsingGET", "rgdId"),
  ...mapPositionGroup("/sslps/mapped", "getMappedSSLPByPositionUsingGET"),
  op("GET", "/stats/count/activeObject/{speciesTypeKey}/{dateYYYYMMDD}", "getActiveObjectCountUsingGET", "speciesTypeKey"),
  op("GET", "/stats/count/geneType/{speciesTypeKey}/{dateYYYYMMDD}", "getGeneTypeCountUsingGET", "speciesTypeKey"),
  op("GET", "/stats/count/objectStatus/{speciesTypeKey}/{dateYYYYMMDD}", "getObjectStatusCountUsingGET", "speciesTypeKey"),
  op("GET", "/stats/count/objectWithRefSeq/{speciesTypeKey}/{dateYYYYMMDD}", "getObjectsWithRefSeqCountUsingGET", "speciesTypeKey"),
  op("GET", "/stats/count/objectWithReference/{speciesTypeKey}/{dateYYYYMMDD}", "getObjectsWithReferenceCountUsingGET", "speciesTypeKey"),
  op("GET", "/stats/count/objectWithXdb/{speciesTypeKey}/{objectKey}/{dateYYYYMMDD}", "getObjectsWithXDBsCountUsingGET", ints("speciesTypeKey", "objectKey")),
  op("GET", "/stats/count/proteinInteraction/{speciesTypeKey}/{dateYYYYMMDD}", "getProteinInteractionCountUsingGET", "speciesTypeKey"),
  op("GET", "/stats/count/qtlInheritanceType/{speciesTypeKey}/{dateYYYYMMDD}", "getQtlInheritanceTypeCountUsingGET", "speciesTypeKey"),
  op("GET", "/stats/count/retiredObject/{speciesTypeKey}/{dateYYYYMMDD}", "getRetiredObjectCountUsingGET", "speciesTypeKey"),
  op("GET", "/stats/count/strainType/{speciesTypeKey}/{dateYYYYMMDD}", "getStrainTypeCountUsingGET", "speciesTypeKey"),
  op("GET", "/stats/count/withdrawnObject/{speciesTypeKey}/{dateYYYYMMDD}", "getWithdrawnObjectCountUsingGET", "speciesTypeKey"),
  op("GET", "/stats/count/xdb/{speciesTypeKey}/{dateYYYYMMDD}", "getXdbsCountUsingGET", "speciesTypeKey"),
  op("GET", "/stats/diff/activeObject/{speciesTypeKey}/{dateFromYYYYMMDD}/{dateToYYYYMMDD}", "getActiveObjectDiffUsingGET", "speciesTypeKey"),
  op("GET", "/stats/diff/geneType/{speciesTypeKey}/{dateFromYYYYMMDD}/{dateToYYYYMMDD}", "getGeneTypeDiffUsingGET", "speciesTypeKey"),
  op("GET", "/stats/diff/objectStatus/{speciesTypeKey}/{dateFromYYYYMMDD}/{dateToYYYYMMDD}", "getObjectStatusDiffUsingGET", "speciesTypeKey"),
  op("GET", "/stats/diff/objectWithRefSeq/{speciesTypeKey}/{dateFromYYYYMMDD}/{dateToYYYYMMDD}", "getObjectsWithRefSeqDiffUsingGET", "speciesTypeKey"),
  op("GET", "/stats/diff/objectWithReference/{speciesTypeKey}/{dateFromYYYYMMDD}/{dateToYYYYMMDD}", "getObjectsWithReferenceDiffUsingGET", "speciesTypeKey"),
  op("GET", "/stats/diff/objectWithXdb/{speciesTypeKey}/{objectKey}/{dateFromYYYYMMDD}/{dateToYYYYMMDD}", "getObjectsWithXDBsDiffUsingGET", ints("speciesTypeKey", "objectKey")),
  op("GET", "/stats/diff/proteinInteraction/{speciesTypeKey}/{dateFromYYYYMMDD}/{dateToYYYYMMDD}", "getProteinInteractionDiffUsingGET", "speciesTypeKey"),
  op("GET", "/stats/diff/qtlInheritanceType/{speciesTypeKey}/{dateFromYYYYMMDD}/{dateToYYYYMMDD}", "getQtlInheritanceTypeDiffUsingGET", "speciesTypeKey"),
  op("GET", "/stats/diff/retiredObject/{speciesTypeKey}/{dateFromYYYYMMDD}/{dateToYYYYMMDD}", "getRetiredObjectDiffUsingGET", "speciesTypeKey"),
  op("GET", "/stats/diff/strainType/{speciesTypeKey}/{dateFromYYYYMMDD}/{dateToYYYYMMDD}", "getStrainTypeDiffUsingGET", "speciesTypeKey"),
  op("GET", "/stats/diff/withdrawnObject/{speciesTypeKey}/{dateFromYYYYMMDD}/{dateToYYYYMMDD}", "getWithdrawnObjectDiffUsingGET", "speciesTypeKey"),
  op("GET", "/stats/diff/xdb/{speciesTypeKey}/{dateFromYYYYMMDD}/{dateToYYYYMMDD}", "getXdbsDiffUsingGET", "speciesTypeKey"),
  op("GET", "/stats/term/{accId}/{filterAccId}", "getTermStatsUsingGET"),
  op("GET", "/strains/all", "getAllStrainsUsingGET"),
  ...mapPositionGroup("/strains", "getStrainsByPositionUsingGET"),
  op("GET", "/strains/{rgdId}", "getStrainByRgdIdUsingGET", "rgdId"),
];

/** Compact endpoint manifest: `(method, path, operationId)` for every operation. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ALL_OPERATIONS.map((entry) => ({
  method: entry.method,
  path: entry.path,
  operationId: entry.operationId,
}));

const OPERATION_INDEX = new Map<string, OperationSpec>(
  ALL_OPERATIONS.map((entry) => [`${entry.method} ${entry.path}`, entry])
);

/** Looks up the runtime description of an operation. */
export function getOperation(method: string, path: string): OperationSpec | undefined {
  return OPERATION_INDEX.get(`${method.toUpperCase()} ${path}`);
}

function coerce(spec: OperationSpec, name: string, value: unknown): string {
  const asInt = spec.ints?.split(",").includes(name) ?? false;
  if (asInt) {
    const num = typeof value === "number" ? value : Number(value);
    if (!Number.isInteger(num)) throw new Error(`Parameter ${name} must be an integer`);
    return String(num);
  }
  if (typeof value === "boolean") return value ? "true" : "false";
  if (value === undefined || value === null) throw new Error(`Missing parameter: ${name}`);
  return String(value);
}

/** RGD REST client: one typed method per OpenAPI operation plus generic dispatch. */
export class RgdClient {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 30_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;
    const headers: { [key: string]: string } = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[key] = assertSafeHeader(key, value);
    }
    this.defaultHeaders = headers;
  }

  private async send(spec: OperationSpec, options?: RequestOptions): Promise<unknown> {
    const pathParams: { [key: string]: string } = {};
    for (const name of pathParamNames(spec.path)) {
      pathParams[name] = coerce(spec, name, options?.params?.[name]);
    }
    const url = buildUrl(this.baseUrl, spec.path, pathParams, options?.query);
    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.defaultHeaders);
      for (const [key, value] of Object.entries(options?.headers ?? {})) {
        headers.set(key, assertSafeHeader(key, value));
      }
      let body: string | undefined;
      if (options?.body !== undefined) {
        headers.set("Content-Type", "application/json");
        body = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      if (options?.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
      try {
        const response = await this.fetchImpl(url.toString(), { method: spec.method, headers, body, signal: controller.signal });
        const text = await response.text();
        if (response.ok) return parseBody(text);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay =
            Number.isFinite(retryAfter) && retryAfter > 0
              ? Math.min(retryAfter * 1000, 2_000)
              : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(`RGD request failed with status ${response.status}`, response.status, parseBody(text));
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt >= this.maxRetries) throw error;
        await sleep(this.baseDelayMs * 2 ** attempt);
        attempt += 1;
      } finally {
        clearTimeout(timer);
      }
    }
  }

  /** Dispatches an arbitrary operation described by its `(method, path)` pair. */
  async request<T = unknown>(method: HttpMethod, pathTemplate: string, options?: RequestOptions): Promise<T> {
    const spec = getOperation(method, pathTemplate);
    if (!spec) throw new Error(`Unknown operation: ${method} ${pathTemplate}`);
    return (await this.send(spec, options)) as T;
  }

  /** Invokes an operation by its OpenAPI `operationId`. */
  async callOperation<T = unknown>(operationId: string, options?: RequestOptions): Promise<T> {
    const spec = ALL_OPERATIONS.find((entry) => entry.operationId === operationId);
    if (!spec) throw new Error(`Unknown operationId: ${operationId}`);
    return (await this.send(spec, options)) as T;
  }

  /** Every AGR export for a species taxon ID. */
  agr(taxonId: string, kind?: "affectedGenomicModels" | "alleles" | "expression" | "phenotypes" | "variants" | "genes"): Promise<Json> {
    const suffix = kind === undefined || kind === "genes" ? "" : `/${kind}`;
    return this.request("GET", `/agr${suffix}/{taxonId}`, { params: { taxonId } });
  }

  getAnnotationsUsingPOST(body?: unknown): Promise<Json[]> {
    return this.request("POST", "/annotations/", { body });
  }

  getTermAccIdsUsingGET(rgdId: number): Promise<Json[]> {
    return this.request("GET", "/annotations/accId/{rgdId}", { params: { rgdId } });
  }

  getAnnotationCountByAccIdUsingGET(accId: string, includeChildren: boolean): Promise<number> {
    return this.request("GET", "/annotations/count/{accId}/{includeChildren}", { params: { accId, includeChildren } });
  }

  getAnnotationCountByAccIdAndSpeciesUsingGET(accId: string, speciesTypeKey: number, includeChildren: boolean): Promise<number> {
    return this.request("GET", "/annotations/count/{accId}/{speciesTypeKey}/{includeChildren}", {
      params: { accId, speciesTypeKey, includeChildren },
    });
  }

  getAnnotationCountByAccIdAndObjectTypeUsingGET(accId: string, speciesTypeKey: number, includeChildren: boolean, objectType: number): Promise<number> {
    return this.request("GET", "/annotations/count/{accId}/{speciesTypeKey}/{includeChildren}/{objectType}", {
      params: { accId, speciesTypeKey, includeChildren, objectType },
    });
  }

  getAnnotsByRefrerenceUsingGET(refRgdId: number): Promise<Json[]> {
    return this.request("GET", "/annotations/reference/{refRgdId}", { params: { refRgdId } });
  }

  getAnnotationsByRgdIdUsingGET(rgdId: number, ontologyPrefix?: string): Promise<Json[]> {
    if (ontologyPrefix === undefined) {
      return this.request("GET", "/annotations/rgdId/{rgdId}", { params: { rgdId } });
    }
    return this.request("GET", "/annotations/rgdId/{rgdId}/{ontologyPrefix}", { params: { rgdId, ontologyPrefix } });
  }

  getAnnotationsByAccIdAndRgdIdUsingGET(accId: string, rgdId: number): Promise<Json[]> {
    return this.request("GET", "/annotations/{accId}/{rgdId}", { params: { accId, rgdId } });
  }

  getAnnotationsUsingGET(accId: string, speciesTypeKey: number, includeChildren: boolean): Promise<Json[]> {
    return this.request("GET", "/annotations/{accId}/{speciesTypeKey}/{includeChildren}", {
      params: { accId, speciesTypeKey, includeChildren },
    });
  }

  getEnrichmentDataUsingPOST(body?: unknown, variant?: "annotatedGenes" | "data"): Promise<Json> {
    return this.request("POST", variant === "annotatedGenes" ? "/enrichment/annotatedGenes" : "/enrichment/data", { body });
  }

  getGenesByAffyIdUsingGET(affyId: string, speciesTypeKey: number): Promise<Json[]> {
    return this.request("GET", "/genes/affyId/{affyId}/{speciesTypeKey}", { params: { affyId, speciesTypeKey } });
  }

  getGenesByAliasSymbolUsingGET(aliasSymbol: string, speciesTypeKey: number): Promise<Json[]> {
    return this.request("GET", "/genes/alias/{aliasSymbol}/{speciesTypeKey}", { params: { aliasSymbol, speciesTypeKey } });
  }

  getGeneAllelesUsingGET(rgdId: number): Promise<Json[]> {
    return this.request("GET", "/genes/allele/{rgdId}", { params: { rgdId } });
  }

  getAnnotatedGenesUsingPOST(body?: unknown): Promise<Json[]> {
    return this.request("POST", "/genes/annotation", { body });
  }

  getAllAnnotatedGenesUsingGET(accId: string, speciesTypeKey?: number): Promise<Json[]> {
    if (speciesTypeKey === undefined) {
      return this.request("GET", "/genes/annotation/{accId}", { params: { accId } });
    }
    return this.request("GET", "/genes/annotation/{accId}/{speciesTypeKey}", { params: { accId, speciesTypeKey } });
  }

  getGenesByKeywordUsingGET(keyword: string, speciesTypeKey: number): Promise<Json[]> {
    return this.request("GET", "/genes/keyword/{keyword}/{speciesTypeKey}", { params: { keyword, speciesTypeKey } });
  }

  getGeneByMapKeyUsingGET(mapKey: number): Promise<Json[]> {
    return this.request("GET", "/genes/map/{mapKey}", { params: { mapKey } });
  }

  getMappedGenesByPositionUsingGET(chr: string, start: number, stop: number, mapKey: number): Promise<Json[]> {
    return this.request("GET", "/genes/mapped/{chr}/{start}/{stop}/{mapKey}", { params: { chr, start, stop, mapKey } });
  }

  getOrthologsByListUsingPOST(body?: unknown): Promise<Json> {
    return this.request("POST", "/genes/orthologs", { body });
  }

  getGeneOrthologsUsingGET(rgdId: number): Promise<Json[]> {
    return this.request("GET", "/genes/orthologs/{rgdId}", { params: { rgdId } });
  }

  getGenesInRegionUsingGET(chr: string, start: number, stop: number, mapKey: number): Promise<Json[]> {
    return this.request("GET", "/genes/region/{chr}/{start}/{stop}/{mapKey}", { params: { chr, start, stop, mapKey } });
  }

  getGenesBySpeciesUsingGET(speciesTypeKey: number): Promise<Json[]> {
    return this.request("GET", "/genes/species/{speciesTypeKey}", { params: { speciesTypeKey } });
  }

  getGenesByPositionUsingGET(chr: string, start: number, stop: number, mapKey: number): Promise<Json[]> {
    return this.request("GET", "/genes/{chr}/{start}/{stop}/{mapKey}", { params: { chr, start, stop, mapKey } });
  }

  getGeneByRgdIdUsingGET(rgdId: number): Promise<Json> {
    return this.request("GET", "/genes/{rgdId}", { params: { rgdId } });
  }

  getGeneBySymbolUsingGET(symbol: string, speciesTypeKey: number): Promise<Json> {
    return this.request("GET", "/genes/{symbol}/{speciesTypeKey}", { params: { symbol, speciesTypeKey } });
  }

  getGeneTypesUsingGET(): Promise<string[]> {
    return this.request("GET", "/lookup/geneTypes");
  }

  getXdbMappingUsingPOST(source: string, body?: unknown): Promise<{ [key: string]: string }> {
    return this.request("POST", `/lookup/id/map/${source}`, { body });
  }

  getXdbMappingUsingGET(source: string, rgdId: number): Promise<{ [key: string]: string }> {
    return this.request("GET", `/lookup/id/map/${source}/{rgdId}`, { params: { rgdId } });
  }

  getMapsUsingGET(speciesTypeKey: number): Promise<Json[]> {
    return this.request("GET", "/lookup/maps/{speciesTypeKey}", { params: { speciesTypeKey } });
  }

  getSpeciesTypesUsingGET(): Promise<Json> {
    return this.request("GET", "/lookup/speciesTypeKeys");
  }

  getMapsUsingGET_1(accId: string): Promise<string> {
    return this.request("GET", "/lookup/standardUnit/{accId}", { params: { accId } });
  }

  getChromosomeByAssemblyUsingGET(chromosome: string, mapKey: number): Promise<Json> {
    return this.request("GET", "/maps/chr/{chromosome}/{mapKey}", { params: { chromosome, mapKey } });
  }

  getChromosomesByAssemblyUsingGET(mapKey: number): Promise<string[]> {
    return this.request("GET", "/maps/chr/{mapKey}", { params: { mapKey } });
  }

  getMapsBySpeciesUsingGET(speciesTypeKey: number): Promise<Json[]> {
    return this.request("GET", "/maps/{speciesTypeKey}", { params: { speciesTypeKey } });
  }

  getOntDagsUsingGET(accId: string): Promise<{ [key: string]: string[] }> {
    return this.request("GET", "/ontology/ont/{accId}", { params: { accId } });
  }

  isDescendantOfUsingGET(accId1: string, accId2: string): Promise<boolean> {
    return this.request("GET", "/ontology/term/{accId1}/{accId2}", { params: { accId1, accId2 } });
  }

  getTermUsingGET(accId: string): Promise<Json> {
    return this.request("GET", "/ontology/term/{accId}", { params: { accId } });
  }

  searchPathwaysUsingGET(searchString: string): Promise<Json[]> {
    return this.request("GET", "/pathways/diagrams/search/{searchString}", { params: { searchString } });
  }

  getPathwaysWithDiagramsForCategoryUsingGET(category: string): Promise<Json[]> {
    return this.request("GET", "/pathways/diagramsForCategory/{category}", { params: { category } });
  }

  getChartInfoUsingGET(speciesTypeKey: number, termString: string, refRgdId?: number): Promise<Json> {
    if (refRgdId === undefined) {
      return this.request("GET", "/phenotype/phenominer/chart/{speciesTypeKey}/{termString}", {
        params: { speciesTypeKey, termString },
      });
    }
    return this.request("GET", "/phenotype/phenominer/chart/{speciesTypeKey}/{refRgdId}/{termString}", {
      params: { speciesTypeKey, refRgdId, termString },
    });
  }

  getMappedQTLByPositionUsingGET(chr: string, start: number, stop: number, mapKey: number): Promise<Json[]> {
    return this.request("GET", "/qtls/mapped/{chr}/{start}/{stop}/{mapKey}", { params: { chr, start, stop, mapKey } });
  }

  getQtlListByPositionUsingGET(chr: string, start: number, stop: number, mapKey: number): Promise<Json[]> {
    return this.request("GET", "/qtls/{chr}/{start}/{stop}/{mapKey}", { params: { chr, start, stop, mapKey } });
  }

  getQTLByRgdIdUsingGET(rgdId: number): Promise<Json> {
    return this.request("GET", "/qtls/{rgdId}", { params: { rgdId } });
  }

  getMappedSSLPByPositionUsingGET(chr: string, start: number, stop: number, mapKey: number): Promise<Json[]> {
    return this.request("GET", "/sslps/mapped/{chr}/{start}/{stop}/{mapKey}", { params: { chr, start, stop, mapKey } });
  }

  getTermStatsUsingGET(accId: string, filterAccId: string): Promise<{ [key: string]: number }> {
    return this.request("GET", "/stats/term/{accId}/{filterAccId}", { params: { accId, filterAccId } });
  }

  getAllStrainsUsingGET(): Promise<Json[]> {
    return this.request("GET", "/strains/all");
  }

  getStrainsByPositionUsingGET(chr: string, start: number, stop: number, mapKey: number): Promise<Json[]> {
    return this.request("GET", "/strains/{chr}/{start}/{stop}/{mapKey}", { params: { chr, start, stop, mapKey } });
  }

  getStrainByRgdIdUsingGET(rgdId: number): Promise<Json> {
    return this.request("GET", "/strains/{rgdId}", { params: { rgdId } });
  }
}

/** Creates an {@link RgdClient}. */
export function createClient(config: ClientConfig = {}): RgdClient {
  return new RgdClient(config);
}
