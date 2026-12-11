/**
 * Zero-dependency TypeScript SDK for the BigOven partner API
 * (`apisguru-apis-bigoven.com-partner-openapi`).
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
export const SDK_ENDPOINTS: readonly EndpointSpec[] = `GET /collection/{id} Collection_GetCollection
GET /collection/{id}/meta Collection_GetCollectionMeta
GET /collections Collection_Collections
DELETE /grocerylist GroceryList_Delete
GET /grocerylist GroceryList_Get
POST /grocerylist/clearcheckedlines GroceryList_GroceryListRemoveMarkedItems
POST /grocerylist/department GroceryList_Department
POST /grocerylist/item post_/grocerylist/item
DELETE /grocerylist/item/{guid} GroceryList_DeleteItemByGuid
PUT /grocerylist/item/{guid} GroceryList_GroceryListItemGuid
POST /grocerylist/line GroceryList_Post
POST /grocerylist/recipe GroceryList_AddRecipe
POST /grocerylist/sync GroceryList_PostGroceryListSync
POST /image/avatar Images_UploadUserAvatar
GET /me Me_Index
PUT /me Me_PutMe
PUT /me/personal Me_PutMePersonal
PUT /me/preferences Me_PutMePreferences
GET /me/preferences/options Me_GetOptions
PUT /me/profile put_/me/profile
GET /me/skinny Me_Skinny
POST /recipe Recipe_Post
PUT /recipe Recipe_Put
GET /recipe/autocomplete Recipe_AutoComplete
GET /recipe/autocomplete/all Recipe_AutoCompleteAllRecipes
GET /recipe/autocomplete/mine Recipe_AutoCompleteMyRecipes
GET /recipe/categories Recipe_Categories
GET /recipe/get/active/recipe Recipe_GetActiveRecipe
POST /recipe/get/saved/step Recipe_GetStep
POST /recipe/get/step/number Recipe_GetStepNumber
GET /recipe/photos/pending Images_GetPendingByUser
POST /recipe/post/step Recipe_GetSteps
DELETE /recipe/review/replies/{replyId} Review_DeleteReply
PUT /recipe/review/replies/{replyId} Review_PutReply
GET /recipe/review/{reviewId} get_/recipe/review/{reviewId}
PUT /recipe/review/{reviewId} Review_Put
GET /recipe/review/{reviewId}/replies Review_GetReplies
POST /recipe/review/{reviewId}/replies Review_PostReply
POST /recipe/scan Recipe_Scan
GET /recipe/steps/{id} Recipe_GetRecipeWithSteps
DELETE /recipe/{id} Recipe_Delete
GET /recipe/{id} Recipe_Get
GET /recipe/{id}/zap Recipe_ZapRecipe
POST /recipe/{recipeId}/feedback Recipe_Feedback
POST /recipe/{recipeId}/image Images_UploadRecipeImage
GET /recipe/{recipeId}/images Images_Get
POST /recipe/{recipeId}/note Note_Post
DELETE /recipe/{recipeId}/note/{noteId} Note_Delete
GET /recipe/{recipeId}/note/{noteId} Note_Get
PUT /recipe/{recipeId}/note/{noteId} Note_Put
GET /recipe/{recipeId}/notes Note_GetNotes
GET /recipe/{recipeId}/photos Images_GetRecipePhotos
GET /recipe/{recipeId}/related Recipe_Related
GET /recipe/{recipeId}/review get_/recipe/{recipeId}/review
POST /recipe/{recipeId}/review Review_Post
DELETE /recipe/{recipeId}/review/{reviewId} Review_Delete
GET /recipe/{recipeId}/review/{reviewId} Review_Get
PUT /recipe/{recipeId}/review/{reviewId} Review_PutLegacy
GET /recipe/{recipeId}/reviews Review_GetReviews
GET /recipe/{recipeId}/scans Images_GetScanImages
GET /recipes Recipe_RecipeSearch
GET /recipes/random Recipe_GetRandomRecipe
GET /recipes/raves Recipe_Raves
GET /recipes/recentviews Recipe_RecentViews
GET /recipes/top25random Recipe_RecipeSearchRandom
GET /recipes/{id} Recipe_GetV2`
  .split("\n")
  .map((line) => {
    const [method = "", path = "", operationId = ""] = line.split(" ");
    return { method, path, operationId };
  });

/** Any JSON value returned by the BigOven API. */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query-string parameters of a request. */
export type QueryParams = Record<string, QueryValue>;

/** Path parameter values of a request. */
export type PathParams = Record<string, string | number>;

/** Paging parameters shared by most list endpoints. */
export type PagingQuery = {
  /** results per page */
  rpp?: number;
  /** page number (starting with 1) */
  pg?: number;
} & QueryParams;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `X-BigOven-API-Key` header. */
  apiKey?: string;
  /** Optional Basic authentication credentials (`user:password`). */
  basicAuth?: string;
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

const DEFAULT_BASE_URL = "https://api2.bigoven.com";
const RETRYABLE = new Set<number>([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function header(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value == null) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

/**
 * Typed client for the BigOven partner API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.BIGOVEN_API_KEY });
 * const recipe = await client.request("GET", "/recipe/{id}", { id: 1234 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly auth: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.auth = options.basicAuth;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: QueryParams = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value != null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Perform one OpenAPI operation with retries, timeouts and typed JSON parsing. */
  async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: PathParams = {},
    query: QueryParams = {},
    body?: Json,
    options: RequestOptions = {}
  ): Promise<T> {
    const path = fillPath(pathTemplate, pathParams);
    const url = this.buildUrl(path, query);
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, header(value));
        }
        headers.set("Accept", "application/json");
        if (this.apiKey) {
          headers.set("X-BigOven-API-Key", header(this.apiKey));
        }
        if (this.auth) {
          headers.set("Authorization", `Basic ${btoa(header(this.auth))}`);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
