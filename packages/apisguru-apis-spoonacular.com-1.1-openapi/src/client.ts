/**
 * Zero-dependency TypeScript SDK for the spoonacular Food API
 * (`apisguru-apis-spoonacular.com-1.1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 */
import { TAIL_ENDPOINTS } from "./endpoints_tail";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const FOOD_AND_MEALPLANNER_ENDPOINTS = [
  { method: "GET", path: "/food/converse", operationId: "talkToChatbot" },
  { method: "GET", path: "/food/converse/suggest", operationId: "getConversationSuggests" },
  { method: "GET", path: "/food/customFoods/search", operationId: "searchCustomFoods" },
  { method: "POST", path: "/food/detect", operationId: "detectFoodInText" },
  { method: "GET", path: "/food/images/analyze", operationId: "imageAnalysisByURL" },
  { method: "GET", path: "/food/images/classify", operationId: "imageClassificationByURL" },
  { method: "GET", path: "/food/ingredients/autocomplete", operationId: "autocompleteIngredientSearch" },
  { method: "POST", path: "/food/ingredients/glycemicLoad", operationId: "computeGlycemicLoad" },
  { method: "POST", path: "/food/ingredients/map", operationId: "mapIngredientsToGroceryProducts" },
  { method: "GET", path: "/food/ingredients/search", operationId: "ingredientSearch" },
  { method: "GET", path: "/food/ingredients/substitutes", operationId: "getIngredientSubstitutes" },
  { method: "GET", path: "/food/ingredients/{id}/amount", operationId: "computeIngredientAmount" },
  { method: "GET", path: "/food/ingredients/{id}/information", operationId: "getIngredientInformation" },
  { method: "GET", path: "/food/ingredients/{id}/substitutes", operationId: "getIngredientSubstitutesByID" },
  { method: "GET", path: "/food/jokes/random", operationId: "getARandomFoodJoke" },
  { method: "GET", path: "/food/menuItems/search", operationId: "searchMenuItems" },
  { method: "GET", path: "/food/menuItems/suggest", operationId: "autocompleteMenuItemSearch" },
  { method: "GET", path: "/food/menuItems/{id}", operationId: "getMenuItemInformation" },
  { method: "GET", path: "/food/menuItems/{id}/nutritionLabel", operationId: "menuItemNutritionLabelWidget" },
  { method: "GET", path: "/food/menuItems/{id}/nutritionLabel.png", operationId: "menuItemNutritionLabelImage" },
  { method: "GET", path: "/food/menuItems/{id}/nutritionWidget", operationId: "visualizeMenuItemNutritionByID" },
  { method: "GET", path: "/food/menuItems/{id}/nutritionWidget.png", operationId: "menuItemNutritionByIDImage" },
  { method: "POST", path: "/food/products/classify", operationId: "classifyGroceryProduct" },
  { method: "POST", path: "/food/products/classifyBatch", operationId: "classifyGroceryProductBulk" },
  { method: "GET", path: "/food/products/search", operationId: "searchGroceryProducts" },
  { method: "GET", path: "/food/products/suggest", operationId: "autocompleteProductSearch" },
  { method: "GET", path: "/food/products/upc/{upc}", operationId: "searchGroceryProductsByUPC" },
  { method: "GET", path: "/food/products/upc/{upc}/comparable", operationId: "getComparableProducts" },
  { method: "GET", path: "/food/products/{id}", operationId: "getProductInformation" },
  { method: "GET", path: "/food/products/{id}/nutritionLabel", operationId: "productNutritionLabelWidget" },
  { method: "GET", path: "/food/products/{id}/nutritionLabel.png", operationId: "productNutritionLabelImage" },
  { method: "GET", path: "/food/products/{id}/nutritionWidget", operationId: "visualizeProductNutritionByID" },
  { method: "GET", path: "/food/products/{id}/nutritionWidget.png", operationId: "productNutritionByIDImage" },
  { method: "GET", path: "/food/restaurants/search", operationId: "searchRestaurants" },
  { method: "GET", path: "/food/search", operationId: "searchAllFood" },
  { method: "GET", path: "/food/site/search", operationId: "searchSiteContent" },
  { method: "GET", path: "/food/trivia/random", operationId: "getRandomFoodTrivia" },
  { method: "GET", path: "/food/videos/search", operationId: "searchFoodVideos" },
  { method: "GET", path: "/food/wine/description", operationId: "getWineDescription" },
  { method: "GET", path: "/food/wine/dishes", operationId: "getDishPairingForWine" },
  { method: "GET", path: "/food/wine/pairing", operationId: "getWinePairing" },
  { method: "GET", path: "/food/wine/recommendation", operationId: "getWineRecommendation" },
  { method: "GET", path: "/mealplanner/generate", operationId: "generateMealPlan" },
  { method: "DELETE", path: "/mealplanner/{username}/day/{date}", operationId: "clearMealPlanDay" },
  { method: "POST", path: "/mealplanner/{username}/items", operationId: "addToMealPlan" },
  { method: "DELETE", path: "/mealplanner/{username}/items/{id}", operationId: "deleteFromMealPlan" },
  { method: "GET", path: "/mealplanner/{username}/shopping-list", operationId: "getShoppingList" },
  { method: "POST", path: "/mealplanner/{username}/shopping-list/items", operationId: "addToShoppingList" },
  {
    method: "DELETE",
    path: "/mealplanner/{username}/shopping-list/items/{id}",
    operationId: "deleteFromShoppingList",
  },
  {
    method: "POST",
    path: "/mealplanner/{username}/shopping-list/{start-date}/{end-date}",
    operationId: "generateShoppingList",
  },
  { method: "GET", path: "/mealplanner/{username}/templates", operationId: "getMealPlanTemplates" },
  { method: "POST", path: "/mealplanner/{username}/templates", operationId: "addMealPlanTemplate" },
  { method: "DELETE", path: "/mealplanner/{username}/templates/{id}", operationId: "deleteMealPlanTemplate" },
  { method: "GET", path: "/mealplanner/{username}/templates/{id}", operationId: "getMealPlanTemplate" },
  { method: "GET", path: "/mealplanner/{username}/week/{start-date}", operationId: "getMealPlanWeek" },
] as const satisfies readonly EndpointSpec[];

const RECIPE_ENDPOINTS = [
  { method: "POST", path: "/recipes/analyze", operationId: "analyzeRecipe" },
  { method: "POST", path: "/recipes/analyzeInstructions", operationId: "analyzeRecipeInstructions" },
  { method: "GET", path: "/recipes/autocomplete", operationId: "autocompleteRecipeSearch" },
  { method: "GET", path: "/recipes/complexSearch", operationId: "searchRecipes" },
  { method: "GET", path: "/recipes/convert", operationId: "convertAmounts" },
  { method: "POST", path: "/recipes/cuisine", operationId: "classifyCuisine" },
  { method: "GET", path: "/recipes/extract", operationId: "extractRecipeFromWebsite" },
  { method: "GET", path: "/recipes/findByIngredients", operationId: "searchRecipesByIngredients" },
  { method: "GET", path: "/recipes/findByNutrients", operationId: "searchRecipesByNutrients" },
  { method: "GET", path: "/recipes/guessNutrition", operationId: "guessNutritionByDishName" },
  { method: "GET", path: "/recipes/informationBulk", operationId: "getRecipeInformationBulk" },
  { method: "POST", path: "/recipes/parseIngredients", operationId: "parseIngredients" },
  { method: "GET", path: "/recipes/queries/analyze", operationId: "analyzeARecipeSearchQuery" },
  { method: "GET", path: "/recipes/quickAnswer", operationId: "quickAnswer" },
  { method: "GET", path: "/recipes/random", operationId: "getRandomRecipes" },
  { method: "POST", path: "/recipes/visualizeEquipment", operationId: "visualizeEquipment" },
  { method: "POST", path: "/recipes/visualizeIngredients", operationId: "visualizeIngredients" },
  { method: "POST", path: "/recipes/visualizeNutrition", operationId: "visualizeRecipeNutrition" },
  { method: "POST", path: "/recipes/visualizePriceEstimator", operationId: "visualizePriceBreakdown" },
  { method: "POST", path: "/recipes/visualizeRecipe", operationId: "createRecipeCard" },
  { method: "POST", path: "/recipes/visualizeTaste", operationId: "visualizeRecipeTaste" },
  { method: "GET", path: "/recipes/{id}/analyzedInstructions", operationId: "getAnalyzedRecipeInstructions" },
  { method: "GET", path: "/recipes/{id}/card", operationId: "createRecipeCardGet" },
  { method: "GET", path: "/recipes/{id}/equipmentWidget", operationId: "visualizeRecipeEquipmentByID" },
  { method: "GET", path: "/recipes/{id}/equipmentWidget.json", operationId: "getRecipeEquipmentByID" },
  { method: "GET", path: "/recipes/{id}/equipmentWidget.png", operationId: "equipmentByIDImage" },
  { method: "GET", path: "/recipes/{id}/information", operationId: "getRecipeInformation" },
  { method: "GET", path: "/recipes/{id}/ingredientWidget", operationId: "visualizeRecipeIngredientsByID" },
  { method: "GET", path: "/recipes/{id}/ingredientWidget.json", operationId: "getRecipeIngredientsByID" },
  { method: "GET", path: "/recipes/{id}/ingredientWidget.png", operationId: "ingredientsByIDImage" },
  { method: "GET", path: "/recipes/{id}/nutritionLabel", operationId: "recipeNutritionLabelWidget" },
  { method: "GET", path: "/recipes/{id}/nutritionLabel.png", operationId: "recipeNutritionLabelImage" },
  { method: "GET", path: "/recipes/{id}/nutritionWidget", operationId: "visualizeRecipeNutritionByID" },
  { method: "GET", path: "/recipes/{id}/nutritionWidget.json", operationId: "getRecipeNutritionWidgetByID" },
  { method: "GET", path: "/recipes/{id}/nutritionWidget.png", operationId: "recipeNutritionByIDImage" },
  { method: "GET", path: "/recipes/{id}/priceBreakdownWidget", operationId: "visualizeRecipePriceBreakdownByID" },
  {
    method: "GET",
    path: "/recipes/{id}/priceBreakdownWidget.json",
    operationId: "getRecipePriceBreakdownByID",
  },
  { method: "GET", path: "/recipes/{id}/priceBreakdownWidget.png", operationId: "priceBreakdownByIDImage" },
  { method: "GET", path: "/recipes/{id}/similar", operationId: "getSimilarRecipes" },
  { method: "GET", path: "/recipes/{id}/summary", operationId: "summarizeRecipe" },
] as const satisfies readonly EndpointSpec[];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS = [
  ...FOOD_AND_MEALPLANNER_ENDPOINTS,
  ...RECIPE_ENDPOINTS,
  ...TAIL_ENDPOINTS,
] as const satisfies readonly EndpointSpec[];

/** Union of every operation exposed by this SDK. */
export type Endpoint = (typeof SDK_ENDPOINTS)[number];

/** All operation ids of the OpenAPI document. */
export type OperationId = Endpoint["operationId"];

/** Path template belonging to an operation id. */
export type PathOf<K extends OperationId> = Extract<Endpoint, { operationId: K }>["path"];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query-string parameter bag. */
export type Query = Record<string, QueryValue>;

/** Path parameters extracted from an OpenAPI path template. */
export type PathParams<P extends string> = P extends `${string}{${infer Name}}${infer Rest}`
  ? { [K in Name]: string | number } & PathParams<Rest>
  : {};

/** Parameters accepted by one operation. */
export type ParamsOf<P extends string> = {
  /** Values substituted into the `{placeholder}` segments of the path. */
  path?: PathParams<P>;
  /** Query-string parameters (booleans, numbers and strings). */
  query?: Query;
  /** JSON body, or a pre-encoded form body string. */
  body?: unknown;
};

/** Per-call options. */
export interface CallOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://api.spoonacular.com`. */
  baseUrl?: string;
  /** API key sent as the `apiKey` query parameter. */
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

const DEFAULT_BASE_URL = "https://api.spoonacular.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const JSON_CONTENT_TYPE = "application/json";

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

function parseBody(text: string, contentType: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (!contentType.includes("json")) {
    return text;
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

function fillPath(template: string, values: Record<string, string | number> | undefined): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = values?.[name];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

/**
 * Typed client for the spoonacular Food API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const recipes = await client.call("searchRecipes", { query: { query: "pasta" } });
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
  buildUrl(path: string, query?: Query): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//") || relative.includes("://")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null) {
        url.searchParams.set(key, String(value));
      }
    }
    if (this.apiKey !== undefined && !url.searchParams.has("apiKey")) {
      url.searchParams.set("apiKey", this.apiKey);
    }
    return url;
  }

  /** Execute an operation by its OpenAPI `operationId`. */
  async call<K extends OperationId>(
    operationId: K,
    params: ParamsOf<PathOf<K>> = {},
    options: CallOptions = {}
  ): Promise<unknown> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${String(operationId)}`);
    }
    return this.dispatch(endpoint, params, options);
  }

  /** Execute an operation described by an explicit endpoint record. */
  async dispatch(endpoint: EndpointSpec, params: unknown = {}, options: CallOptions = {}): Promise<unknown> {
    const input = (params ?? {}) as ParamsOf<string>;
    const path = fillPath(endpoint.path, input.path);
    const query: Query = { ...(input.query ?? {}) };
    const method = endpoint.method.toUpperCase();
    const body = input.body;
    let encodedBody: string | undefined;
    let contentType: string | undefined;
    if (body !== undefined) {
      if (typeof body === "string") {
        encodedBody = body;
        contentType = "application/x-www-form-urlencoded";
      } else {
        encodedBody = JSON.stringify(body);
        contentType = JSON_CONTENT_TYPE;
      }
    }
    return this.request(method, path, query, encodedBody, contentType, options);
  }

  private async request(
    method: string,
    path: string,
    query: Query,
    body: string | undefined,
    contentType: string | undefined,
    options: CallOptions
  ): Promise<unknown> {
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
        headers.set("Accept", JSON_CONTENT_TYPE);
        if (contentType !== undefined && body !== undefined) {
          headers.set("Content-Type", contentType);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = body;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const responseType = response.headers.get("Content-Type") ?? "";
        const parsed = parseBody(text, responseType, response.ok);

        if (response.ok) {
          return parsed;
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
