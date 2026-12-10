/**
 * Zero-dependency TypeScript SDK for the ThreatJammer.com User API
 * (`apisguru-apis-threatjammer.com-1.2.27-openapi`).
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
  { method: "POST", path: "/v1/allowlist/private", operationId: "create_private_allowlist_of_the_user_v1_allowlist_private_post" },
  { method: "GET", path: "/v1/allowlist/private/all", operationId: "get_all_private_allowlists_v1_allowlist_private_all_get" },
  { method: "GET", path: "/v1/allowlist/private/all/{resource_type}", operationId: "get_all_private_allowlists_by_resource_type_v1_allowlist_private_all__resource_type__get" },
  { method: "GET", path: "/v1/allowlist/private/ip/{address}", operationId: "query_resource_denylists_v1_allowlist_private_ip__address__get" },
  { method: "DELETE", path: "/v1/allowlist/private/{allowlist_id}", operationId: "delete_the_allowlist_v1_allowlist_private__allowlist_id__delete" },
  { method: "GET", path: "/v1/allowlist/private/{allowlist_id}", operationId: "get_single_allowlist_v1_allowlist_private__allowlist_id__get" },
  { method: "PUT", path: "/v1/allowlist/private/{allowlist_id}", operationId: "update_private_allowlist_of_the_user_v1_allowlist_private__allowlist_id__put" },
  { method: "DELETE", path: "/v1/allowlist/private/{allowlist_id}/content", operationId: "delete_the_allowlist_content_v1_allowlist_private__allowlist_id__content_delete" },
  { method: "GET", path: "/v1/allowlist/private/{allowlist_id}/content", operationId: "get_allowlist_content_v1_allowlist_private__allowlist_id__content_get" },
  { method: "PUT", path: "/v1/allowlist/private/{allowlist_id}/content", operationId: "update_private_content_of_the_allowlist_of_the_user_v1_allowlist_private__allowlist_id__content_put" },
  { method: "PUT", path: "/v1/allowlist/private/{allowlist_id}/origin", operationId: "change_status_of_the_origin_allowlist_v1_allowlist_private__allowlist_id__origin_put" },
  { method: "GET", path: "/v1/allowlist/public/all", operationId: "get_all_public_allowlists_v1_allowlist_public_all_get" },
  { method: "GET", path: "/v1/allowlist/public/all/{resource_type}", operationId: "get_all_public_allowlists_by_resource_type_v1_allowlist_public_all__resource_type__get" },
  { method: "GET", path: "/v1/allowlist/public/ip/{address}", operationId: "query_resource_allowlists_v1_allowlist_public_ip__address__get" },
  { method: "GET", path: "/v1/allowlist/public/owned", operationId: "get_public_allowlists_owned_by_the_user_v1_allowlist_public_owned_get" },
  { method: "GET", path: "/v1/allowlist/public/owned/{resource_type}", operationId: "get_all_owned_allowlists_by_resource_type_v1_allowlist_public_owned__resource_type__get" },
  { method: "DELETE", path: "/v1/allowlist/public/{allowlist_id}", operationId: "delete_the_allowlist_v1_allowlist_public__allowlist_id__delete" },
  { method: "GET", path: "/v1/allowlist/public/{allowlist_id}", operationId: "get_single_allowlist_v1_allowlist_public__allowlist_id__get" },
  { method: "PUT", path: "/v1/allowlist/public/{allowlist_id}", operationId: "change_status_of_the_allowlist_v1_allowlist_public__allowlist_id__put" },
  { method: "PUT", path: "/v1/allowlist/public/{allowlist_id}/origin", operationId: "change_status_of_the_origin_allowlist_v1_allowlist_public__allowlist_id__origin_put" },
  { method: "GET", path: "/v1/asn/ip/{ip_address}", operationId: "query_IP_address_network_information_v1_asn_ip__ip_address__get" },
  { method: "POST", path: "/v1/asn/prefix", operationId: "query_asn_prefix_information_v1_asn_prefix_post" },
  { method: "GET", path: "/v1/asn/registry/all", operationId: "query_registry_names_v1_asn_registry_all_get" },
  { method: "GET", path: "/v1/asn/registry/{code}", operationId: "query_registry_by_the_name_v1_asn_registry__code__get" },
  { method: "GET", path: "/v1/asn/status/all", operationId: "query_status_names_v1_asn_status_all_get" },
  { method: "GET", path: "/v1/asn/status/{code}", operationId: "query_status_by_the_name_v1_asn_status__code__get" },
  { method: "GET", path: "/v1/asn/{number}", operationId: "query_asn_v1_asn__number__get" },
  { method: "GET", path: "/v1/asn/{number}/prefixes", operationId: "query_asn_prefixes_list_v1_asn__number__prefixes_get" },
  { method: "POST", path: "/v1/assess/ip", operationId: "assess_ip_set_v1_assess_ip_post" },
  { method: "POST", path: "/v1/assess/ip/csv", operationId: "assess_ip_set_csv_v1_assess_ip_csv_post" },
  { method: "GET", path: "/v1/assess/ip/{ip_address}", operationId: "assess_ip_v1_assess_ip__ip_address__get" },
  { method: "GET", path: "/v1/datacenter/ip/{ip_address}", operationId: "query_IP_address_network_information_v1_datacenter_ip__ip_address__get" },
  { method: "POST", path: "/v1/datacenter/prefix", operationId: "query_datacenter_prefix_information_v1_datacenter_prefix_post" },
  { method: "GET", path: "/v1/datacenter/{datacenter_id}", operationId: "query_datacenter_v1_datacenter__datacenter_id__get" },
  { method: "GET", path: "/v1/datacenter/{datacenter_id}/prefixes", operationId: "query_datacenter_prefixes_list_v1_datacenter__datacenter_id__prefixes_get" },
  { method: "GET", path: "/v1/dataset/ip", operationId: "query_datataset_information_of_all_the_resource_types_v1_dataset_ip_get" },
  { method: "GET", path: "/v1/dataset/ip/{name}", operationId: "query_datataset_information_of_the_resource_type_v1_dataset_ip__name__get" },
  { method: "POST", path: "/v1/denylist/private", operationId: "create_private_denylist_of_the_user_v1_denylist_private_post" },
  { method: "GET", path: "/v1/denylist/private/all", operationId: "get_all_private_denylists_v1_denylist_private_all_get" },
  { method: "GET", path: "/v1/denylist/private/all/{resource_type}", operationId: "get_all_private_denylists_by_resource_type_v1_denylist_private_all__resource_type__get" },
  { method: "GET", path: "/v1/denylist/private/ip/{address}", operationId: "query_resource_denylists_v1_denylist_private_ip__address__get" },
  { method: "DELETE", path: "/v1/denylist/private/{denylist_id}", operationId: "delete_the_denylist_v1_denylist_private__denylist_id__delete" },
  { method: "GET", path: "/v1/denylist/private/{denylist_id}", operationId: "get_single_denylist_v1_denylist_private__denylist_id__get" },
  { method: "PUT", path: "/v1/denylist/private/{denylist_id}", operationId: "update_private_denylist_of_the_user_v1_denylist_private__denylist_id__put" },
  { method: "DELETE", path: "/v1/denylist/private/{denylist_id}/content", operationId: "delete_the_denylist_content_v1_denylist_private__denylist_id__content_delete" },
  { method: "GET", path: "/v1/denylist/private/{denylist_id}/content", operationId: "get_denylist_content_v1_denylist_private__denylist_id__content_get" },
  { method: "PUT", path: "/v1/denylist/private/{denylist_id}/content", operationId: "update_private_content_of_the_denylist_of_the_user_v1_denylist_private__denylist_id__content_put" },
  { method: "PUT", path: "/v1/denylist/private/{denylist_id}/origin", operationId: "change_status_of_the_origin_denylist_v1_denylist_private__denylist_id__origin_put" },
  { method: "GET", path: "/v1/denylist/public/all", operationId: "get_all_public_denylists_v1_denylist_public_all_get" },
  { method: "GET", path: "/v1/denylist/public/all/{resource_type}", operationId: "get_all_public_denylists_by_resource_type_v1_denylist_public_all__resource_type__get" },
  { method: "GET", path: "/v1/denylist/public/ip/{address}", operationId: "query_resource_denylists_v1_denylist_public_ip__address__get" },
  { method: "GET", path: "/v1/denylist/public/owned", operationId: "get_public_denylists_owned_by_the_user_v1_denylist_public_owned_get" },
  { method: "GET", path: "/v1/denylist/public/owned/{resource_type}", operationId: "get_all_owned_denylists_by_resource_type_v1_denylist_public_owned__resource_type__get" },
  { method: "DELETE", path: "/v1/denylist/public/{denylist_id}", operationId: "delete_the_denylist_v1_denylist_public__denylist_id__delete" },
  { method: "GET", path: "/v1/denylist/public/{denylist_id}", operationId: "get_single_denylist_v1_denylist_public__denylist_id__get" },
  { method: "PUT", path: "/v1/denylist/public/{denylist_id}", operationId: "change_status_of_the_denylist_v1_denylist_public__denylist_id__put" },
  { method: "PUT", path: "/v1/denylist/public/{denylist_id}/origin", operationId: "change_status_of_the_origin_denylist_v1_denylist_public__denylist_id__origin_put" },
  { method: "GET", path: "/v1/denylist/reported/ip", operationId: "query_all_the_ip_addresses_reported_by_the_user_v1_denylist_reported_ip_get" },
  { method: "DELETE", path: "/v1/denylist/reported/ip/all", operationId: "delete_all_ip_addresses_reported_by_the_user_v1_denylist_reported_ip_all_delete" },
  { method: "DELETE", path: "/v1/denylist/reported/ip/{ip_address}", operationId: "delete_an_ip_address_reported_by_the_user_v1_denylist_reported_ip__ip_address__delete" },
  { method: "GET", path: "/v1/denylist/reported/ip/{ip_address}", operationId: "query_an_ip_addresses_reported_by_the_user_v1_denylist_reported_ip__ip_address__get" },
  { method: "POST", path: "/v1/geo", operationId: "geolocate_ip_set_v1_geo_post" },
  { method: "POST", path: "/v1/geo/csv", operationId: "assess_ip_set_csv_v1_geo_csv_post" },
  { method: "GET", path: "/v1/geo/{ip_address}", operationId: "geolocate_ip_v1_geo__ip_address__get" },
  { method: "GET", path: "/v1/log/ip/id/{logchange_id}", operationId: "log_change_id_v1_log_ip_id__logchange_id__get" },
  { method: "GET", path: "/v1/log/ip/{ip_address}", operationId: "logchanges_ip_v1_log_ip__ip_address__get" },
  { method: "GET", path: "/v1/origin", operationId: "query_origin_information_v1_origin_get" },
  { method: "PUT", path: "/v1/origin", operationId: "update_configuration_origin_v1_origin_put" },
  { method: "GET", path: "/v1/origin/addresses", operationId: "query_origin_address_status_information_v1_origin_addresses_get" },
  { method: "GET", path: "/v1/origin/all", operationId: "query_all_origin_information_v1_origin_all_get" },
  { method: "GET", path: "/v1/origin/client/analysis", operationId: "query_origin_traffic_client_v1_origin_client_analysis_get" },
  { method: "GET", path: "/v1/origin/cookies", operationId: "query_origin_cookie_id_status_information_v1_origin_cookies_get" },
  { method: "GET", path: "/v1/origin/scripts", operationId: "query_origin_scripts_v1_origin_scripts_get" },
  { method: "POST", path: "/v1/origin/status", operationId: "query_origin_status_v1_origin_status_post" },
  { method: "PUT", path: "/v1/origin/status", operationId: "update_origin_status_v1_origin_status_put" },
  { method: "GET", path: "/v1/origin/status/detail/{status_id}", operationId: "query_origin_status_detail_v1_origin_status_detail__status_id__get" },
  { method: "GET", path: "/v1/origin/status/details", operationId: "query_origin_status_details_v1_origin_status_details_get" },
  { method: "GET", path: "/v1/origin/traffic/analysis", operationId: "query_origin_traffic_analysis_v1_origin_traffic_analysis_get" },
  { method: "DELETE", path: "/v1/origin_token", operationId: "delete_token_v1_origin_token_delete" },
  { method: "POST", path: "/v1/origin_token", operationId: "query_origin_token_info_v1_origin_token_post" },
  { method: "GET", path: "/v1/origin_token/all", operationId: "query_all_origin_tokens_in_the_region_v1_origin_token_all_get" },
  { method: "PUT", path: "/v1/origin_token/disable", operationId: "disable_origin_token_v1_origin_token_disable_put" },
  { method: "PUT", path: "/v1/origin_token/enable", operationId: "enable_origin_token_v1_origin_token_enable_put" },
  { method: "POST", path: "/v1/origin_token/new", operationId: "create_a_new_origin_token_v1_origin_token_new_post" },
  { method: "GET", path: "/v1/source/ip", operationId: "get_all_sources_v1_source_ip_get" },
  { method: "GET", path: "/v1/source/ip/{source}", operationId: "get_source_info_v1_source_ip__source__get" },
  { method: "GET", path: "/v1/source/ip/{source}/range/{time_range}", operationId: "get_source_and_timerange_info_v1_source_ip__source__range__time_range__get" },
  { method: "GET", path: "/v1/token", operationId: "query_token_info_v1_token_get" },
  { method: "GET", path: "/v1/token/activity", operationId: "query_token_activity_v1_token_activity_get" },
  { method: "POST", path: "/v1/ua", operationId: "parse_user_agents_v1_ua_post" },
  { method: "POST", path: "/v1/ua/csv", operationId: "parse_user_agents_csv_v1_ua_csv_post" },
  { method: "GET", path: "/v1/ua/device/{code}", operationId: "query_device_by_code_v1_ua_device__code__get" },
  { method: "GET", path: "/v1/ua/family/{code}", operationId: "query_family_by_code_v1_ua_family__code__get" },
  { method: "GET", path: "/v1/ua/os/{code}", operationId: "query_os_by_code_v1_ua_os__code__get" },
  { method: "GET", path: "/v1/ua/type/{code}", operationId: "query_type_by_code_v1_ua_type__code__get" },
  { method: "GET", path: "/v1/ua/vendor/{code}", operationId: "query_vendor_by_code_v1_ua_vendor__code__get" },
  { method: "GET", path: "/v1/ua/{user_agent_urlencoded}", operationId: "parse_user_agent_v1_ua__user_agent_urlencoded__get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON object with arbitrary but safe values. */
export type JsonObject = Record<string, unknown>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the regional ThreatJammer API host. */
  baseUrl?: string;
  /** Optional bearer token sent in the `Authorization` header. */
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Low-level request description accepted by {@link OrchidClient.request}. */
export interface RequestSpec {
  readonly method: string;
  readonly path: string;
  readonly pathParams?: Record<string, string | number>;
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly form?: FormData;
  readonly headers?: Record<string, string>;
}

/** Pagination parameters shared by every paged endpoint. */
export interface PageParams {
  page?: number;
  pageSize?: number;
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

const DEFAULT_BASE_URL = "https://dublin.api.threatjammer.com";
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

function fillPath(path: string, params: Record<string, string | number> | undefined): string {
  return path.replace(/\{([^}]+)\}/g, (match: string, key: string): string => {
    const value = params?.[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key} (${match})`);
    }
    return encodeURIComponent(String(value));
  });
}

function pageQuery(params: PageParams | undefined): Record<string, QueryValue> {
  if (!params) {
    return {};
  }
  return { page: params.page, page_size: params.pageSize };
}

/**
 * Typed client for the ThreatJammer.com User API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.THREATJAMMER_KEY });
 * const token = await client.queryTokenInfo();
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
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute any operation described by {@link RequestSpec}. */
  async request<T>(spec: RequestSpec, options: RequestOptions = {}): Promise<T> {
    const path = fillPath(spec.path, spec.pathParams);
    const url = this.buildUrl(path, spec.query);
    const method = spec.method.toUpperCase();

    let payload: string | FormData | undefined;
    const headers = new Headers();
    if (spec.form !== undefined) {
      payload = spec.form;
    } else if (spec.body !== undefined) {
      payload = JSON.stringify(spec.body);
      headers.set("Content-Type", "application/json");
    }

    let lastError: unknown = null;
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const attemptHeaders = new Headers(headers);
        for (const [key, value] of Object.entries(this.headers)) {
          attemptHeaders.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(spec.headers ?? {})) {
          attemptHeaders.set(key, sanitizeHeaderValue(value));
        }
        attemptHeaders.set("Accept", "application/json");
        if (this.apiKey !== undefined) {
          attemptHeaders.set("Authorization", sanitizeHeaderValue(`Bearer ${this.apiKey}`));
        }

        const init: RequestInit = { method, headers: attemptHeaders, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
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

  /** `POST /v1/allowlist/private` */
  createPrivateAllowlist(body: JsonObject, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>({ method: "POST", path: "/v1/allowlist/private", body }, options);
  }

  /** `GET /v1/allowlist/private/all` */
  getAllPrivateAllowlists(options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>({ method: "GET", path: "/v1/allowlist/private/all" }, options);
  }

  /** `GET /v1/allowlist/private/all/{resource_type}` */
  getAllPrivateAllowlistsByResourceType(resourceType: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      { method: "GET", path: "/v1/allowlist/private/all/{resource_type}", pathParams: { resource_type: resourceType } },
      options
    );
  }

  /** `GET /v1/allowlist/private/ip/{address}` */
  queryPrivateAllowlistsByIp(address: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      { method: "GET", path: "/v1/allowlist/private/ip/{address}", pathParams: { address } },
      options
    );
  }

  /** `DELETE /v1/allowlist/private/{allowlist_id}` */
  deletePrivateAllowlist(allowlistId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      { method: "DELETE", path: "/v1/allowlist/private/{allowlist_id}", pathParams: { allowlist_id: allowlistId } },
      options
    );
  }

  /** `GET /v1/allowlist/private/{allowlist_id}` */
  getPrivateAllowlist(allowlistId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      { method: "GET", path: "/v1/allowlist/private/{allowlist_id}", pathParams: { allowlist_id: allowlistId } },
      options
    );
  }

  /** `PUT /v1/allowlist/private/{allowlist_id}` */
  updatePrivateAllowlist(allowlistId: string, body: JsonObject, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      {
        method: "PUT",
        path: "/v1/allowlist/private/{allowlist_id}",
        pathParams: { allowlist_id: allowlistId },
        body,
      },
      options
    );
  }

  /** `DELETE /v1/allowlist/private/{allowlist_id}/content` */
  deletePrivateAllowlistContent(allowlistId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      {
        method: "DELETE",
        path: "/v1/allowlist/private/{allowlist_id}/content",
        pathParams: { allowlist_id: allowlistId },
      },
      options
    );
  }

  /** `GET /v1/allowlist/private/{allowlist_id}/content` */
  getPrivateAllowlistContent(
    allowlistId: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request<unknown>(
      {
        method: "GET",
        path: "/v1/allowlist/private/{allowlist_id}/content",
        pathParams: { allowlist_id: allowlistId },
        query: pageQuery(params),
      },
      options
    );
  }

  /** `PUT /v1/allowlist/private/{allowlist_id}/content` */
  updatePrivateAllowlistContent(allowlistId: string, body: JsonObject, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      {
        method: "PUT",
        path: "/v1/allowlist/private/{allowlist_id}/content",
        pathParams: { allowlist_id: allowlistId },
        body,
      },
      options
    );
  }

  /** `PUT /v1/allowlist/private/{allowlist_id}/origin` */
  changePrivateAllowlistOriginStatus(allowlistId: string, body: JsonObject, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      {
        method: "PUT",
        path: "/v1/allowlist/private/{allowlist_id}/origin",
        pathParams: { allowlist_id: allowlistId },
        body,
      },
      options
    );
  }

  /** `GET /v1/allowlist/public/all` */
  getAllPublicAllowlists(options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>({ method: "GET", path: "/v1/allowlist/public/all" }, options);
  }

  /** `GET /v1/allowlist/public/all/{resource_type}` */
  getAllPublicAllowlistsByResourceType(resourceType: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      { method: "GET", path: "/v1/allowlist/public/all/{resource_type}", pathParams: { resource_type: resourceType } },
      options
    );
  }

  /** `GET /v1/allowlist/public/ip/{address}` */
  queryPublicAllowlistsByIp(address: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      { method: "GET", path: "/v1/allowlist/public/ip/{address}", pathParams: { address } },
      options
    );
  }

  /** `GET /v1/allowlist/public/owned` */
  getOwnedPublicAllowlists(options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>({ method: "GET", path: "/v1/allowlist/public/owned" }, options);
  }

  /** `GET /v1/allowlist/public/owned/{resource_type}` */
  getOwnedPublicAllowlistsByResourceType(resourceType: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      {
        method: "GET",
        path: "/v1/allowlist/public/owned/{resource_type}",
        pathParams: { resource_type: resourceType },
      },
      options
    );
  }

  /** `DELETE /v1/allowlist/public/{allowlist_id}` */
  deletePublicAllowlist(allowlistId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      { method: "DELETE", path: "/v1/allowlist/public/{allowlist_id}", pathParams: { allowlist_id: allowlistId } },
      options
    );
  }

  /** `GET /v1/allowlist/public/{allowlist_id}` */
  getPublicAllowlist(allowlistId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      { method: "GET", path: "/v1/allowlist/public/{allowlist_id}", pathParams: { allowlist_id: allowlistId } },
      options
    );
  }

  /** `PUT /v1/allowlist/public/{allowlist_id}` */
  changePublicAllowlistStatus(allowlistId: string, body: JsonObject, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      {
        method: "PUT",
        path: "/v1/allowlist/public/{allowlist_id}",
        pathParams: { allowlist_id: allowlistId },
        body,
      },
      options
    );
  }

  /** `PUT /v1/allowlist/public/{allowlist_id}/origin` */
  changePublicAllowlistOriginStatus(allowlistId: string, body: JsonObject, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      {
        method: "PUT",
        path: "/v1/allowlist/public/{allowlist_id}/origin",
        pathParams: { allowlist_id: allowlistId },
        body,
      },
      options
    );
  }

  /** `GET /v1/asn/ip/{ip_address}` */
  queryAsnByIp(ipAddress: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      { method: "GET", path: "/v1/asn/ip/{ip_address}", pathParams: { ip_address: ipAddress } },
      options
    );
  }

  /** `POST /v1/asn/prefix` */
  queryAsnPrefix(body: JsonObject, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>({ method: "POST", path: "/v1/asn/prefix", body }, options);
  }

  /** `GET /v1/asn/registry/all` */
  queryAsnRegistries(options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>({ method: "GET", path: "/v1/asn/registry/all" }, options);
  }

  /** `GET /v1/asn/registry/{code}` */
  queryAsnRegistry(code: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      { method: "GET", path: "/v1/asn/registry/{code}", pathParams: { code } },
      options
    );
  }

  /** `GET /v1/asn/status/all` */
  queryAsnStatuses(options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>({ method: "GET", path: "/v1/asn/status/all" }, options);
  }

  /** `GET /v1/asn/status/{code}` */
  queryAsnStatus(code: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      { method: "GET", path: "/v1/asn/status/{code}", pathParams: { code } },
      options
    );
  }

  /** `GET /v1/asn/{number}` */
  queryAsn(number: number, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>({ method: "GET", path: "/v1/asn/{number}", pathParams: { number } }, options);
  }

  /** `GET /v1/asn/{number}/prefixes` */
  queryAsnPrefixes(number: number, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      { method: "GET", path: "/v1/asn/{number}/prefixes", pathParams: { number } },
      options
    );
  }

  /** `POST /v1/assess/ip` */
  assessIpSet(addresses: readonly string[], options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>({ method: "POST", path: "/v1/assess/ip", body: addresses }, options);
  }

  /** `POST /v1/assess/ip/csv` */
  assessIpSetCsv(csvFile: Blob, strictParse?: boolean, options: RequestOptions = {}): Promise<unknown> {
    const form = new FormData();
    form.set("csv_file", csvFile);
    return this.request<unknown>(
      {
        method: "POST",
        path: "/v1/assess/ip/csv",
        query: { strict_parse: strictParse },
        form,
      },
      options
    );
  }

  /** `GET /v1/assess/ip/{ip_address}` */
  assessIp(ipAddress: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      { method: "GET", path: "/v1/assess/ip/{ip_address}", pathParams: { ip_address: ipAddress } },
      options
    );
  }

  /** `GET /v1/datacenter/ip/{ip_address}` */
  queryDatacenterByIp(ipAddress: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      { method: "GET", path: "/v1/datacenter/ip/{ip_address}", pathParams: { ip_address: ipAddress } },
      options
    );
  }

  /** `POST /v1/datacenter/prefix` */
  queryDatacenterPrefix(body: JsonObject, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>({ method: "POST", path: "/v1/datacenter/prefix", body }, options);
  }

  /** `GET /v1/datacenter/{datacenter_id}` */
  queryDatacenter(datacenterId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      { method: "GET", path: "/v1/datacenter/{datacenter_id}", pathParams: { datacenter_id: datacenterId } },
      options
    );
  }

  /** `GET /v1/datacenter/{datacenter_id}/prefixes` */
  queryDatacenterPrefixes(datacenterId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      {
        method: "GET",
        path: "/v1/datacenter/{datacenter_id}/prefixes",
        pathParams: { datacenter_id: datacenterId },
      },
      options
    );
  }

  /** `GET /v1/dataset/ip` */
  queryDatasets(options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>({ method: "GET", path: "/v1/dataset/ip" }, options);
  }

  /** `GET /v1/dataset/ip/{name}` */
  queryDataset(name: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      { method: "GET", path: "/v1/dataset/ip/{name}", pathParams: { name } },
      options
    );
  }

  /** `POST /v1/denylist/private` */
  createPrivateDenylist(body: JsonObject, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>({ method: "POST", path: "/v1/denylist/private", body }, options);
  }

  /** `GET /v1/denylist/private/all` */
  getAllPrivateDenylists(options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>({ method: "GET", path: "/v1/denylist/private/all" }, options);
  }

  /** `GET /v1/denylist/private/all/{resource_type}` */
  getAllPrivateDenylistsByResourceType(resourceType: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      { method: "GET", path: "/v1/denylist/private/all/{resource_type}", pathParams: { resource_type: resourceType } },
      options
    );
  }

  /** `GET /v1/denylist/private/ip/{address}` */
  queryPrivateDenylistsByIp(address: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      { method: "GET", path: "/v1/denylist/private/ip/{address}", pathParams: { address } },
      options
    );
  }

  /** `DELETE /v1/denylist/private/{denylist_id}` */
  deletePrivateDenylist(denylistId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      { method: "DELETE", path: "/v1/denylist/private/{denylist_id}", pathParams: { denylist_id: denylistId } },
      options
    );
  }

  /** `GET /v1/denylist/private/{denylist_id}` */
  getPrivateDenylist(denylistId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      { method: "GET", path: "/v1/denylist/private/{denylist_id}", pathParams: { denylist_id: denylistId } },
      options
    );
  }

  /** `PUT /v1/denylist/private/{denylist_id}` */
  updatePrivateDenylist(denylistId: string, body: JsonObject, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      {
        method: "PUT",
        path: "/v1/denylist/private/{denylist_id}",
        pathParams: { denylist_id: denylistId },
        body,
      },
      options
    );
  }

  /** `DELETE /v1/denylist/private/{denylist_id}/content` */
  deletePrivateDenylistContent(denylistId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      {
        method: "DELETE",
        path: "/v1/denylist/private/{denylist_id}/content",
        pathParams: { denylist_id: denylistId },
      },
      options
    );
  }

  /** `GET /v1/denylist/private/{denylist_id}/content` */
  getPrivateDenylistContent(denylistId: string, params: PageParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      {
        method: "GET",
        path: "/v1/denylist/private/{denylist_id}/content",
        pathParams: { denylist_id: denylistId },
        query: pageQuery(params),
      },
      options
    );
  }

  /** `PUT /v1/denylist/private/{denylist_id}/content` */
  updatePrivateDenylistContent(denylistId: string, body: JsonObject, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      {
        method: "PUT",
        path: "/v1/denylist/private/{denylist_id}/content",
        pathParams: { denylist_id: denylistId },
        body,
      },
      options
    );
  }

  /** `PUT /v1/denylist/private/{denylist_id}/origin` */
  changePrivateDenylistOriginStatus(denylistId: string, body: JsonObject, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      {
        method: "PUT",
        path: "/v1/denylist/private/{denylist_id}/origin",
        pathParams: { denylist_id: denylistId },
        body,
      },
      options
    );
  }

  /** `GET /v1/denylist/public/all` */
  getAllPublicDenylists(options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>({ method: "GET", path: "/v1/denylist/public/all" }, options);
  }

  /** `GET /v1/denylist/public/all/{resource_type}` */
  getAllPublicDenylistsByResourceType(resourceType: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      { method: "GET", path: "/v1/denylist/public/all/{resource_type}", pathParams: { resource_type: resourceType } },
      options
    );
  }

  /** `GET /v1/denylist/public/ip/{address}` */
  queryPublicDenylistsByIp(address: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      { method: "GET", path: "/v1/denylist/public/ip/{address}", pathParams: { address } },
      options
    );
  }

  /** `GET /v1/denylist/public/owned` */
  getOwnedPublicDenylists(options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>({ method: "GET", path: "/v1/denylist/public/owned" }, options);
  }

  /** `GET /v1/denylist/public/owned/{resource_type}` */
  getOwnedPublicDenylistsByResourceType(resourceType: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      {
        method: "GET",
        path: "/v1/denylist/public/owned/{resource_type}",
        pathParams: { resource_type: resourceType },
      },
      options
    );
  }

  /** `DELETE /v1/denylist/public/{denylist_id}` */
  deletePublicDenylist(denylistId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      { method: "DELETE", path: "/v1/denylist/public/{denylist_id}", pathParams: { denylist_id: denylistId } },
      options
    );
  }

  /** `GET /v1/denylist/public/{denylist_id}` */
  getPublicDenylist(denylistId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      { method: "GET", path: "/v1/denylist/public/{denylist_id}", pathParams: { denylist_id: denylistId } },
      options
    );
  }

  /** `PUT /v1/denylist/public/{denylist_id}` */
  changePublicDenylistStatus(denylistId: string, body: JsonObject, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      {
        method: "PUT",
        path: "/v1/denylist/public/{denylist_id}",
        pathParams: { denylist_id: denylistId },
        body,
      },
      options
    );
  }

  /** `PUT /v1/denylist/public/{denylist_id}/origin` */
  changePublicDenylistOriginStatus(denylistId: string, body: JsonObject, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      {
        method: "PUT",
        path: "/v1/denylist/public/{denylist_id}/origin",
        pathParams: { denylist_id: denylistId },
        body,
      },
      options
    );
  }

  /** `GET /v1/denylist/reported/ip` */
  queryReportedIps(params: ReportedIpParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      {
        method: "GET",
        path: "/v1/denylist/reported/ip",
        query: {
          dataset: params.dataset,
          reported_before: params.reportedBefore,
          reported_after: params.reportedAfter,
          expires_before: params.expiresBefore,
          expires_after: params.expiresAfter,
          greater_than: params.greaterThan,
          less_than: params.lessThan,
          ip_protocol_version: params.ipProtocolVersion,
          output_format: params.outputFormat,
        },
      },
      options
    );
  }

  /** `DELETE /v1/denylist/reported/ip/all` */
  deleteAllReportedIps(options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>({ method: "DELETE", path: "/v1/denylist/reported/ip/all" }, options);
  }

  /** `DELETE /v1/denylist/reported/ip/{ip_address}` */
  deleteReportedIp(ipAddress: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      { method: "DELETE", path: "/v1/denylist/reported/ip/{ip_address}", pathParams: { ip_address: ipAddress } },
      options
    );
  }

  /** `GET /v1/denylist/reported/ip/{ip_address}` */
  getReportedIp(ipAddress: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      { method: "GET", path: "/v1/denylist/reported/ip/{ip_address}", pathParams: { ip_address: ipAddress } },
      options
    );
  }

  /** `POST /v1/geo` */
  geolocateIpSet(addresses: readonly string[], options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>({ method: "POST", path: "/v1/geo", body: addresses }, options);
  }

  /** `POST /v1/geo/csv` */
  geolocateIpSetCsv(csvFile: Blob, strictParse?: boolean, options: RequestOptions = {}): Promise<unknown> {
    const form = new FormData();
    form.set("csv_file", csvFile);
    return this.request<unknown>(
      {
        method: "POST",
        path: "/v1/geo/csv",
        query: { strict_parse: strictParse },
        form,
      },
      options
    );
  }

  /** `GET /v1/geo/{ip_address}` */
  geolocateIp(ipAddress: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      { method: "GET", path: "/v1/geo/{ip_address}", pathParams: { ip_address: ipAddress } },
      options
    );
  }

  /** `GET /v1/log/ip/id/{logchange_id}` */
  getIpLogById(logchangeId: number, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      { method: "GET", path: "/v1/log/ip/id/{logchange_id}", pathParams: { logchange_id: logchangeId } },
      options
    );
  }

  /** `GET /v1/log/ip/{ip_address}` */
  getIpLogs(ipAddress: string, params: IpLogParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      {
        method: "GET",
        path: "/v1/log/ip/{ip_address}",
        pathParams: { ip_address: ipAddress },
        query: { dataset: params.dataset, logged_after: params.loggedAfter },
      },
      options
    );
  }

  /** `GET /v1/origin` */
  getOrigin(query: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>({ method: "GET", path: "/v1/origin", query: { query } }, options);
  }

  /** `PUT /v1/origin` */
  updateOrigin(body: JsonObject, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>({ method: "PUT", path: "/v1/origin", body }, options);
  }

  /** `GET /v1/origin/addresses` */
  getOriginAddresses(query: string, params: PageParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      {
        method: "GET",
        path: "/v1/origin/addresses",
        query: { query, ...pageQuery(params) },
      },
      options
    );
  }

  /** `GET /v1/origin/all` */
  getAllOrigins(options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>({ method: "GET", path: "/v1/origin/all" }, options);
  }

  /** `GET /v1/origin/client/analysis` */
  getOriginClientAnalysis(params: OriginAnalysisParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      {
        method: "GET",
        path: "/v1/origin/client/analysis",
        query: {
          query: params.query,
          interval: params.interval,
          from_timestamp: params.fromTimestamp,
          to_timestamp: params.toTimestamp,
        },
      },
      options
    );
  }

  /** `GET /v1/origin/cookies` */
  getOriginCookies(query: string, params: PageParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      {
        method: "GET",
        path: "/v1/origin/cookies",
        query: { query, ...pageQuery(params) },
      },
      options
    );
  }

  /** `GET /v1/origin/scripts` */
  getOriginScripts(query: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>({ method: "GET", path: "/v1/origin/scripts", query: { query } }, options);
  }

  /** `POST /v1/origin/status` */
  queryOriginStatus(query: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>({ method: "POST", path: "/v1/origin/status", query: { query }, body }, options);
  }

  /** `PUT /v1/origin/status` */
  updateOriginStatus(query: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>({ method: "PUT", path: "/v1/origin/status", query: { query }, body }, options);
  }

  /** `GET /v1/origin/status/detail/{status_id}` */
  getOriginStatusDetail(statusId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      { method: "GET", path: "/v1/origin/status/detail/{status_id}", pathParams: { status_id: statusId } },
      options
    );
  }

  /** `GET /v1/origin/status/details` */
  getOriginStatusDetails(options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>({ method: "GET", path: "/v1/origin/status/details" }, options);
  }

  /** `GET /v1/origin/traffic/analysis` */
  getOriginTrafficAnalysis(params: OriginAnalysisParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      {
        method: "GET",
        path: "/v1/origin/traffic/analysis",
        query: {
          query: params.query,
          interval: params.interval,
          from_timestamp: params.fromTimestamp,
          to_timestamp: params.toTimestamp,
        },
      },
      options
    );
  }

  /** `DELETE /v1/origin_token` */
  deleteOriginToken(originTokenId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      { method: "DELETE", path: "/v1/origin_token", body: { origin_token_id: originTokenId } },
      options
    );
  }

  /** `POST /v1/origin_token` */
  getOriginTokenInfo(originTokenId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      { method: "POST", path: "/v1/origin_token", body: { origin_token_id: originTokenId } },
      options
    );
  }

  /** `GET /v1/origin_token/all` */
  getAllOriginTokens(options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>({ method: "GET", path: "/v1/origin_token/all" }, options);
  }

  /** `PUT /v1/origin_token/disable` */
  disableOriginToken(originTokenId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      { method: "PUT", path: "/v1/origin_token/disable", body: { origin_token_id: originTokenId } },
      options
    );
  }

  /** `PUT /v1/origin_token/enable` */
  enableOriginToken(originTokenId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      { method: "PUT", path: "/v1/origin_token/enable", body: { origin_token_id: originTokenId } },
      options
    );
  }

  /** `POST /v1/origin_token/new` */
  createOriginToken(origin: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>({ method: "POST", path: "/v1/origin_token/new", body: { origin } }, options);
  }

  /** `GET /v1/source/ip` */
  getAllSources(options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>({ method: "GET", path: "/v1/source/ip" }, options);
  }

  /** `GET /v1/source/ip/{source}` */
  getSource(source: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      { method: "GET", path: "/v1/source/ip/{source}", pathParams: { source } },
      options
    );
  }

  /** `GET /v1/source/ip/{source}/range/{time_range}` */
  getSourceTimeRange(source: string, timeRange: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      {
        method: "GET",
        path: "/v1/source/ip/{source}/range/{time_range}",
        pathParams: { source, time_range: timeRange },
      },
      options
    );
  }

  /** `GET /v1/token` */
  queryTokenInfo(options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>({ method: "GET", path: "/v1/token" }, options);
  }

  /** `GET /v1/token/activity` */
  queryTokenActivity(params: PageParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      { method: "GET", path: "/v1/token/activity", query: pageQuery(params) },
      options
    );
  }

  /** `POST /v1/ua` */
  parseUserAgents(userAgents: readonly string[], options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>({ method: "POST", path: "/v1/ua", body: userAgents }, options);
  }

  /** `POST /v1/ua/csv` */
  parseUserAgentsCsv(csvFile: Blob, options: RequestOptions = {}): Promise<unknown> {
    const form = new FormData();
    form.set("csv_file", csvFile);
    return this.request<unknown>({ method: "POST", path: "/v1/ua/csv", form }, options);
  }

  /** `GET /v1/ua/device/{code}` */
  getUserAgentDevice(code: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      { method: "GET", path: "/v1/ua/device/{code}", pathParams: { code } },
      options
    );
  }

  /** `GET /v1/ua/family/{code}` */
  getUserAgentFamily(code: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      { method: "GET", path: "/v1/ua/family/{code}", pathParams: { code } },
      options
    );
  }

  /** `GET /v1/ua/os/{code}` */
  getUserAgentOs(code: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      { method: "GET", path: "/v1/ua/os/{code}", pathParams: { code } },
      options
    );
  }

  /** `GET /v1/ua/type/{code}` */
  getUserAgentType(code: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      { method: "GET", path: "/v1/ua/type/{code}", pathParams: { code } },
      options
    );
  }

  /** `GET /v1/ua/vendor/{code}` */
  getUserAgentVendor(code: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      { method: "GET", path: "/v1/ua/vendor/{code}", pathParams: { code } },
      options
    );
  }

  /** `GET /v1/ua/{user_agent_urlencoded}` */
  parseUserAgent(userAgentUrlencoded: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      {
        method: "GET",
        path: "/v1/ua/{user_agent_urlencoded}",
        pathParams: { user_agent_urlencoded: userAgentUrlencoded },
      },
      options
    );
  }
}

/** Filters accepted by `GET /v1/denylist/reported/ip`. */
export interface ReportedIpParams {
  dataset?: string;
  reportedBefore?: number;
  reportedAfter?: number;
  expiresBefore?: number;
  expiresAfter?: number;
  greaterThan?: number;
  lessThan?: number;
  ipProtocolVersion?: "ALL" | "IPV4" | "IPV6";
  outputFormat?: "JSON" | "CSV" | "AWS-WAF";
}

/** Filters accepted by `GET /v1/log/ip/{ip_address}`. */
export interface IpLogParams {
  dataset?: string;
  loggedAfter?: number;
}

/** Filters accepted by the origin analysis endpoints. */
export interface OriginAnalysisParams {
  query: string;
  interval: "HOURLY";
  fromTimestamp: number;
  toTimestamp?: number;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
