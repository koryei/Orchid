/**
 * Zero-dependency TypeScript SDK for the Patchman-engine API
 * (`apisguru-apis-redhat.local-patchman-engine-v1.15.3-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ROOT = "/api/patch/v1";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${ROOT}/advisories`, operationId: "listAdvisories" },
  { method: "GET", path: `${ROOT}/advisories/{advisory_id}`, operationId: "detailAdvisory" },
  { method: "GET", path: `${ROOT}/advisories/{advisory_id}/systems`, operationId: "listAdvisorySystems" },
  { method: "GET", path: `${ROOT}/export/advisories`, operationId: "exportAdvisories" },
  {
    method: "GET",
    path: `${ROOT}/export/advisories/{advisory_id}/systems`,
    operationId: "exportAdvisorySystems",
  },
  { method: "GET", path: `${ROOT}/export/packages`, operationId: "exportPackages" },
  { method: "GET", path: `${ROOT}/export/packages/{package_name}/systems`, operationId: "exportPackageSystems" },
  { method: "GET", path: `${ROOT}/export/systems`, operationId: "exportSystems" },
  {
    method: "GET",
    path: `${ROOT}/export/systems/{inventory_id}/advisories`,
    operationId: "exportSystemAdvisories",
  },
  { method: "GET", path: `${ROOT}/export/systems/{inventory_id}/packages`, operationId: "exportSystemPackages" },
  { method: "GET", path: `${ROOT}/packages/`, operationId: "listPackages" },
  { method: "GET", path: `${ROOT}/packages/{package_name}`, operationId: "LatestPackage" },
  { method: "GET", path: `${ROOT}/packages/{package_name}/systems`, operationId: "packageSystems" },
  { method: "GET", path: `${ROOT}/packages/{package_name}/versions`, operationId: "packageVersions" },
  { method: "GET", path: `${ROOT}/systems`, operationId: "listSystems" },
  { method: "DELETE", path: `${ROOT}/systems/{inventory_id}`, operationId: "deletesystem" },
  { method: "GET", path: `${ROOT}/systems/{inventory_id}`, operationId: "detailSystem" },
  { method: "GET", path: `${ROOT}/systems/{inventory_id}/advisories`, operationId: "listSystemAdvisories" },
  { method: "GET", path: `${ROOT}/systems/{inventory_id}/packages`, operationId: "systemPackages" },
  { method: "POST", path: `${ROOT}/views/advisories/systems`, operationId: "viewAdvisoriesSystems" },
  { method: "POST", path: `${ROOT}/views/systems/advisories`, operationId: "viewSystemsAdvisories" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined | readonly string[];

/** Query-string map passed to {@link OrchidClient.buildUrl}. */
export type QueryMap = Readonly<Record<string, QueryValue>>;

/** Pagination links returned alongside a list payload. */
export interface Links {
  first?: string;
  last?: string;
  next?: string;
  previous?: string;
}

/** One active filter reported in list metadata. */
export interface FilterData {
  op?: string;
  values?: string[];
}

/** Metadata envelope of every paged list response. */
export interface ListMeta {
  filter?: Record<string, FilterData>;
  limit?: number;
  offset?: number;
  search?: string;
  sort?: string[];
  subtotals?: Record<string, number>;
  total_items?: number;
}

/** Generic paged payload: `data` plus pagination `links` and `meta`. */
export interface Paged<T> {
  data?: T[];
  links?: Links;
  meta?: ListMeta;
}

/** Attributes shared by every advisory list item. */
export interface AdvisoryItemAttributes {
  advisory_type?: number;
  applicable_systems?: number;
  cve_count?: number;
  description?: string;
  public_date?: string;
  severity?: number;
  synopsis?: string;
}

/** Advisory list entry. */
export interface AdvisoryItem {
  attributes?: AdvisoryItemAttributes;
  id?: string;
  type?: string;
}

/** Advisory detail attributes. */
export interface AdvisoryDetailAttributes {
  cves?: string[];
  description?: string;
  fixes?: string;
  modified_date?: string;
  packages?: Record<string, string>;
  public_date?: string;
  references?: string[];
  severity?: number;
  solution?: string;
  synopsis?: string;
  topic?: string;
}

/** Advisory detail entry. */
export interface AdvisoryDetailItem {
  attributes?: AdvisoryDetailAttributes;
  id?: string;
  type?: string;
}

/** Flattened advisory row returned by the export endpoints. */
export interface AdvisoryInlineItem {
  advisory_type?: number;
  applicable_systems?: number;
  cve_count?: number;
  description?: string;
  id?: string;
  public_date?: string;
  severity?: number;
  synopsis?: string;
}

/** Attributes of a system list entry. */
export interface SystemItemAttributes {
  created?: string;
  culled_timestamp?: string;
  display_name?: string;
  insights_id?: string;
  last_evaluation?: string;
  last_upload?: string;
  os_major?: string;
  os_minor?: string;
  os_name?: string;
  other_count?: number;
  packages_installed?: number;
  packages_updatable?: number;
  rhba_count?: number;
  rhea_count?: number;
  rhsa_count?: number;
  rhsm?: string;
  stale?: boolean;
  stale_timestamp?: string;
  stale_warning_timestamp?: string;
  third_party?: boolean;
}

/** System list entry. */
export interface SystemItem {
  attributes?: SystemItemAttributes;
  id?: string;
  type?: string;
}

/** Flattened system row returned by the export endpoints. */
export interface SystemInlineItem extends SystemItemAttributes {
  id?: string;
}

/** Advisory attached to a system, as stored in the database lookup. */
export interface SystemAdvisoriesDBLookup {
  advisory_type?: number;
  cve_count?: number;
  description?: string;
  id?: string;
  public_date?: string;
  severity?: number;
  synopsis?: string;
}

/** Advisory entry of a system advisory list. */
export interface SystemAdvisoryItem {
  attributes?: SystemAdvisoryItemAttributes;
  id?: string;
  type?: string;
}

/** Attributes of a system advisory entry. */
export interface SystemAdvisoryItemAttributes {
  advisory_type?: number;
  cve_count?: number;
  description?: string;
  public_date?: string;
  severity?: number;
  synopsis?: string;
}

/** Installed package aggregate. */
export interface PackageItem {
  name?: string;
  summary?: string;
  systems_installed?: number;
  systems_updatable?: number;
}

/** System that has a given package installed. */
export interface PackageSystemItem {
  available_evra?: string;
  display_name?: string;
  id?: string;
  installed_evra?: string;
  updatable?: boolean;
}

/** One installed package version. */
export interface PackageVersionItem {
  evra?: string;
}

/** Attributes of a package detail entry. */
export interface PackageDetailAttributes {
  advisory_id?: string;
  description?: string;
  name?: string;
  summary?: string;
  version?: string;
}

/** Package detail entry. */
export interface PackageDetailItem {
  attributes?: PackageDetailAttributes;
  id?: string;
  type?: string;
}

/** Available update of an installed package. */
export interface PackageUpdate {
  advisory?: string;
  evra?: string;
}

/** Installed package of a system. */
export interface SystemPackageData {
  description?: string;
  evra?: string;
  name?: string;
  summary?: string;
  updatable?: boolean;
  updates?: PackageUpdate[];
}

/** Flattened installed package row. */
export interface SystemPackageInline {
  description?: string;
  evra?: string;
  latest_evra?: string;
  name?: string;
  summary?: string;
  updatable?: boolean;
}

/** Request body of the view endpoints. */
export interface SystemsAdvisoriesRequest {
  advisories?: string[];
  systems?: string[];
}

/** Response of `GET /api/patch/v1/advisories`. */
export type AdvisoriesResponse = Paged<AdvisoryItem>;
/** Response of `GET /api/patch/v1/advisories/{advisory_id}`. */
export interface AdvisoryDetailResponse {
  data?: AdvisoryDetailItem;
}
/** Response of `GET /api/patch/v1/advisories/{advisory_id}/systems`. */
export type AdvisorySystemsResponse = Paged<SystemItem>;
/** Response of `GET /api/patch/v1/packages/`. */
export type PackagesResponse = Paged<PackageItem>;
/** Response of `GET /api/patch/v1/packages/{package_name}`. */
export interface PackageDetailResponse {
  data?: PackageDetailItem;
}
/** Response of `GET /api/patch/v1/packages/{package_name}/systems`. */
export type PackageSystemsResponse = Paged<PackageSystemItem>;
/** Response of `GET /api/patch/v1/packages/{package_name}/versions`. */
export type PackageVersionsResponse = Paged<PackageVersionItem>;
/** Response of `GET /api/patch/v1/systems`. */
export type SystemsResponse = Paged<SystemItem>;
/** Response of `GET /api/patch/v1/systems/{inventory_id}`. */
export interface SystemDetailResponse {
  data?: SystemItem;
}
/** Response of `GET /api/patch/v1/systems/{inventory_id}/advisories`. */
export type SystemAdvisoriesResponse = Paged<SystemAdvisoryItem>;
/** Response of `GET /api/patch/v1/systems/{inventory_id}/packages`. */
export type SystemPackageResponse = Paged<SystemPackageData>;
/** Response of both view endpoints: advisory/system id pairs. */
export interface SystemsAdvisoriesResponse {
  data?: Record<string, string[]>;
}

/** Paging, sorting, search, tag and filter parameters shared by list endpoints. */
export interface ListParams {
  /** Limit for paging, set -1 to return all. */
  limit?: number;
  /** Offset for paging. */
  offset?: number;
  /** Sort field. */
  sort?: string;
  /** Find matching text. */
  search?: string;
  /** Tag filter (repeated `tags` parameters). */
  tags?: readonly string[];
  /** Field filters; keys may be bare (`id`) or fully qualified (`filter[id]`). */
  filter?: Readonly<Record<string, string | number | boolean | undefined>>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request (e.g. `x-rh-identity`). */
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

const DEFAULT_BASE_URL = "http://redhat.local";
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

function fillPath(path: string, params: Readonly<Record<string, string>>): string {
  return path.replace(/\{([a-z_]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function listQuery(params: ListParams = {}): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {
    limit: params.limit,
    offset: params.offset,
    sort: params.sort,
    search: params.search,
  };
  if (params.tags && params.tags.length > 0) {
    query.tags = params.tags;
  }
  for (const [key, value] of Object.entries(params.filter ?? {})) {
    query[key.startsWith("filter[") ? key : `filter[${key}]`] = value;
  }
  return query;
}

/**
 * Typed client for the Patchman-engine API.
 *
 * @example
 * const client = new OrchidClient({ headers: { "x-rh-identity": token } });
 * const advisories = await client.listAdvisories({ limit: 20 });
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
  buildUrl(path: string, query?: QueryMap): URL {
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
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const entry of value) {
          url.searchParams.append(key, entry);
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /api/patch/v1/advisories` — applicable advisories for all systems. */
  listAdvisories(params: ListParams = {}, options: RequestOptions = {}): Promise<AdvisoriesResponse> {
    return this.request<AdvisoriesResponse>("GET", `${ROOT}/advisories`, listQuery(params), undefined, options);
  }

  /** `GET /api/patch/v1/advisories/{advisory_id}` — advisory details. */
  detailAdvisory(advisoryId: string, options: RequestOptions = {}): Promise<AdvisoryDetailResponse> {
    return this.request<AdvisoryDetailResponse>(
      "GET",
      fillPath(`${ROOT}/advisories/{advisory_id}`, { advisory_id: advisoryId }),
      {},
      undefined,
      options
    );
  }

  /** `GET /api/patch/v1/advisories/{advisory_id}/systems` — systems the advisory applies to. */
  listAdvisorySystems(
    advisoryId: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<AdvisorySystemsResponse> {
    return this.request<AdvisorySystemsResponse>(
      "GET",
      fillPath(`${ROOT}/advisories/{advisory_id}/systems`, { advisory_id: advisoryId }),
      listQuery(params),
      undefined,
      options
    );
  }

  /** `GET /api/patch/v1/export/advisories` — export advisories as JSON or CSV. */
  exportAdvisories(params: ListParams = {}, options: RequestOptions = {}): Promise<AdvisoryInlineItem[]> {
    return this.request<AdvisoryInlineItem[]>(
      "GET",
      `${ROOT}/export/advisories`,
      listQuery(params),
      undefined,
      options
    );
  }

  /** `GET /api/patch/v1/export/advisories/{advisory_id}/systems` — export advisory systems. */
  exportAdvisorySystems(
    advisoryId: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<SystemInlineItem[]> {
    return this.request<SystemInlineItem[]>(
      "GET",
      fillPath(`${ROOT}/export/advisories/{advisory_id}/systems`, { advisory_id: advisoryId }),
      listQuery(params),
      undefined,
      options
    );
  }

  /** `GET /api/patch/v1/export/packages` — export installed packages. */
  exportPackages(params: ListParams = {}, options: RequestOptions = {}): Promise<PackageItem[]> {
    return this.request<PackageItem[]>("GET", `${ROOT}/export/packages`, listQuery(params), undefined, options);
  }

  /** `GET /api/patch/v1/export/packages/{package_name}/systems` — systems with a package installed. */
  exportPackageSystems(
    packageName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<PackageSystemItem[]> {
    return this.request<PackageSystemItem[]>(
      "GET",
      fillPath(`${ROOT}/export/packages/{package_name}/systems`, { package_name: packageName }),
      listQuery(params),
      undefined,
      options
    );
  }

  /** `GET /api/patch/v1/export/systems` — export systems. */
  exportSystems(params: ListParams = {}, options: RequestOptions = {}): Promise<SystemInlineItem[]> {
    return this.request<SystemInlineItem[]>("GET", `${ROOT}/export/systems`, listQuery(params), undefined, options);
  }

  /** `GET /api/patch/v1/export/systems/{inventory_id}/advisories` — export system advisories. */
  exportSystemAdvisories(
    inventoryId: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<SystemAdvisoriesDBLookup[]> {
    return this.request<SystemAdvisoriesDBLookup[]>(
      "GET",
      fillPath(`${ROOT}/export/systems/{inventory_id}/advisories`, { inventory_id: inventoryId }),
      listQuery(params),
      undefined,
      options
    );
  }

  /** `GET /api/patch/v1/export/systems/{inventory_id}/packages` — export system packages. */
  exportSystemPackages(
    inventoryId: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<SystemPackageInline[]> {
    return this.request<SystemPackageInline[]>(
      "GET",
      fillPath(`${ROOT}/export/systems/{inventory_id}/packages`, { inventory_id: inventoryId }),
      listQuery(params),
      undefined,
      options
    );
  }

  /** `GET /api/patch/v1/packages/` — installed packages across all systems. */
  listPackages(params: ListParams = {}, options: RequestOptions = {}): Promise<PackagesResponse> {
    return this.request<PackagesResponse>("GET", `${ROOT}/packages/`, listQuery(params), undefined, options);
  }

  /** `GET /api/patch/v1/packages/{package_name}` — metadata of a selected package. */
  latestPackage(packageName: string, options: RequestOptions = {}): Promise<PackageDetailResponse> {
    return this.request<PackageDetailResponse>(
      "GET",
      fillPath(`${ROOT}/packages/{package_name}`, { package_name: packageName }),
      {},
      undefined,
      options
    );
  }

  /** `GET /api/patch/v1/packages/{package_name}/systems` — systems with a package installed. */
  packageSystems(
    packageName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<PackageSystemsResponse> {
    return this.request<PackageSystemsResponse>(
      "GET",
      fillPath(`${ROOT}/packages/{package_name}/systems`, { package_name: packageName }),
      listQuery(params),
      undefined,
      options
    );
  }

  /** `GET /api/patch/v1/packages/{package_name}/versions` — installed package versions. */
  packageVersions(
    packageName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<PackageVersionsResponse> {
    return this.request<PackageVersionsResponse>(
      "GET",
      fillPath(`${ROOT}/packages/{package_name}/versions`, { package_name: packageName }),
      { limit: params.limit, offset: params.offset },
      undefined,
      options
    );
  }

  /** `GET /api/patch/v1/systems` — all systems of the account. */
  listSystems(params: ListParams = {}, options: RequestOptions = {}): Promise<SystemsResponse> {
    return this.request<SystemsResponse>("GET", `${ROOT}/systems`, listQuery(params), undefined, options);
  }

  /** `DELETE /api/patch/v1/systems/{inventory_id}` — delete a system by inventory id. */
  deleteSystem(inventoryId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      fillPath(`${ROOT}/systems/{inventory_id}`, { inventory_id: inventoryId }),
      {},
      undefined,
      options
    );
  }

  /** `GET /api/patch/v1/systems/{inventory_id}` — system details. */
  detailSystem(inventoryId: string, options: RequestOptions = {}): Promise<SystemDetailResponse> {
    return this.request<SystemDetailResponse>(
      "GET",
      fillPath(`${ROOT}/systems/{inventory_id}`, { inventory_id: inventoryId }),
      {},
      undefined,
      options
    );
  }

  /** `GET /api/patch/v1/systems/{inventory_id}/advisories` — advisories of a system. */
  listSystemAdvisories(
    inventoryId: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<SystemAdvisoriesResponse> {
    return this.request<SystemAdvisoriesResponse>(
      "GET",
      fillPath(`${ROOT}/systems/{inventory_id}/advisories`, { inventory_id: inventoryId }),
      listQuery(params),
      undefined,
      options
    );
  }

  /** `GET /api/patch/v1/systems/{inventory_id}/packages` — packages installed on a system. */
  systemPackages(
    inventoryId: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<SystemPackageResponse> {
    return this.request<SystemPackageResponse>(
      "GET",
      fillPath(`${ROOT}/systems/{inventory_id}/packages`, { inventory_id: inventoryId }),
      listQuery(params),
      undefined,
      options
    );
  }

  /** `POST /api/patch/v1/views/advisories/systems` — advisory/system pairs. */
  viewAdvisoriesSystems(
    body: SystemsAdvisoriesRequest,
    options: RequestOptions = {}
  ): Promise<SystemsAdvisoriesResponse> {
    return this.request<SystemsAdvisoriesResponse>(
      "POST",
      `${ROOT}/views/advisories/systems`,
      {},
      body,
      options
    );
  }

  /** `POST /api/patch/v1/views/systems/advisories` — system/advisory pairs. */
  viewSystemsAdvisories(
    body: SystemsAdvisoriesRequest,
    options: RequestOptions = {}
  ): Promise<SystemsAdvisoriesResponse> {
    return this.request<SystemsAdvisoriesResponse>(
      "POST",
      `${ROOT}/views/systems/advisories`,
      {},
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: QueryMap,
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
        const payload = body === undefined ? undefined : JSON.stringify(body);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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
