/**
 * Zero-dependency TypeScript SDK for the eBay Taxonomy API
 * (`apisguru-apis-ebay.com-commerce-taxonomy-v1.0.0-swagger`).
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
  { method: "GET", path: "/category_tree/{category_tree_id}", operationId: "getCategoryTree" },
  { method: "GET", path: "/category_tree/{category_tree_id}/fetch_item_aspects", operationId: "fetchItemAspects" },
  { method: "GET", path: "/category_tree/{category_tree_id}/get_category_subtree", operationId: "getCategorySubtree" },
  {
    method: "GET",
    path: "/category_tree/{category_tree_id}/get_category_suggestions",
    operationId: "getCategorySuggestions",
  },
  {
    method: "GET",
    path: "/category_tree/{category_tree_id}/get_compatibility_properties",
    operationId: "getCompatibilityProperties",
  },
  {
    method: "GET",
    path: "/category_tree/{category_tree_id}/get_compatibility_property_values",
    operationId: "getCompatibilityPropertyValues",
  },
  {
    method: "GET",
    path: "/category_tree/{category_tree_id}/get_item_aspects_for_category",
    operationId: "getItemAspectsForCategory",
  },
  { method: "GET", path: "/get_default_category_tree_id", operationId: "getDefaultCategoryTreeId" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query-string parameter bag. */
export type QueryParams = Record<string, QueryValue>;

/** Path-template parameter bag. */
export type PathParams = Record<string, string | number>;

/** This type contains information about a particular eBay category. */
export interface Category {
  readonly categoryId?: string;
  readonly categoryName?: string;
}

/** A node of a category tree or subtree hierarchy. */
export interface CategoryTreeNode {
  readonly category?: Category;
  readonly categoryTreeNodeLevel?: number;
  readonly childCategoryTreeNodes?: readonly CategoryTreeNode[];
  readonly leafCategoryTreeNode?: boolean;
  readonly parentCategoryTreeNodeHref?: string;
}

/** Information about all nodes of a specified eBay category tree. */
export interface CategoryTree {
  readonly applicableMarketplaceIds?: readonly string[];
  readonly categoryTreeId?: string;
  readonly categoryTreeVersion?: string;
  readonly rootCategoryNode?: CategoryTreeNode;
}

/** A subtree of a category tree: a non-root node and all of its descendants. */
export interface CategorySubtree {
  readonly categorySubtreeNode?: CategoryTreeNode;
  readonly categoryTreeId?: string;
  readonly categoryTreeVersion?: string;
}

/** Identifying information for the category tree of an eBay marketplace. */
export interface BaseCategoryTree {
  readonly categoryTreeId?: string;
  readonly categoryTreeVersion?: string;
}

/** A reference to one of the ancestors of a suggested category. */
export interface AncestorReference {
  readonly categoryId?: string;
  readonly categoryName?: string;
  readonly categorySubtreeNodeHref?: string;
  readonly categoryTreeNodeLevel?: number;
}

/** A suggested category tree leaf node plus its ancestry. */
export interface CategorySuggestion {
  readonly category?: Category;
  readonly categoryTreeNodeAncestors?: readonly AncestorReference[];
  readonly categoryTreeNodeLevel?: number;
  readonly relevancy?: string;
}

/** The `getCategorySuggestions` response payload. */
export interface CategorySuggestionResponse {
  readonly categorySuggestions?: readonly CategorySuggestion[];
  readonly categoryTreeId?: string;
  readonly categoryTreeVersion?: string;
}

/** Constraints on the occurrence of an aspect value. */
export interface ValueConstraint {
  readonly applicableForLocalizedAspectName?: string;
  readonly applicableForLocalizedAspectValues?: readonly string[];
}

/** A valid value for an aspect, with constraints on its occurrence. */
export interface AspectValue {
  readonly localizedValue?: string;
  readonly valueConstraints?: readonly ValueConstraint[];
}

/** Formatting, occurrence and support information for an aspect. */
export interface AspectConstraint {
  readonly aspectApplicableTo?: readonly string[];
  readonly aspectDataType?: string;
  readonly aspectEnabledForVariations?: boolean;
  readonly aspectFormat?: string;
  readonly aspectMaxLength?: number;
  readonly aspectMode?: string;
  readonly aspectRequired?: boolean;
  readonly aspectUsage?: string;
  readonly expectedRequiredByDate?: string;
  readonly itemToAspectCardinality?: string;
}

/** The relevance of an aspect, when buyer-demand data is available. */
export interface RelevanceIndicator {
  readonly searchCount?: number;
}

/** An item attribute appropriate or necessary for a leaf category. */
export interface Aspect {
  readonly aspectConstraint?: AspectConstraint;
  readonly aspectValues?: readonly AspectValue[];
  readonly localizedAspectName?: string;
  readonly relevanceIndicator?: RelevanceIndicator;
}

/** Container for the `getItemAspectsForCategory` response payload. */
export interface AspectMetadata {
  readonly aspects?: readonly Aspect[];
}

/** A category paired with the aspects used to describe its items. */
export interface CategoryAspect {
  readonly aspects?: readonly Aspect[];
  readonly category?: Category;
}

/** The `fetchItemAspects` response payload. */
export interface GetCategoriesAspectResponse {
  readonly categoryAspects?: readonly CategoryAspect[];
  readonly categoryTreeId?: string;
  readonly categoryTreeVersion?: string;
}

/** A compatible vehicle property applicable to a marketplace and category. */
export interface CompatibilityProperty {
  readonly localizedName?: string;
  readonly name?: string;
}

/** The `getCompatibilityProperties` response payload. */
export interface GetCompatibilityMetadataResponse {
  readonly compatibilityProperties?: readonly CompatibilityProperty[];
}

/** One compatible vehicle property value. */
export interface CompatibilityPropertyValue {
  readonly value?: string;
}

/** The `getCompatibilityPropertyValues` response payload. */
export interface GetCompatibilityPropertyValuesResponse {
  readonly compatibilityPropertyValues?: readonly CompatibilityPropertyValue[];
}

/** A name/value pair describing an error condition. */
export interface ErrorParameter {
  readonly name?: string;
  readonly value?: string;
}

/** The fields that can be returned in an eBay API error. */
export interface ErrorInfo {
  readonly category?: string;
  readonly domain?: string;
  readonly errorId?: number;
  readonly inputRefIds?: readonly string[];
  readonly longMessage?: string;
  readonly message?: string;
  readonly outputRefIds?: readonly string[];
  readonly parameters?: readonly ErrorParameter[];
  readonly subdomain?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 application access token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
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
  readonly signal?: AbortSignal;
  /** Overrides the client timeout for this call only. */
  readonly timeoutMs?: number;
  /** Extra headers for this call only. */
  readonly headers?: Record<string, string>;
}

/** Options for {@link OrchidClient.getDefaultCategoryTreeId}. */
export interface DefaultCategoryTreeOptions extends RequestOptions {
  /** Value of the `Accept-Language` request header. */
  readonly acceptLanguage?: string;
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

const DEFAULT_BASE_URL = "https://api.ebay.com/commerce/taxonomy/v1";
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

function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

/**
 * Typed client for the eBay Taxonomy API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.EBAY_TOKEN });
 * const tree = await client.getCategoryTree("0");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: QueryParams): URL {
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
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /category_tree/{category_tree_id}` - the complete category tree. */
  async getCategoryTree(categoryTreeId: string, options: RequestOptions = {}): Promise<CategoryTree> {
    return this.request<CategoryTree>("GET", "/category_tree/{category_tree_id}", {
      pathParams: { category_tree_id: categoryTreeId },
      ...options,
    });
  }

  /** `GET /category_tree/{category_tree_id}/fetch_item_aspects` - aspects for all leaf categories. */
  async fetchItemAspects(
    categoryTreeId: string,
    options: RequestOptions = {}
  ): Promise<GetCategoriesAspectResponse> {
    return this.request<GetCategoriesAspectResponse>(
      "GET",
      "/category_tree/{category_tree_id}/fetch_item_aspects",
      { pathParams: { category_tree_id: categoryTreeId }, ...options }
    );
  }

  /** `GET /category_tree/{category_tree_id}/get_category_subtree` - the subtree below a category. */
  async getCategorySubtree(
    categoryTreeId: string,
    categoryId: string,
    options: RequestOptions = {}
  ): Promise<CategorySubtree> {
    return this.request<CategorySubtree>("GET", "/category_tree/{category_tree_id}/get_category_subtree", {
      pathParams: { category_tree_id: categoryTreeId },
      query: { category_id: categoryId },
      ...options,
    });
  }

  /** `GET /category_tree/{category_tree_id}/get_category_suggestions` - categories for keywords. */
  async getCategorySuggestions(
    categoryTreeId: string,
    q: string,
    options: RequestOptions = {}
  ): Promise<CategorySuggestionResponse> {
    return this.request<CategorySuggestionResponse>(
      "GET",
      "/category_tree/{category_tree_id}/get_category_suggestions",
      { pathParams: { category_tree_id: categoryTreeId }, query: { q }, ...options }
    );
  }

  /** `GET /category_tree/{category_tree_id}/get_compatibility_properties` - vehicle aspects. */
  async getCompatibilityProperties(
    categoryTreeId: string,
    categoryId: string,
    options: RequestOptions = {}
  ): Promise<GetCompatibilityMetadataResponse> {
    return this.request<GetCompatibilityMetadataResponse>(
      "GET",
      "/category_tree/{category_tree_id}/get_compatibility_properties",
      { pathParams: { category_tree_id: categoryTreeId }, query: { category_id: categoryId }, ...options }
    );
  }

  /** `GET /category_tree/{category_tree_id}/get_compatibility_property_values` - vehicle aspect values. */
  async getCompatibilityPropertyValues(
    categoryTreeId: string,
    categoryId: string,
    compatibilityProperty: string,
    filter?: string,
    options: RequestOptions = {}
  ): Promise<GetCompatibilityPropertyValuesResponse> {
    return this.request<GetCompatibilityPropertyValuesResponse>(
      "GET",
      "/category_tree/{category_tree_id}/get_compatibility_property_values",
      {
        pathParams: { category_tree_id: categoryTreeId },
        query: { category_id: categoryId, compatibility_property: compatibilityProperty, filter },
        ...options,
      }
    );
  }

  /** `GET /category_tree/{category_tree_id}/get_item_aspects_for_category` - aspects of a leaf category. */
  async getItemAspectsForCategory(
    categoryTreeId: string,
    categoryId: string,
    options: RequestOptions = {}
  ): Promise<AspectMetadata> {
    return this.request<AspectMetadata>("GET", "/category_tree/{category_tree_id}/get_item_aspects_for_category", {
      pathParams: { category_tree_id: categoryTreeId },
      query: { category_id: categoryId },
      ...options,
    });
  }

  /** `GET /get_default_category_tree_id` - the default tree of a marketplace. */
  async getDefaultCategoryTreeId(
    marketplaceId: string,
    options: DefaultCategoryTreeOptions = {}
  ): Promise<BaseCategoryTree> {
    const { acceptLanguage, ...rest } = options;
    const headers =
      acceptLanguage === undefined ? rest.headers : { ...rest.headers, "Accept-Language": acceptLanguage };
    return this.request<BaseCategoryTree>("GET", "/get_default_category_tree_id", {
      query: { marketplace_id: marketplaceId },
      ...rest,
      headers,
    });
  }

  /** Execute a request against an endpoint with retries, timeouts and typed decoding. */
  async request<T>(
    method: string,
    pathTemplate: string,
    opts: RequestOptions & { readonly pathParams?: PathParams; readonly query?: QueryParams } = {}
  ): Promise<T> {
    const path = opts.pathParams ? fillPath(pathTemplate, opts.pathParams) : pathTemplate;
    const url = this.buildUrl(path, opts.query);
    const timeout = opts.timeoutMs ?? this.timeoutMs;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeout);
      const forwardAbort = (): void => controller.abort();
      opts.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(opts.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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
        opts.signal?.removeEventListener("abort", forwardAbort);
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
