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
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/collection/{id}", operationId: "Collection_GetCollection" },
  { method: "GET", path: "/collection/{id}/meta", operationId: "Collection_GetCollectionMeta" },
  { method: "GET", path: "/collections", operationId: "Collection_Collections" },
  { method: "DELETE", path: "/grocerylist", operationId: "GroceryList_Delete" },
  { method: "GET", path: "/grocerylist", operationId: "GroceryList_Get" },
  {
    method: "POST",
    path: "/grocerylist/clearcheckedlines",
    operationId: "GroceryList_GroceryListRemoveMarkedItems",
  },
  { method: "POST", path: "/grocerylist/department", operationId: "GroceryList_Department" },
  { method: "POST", path: "/grocerylist/item", operationId: "post_/grocerylist/item" },
  { method: "DELETE", path: "/grocerylist/item/{guid}", operationId: "GroceryList_DeleteItemByGuid" },
  { method: "PUT", path: "/grocerylist/item/{guid}", operationId: "GroceryList_GroceryListItemGuid" },
  { method: "POST", path: "/grocerylist/line", operationId: "GroceryList_Post" },
  { method: "POST", path: "/grocerylist/recipe", operationId: "GroceryList_AddRecipe" },
  { method: "POST", path: "/grocerylist/sync", operationId: "GroceryList_PostGroceryListSync" },
  { method: "POST", path: "/image/avatar", operationId: "Images_UploadUserAvatar" },
  { method: "GET", path: "/me", operationId: "Me_Index" },
  { method: "PUT", path: "/me", operationId: "Me_PutMe" },
  { method: "PUT", path: "/me/personal", operationId: "Me_PutMePersonal" },
  { method: "PUT", path: "/me/preferences", operationId: "Me_PutMePreferences" },
  { method: "GET", path: "/me/preferences/options", operationId: "Me_GetOptions" },
  { method: "PUT", path: "/me/profile", operationId: "put_/me/profile" },
  { method: "GET", path: "/me/skinny", operationId: "Me_Skinny" },
  { method: "POST", path: "/recipe", operationId: "Recipe_Post" },
  { method: "PUT", path: "/recipe", operationId: "Recipe_Put" },
  { method: "GET", path: "/recipe/autocomplete", operationId: "Recipe_AutoComplete" },
  { method: "GET", path: "/recipe/autocomplete/all", operationId: "Recipe_AutoCompleteAllRecipes" },
  { method: "GET", path: "/recipe/autocomplete/mine", operationId: "Recipe_AutoCompleteMyRecipes" },
  { method: "GET", path: "/recipe/categories", operationId: "Recipe_Categories" },
  { method: "GET", path: "/recipe/get/active/recipe", operationId: "Recipe_GetActiveRecipe" },
  { method: "POST", path: "/recipe/get/saved/step", operationId: "Recipe_GetStep" },
  { method: "POST", path: "/recipe/get/step/number", operationId: "Recipe_GetStepNumber" },
  { method: "GET", path: "/recipe/photos/pending", operationId: "Images_GetPendingByUser" },
  { method: "POST", path: "/recipe/post/step", operationId: "Recipe_GetSteps" },
  { method: "DELETE", path: "/recipe/review/replies/{replyId}", operationId: "Review_DeleteReply" },
  { method: "PUT", path: "/recipe/review/replies/{replyId}", operationId: "Review_PutReply" },
  { method: "GET", path: "/recipe/review/{reviewId}", operationId: "get_/recipe/review/{reviewId}" },
  { method: "PUT", path: "/recipe/review/{reviewId}", operationId: "Review_Put" },
  { method: "GET", path: "/recipe/review/{reviewId}/replies", operationId: "Review_GetReplies" },
  { method: "POST", path: "/recipe/review/{reviewId}/replies", operationId: "Review_PostReply" },
  { method: "POST", path: "/recipe/scan", operationId: "Recipe_Scan" },
  { method: "GET", path: "/recipe/steps/{id}", operationId: "Recipe_GetRecipeWithSteps" },
  { method: "DELETE", path: "/recipe/{id}", operationId: "Recipe_Delete" },
  { method: "GET", path: "/recipe/{id}", operationId: "Recipe_Get" },
  { method: "GET", path: "/recipe/{id}/zap", operationId: "Recipe_ZapRecipe" },
  { method: "POST", path: "/recipe/{recipeId}/feedback", operationId: "Recipe_Feedback" },
  { method: "POST", path: "/recipe/{recipeId}/image", operationId: "Images_UploadRecipeImage" },
  { method: "GET", path: "/recipe/{recipeId}/images", operationId: "Images_Get" },
  { method: "POST", path: "/recipe/{recipeId}/note", operationId: "Note_Post" },
  { method: "DELETE", path: "/recipe/{recipeId}/note/{noteId}", operationId: "Note_Delete" },
  { method: "GET", path: "/recipe/{recipeId}/note/{noteId}", operationId: "Note_Get" },
  { method: "PUT", path: "/recipe/{recipeId}/note/{noteId}", operationId: "Note_Put" },
  { method: "GET", path: "/recipe/{recipeId}/notes", operationId: "Note_GetNotes" },
  { method: "GET", path: "/recipe/{recipeId}/photos", operationId: "Images_GetRecipePhotos" },
  { method: "GET", path: "/recipe/{recipeId}/related", operationId: "Recipe_Related" },
  { method: "GET", path: "/recipe/{recipeId}/review", operationId: "get_/recipe/{recipeId}/review" },
  { method: "POST", path: "/recipe/{recipeId}/review", operationId: "Review_Post" },
  {
    method: "DELETE",
    path: "/recipe/{recipeId}/review/{reviewId}",
    operationId: "Review_Delete",
  },
  { method: "GET", path: "/recipe/{recipeId}/review/{reviewId}", operationId: "Review_Get" },
  { method: "PUT", path: "/recipe/{recipeId}/review/{reviewId}", operationId: "Review_PutLegacy" },
  { method: "GET", path: "/recipe/{recipeId}/reviews", operationId: "Review_GetReviews" },
  { method: "GET", path: "/recipe/{recipeId}/scans", operationId: "Images_GetScanImages" },
  { method: "GET", path: "/recipes", operationId: "Recipe_RecipeSearch" },
  { method: "GET", path: "/recipes/random", operationId: "Recipe_GetRandomRecipe" },
  { method: "GET", path: "/recipes/raves", operationId: "Recipe_Raves" },
  { method: "GET", path: "/recipes/recentviews", operationId: "Recipe_RecentViews" },
  { method: "GET", path: "/recipes/top25random", operationId: "Recipe_RecipeSearchRandom" },
  { method: "GET", path: "/recipes/{id}", operationId: "Recipe_GetV2" },
];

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
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value === null) {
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
 * const recipe = await client.recipeGet(1234);
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly basicAuth: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.basicAuth = options.basicAuth;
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

  /** Low-level request helper used by every typed method. */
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
          headers.set("X-BigOven-API-Key", sanitizeHeaderValue(this.apiKey));
        }
        if (this.basicAuth) {
          headers.set("Authorization", `Basic ${btoa(sanitizeHeaderValue(this.basicAuth))}`);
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

  private get<T>(
    path: string,
    pathParams: PathParams = {},
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>("GET", path, pathParams, query, undefined, options);
  }

  private post<T>(
    path: string,
    pathParams: PathParams = {},
    query: QueryParams = {},
    body?: Json,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>("POST", path, pathParams, query, body, options);
  }

  private put<T>(
    path: string,
    pathParams: PathParams = {},
    query: QueryParams = {},
    body?: Json,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>("PUT", path, pathParams, query, body, options);
  }

  private del<T>(
    path: string,
    pathParams: PathParams = {},
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>("DELETE", path, pathParams, query, undefined, options);
  }

  /** `GET /collection/{id}` — Gets a recipe collection. */
  collectionGet(
    id: number,
    query: { rpp?: number; pg?: number; test?: boolean; sessionForLogging?: string } = {},
    options: RequestOptions = {}
  ): Promise<Json> {
    return this.get<Json>("/collection/{id}", { id }, query, options);
  }

  /** `GET /collection/{id}/meta` — Gets a recipe collection metadata. */
  collectionGetMeta(id: number, options: RequestOptions = {}): Promise<Json> {
    return this.get<Json>("/collection/{id}/meta", { id }, {}, options);
  }

  /** `GET /collections` — Get the list of current, seasonal recipe collections. */
  collections(query: { test?: string } = {}, options: RequestOptions = {}): Promise<Json> {
    return this.get<Json>("/collections", {}, query, options);
  }

  /** `DELETE /grocerylist` — Delete all the items on a grocery list. */
  groceryListDelete(options: RequestOptions = {}): Promise<Json> {
    return this.del<Json>("/grocerylist", {}, {}, options);
  }

  /** `GET /grocerylist` — Get the user's grocery list. */
  groceryListGet(options: RequestOptions = {}): Promise<Json> {
    return this.get<Json>("/grocerylist", {}, {}, options);
  }

  /** `POST /grocerylist/clearcheckedlines` — Clears the checked lines. */
  groceryListClearCheckedLines(options: RequestOptions = {}): Promise<Json> {
    return this.post<Json>("/grocerylist/clearcheckedlines", {}, {}, undefined, options);
  }

  /** `POST /grocerylist/department` — Departmentalize a list of strings. */
  groceryListDepartment(body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.post<Json>("/grocerylist/department", {}, {}, body, options);
  }

  /** `POST /grocerylist/item` — Add a single line item to the grocery list. */
  groceryListAddItem(body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.post<Json>("/grocerylist/item", {}, {}, body, options);
  }

  /** `DELETE /grocerylist/item/{guid}` — Delete this item assuming you own it. */
  groceryListDeleteItem(guid: string, options: RequestOptions = {}): Promise<Json> {
    return this.del<Json>("/grocerylist/item/{guid}", { guid }, {}, options);
  }

  /** `PUT /grocerylist/item/{guid}` — Update a grocery item by GUID. */
  groceryListUpdateItem(guid: string, body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.put<Json>("/grocerylist/item/{guid}", { guid }, {}, body, options);
  }

  /** `POST /grocerylist/line` — Add a single line item to the grocery list. */
  groceryListAddLine(body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.post<Json>("/grocerylist/line", {}, {}, body, options);
  }

  /** `POST /grocerylist/recipe` — Add a Recipe to the grocery list. */
  groceryListAddRecipe(body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.post<Json>("/grocerylist/recipe", {}, {}, body, options);
  }

  /** `POST /grocerylist/sync` — Synchronize the grocery list. */
  groceryListSync(body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.post<Json>("/grocerylist/sync", {}, {}, body, options);
  }

  /** `POST /image/avatar` — Upload a user avatar image. */
  imagesUploadAvatar(options: RequestOptions = {}): Promise<Json> {
    return this.post<Json>("/image/avatar", {}, {}, undefined, options);
  }

  /** `GET /me` — Indexes this instance. */
  meIndex(options: RequestOptions = {}): Promise<Json> {
    return this.get<Json>("/me", {}, {}, options);
  }

  /** `PUT /me` — Update the current user. */
  mePut(body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.put<Json>("/me", {}, {}, body, options);
  }

  /** `PUT /me/personal` — Update personal information of the current user. */
  mePutPersonal(body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.put<Json>("/me/personal", {}, {}, body, options);
  }

  /** `PUT /me/preferences` — Update preferences of the current user. */
  mePutPreferences(body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.put<Json>("/me/preferences", {}, {}, body, options);
  }

  /** `GET /me/preferences/options` — Gets the preference options. */
  meGetOptions(options: RequestOptions = {}): Promise<Json> {
    return this.get<Json>("/me/preferences/options", {}, {}, options);
  }

  /** `PUT /me/profile` — Update the profile of the current user. */
  mePutProfile(body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.put<Json>("/me/profile", {}, {}, body, options);
  }

  /** `GET /me/skinny` — Returns the current user without heavy collections. */
  meSkinny(options: RequestOptions = {}): Promise<Json> {
    return this.get<Json>("/me/skinny", {}, {}, options);
  }

  /** `POST /recipe` — Add a new recipe. */
  recipePost(body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.post<Json>("/recipe", {}, {}, body, options);
  }

  /** `PUT /recipe` — Update a recipe. */
  recipePut(body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.put<Json>("/recipe", {}, {}, body, options);
  }

  /** `GET /recipe/autocomplete` — Recipe titles starting with the query. */
  recipeAutocomplete(query: { query: string; limit?: number }, options: RequestOptions = {}): Promise<Json> {
    return this.get<Json>("/recipe/autocomplete", {}, query, options);
  }

  /** `GET /recipe/autocomplete/all` — Autocomplete across all recipes. */
  recipeAutocompleteAll(query: { query: string; limit: number }, options: RequestOptions = {}): Promise<Json> {
    return this.get<Json>("/recipe/autocomplete/all", {}, query, options);
  }

  /** `GET /recipe/autocomplete/mine` — Autocomplete across my recipes. */
  recipeAutocompleteMine(query: { query: string; limit: number }, options: RequestOptions = {}): Promise<Json> {
    return this.get<Json>("/recipe/autocomplete/mine", {}, query, options);
  }

  /** `GET /recipe/categories` — Get a list of recipe categories. */
  recipeCategories(options: RequestOptions = {}): Promise<Json> {
    return this.get<Json>("/recipe/categories", {}, {}, options);
  }

  /** `GET /recipe/get/active/recipe` — Returns last active recipe for the user. */
  recipeGetActive(userName: string, options: RequestOptions = {}): Promise<Json> {
    return this.get<Json>("/recipe/get/active/recipe", {}, { userName }, options);
  }

  /** `POST /recipe/get/saved/step` — Gets a recipe single step as text. */
  recipeGetStep(
    query: { userName: string; recipeId: number; stepId: number },
    options: RequestOptions = {}
  ): Promise<Json> {
    return this.post<Json>("/recipe/get/saved/step", {}, query, undefined, options);
  }

  /** `POST /recipe/get/step/number` — Returns stored step number and number of steps. */
  recipeGetStepNumber(query: { userName: string; recipeId: number }, options: RequestOptions = {}): Promise<Json> {
    return this.post<Json>("/recipe/get/step/number", {}, query, undefined, options);
  }

  /** `GET /recipe/photos/pending` — Gets the pending photos by user. */
  imagesGetPending(options: RequestOptions = {}): Promise<Json> {
    return this.get<Json>("/recipe/photos/pending", {}, {}, options);
  }

  /** `POST /recipe/post/step` — Stores recipe step number and returns saved step data. */
  recipePostStep(
    query: { userName: string; recipeId: number; stepId: number },
    options: RequestOptions = {}
  ): Promise<Json> {
    return this.post<Json>("/recipe/post/step", {}, query, undefined, options);
  }

  /** `DELETE /recipe/review/replies/{replyId}` — Delete a reply to a review. */
  reviewDeleteReply(replyId: string, options: RequestOptions = {}): Promise<Json> {
    return this.del<Json>("/recipe/review/replies/{replyId}", { replyId }, {}, options);
  }

  /** `PUT /recipe/review/replies/{replyId}` — Update a reply to a review. */
  reviewPutReply(replyId: string, body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.put<Json>("/recipe/review/replies/{replyId}", { replyId }, {}, body, options);
  }

  /** `GET /recipe/review/{reviewId}` — Get a given review by string-style ID. */
  reviewGetByStringId(reviewId: string, options: RequestOptions = {}): Promise<Json> {
    return this.get<Json>("/recipe/review/{reviewId}", { reviewId }, {}, options);
  }

  /** `PUT /recipe/review/{reviewId}` — Update a given top-level review. */
  reviewPut(reviewId: string, body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.put<Json>("/recipe/review/{reviewId}", { reviewId }, {}, body, options);
  }

  /** `GET /recipe/review/{reviewId}/replies` — Get a paged list of replies. */
  reviewGetReplies(reviewId: string, query: PagingQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.get<Json>("/recipe/review/{reviewId}/replies", { reviewId }, query, options);
  }

  /** `POST /recipe/review/{reviewId}/replies` — Post a reply to a review. */
  reviewPostReply(reviewId: string, body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.post<Json>("/recipe/review/{reviewId}/replies", { reviewId }, {}, body, options);
  }

  /** `POST /recipe/scan` — POST an image as a new RecipeScan request. */
  recipeScan(
    query: { test?: boolean; devicetype?: string; lat?: number; lng?: number } = {},
    options: RequestOptions = {}
  ): Promise<Json> {
    return this.post<Json>("/recipe/scan", {}, query, undefined, options);
  }

  /** `GET /recipe/steps/{id}` — Return full recipe detail with steps. */
  recipeGetWithSteps(id: number, query: { prefetch?: boolean } = {}, options: RequestOptions = {}): Promise<Json> {
    return this.get<Json>("/recipe/steps/{id}", { id }, query, options);
  }

  /** `DELETE /recipe/{id}` — Delete a recipe you own. */
  recipeDelete(id: number, options: RequestOptions = {}): Promise<Json> {
    return this.del<Json>("/recipe/{id}", { id }, {}, options);
  }

  /** `GET /recipe/{id}` — Return full recipe detail. */
  recipeGet(id: number, query: { prefetch?: boolean } = {}, options: RequestOptions = {}): Promise<Json> {
    return this.get<Json>("/recipe/{id}", { id }, query, options);
  }

  /** `GET /recipe/{id}/zap` — Zaps the recipe. */
  recipeZap(id: number, options: RequestOptions = {}): Promise<Json> {
    return this.get<Json>("/recipe/{id}/zap", { id }, {}, options);
  }

  /** `POST /recipe/{recipeId}/feedback` — Feedback on a recipe. */
  recipeFeedback(recipeId: number, body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.post<Json>("/recipe/{recipeId}/feedback", { recipeId }, {}, body, options);
  }

  /** `POST /recipe/{recipeId}/image` — Upload a recipe image. */
  imagesUploadRecipeImage(
    recipeId: string,
    query: { caption?: string; lat?: number; lng?: number } = {},
    options: RequestOptions = {}
  ): Promise<Json> {
    return this.post<Json>("/recipe/{recipeId}/image", { recipeId }, query, undefined, options);
  }

  /** `GET /recipe/{recipeId}/images` — Get all the images for a recipe. */
  imagesGet(recipeId: number, options: RequestOptions = {}): Promise<Json> {
    return this.get<Json>("/recipe/{recipeId}/images", { recipeId }, {}, options);
  }

  /** `POST /recipe/{recipeId}/note` — Post a new note into the system. */
  notePost(recipeId: number, body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.post<Json>("/recipe/{recipeId}/note", { recipeId }, {}, body, options);
  }

  /** `DELETE /recipe/{recipeId}/note/{noteId}` — Delete a note. */
  noteDelete(recipeId: number, noteId: number, options: RequestOptions = {}): Promise<Json> {
    return this.del<Json>("/recipe/{recipeId}/note/{noteId}", { recipeId, noteId }, {}, options);
  }

  /** `GET /recipe/{recipeId}/note/{noteId}` — Get a given note. */
  noteGet(recipeId: number, noteId: number, options: RequestOptions = {}): Promise<Json> {
    return this.get<Json>("/recipe/{recipeId}/note/{noteId}", { recipeId, noteId }, {}, options);
  }

  /** `PUT /recipe/{recipeId}/note/{noteId}` — Update a recipe note. */
  notePut(recipeId: number, noteId: number, body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.put<Json>("/recipe/{recipeId}/note/{noteId}", { recipeId, noteId }, {}, body, options);
  }

  /** `GET /recipe/{recipeId}/notes` — Paged notes of a recipe. */
  noteGetNotes(recipeId: number, query: PagingQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.get<Json>("/recipe/{recipeId}/notes", { recipeId }, query, options);
  }

  /** `GET /recipe/{recipeId}/photos` — Get all the photos for a recipe. */
  imagesGetRecipePhotos(recipeId: number, query: PagingQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.get<Json>("/recipe/{recipeId}/photos", { recipeId }, query, options);
  }

  /** `GET /recipe/{recipeId}/related` — Get recipes related to the given recipe. */
  recipeRelated(recipeId: number, query: PagingQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.get<Json>("/recipe/{recipeId}/related", { recipeId }, query, options);
  }

  /** `GET /recipe/{recipeId}/review` — Get my review for the recipe. */
  reviewGetMine(recipeId: number, options: RequestOptions = {}): Promise<Json> {
    return this.get<Json>("/recipe/{recipeId}/review", { recipeId }, {}, options);
  }

  /** `POST /recipe/{recipeId}/review` — Add a new review. */
  reviewPost(recipeId: number, body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.post<Json>("/recipe/{recipeId}/review", { recipeId }, {}, body, options);
  }

  /** `DELETE /recipe/{recipeId}/review/{reviewId}` — Deletes a review by recipe and review id. */
  reviewDelete(recipeId: number, reviewId: number, options: RequestOptions = {}): Promise<Json> {
    return this.del<Json>("/recipe/{recipeId}/review/{reviewId}", { recipeId, reviewId }, {}, options);
  }

  /** `GET /recipe/{recipeId}/review/{reviewId}` — Get a given review (legacy). */
  reviewGet(recipeId: number, reviewId: number, options: RequestOptions = {}): Promise<Json> {
    return this.get<Json>("/recipe/{recipeId}/review/{reviewId}", { recipeId, reviewId }, {}, options);
  }

  /** `PUT /recipe/{recipeId}/review/{reviewId}` — Update a recipe review (legacy). */
  reviewPutLegacy(recipeId: number, reviewId: number, body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.put<Json>("/recipe/{recipeId}/review/{reviewId}", { recipeId, reviewId }, {}, body, options);
  }

  /** `GET /recipe/{recipeId}/reviews` — Get paged list of reviews for a recipe. */
  reviewGetReviews(recipeId: number, query: PagingQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.get<Json>("/recipe/{recipeId}/reviews", { recipeId }, query, options);
  }

  /** `GET /recipe/{recipeId}/scans` — Gets a list of RecipeScan images. */
  imagesGetScans(recipeId: number, options: RequestOptions = {}): Promise<Json> {
    return this.get<Json>("/recipe/{recipeId}/scans", { recipeId }, {}, options);
  }

  /** `GET /recipes` — Search for recipes. */
  recipeSearch(query: QueryParams = {}, options: RequestOptions = {}): Promise<Json> {
    return this.get<Json>("/recipes", {}, query, options);
  }

  /** `GET /recipes/random` — Get a random, home-page-quality recipe. */
  recipeGetRandom(options: RequestOptions = {}): Promise<Json> {
    return this.get<Json>("/recipes/random", {}, {}, options);
  }

  /** `GET /recipes/raves` — Recipes with 4 or 5 star ratings. */
  recipeRaves(query: PagingQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.get<Json>("/recipes/raves", {}, query, options);
  }

  /** `GET /recipes/recentviews` — Recipes most recently viewed by the user. */
  recipeRecentViews(query: PagingQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.get<Json>("/recipes/recentviews", {}, query, options);
  }

  /** `GET /recipes/top25random` — Randomized search across the top recipes. */
  recipeSearchRandom(query: QueryParams = {}, options: RequestOptions = {}): Promise<Json> {
    return this.get<Json>("/recipes/top25random", {}, query, options);
  }

  /** `GET /recipes/{id}` — Same as GET recipe but includes the recipe videos. */
  recipeGetV2(id: number, query: { prefetch?: boolean } = {}, options: RequestOptions = {}): Promise<Json> {
    return this.get<Json>("/recipes/{id}", { id }, query, options);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
