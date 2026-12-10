/**
 * Zero-dependency TypeScript SDK for the BC Data Catalogue API
 * (`apisguru-apis-gov.bc.ca-bcdc-3.0.1-openapi`), a CKAN 3 action API.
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
  { method: "GET", path: "/action/organization_activity_list", operationId: "organizationActivityList" },
  { method: "GET", path: "/action/organization_activity_list_html", operationId: "organizationActivityListHtml" },
  { method: "GET", path: "/action/organization_autocomplete", operationId: "organizationAutocomplete" },
  { method: "GET", path: "/action/organization_follower_count", operationId: "organizationFollowerCount" },
  { method: "GET", path: "/action/organization_follower_list", operationId: "organizationFollowerList" },
  { method: "GET", path: "/action/organization_list", operationId: "organizationList" },
  { method: "GET", path: "/action/organization_list_for_user", operationId: "organizationListForUser" },
  { method: "GET", path: "/action/organization_revision_list", operationId: "organizationRevisionList" },
  { method: "GET", path: "/action/organization_show", operationId: "organizationShow" },
  { method: "GET", path: "/action/package_activity_list", operationId: "packageActivityList" },
  { method: "GET", path: "/action/package_activity_list_html", operationId: "packageActivityListHtml" },
  { method: "GET", path: "/action/package_autocomplete", operationId: "packageAutocomplete" },
  { method: "GET", path: "/action/package_list", operationId: "packageList" },
  { method: "GET", path: "/action/package_relationships_list", operationId: "packageRelationshipsList" },
  { method: "GET", path: "/action/package_revision_list", operationId: "packageRevisionList" },
  { method: "GET", path: "/action/package_search", operationId: "packageSearch" },
  { method: "GET", path: "/action/package_show", operationId: "packageShow" },
  { method: "GET", path: "/action/related_list", operationId: "relatedList" },
  { method: "GET", path: "/action/resource_search", operationId: "resourceSearch" },
  { method: "GET", path: "/action/resource_show", operationId: "resourceShow" },
  { method: "GET", path: "/action/status_show", operationId: "statusShow" },
  { method: "GET", path: "/action/tag_list", operationId: "tagList" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional CKAN API key sent as the `X-CKAN-API-Key` header. */
  apiKey?: string;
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

/** Error object embedded in a failed CKAN envelope. */
export interface CkanError {
  readonly message?: string;
  readonly type?: string;
  readonly [key: string]: unknown;
}

/** CKAN action envelope wrapping every response. */
export interface CkanEnvelope<T> {
  readonly success: boolean;
  readonly result: T;
  readonly help?: string;
  readonly error?: CkanError;
}

/** An activity-stream entry. */
export interface CkanActivity {
  readonly id?: string;
  readonly timestamp?: string;
  readonly message?: string;
  readonly activity_type?: string;
  readonly user_id?: string;
  readonly object_id?: string;
  readonly data?: Record<string, unknown>;
  readonly [key: string]: unknown;
}

/** A CKAN organization (ministry / agency). */
export interface CkanOrganization {
  readonly id?: string;
  readonly name?: string;
  readonly title?: string;
  readonly description?: string;
  readonly package_count?: number;
  readonly user_count?: number;
  readonly [key: string]: unknown;
}

/** A CKAN package (dataset). */
export interface CkanPackage {
  readonly id?: string;
  readonly name?: string;
  readonly title?: string;
  readonly notes?: string;
  readonly state?: string;
  readonly license_title?: string;
  readonly organization?: CkanOrganization;
  readonly resources?: readonly CkanResource[];
  readonly tags?: readonly CkanTag[];
  readonly [key: string]: unknown;
}

/** A CKAN resource (a file or link inside a dataset). */
export interface CkanResource {
  readonly id?: string;
  readonly package_id?: string;
  readonly name?: string;
  readonly format?: string;
  readonly url?: string;
  readonly size?: number;
  readonly [key: string]: unknown;
}

/** A CKAN tag. */
export interface CkanTag {
  readonly id?: string;
  readonly name?: string;
  readonly display_name?: string;
  readonly [key: string]: unknown;
}

/** A CKAN user. */
export interface CkanUser {
  readonly id?: string;
  readonly name?: string;
  readonly display_name?: string;
  readonly [key: string]: unknown;
}

/** A CKAN revision entry. */
export interface CkanRevision {
  readonly id?: string;
  readonly timestamp?: string;
  readonly message?: string;
  readonly author?: string;
  readonly [key: string]: unknown;
}

/** A related item attached to a dataset. */
export interface CkanRelatedItem {
  readonly id?: string;
  readonly type?: string;
  readonly title?: string;
  readonly url?: string;
  readonly [key: string]: unknown;
}

/** Dataset relationship entry. */
export interface CkanRelationship {
  readonly subject?: string;
  readonly object?: string;
  readonly type?: string;
  readonly comment?: string;
  readonly [key: string]: unknown;
}

/** Paginated resource search result. */
export interface CkanResourceSearchResult {
  readonly count?: number;
  readonly results?: readonly CkanResource[];
  readonly [key: string]: unknown;
}

/** Paginated package search result. */
export interface CkanPackageSearchResult {
  readonly count?: number;
  readonly results?: readonly CkanPackage[];
  readonly search_facets?: Record<string, unknown>;
  readonly [key: string]: unknown;
}

/** Site status payload. */
export interface CkanStatus {
  readonly ckan_version?: string;
  readonly site_title?: string;
  readonly site_description?: string;
  readonly [key: string]: unknown;
}

/** Parameters for `GET /action/organization_activity_list`. */
export interface OrganizationActivityListParams {
  id?: string;
}

/** Parameters for `GET /action/organization_activity_list_html`. */
export interface OrganizationActivityListHtmlParams {
  id?: string;
}

/** Parameters for `GET /action/organization_autocomplete`. */
export interface OrganizationAutocompleteParams {
  q?: string;
  limit?: number;
}

/** Parameters for `GET /action/organization_follower_count`. */
export interface OrganizationFollowerCountParams {
  id?: string;
}

/** Parameters for `GET /action/organization_follower_list`. */
export interface OrganizationFollowerListParams {
  id?: string;
}

/** Parameters for `GET /action/organization_list`. */
export interface OrganizationListParams {
  offset?: number;
  limit?: number;
}

/** Parameters for `GET /action/organization_list_for_user`. */
export interface OrganizationListForUserParams {
  permission?: string;
}

/** Parameters for `GET /action/organization_revision_list`. */
export interface OrganizationRevisionListParams {
  id?: string;
}

/** Parameters for `GET /action/organization_show`. */
export interface OrganizationShowParams {
  id?: string;
  include_datasets?: boolean;
}

/** Parameters for `GET /action/package_activity_list`. */
export interface PackageActivityListParams {
  id?: string;
  offset?: number;
  limit?: number;
}

/** Parameters for `GET /action/package_activity_list_html`. */
export interface PackageActivityListHtmlParams {
  id?: string;
  offset?: number;
  limit?: number;
}

/** Parameters for `GET /action/package_autocomplete`. */
export interface PackageAutocompleteParams {
  q?: string;
  limit?: number;
}

/** Parameters for `GET /action/package_list`. */
export interface PackageListParams {
  offset?: number;
  limit?: number;
}

/** Parameters for `GET /action/package_relationships_list`. */
export interface PackageRelationshipsListParams {
  id?: string;
  id2?: string;
  rel?: string;
}

/** Parameters for `GET /action/package_revision_list`. */
export interface PackageRevisionListParams {
  id?: string;
}

/** Parameters for `GET /action/package_search`. */
export interface PackageSearchParams {
  q?: string;
}

/** Parameters for `GET /action/package_show`. */
export interface PackageShowParams {
  id?: string;
}

/** Parameters for `GET /action/related_list`. */
export interface RelatedListParams {
  id?: string;
  dataset?: string;
  type_filter?: string;
  sort?: string;
  featured?: string;
}

/** Parameters for `GET /action/resource_search`. */
export interface ResourceSearchParams {
  query?: string;
  fields?: string;
  order_by?: string;
  offset?: number;
  limit?: number;
}

/** Parameters for `GET /action/resource_show`. */
export interface ResourceShowParams {
  id?: string;
  include_tracking?: boolean;
}

/** Parameters for `GET /action/tag_list`. */
export interface TagListParams {
  offset?: number;
  limit?: number;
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

const DEFAULT_BASE_URL = "https://catalogue.data.gov.bc.ca/api/3";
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

function compactQuery(params: Record<string, QueryValue>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Typed client for the BC Data Catalogue API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.CKAN_API_KEY });
 * const names = await client.organizationList({ limit: 5 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (!path.startsWith("/") || path.startsWith("//") || path.includes("..")) {
      throw new Error(`Invalid endpoint path: ${path}`);
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${path}`);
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

  /** `GET /action/organization_activity_list` */
  organizationActivityList(
    params: OrganizationActivityListParams = {},
    options: RequestOptions = {}
  ): Promise<CkanEnvelope<CkanActivity[]>> {
    return this.call("/action/organization_activity_list", { id: params.id }, options);
  }

  /** `GET /action/organization_activity_list_html` */
  organizationActivityListHtml(
    params: OrganizationActivityListHtmlParams = {},
    options: RequestOptions = {}
  ): Promise<CkanEnvelope<string>> {
    return this.call("/action/organization_activity_list_html", { id: params.id }, options);
  }

  /** `GET /action/organization_autocomplete` */
  organizationAutocomplete(
    params: OrganizationAutocompleteParams = {},
    options: RequestOptions = {}
  ): Promise<CkanEnvelope<string[]>> {
    return this.call("/action/organization_autocomplete", { q: params.q, limit: params.limit }, options);
  }

  /** `GET /action/organization_follower_count` */
  organizationFollowerCount(
    params: OrganizationFollowerCountParams = {},
    options: RequestOptions = {}
  ): Promise<CkanEnvelope<number>> {
    return this.call("/action/organization_follower_count", { id: params.id }, options);
  }

  /** `GET /action/organization_follower_list` */
  organizationFollowerList(
    params: OrganizationFollowerListParams = {},
    options: RequestOptions = {}
  ): Promise<CkanEnvelope<CkanUser[]>> {
    return this.call("/action/organization_follower_list", { id: params.id }, options);
  }

  /** `GET /action/organization_list` */
  organizationList(
    params: OrganizationListParams = {},
    options: RequestOptions = {}
  ): Promise<CkanEnvelope<string[]>> {
    return this.call("/action/organization_list", { offset: params.offset, limit: params.limit }, options);
  }

  /** `GET /action/organization_list_for_user` */
  organizationListForUser(
    params: OrganizationListForUserParams = {},
    options: RequestOptions = {}
  ): Promise<CkanEnvelope<CkanOrganization[]>> {
    return this.call("/action/organization_list_for_user", { permission: params.permission }, options);
  }

  /** `GET /action/organization_revision_list` */
  organizationRevisionList(
    params: OrganizationRevisionListParams = {},
    options: RequestOptions = {}
  ): Promise<CkanEnvelope<CkanRevision[]>> {
    return this.call("/action/organization_revision_list", { id: params.id }, options);
  }

  /** `GET /action/organization_show` */
  organizationShow(
    params: OrganizationShowParams = {},
    options: RequestOptions = {}
  ): Promise<CkanEnvelope<CkanOrganization>> {
    return this.call(
      "/action/organization_show",
      { id: params.id, include_datasets: params.include_datasets },
      options
    );
  }

  /** `GET /action/package_activity_list` */
  packageActivityList(
    params: PackageActivityListParams = {},
    options: RequestOptions = {}
  ): Promise<CkanEnvelope<CkanActivity[]>> {
    return this.call(
      "/action/package_activity_list",
      { id: params.id, offset: params.offset, limit: params.limit },
      options
    );
  }

  /** `GET /action/package_activity_list_html` */
  packageActivityListHtml(
    params: PackageActivityListHtmlParams = {},
    options: RequestOptions = {}
  ): Promise<CkanEnvelope<string>> {
    return this.call(
      "/action/package_activity_list_html",
      { id: params.id, offset: params.offset, limit: params.limit },
      options
    );
  }

  /** `GET /action/package_autocomplete` */
  packageAutocomplete(
    params: PackageAutocompleteParams = {},
    options: RequestOptions = {}
  ): Promise<CkanEnvelope<CkanPackage[]>> {
    return this.call("/action/package_autocomplete", { q: params.q, limit: params.limit }, options);
  }

  /** `GET /action/package_list` */
  packageList(params: PackageListParams = {}, options: RequestOptions = {}): Promise<CkanEnvelope<string[]>> {
    return this.call("/action/package_list", { offset: params.offset, limit: params.limit }, options);
  }

  /** `GET /action/package_relationships_list` */
  packageRelationshipsList(
    params: PackageRelationshipsListParams = {},
    options: RequestOptions = {}
  ): Promise<CkanEnvelope<CkanRelationship[]>> {
    return this.call(
      "/action/package_relationships_list",
      { id: params.id, id2: params.id2, rel: params.rel },
      options
    );
  }

  /** `GET /action/package_revision_list` */
  packageRevisionList(
    params: PackageRevisionListParams = {},
    options: RequestOptions = {}
  ): Promise<CkanEnvelope<CkanRevision[]>> {
    return this.call("/action/package_revision_list", { id: params.id }, options);
  }

  /** `GET /action/package_search` */
  packageSearch(
    params: PackageSearchParams = {},
    options: RequestOptions = {}
  ): Promise<CkanEnvelope<CkanPackageSearchResult>> {
    return this.call("/action/package_search", { q: params.q }, options);
  }

  /** `GET /action/package_show` */
  packageShow(params: PackageShowParams = {}, options: RequestOptions = {}): Promise<CkanEnvelope<CkanPackage>> {
    return this.call("/action/package_show", { id: params.id }, options);
  }

  /** `GET /action/related_list` */
  relatedList(
    params: RelatedListParams = {},
    options: RequestOptions = {}
  ): Promise<CkanEnvelope<CkanRelatedItem[]>> {
    return this.call(
      "/action/related_list",
      {
        id: params.id,
        dataset: params.dataset,
        type_filter: params.type_filter,
        sort: params.sort,
        featured: params.featured,
      },
      options
    );
  }

  /** `GET /action/resource_search` */
  resourceSearch(
    params: ResourceSearchParams = {},
    options: RequestOptions = {}
  ): Promise<CkanEnvelope<CkanResourceSearchResult>> {
    return this.call(
      "/action/resource_search",
      {
        query: params.query,
        fields: params.fields,
        order_by: params.order_by,
        offset: params.offset,
        limit: params.limit,
      },
      options
    );
  }

  /** `GET /action/resource_show` */
  resourceShow(
    params: ResourceShowParams = {},
    options: RequestOptions = {}
  ): Promise<CkanEnvelope<CkanResource>> {
    return this.call("/action/resource_show", { id: params.id, include_tracking: params.include_tracking }, options);
  }

  /** `GET /action/status_show` */
  statusShow(options: RequestOptions = {}): Promise<CkanEnvelope<CkanStatus>> {
    return this.call("/action/status_show", {}, options);
  }

  /** `GET /action/tag_list` */
  tagList(params: TagListParams = {}, options: RequestOptions = {}): Promise<CkanEnvelope<string[]>> {
    return this.call("/action/tag_list", { offset: params.offset, limit: params.limit }, options);
  }

  private async call<T>(
    path: string,
    params: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, compactQuery(params));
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
        if (this.apiKey) {
          headers.set("X-CKAN-API-Key", sanitizeHeaderValue(this.apiKey));
        }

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
