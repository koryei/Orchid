/**
 * Zero-dependency TypeScript SDK for the Groundwater Wells, Aquifers and
 * Registry API (Government of British Columbia).
 *
 * Only Web Standards are used (`fetch`, `URL`, `Headers`, `AbortController`),
 * so the same code runs in browsers, Bun, Deno and Node 18+ without polyfills.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export type QueryValue = string | number | boolean | undefined | null;

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

export interface PathParams {
  readonly [key: string]: string | number | undefined;
}

export interface RequestOptions {
  readonly query?: object;
  readonly body?: unknown;
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly token?: string;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [key: string]: string };
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
}

/** DRF style paginated envelope returned by the list endpoints. */
export interface Paginated<T> {
  readonly count: number;
  readonly next?: string | null;
  readonly previous?: string | null;
  readonly results: T[];
}

export interface FileEntry {
  readonly name?: string;
  readonly url?: string;
}

export interface FileList {
  readonly public?: FileEntry[];
  readonly private?: FileEntry[];
}

export interface AquiferCode {
  readonly code: string;
  readonly description: string;
}

export interface AquiferBasic {
  readonly aquifer_id?: number;
  readonly description?: string;
}

export interface AquiferSummary {
  readonly aquifer_id?: number;
  readonly aquifer_name?: string;
  readonly area?: string;
  readonly demand?: string;
  readonly demand_description?: string;
  readonly known_water_use?: string;
  readonly known_water_use_description?: string;
  readonly litho_stratographic_unit?: string;
  readonly location_description?: string;
  readonly mapping_year?: number;
  readonly material?: string;
  readonly material_description?: string;
  readonly notes?: string;
  readonly productivity?: string;
  readonly productivity_description?: string;
  readonly quality_concern?: string;
  readonly quality_concern_description?: string;
  readonly subtype?: string;
  readonly subtype_description?: string;
  readonly vulnerability?: string;
  readonly vulnerability_description?: string;
}

export interface Organization {
  readonly city?: string;
  readonly email?: string;
  readonly fax_tel?: string;
  readonly main_tel?: string;
  readonly name: string;
  readonly org_guid?: string;
  readonly org_verbose_name?: string;
  readonly postal_code?: string;
  readonly province_state: string;
  readonly street_address?: string;
  readonly website_url?: string;
}

export interface CityList {
  readonly organization: Organization;
}

export interface PersonSummary {
  readonly contact_cell?: string;
  readonly contact_email?: string;
  readonly contact_tel?: string;
  readonly first_name: string;
  readonly person_guid?: string;
  readonly surname: string;
  readonly registrations?: Json[];
}

export interface PersonName {
  readonly name?: string;
  readonly person_guid?: string;
  readonly registrations?: Json[];
}

export interface Survey {
  readonly survey_guid?: string;
  readonly survey_introduction_text?: string;
  readonly survey_link?: string;
  readonly survey_page?: "w" | "r" | "s" | "a";
}

export interface WellTagSearch {
  readonly owner_full_name: string;
  readonly well_tag_number?: number;
}

export interface WellSummary {
  readonly owner_full_name: string;
  readonly well_tag_number?: number;
  readonly well_guid?: string;
  readonly well_class?: string;
  readonly well_status?: string;
  readonly city?: string;
  readonly aquifer?: number;
  readonly finished_well_depth?: string;
  readonly well_yield?: string;
  readonly drilling_method?: string;
  readonly construction_end_date?: string;
  readonly latitude?: string;
  readonly longitude?: string;
}

export interface WellDetail extends WellSummary {
  readonly well?: number;
  readonly person_responsible?: Json;
  readonly company_of_person_responsible?: Json;
  readonly casing_set?: Json[];
  readonly screen_set?: Json[];
  readonly linerperforation_set?: Json[];
  readonly decommission_description_set?: Json[];
  readonly lithologydescription_set?: Json[];
}

export type PageQuery = { readonly limit?: number; readonly offset?: number };
export type SearchQuery = { readonly search?: string };
export type OrderingQuery = { readonly ordering?: string };
export type AquiferQuery = PageQuery & SearchQuery & OrderingQuery & { readonly aquifer_id?: number };
export type DrillerQuery = PageQuery & SearchQuery & OrderingQuery;
export type WellTagQuery = SearchQuery & OrderingQuery;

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

const DEFAULT_BASE_URL = "https://apps.nrs.gov.bc.ca/gwells/api/v1/";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;
const JSON_CONTENT_TYPE = "application/json";

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe characters in header ${name}`);
  }
  return value;
}

function encodePathSegment(value: string): string {
  if (value.length === 0 || value.includes("..") || value.includes("/") || value.includes("\\") || UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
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

function appendQuery(url: URL, query?: object): void {
  if (!query) return;
  for (const [key, value] of Object.entries(query)) {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      url.searchParams.set(key, String(value));
    }
  }
}

export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: PathParams,
  query?: object
): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (match: string, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    void match;
    return encodePathSegment(String(value));
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  appendQuery(url, query);
  return url;
}

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/aquifer-codes/demand/", operationId: "aquifer-codes_demand_list" },
  { method: "GET", path: "/aquifer-codes/materials/", operationId: "aquifer-codes_materials_list" },
  { method: "GET", path: "/aquifer-codes/productivity/", operationId: "aquifer-codes_productivity_list" },
  { method: "GET", path: "/aquifer-codes/quality-concerns/", operationId: "aquifer-codes_quality-concerns_list" },
  { method: "GET", path: "/aquifer-codes/subtypes/", operationId: "aquifer-codes_subtypes_list" },
  { method: "GET", path: "/aquifer-codes/vulnerability/", operationId: "aquifer-codes_vulnerability_list" },
  { method: "GET", path: "/aquifer-codes/water-use/", operationId: "aquifer-codes_water-use_list" },
  { method: "GET", path: "/aquifers/", operationId: "aquifers_list" },
  { method: "GET", path: "/aquifers/names/", operationId: "aquifers_names_list" },
  { method: "GET", path: "/aquifers/{aquifer_id}/", operationId: "aquifers_read" },
  { method: "GET", path: "/aquifers/{aquifer_id}/files", operationId: "aquifers_files_list" },
  { method: "GET", path: "/cities/drillers/", operationId: "cities_drillers_list" },
  { method: "GET", path: "/cities/installers/", operationId: "cities_installers_list" },
  { method: "GET", path: "/config", operationId: "config_list" },
  { method: "GET", path: "/drillers/", operationId: "drillers_list" },
  { method: "GET", path: "/drillers/names/", operationId: "drillers_names_list" },
  { method: "GET", path: "/drillers/{person_guid}/files/", operationId: "drillers_files_list" },
  { method: "GET", path: "/keycloak", operationId: "keycloak_list" },
  { method: "GET", path: "/submissions/options/", operationId: "submissions_options_list" },
  { method: "GET", path: "/surveys/", operationId: "surveys_list" },
  { method: "GET", path: "/wells/", operationId: "wells_list" },
  { method: "GET", path: "/wells/tags/", operationId: "wells_tags_list" },
  { method: "GET", path: "/wells/{tag}/files", operationId: "wells_files_list" },
  { method: "GET", path: "/wells/{well_tag_number}", operationId: "wells_read" },
];

export class GwellsClient {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;

    const headers: { [key: string]: string } = { Accept: JSON_CONTENT_TYPE };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[key] = assertSafeHeader(key, value);
    }
    if (config.token) headers.Authorization = `Bearer ${assertSafeHeader("Authorization", config.token)}`;
    this.defaultHeaders = headers;
  }

  private async send<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: PathParams,
    options?: RequestOptions
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, options?.query);
    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.defaultHeaders);
      for (const [key, value] of Object.entries(options?.headers ?? {})) {
        headers.set(key, assertSafeHeader(key, value));
      }
      let body: string | undefined;
      if (options?.body !== undefined) {
        headers.set("Content-Type", JSON_CONTENT_TYPE);
        body = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      if (options?.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
      try {
        const response = await this.fetchImpl(url.toString(), { method, headers, body, signal: controller.signal });
        const text = await response.text();
        if (response.ok) return parseBody(text) as T;
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(`Groundwater API request failed with status ${response.status}`, response.status, parseBody(text));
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

  listAquiferDemandCodes(params?: PageQuery): Promise<Paginated<AquiferCode>> {
    return this.send("GET", "/aquifer-codes/demand/", undefined, { query: params });
  }

  listAquiferMaterialCodes(params?: PageQuery): Promise<Paginated<AquiferCode>> {
    return this.send("GET", "/aquifer-codes/materials/", undefined, { query: params });
  }

  listAquiferProductivityCodes(params?: PageQuery): Promise<Paginated<AquiferCode>> {
    return this.send("GET", "/aquifer-codes/productivity/", undefined, { query: params });
  }

  listAquiferQualityConcernCodes(params?: PageQuery): Promise<Paginated<AquiferCode>> {
    return this.send("GET", "/aquifer-codes/quality-concerns/", undefined, { query: params });
  }

  listAquiferSubtypeCodes(params?: PageQuery): Promise<Paginated<AquiferCode>> {
    return this.send("GET", "/aquifer-codes/subtypes/", undefined, { query: params });
  }

  listAquiferVulnerabilityCodes(params?: PageQuery): Promise<Paginated<AquiferCode>> {
    return this.send("GET", "/aquifer-codes/vulnerability/", undefined, { query: params });
  }

  listAquiferWaterUseCodes(params?: PageQuery): Promise<Paginated<AquiferCode>> {
    return this.send("GET", "/aquifer-codes/water-use/", undefined, { query: params });
  }

  listAquifers(params?: AquiferQuery): Promise<Paginated<AquiferSummary>> {
    return this.send("GET", "/aquifers/", undefined, { query: params });
  }

  listAquiferNames(params?: SearchQuery): Promise<AquiferBasic[]> {
    return this.send("GET", "/aquifers/names/", undefined, { query: params });
  }

  getAquifer(aquiferId: number): Promise<AquiferSummary> {
    return this.send("GET", "/aquifers/{aquifer_id}/", { aquifer_id: aquiferId });
  }

  listAquiferFiles(aquiferId: string): Promise<FileList> {
    return this.send("GET", "/aquifers/{aquifer_id}/files", { aquifer_id: aquiferId });
  }

  listDrillerCities(): Promise<CityList[]> {
    return this.send("GET", "/cities/drillers/");
  }

  listInstallerCities(): Promise<CityList[]> {
    return this.send("GET", "/cities/installers/");
  }

  getConfig(): Promise<unknown> {
    return this.send("GET", "/config");
  }

  listDrillers(params?: DrillerQuery): Promise<PersonSummary[]> {
    return this.send("GET", "/drillers/", undefined, { query: params });
  }

  listDrillerNames(params?: SearchQuery): Promise<PersonName[]> {
    return this.send("GET", "/drillers/names/", undefined, { query: params });
  }

  listDrillerFiles(personGuid: string): Promise<FileList> {
    return this.send("GET", "/drillers/{person_guid}/files/", { person_guid: personGuid });
  }

  getKeycloakConfig(): Promise<unknown> {
    return this.send("GET", "/keycloak");
  }

  listSubmissionOptions(): Promise<unknown> {
    return this.send("GET", "/submissions/options/");
  }

  listSurveys(): Promise<Survey[]> {
    return this.send("GET", "/surveys/");
  }

  listWells(params?: PageQuery): Promise<Paginated<WellSummary>> {
    return this.send("GET", "/wells/", undefined, { query: params });
  }

  searchWellTags(params?: WellTagQuery): Promise<WellTagSearch[]> {
    return this.send("GET", "/wells/tags/", undefined, { query: params });
  }

  listWellFiles(tag: string): Promise<FileList> {
    return this.send("GET", "/wells/{tag}/files", { tag });
  }

  getWell(wellTagNumber: number): Promise<WellDetail> {
    return this.send("GET", "/wells/{well_tag_number}", { well_tag_number: wellTagNumber });
  }
}

export function createClient(config: ClientConfig = {}): GwellsClient {
  return new GwellsClient(config);
}
