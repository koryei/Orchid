/**
 * Zero-dependency TypeScript SDK for the OPTIMADE API (v1.1.0~develop).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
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

/** Common OPTIMADE query parameters shared by every entry/collection endpoint. */
export interface QueryParams {
  filter?: string;
  response_format?: string;
  email_address?: string;
  response_fields?: string;
  sort?: string;
  page_limit?: number;
  page_offset?: number;
  page_number?: number;
  page_cursor?: number;
  page_above?: number;
  page_below?: number;
  include?: string;
  api_hint?: string;
}

export interface LinkObject {
  href: string;
  meta?: MetaObject;
}

export type LinkValue = string | LinkObject;

export interface MetaObject {
  query?: { representation?: string };
  api_version?: string;
  more_data_available?: boolean;
  data_returned?: number;
  data_available?: number;
  last_id?: string;
  response_message?: string;
  time_stamp?: string;
  warnings?: unknown[];
  implementation?: Record<string, unknown>;
  provider?: Record<string, unknown>;
}

export interface LinksObject {
  self?: LinkValue;
  next?: LinkValue;
  prev?: LinkValue;
  first?: LinkValue;
  last?: LinkValue;
  related?: LinkValue;
}

export interface JsonApiObject {
  version?: string;
  meta?: MetaObject;
}

export interface JsonApiError {
  id?: string;
  status?: string;
  code?: string;
  title?: string;
  detail: string;
  source?: { pointer?: string; parameter?: string };
}

export interface OptimadeResponse<T> {
  data: T;
  meta: MetaObject;
  links?: LinksObject;
  included?: unknown[];
  jsonapi?: JsonApiObject;
  errors?: JsonApiError[];
}

export interface AvailableApiVersion {
  url: string;
  version: string;
}

export interface InfoAttributes {
  api_version?: string;
  available_api_versions?: AvailableApiVersion[];
  available_endpoints?: string[];
  entry_types_by_format?: Record<string, string[]>;
  formats?: string[];
  is_index?: boolean;
}

export interface InfoResource {
  id: string;
  type: string;
  attributes: InfoAttributes;
}

export interface EntryInfoProperty {
  description: string;
  type?: string;
  unit?: string;
  sortable?: boolean;
}

export interface EntryInfoResource {
  description: string;
  formats: string[];
  properties: Record<string, EntryInfoProperty>;
  output_fields_by_format: Record<string, string[]>;
}

export interface LinksResourceAttributes {
  name: string;
  description: string;
  base_url: LinkValue;
  homepage: LinkValue;
  link_type: string;
  aggregate?: string;
  no_aggregate_reason?: string;
}

export interface LinksResource {
  id: string;
  type: string;
  attributes: LinksResourceAttributes;
}

export interface Person {
  name: string;
  firstname?: string;
  lastname?: string;
}

export interface ReferenceAttributes {
  last_modified?: string | null;
  immutable_id?: string | null;
  authors?: Person[];
  editors?: Person[];
  doi?: string;
  url?: string;
  title?: string;
  journal?: string;
  volume?: string;
  pages?: string;
  year?: string;
  bib_type?: string;
  address?: string;
  annote?: string;
  booktitle?: string;
  chapter?: string;
  crossref?: string;
  edition?: string;
  howpublished?: string;
  institution?: string;
  key?: string;
  month?: string;
  note?: string;
  number?: string;
  organization?: string;
  publisher?: string;
  school?: string;
  series?: string;
}

export interface ReferenceResource {
  id: string;
  type: string;
  attributes: ReferenceAttributes;
}

export interface Species {
  name: string;
  chemical_symbols: string[];
  concentration: number[];
  mass?: number[];
  original_name?: string;
  attached?: string[];
  nattached?: number[];
}

export interface Assembly {
  sites_in_groups: number[][];
  group_probabilities: number[];
}

export interface StructureAttributes {
  last_modified?: string | null;
  immutable_id?: string | null;
  elements?: string[] | null;
  nelements?: number | null;
  elements_ratios?: number[] | null;
  chemical_formula_descriptive?: string | null;
  chemical_formula_reduced?: string | null;
  chemical_formula_anonymous?: string | null;
  chemical_formula_hill?: string | null;
  dimension_types?: number[] | null;
  nperiodic_dimensions?: number | null;
  lattice_vectors?: number[][] | null;
  cartesian_site_positions?: number[][] | null;
  nsites?: number | null;
  species?: Species[] | null;
  species_at_sites?: string[] | null;
  assemblies?: Assembly[] | null;
  structure_features: string[];
}

export interface StructureResource {
  id: string;
  type: string;
  attributes: StructureAttributes;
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
  { method: "GET", path: "/info", operationId: "get_info_info_get" },
  { method: "GET", path: "/info/{entry}", operationId: "get_entry_info_info__entry__get" },
  { method: "GET", path: "/links", operationId: "get_links_links_get" },
  { method: "GET", path: "/references", operationId: "get_references_references_get" },
  {
    method: "GET",
    path: "/references/{entry_id}",
    operationId: "get_single_reference_references__entry_id__get",
  },
  { method: "GET", path: "/structures", operationId: "get_structures_structures_get" },
  {
    method: "GET",
    path: "/structures/{entry_id}",
    operationId: "get_single_structure_structures__entry_id__get",
  },
  { method: "GET", path: "/versions", operationId: "get_versions_versions_get" },
];

export const DEFAULT_BASE_URL = "http://optimade.local";

function fillPath(template: string, params: Record<string, string>): string {
  const out = template.replace(/\{([a-z_]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
  if (out.includes("{")) {
    throw new Error(`Unresolved path parameter in ${template}`);
  }
  return out;
}

function assertNonNegative(query: QueryParams): void {
  const numericKeys = [
    "page_limit",
    "page_offset",
    "page_number",
    "page_cursor",
    "page_above",
    "page_below",
  ] as const;
  for (const key of numericKeys) {
    const value = query[key];
    if (value !== undefined && (!Number.isFinite(value) || value < 0)) {
      throw new Error(`${key} must be a non-negative number`);
    }
  }
}

function buildUrl(baseUrl: string, path: string, query: QueryParams): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const prefix = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${prefix}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === "") continue;
    url.searchParams.set(key, String(value));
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

export class OptimadeClient {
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

  private async send(path: string, query: QueryParams): Promise<string> {
    assertNonNegative(query);
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      headers.set("accept", "application/json");
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method: "GET",
          headers,
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) {
          return text;
        }
        let body: unknown = text;
        try {
          body = JSON.parse(text);
        } catch {
          body = text;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait =
            retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, body);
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

  private async json<T>(path: string, query: QueryParams): Promise<T> {
    const text = await this.send(path, query);
    if (text.trim() === "") {
      throw new ApiError("Empty response body", 200, text);
    }
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new ApiError("Malformed JSON response", 200, text);
    }
  }

  /** GET /info — service metadata and available endpoints. */
  async getInfo(): Promise<OptimadeResponse<InfoResource>> {
    return this.json<OptimadeResponse<InfoResource>>("/info", {});
  }

  /** GET /info/{entry} — queryable property information for one entry type. */
  async getEntryInfo(
    entry: string,
    query: QueryParams = {}
  ): Promise<OptimadeResponse<EntryInfoResource>> {
    return this.json<OptimadeResponse<EntryInfoResource>>(fillPath("/info/{entry}", { entry }), query);
  }

  /** GET /links — index meta-database links to child databases. */
  async getLinks(
    query: QueryParams = {}
  ): Promise<OptimadeResponse<LinksResource[] | Record<string, unknown>[]>> {
    return this.json<OptimadeResponse<LinksResource[] | Record<string, unknown>[]>>(
      "/links",
      query
    );
  }

  /** GET /references — list reference entries. */
  async getReferences(
    query: QueryParams = {}
  ): Promise<OptimadeResponse<ReferenceResource[] | Record<string, unknown>[]>> {
    return this.json<OptimadeResponse<ReferenceResource[] | Record<string, unknown>[]>>(
      "/references",
      query
    );
  }

  /** GET /references/{entry_id} — a single reference entry. */
  async getReference(
    entryId: string,
    query: QueryParams = {}
  ): Promise<OptimadeResponse<ReferenceResource | Record<string, unknown>>> {
    return this.json<OptimadeResponse<ReferenceResource | Record<string, unknown>>>(
      fillPath("/references/{entry_id}", { entry_id: entryId }),
      query
    );
  }

  /** GET /structures — list structure entries. */
  async getStructures(
    query: QueryParams = {}
  ): Promise<OptimadeResponse<StructureResource[] | Record<string, unknown>[]>> {
    return this.json<OptimadeResponse<StructureResource[] | Record<string, unknown>[]>>(
      "/structures",
      query
    );
  }

  /** GET /structures/{entry_id} — a single structure entry. */
  async getStructure(
    entryId: string,
    query: QueryParams = {}
  ): Promise<OptimadeResponse<StructureResource | Record<string, unknown>>> {
    return this.json<OptimadeResponse<StructureResource | Record<string, unknown>>>(
      fillPath("/structures/{entry_id}", { entry_id: entryId }),
      query
    );
  }

  /** GET /versions — the served API versions as CSV text. */
  async getVersions(): Promise<string> {
    return this.send("/versions", {});
  }
}

export function createClient(options: ClientOptions = {}): OptimadeClient {
  return new OptimadeClient(options);
}
