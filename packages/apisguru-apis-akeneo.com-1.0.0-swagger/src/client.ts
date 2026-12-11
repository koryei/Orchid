/**
 * Zero-dependency TypeScript SDK for the Akeneo PIM REST API
 * (`apisguru-apis-akeneo.com-1.0.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `AbortController` and
 * `ReadableStream`-free text/JSON helpers, so it runs on Bun, Node 18+, Deno,
 * Cloudflare Workers and any other WHATWG-compliant runtime.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Operation table generated from the OpenAPI document's `paths` object. */
const OPERATIONS: readonly (readonly [string, string, string])[] = [
  ["POST", "/api/oauth/v1/token", "post_token"],
  ["GET", "/api/rest/v1", "get_endpoints"],
  ["GET", "/api/rest/v1/asset-categories", "get_asset_categories"],
  ["POST", "/api/rest/v1/asset-categories", "post_asset_categories"],
  ["PATCH", "/api/rest/v1/asset-categories", "patch_asset_categories"],
  ["GET", "/api/rest/v1/asset-categories/{code}", "get_asset_categories__code_"],
  ["PATCH", "/api/rest/v1/asset-categories/{code}", "patch_asset_categories__code_"],
  ["GET", "/api/rest/v1/asset-families", "get_asset_families"],
  ["GET", "/api/rest/v1/asset-families/{asset_family_code}/assets", "get_assets"],
  ["PATCH", "/api/rest/v1/asset-families/{asset_family_code}/assets", "patch_assets"],
  ["GET", "/api/rest/v1/asset-families/{asset_family_code}/assets/{code}", "get_assets__code_"],
  ["PATCH", "/api/rest/v1/asset-families/{asset_family_code}/assets/{code}", "patch_asset__code_"],
  ["DELETE", "/api/rest/v1/asset-families/{asset_family_code}/assets/{code}", "delete_assets__code_"],
  ["GET", "/api/rest/v1/asset-families/{asset_family_code}/attributes", "get_asset_families__code__attributes"],
  [
    "GET",
    "/api/rest/v1/asset-families/{asset_family_code}/attributes/{attribute_code}/options",
    "get_asset_family_attributes__attribute_code__options",
  ],
  [
    "GET",
    "/api/rest/v1/asset-families/{asset_family_code}/attributes/{attribute_code}/options/{code}",
    "get_asset_attributes__attribute_code__options__code_",
  ],
  [
    "PATCH",
    "/api/rest/v1/asset-families/{asset_family_code}/attributes/{attribute_code}/options/{code}",
    "patch_asset_attributes__attribute_code__options__code_",
  ],
  ["GET", "/api/rest/v1/asset-families/{asset_family_code}/attributes/{code}", "get_asset_family_attributes__code_"],
  ["PATCH", "/api/rest/v1/asset-families/{asset_family_code}/attributes/{code}", "patch_asset_family_attributes__code_"],
  ["GET", "/api/rest/v1/asset-families/{code}", "get_asset_family__code_"],
  ["PATCH", "/api/rest/v1/asset-families/{code}", "patch_asset_family__code_"],
  ["POST", "/api/rest/v1/asset-media-files", "post_asset_media_files"],
  ["GET", "/api/rest/v1/asset-media-files/{code}", "get_asset_media_files__code"],
  ["GET", "/api/rest/v1/asset-tags", "get_asset_tags"],
  ["GET", "/api/rest/v1/asset-tags/{code}", "get_asset_tags__code_"],
  ["PATCH", "/api/rest/v1/asset-tags/{code}", "patch_asset_tags__code_"],
  ["GET", "/api/rest/v1/assets", "get_pam_assets"],
  ["POST", "/api/rest/v1/assets", "post_pam_assets"],
  ["PATCH", "/api/rest/v1/assets", "patch_pam_assets"],
  ["GET", "/api/rest/v1/assets/{asset_code}/reference-files/{locale_code}", "get_reference_files__locale_code_"],
  ["POST", "/api/rest/v1/assets/{asset_code}/reference-files/{locale_code}", "post_reference_files__locale_code_"],
  [
    "GET",
    "/api/rest/v1/assets/{asset_code}/reference-files/{locale_code}/download",
    "get_reference_files__channel_code__locale_code__download",
  ],
  [
    "GET",
    "/api/rest/v1/assets/{asset_code}/variation-files/{channel_code}/{locale_code}",
    "get_variation_files__channel_code__locale_code",
  ],
  [
    "POST",
    "/api/rest/v1/assets/{asset_code}/variation-files/{channel_code}/{locale_code}",
    "post_variation_files__channel_code__locale_code_",
  ],
  [
    "GET",
    "/api/rest/v1/assets/{asset_code}/variation-files/{channel_code}/{locale_code}/download",
    "get_variation_files__channel_code__locale_code__download",
  ],
  ["GET", "/api/rest/v1/assets/{code}", "get_pam_assets__code_"],
  ["PATCH", "/api/rest/v1/assets/{code}", "patch_pam_assets__code_"],
  ["GET", "/api/rest/v1/association-types", "association_types_get_list"],
  ["POST", "/api/rest/v1/association-types", "association_types_post"],
  ["PATCH", "/api/rest/v1/association-types", "several_association_types_patch"],
  ["GET", "/api/rest/v1/association-types/{code}", "association_types_get"],
  ["PATCH", "/api/rest/v1/association-types/{code}", "association_types_patch"],
  ["GET", "/api/rest/v1/attribute-groups", "attribute_groups_get_list"],
  ["POST", "/api/rest/v1/attribute-groups", "attribute_groups_post"],
  ["PATCH", "/api/rest/v1/attribute-groups", "several_attribute_groups_patch"],
  ["GET", "/api/rest/v1/attribute-groups/{code}", "attribute_groups_get"],
  ["PATCH", "/api/rest/v1/attribute-groups/{code}", "attribute_groups_patch"],
  ["GET", "/api/rest/v1/attributes", "get_attributes"],
  ["POST", "/api/rest/v1/attributes", "post_attributes"],
  ["PATCH", "/api/rest/v1/attributes", "patch_attributes"],
  ["GET", "/api/rest/v1/attributes/{attribute_code}/options", "get_attributes__attribute_code__options"],
  ["POST", "/api/rest/v1/attributes/{attribute_code}/options", "post_attributes__attribute_code__options"],
  ["PATCH", "/api/rest/v1/attributes/{attribute_code}/options", "patch_attributes__attribute_code__options"],
  ["GET", "/api/rest/v1/attributes/{attribute_code}/options/{code}", "get_attributes__attribute_code__options__code_"],
  ["PATCH", "/api/rest/v1/attributes/{attribute_code}/options/{code}", "patch_attributes__attribute_code__options__code_"],
  ["GET", "/api/rest/v1/attributes/{code}", "get_attributes__code_"],
  ["PATCH", "/api/rest/v1/attributes/{code}", "patch_attributes__code_"],
  ["GET", "/api/rest/v1/catalogs", "get_app_catalogs"],
  ["POST", "/api/rest/v1/catalogs", "post_app_catalog"],
  ["GET", "/api/rest/v1/catalogs/{id}", "get_app_catalog"],
  ["PATCH", "/api/rest/v1/catalogs/{id}", "patch_app_catalog"],
  ["DELETE", "/api/rest/v1/catalogs/{id}", "delete_app_catalog"],
  ["GET", "/api/rest/v1/catalogs/{id}/mapped-products", "get_app_catalog_mapped_products"],
  ["GET", "/api/rest/v1/catalogs/{id}/mapping-schemas/product", "get_app_catalogs_mapping_schema_product"],
  ["PUT", "/api/rest/v1/catalogs/{id}/mapping-schemas/product", "put_app_catalogs_mapping_schema_product"],
  ["DELETE", "/api/rest/v1/catalogs/{id}/mapping-schemas/product", "delete_app_catalogs_mapping_schema_product"],
  ["GET", "/api/rest/v1/catalogs/{id}/product-uuids", "get_app_catalog_product_uuids"],
  ["GET", "/api/rest/v1/catalogs/{id}/products", "get_app_catalog_products"],
  ["GET", "/api/rest/v1/catalogs/{id}/products/{uuid}", "get_app_catalog_products_uuid"],
  ["GET", "/api/rest/v1/categories", "get_categories"],
  ["POST", "/api/rest/v1/categories", "post_categories"],
  ["PATCH", "/api/rest/v1/categories", "patch_categories"],
  ["GET", "/api/rest/v1/categories/{code}", "get_categories__code_"],
  ["PATCH", "/api/rest/v1/categories/{code}", "patch_categories__code_"],
  ["GET", "/api/rest/v1/category-media-files/{code}/download", "get_category_media_files__code__download"],
  ["GET", "/api/rest/v1/channels", "get_channels"],
  ["POST", "/api/rest/v1/channels", "channels_post"],
  ["PATCH", "/api/rest/v1/channels", "several_channels_patch"],
  ["GET", "/api/rest/v1/channels/{code}", "get_channels__code_"],
  ["PATCH", "/api/rest/v1/channels/{code}", "channels_patch"],
  ["GET", "/api/rest/v1/currencies", "currencies_get_list"],
  ["GET", "/api/rest/v1/currencies/{code}", "currencies_get"],
  ["GET", "/api/rest/v1/families", "get_families"],
  ["POST", "/api/rest/v1/families", "post_families"],
  ["PATCH", "/api/rest/v1/families", "patch_families"],
  ["GET", "/api/rest/v1/families/{code}", "get_families__code_"],
  ["PATCH", "/api/rest/v1/families/{code}", "patch_families__code_"],
  ["GET", "/api/rest/v1/families/{family_code}/variants", "get_families__family_code__variants"],
  ["POST", "/api/rest/v1/families/{family_code}/variants", "post_families__family_code__variants"],
  ["PATCH", "/api/rest/v1/families/{family_code}/variants", "patch_families__family_code__variants"],
  ["GET", "/api/rest/v1/families/{family_code}/variants/{code}", "get_families__family_code__variants__code__"],
  ["PATCH", "/api/rest/v1/families/{family_code}/variants/{code}", "patch_families__family_code__variants__code__"],
  ["GET", "/api/rest/v1/locales", "get_locales"],
  ["GET", "/api/rest/v1/locales/{code}", "get_locales__code_"],
  ["GET", "/api/rest/v1/measure-families", "measure_families_get_list"],
  ["GET", "/api/rest/v1/measure-families/{code}", "measure_families_get"],
  ["GET", "/api/rest/v1/measurement-families", "measurement_families_get_list"],
  ["PATCH", "/api/rest/v1/measurement-families", "patch_measurement_families"],
  ["GET", "/api/rest/v1/media-files", "get_media_files"],
  ["POST", "/api/rest/v1/media-files", "post_media_files"],
  ["GET", "/api/rest/v1/media-files/{code}", "get_media_files__code_"],
  ["GET", "/api/rest/v1/media-files/{code}/download", "get_media_files__code__download"],
  ["GET", "/api/rest/v1/product-models", "get_product_models"],
  ["POST", "/api/rest/v1/product-models", "post_product_models"],
  ["PATCH", "/api/rest/v1/product-models", "patch_product_models"],
  ["GET", "/api/rest/v1/product-models/{code}", "get_product_models__code_"],
  ["PATCH", "/api/rest/v1/product-models/{code}", "patch_product_models__code_"],
  ["DELETE", "/api/rest/v1/product-models/{code}", "delete_product_models__code_"],
  ["GET", "/api/rest/v1/product-models/{code}/draft", "get_product_model_draft__code_"],
  ["POST", "/api/rest/v1/product-models/{code}/proposal", "post_product_model_proposal"],
  ["GET", "/api/rest/v1/products", "get_products"],
  ["POST", "/api/rest/v1/products", "post_products"],
  ["PATCH", "/api/rest/v1/products", "patch_products"],
  ["GET", "/api/rest/v1/products-uuid", "get_products_uuid"],
  ["POST", "/api/rest/v1/products-uuid", "post_products_uuid"],
  ["PATCH", "/api/rest/v1/products-uuid", "patch_products_uuid"],
  ["GET", "/api/rest/v1/products-uuid/{uuid}", "get_products_uuid__uuid_"],
  ["PATCH", "/api/rest/v1/products-uuid/{uuid}", "patch_products_uuid__uuid_"],
  ["DELETE", "/api/rest/v1/products-uuid/{uuid}", "delete_products_uuid__uuid_"],
  ["GET", "/api/rest/v1/products-uuid/{uuid}/draft", "get_draft_uuid__uuid_"],
  ["POST", "/api/rest/v1/products-uuid/{uuid}/proposal", "post_proposal_uuid"],
  ["GET", "/api/rest/v1/products/{code}", "get_products__code_"],
  ["PATCH", "/api/rest/v1/products/{code}", "patch_products__code_"],
  ["DELETE", "/api/rest/v1/products/{code}", "delete_products__code_"],
  ["GET", "/api/rest/v1/products/{code}/draft", "get_draft__code_"],
  ["POST", "/api/rest/v1/products/{code}/proposal", "post_proposal"],
  ["GET", "/api/rest/v1/published-products", "get_published_products"],
  ["GET", "/api/rest/v1/published-products/{code}", "get_published_products__code_"],
  ["GET", "/api/rest/v1/reference-entities", "get_reference_entities"],
  ["POST", "/api/rest/v1/reference-entities-media-files", "post_reference_entity_media_files"],
  ["GET", "/api/rest/v1/reference-entities-media-files/{code}", "get_reference_entity_media_files__code"],
  ["GET", "/api/rest/v1/reference-entities/{code}", "get_reference_entities__code_"],
  ["PATCH", "/api/rest/v1/reference-entities/{code}", "patch_reference_entity__code_"],
  ["GET", "/api/rest/v1/reference-entities/{reference_entity_code}/attributes", "get_reference_entities__code__attributes"],
  [
    "GET",
    "/api/rest/v1/reference-entities/{reference_entity_code}/attributes/{attribute_code}/options",
    "get_reference_entity_attributes__attribute_code__options",
  ],
  [
    "GET",
    "/api/rest/v1/reference-entities/{reference_entity_code}/attributes/{attribute_code}/options/{code}",
    "get_reference_entity_attributes__attribute_code__options__code_",
  ],
  [
    "PATCH",
    "/api/rest/v1/reference-entities/{reference_entity_code}/attributes/{attribute_code}/options/{code}",
    "patch_reference_entity_attributes__attribute_code__options__code_",
  ],
  ["GET", "/api/rest/v1/reference-entities/{reference_entity_code}/attributes/{code}", "get_reference_entity_attributes__code_"],
  [
    "PATCH",
    "/api/rest/v1/reference-entities/{reference_entity_code}/attributes/{code}",
    "patch_reference_entity_attributes__code_",
  ],
  ["GET", "/api/rest/v1/reference-entities/{reference_entity_code}/records", "get_reference_entity_records"],
  ["PATCH", "/api/rest/v1/reference-entities/{reference_entity_code}/records", "patch_reference_entity_records"],
  ["GET", "/api/rest/v1/reference-entities/{reference_entity_code}/records/{code}", "get_reference_entity_records__code_"],
  ["PATCH", "/api/rest/v1/reference-entities/{reference_entity_code}/records/{code}", "patch_reference_entity_records__code_"],
  ["GET", "/api/rest/v1/system-information", "get_system_information"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Methods supported by the SDK. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query parameters shared by the paginated Akeneo collection endpoints. */
export interface PaginationParams {
  page?: number;
  limit?: number;
  with_count?: boolean;
  search_after?: string;
  pagination_type?: "page" | "search_after";
}

/** Query parameters shared by the product / product-model endpoints. */
export interface ProductQueryParams extends PaginationParams {
  search?: string;
  scope?: string;
  locales?: string;
  attributes?: string;
  with_attribute_options?: boolean;
  with_quality_scores?: boolean;
  with_completenesses?: boolean;
}

/** Query parameters accepted by the catalog product endpoints. */
export interface CatalogQueryParams {
  search_after?: string;
  limit?: number;
  updated_before?: string;
  updated_after?: string;
}

/** Per-operation arguments: path params, query params and an optional body. */
export interface CallArgs {
  /** Values substituted into `{placeholder}` segments of the path template. */
  path?: Record<string, string | number>;
  /** Query-string parameters; `undefined`, `null` and `""` values are skipped. */
  query?: Record<string, QueryValue>;
  /** JSON request body (objects are serialized, strings pass through verbatim). */
  body?: unknown;
  /** Raw request body, sent as-is (used for media uploads). */
  rawBody?: BodyInit;
  /** Extra headers merged into this call only. */
  headers?: Record<string, string>;
  /** Abort signal forwarded to the underlying fetch call. */
  signal?: AbortSignal;
}

/** Parsed response returned by {@link OrchidClient.call}. */
export interface ApiResponse<T = unknown> {
  readonly status: number;
  readonly headers: Headers;
  readonly data: T;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the public Akeneo demo host. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** HTTP Basic credentials (`client_id:secret`), base64-encoded internally. */
  basicAuth?: { username: string; password: string };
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

const DEFAULT_BASE_URL = "https://demo.akeneo.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM_RE = /\{([A-Za-z0-9_]+)\}/g;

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

function encodeBasic(username: string, password: string): string {
  return btoa(`${username}:${password}`);
}

function parseBody(text: string, ok: boolean, contentType: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (contentType.includes("json") || /^\s*[[{]/.test(text)) {
    try {
      return JSON.parse(text);
    } catch {
      if (ok) {
        throw new ApiError("Malformed JSON response", 200, text);
      }
      return text;
    }
  }
  return text;
}

/**
 * Build the concrete path for a template, percent-encoding every parameter
 * value and rejecting missing or unknown parameters.
 */
function fillPath(template: string, params: Record<string, string | number>): string {
  const used = new Set<string>();
  const path = template.replace(PATH_PARAM_RE, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter "${name}" for ${template}`);
    }
    used.add(name);
    return encodeURIComponent(String(value));
  });
  for (const key of Object.keys(params)) {
    if (!used.has(key)) {
      throw new Error(`Unknown path parameter "${key}" for ${template}`);
    }
  }
  return path;
}

/**
 * Typed client for the Akeneo PIM REST API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AKENEO_TOKEN });
 * const channels = await client.call("GET", "/api/rest/v1/channels");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly basicAuth: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.basicAuth = options.basicAuth ? encodeBasic(options.basicAuth.username, options.basicAuth.password) : undefined;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Header set sent with every request. */
  authHeaders(): Record<string, string> {
    const out: Record<string, string> = { Accept: "application/json" };
    if (this.basicAuth) {
      out.Authorization = `Basic ${this.basicAuth}`;
    } else if (this.accessToken) {
      out.Authorization = `Bearer ${this.accessToken}`;
    }
    return out;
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

  /**
   * Execute one OpenAPI operation.
   *
   * @param method HTTP method of the operation.
   * @param path Path template exactly as declared in the OpenAPI document.
   * @param args Path/query/body arguments for this call.
   */
  async call<T = unknown>(method: HttpMethod, path: string, args: CallArgs = {}): Promise<T> {
    const response = await this.request(method, path, args);
    return response.data as T;
  }

  /** Like {@link OrchidClient.call} but returns the status and headers too. */
  async request<T = unknown>(method: HttpMethod, path: string, args: CallArgs = {}): Promise<ApiResponse<T>> {
    const concretePath = fillPath(path, args.path ?? {});
    const url = this.buildUrl(concretePath, args.query);

    let payload: BodyInit | undefined = args.rawBody;
    if (payload === undefined && args.body !== undefined) {
      payload = typeof args.body === "string" ? args.body : JSON.stringify(args.body);
    }

    let lastError: Error = new Error(`Request failed: ${method} ${path}`);
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      args.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.authHeaders())) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(args.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (payload !== undefined && !headers.has("Content-Type")) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: method === "GET" ? undefined : payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const contentType = response.headers.get("Content-Type") ?? "";
        const parsed = parseBody(text, response.ok, contentType);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed as T };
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
        lastError = error instanceof Error ? error : new Error(String(error));
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw lastError;
      } finally {
        clearTimeout(timer);
        args.signal?.removeEventListener("abort", forwardAbort);
      }
    }
    throw lastError;
  }

  /** Resolve the backoff delay for a retryable response. */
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
