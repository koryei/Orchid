/**
 * Zero-dependency TypeScript SDK for the Vertex AI Search for Retail API
 * (`apisguru-apis-googleapis.com-retail-v2-openapi`).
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
  { method: "POST", path: "/v2/{attributesConfig}:addCatalogAttribute", operationId: "addCatalogAttribute" },
  { method: "POST", path: "/v2/{attributesConfig}:removeCatalogAttribute", operationId: "removeCatalogAttribute" },
  { method: "POST", path: "/v2/{attributesConfig}:replaceCatalogAttribute", operationId: "replaceCatalogAttribute" },
  { method: "GET", path: "/v2/{catalog}:completeQuery", operationId: "completeQuery" },
  { method: "POST", path: "/v2/{catalog}:exportAnalyticsMetrics", operationId: "exportAnalyticsMetrics" },
  { method: "GET", path: "/v2/{catalog}:getDefaultBranch", operationId: "getDefaultBranch" },
  { method: "POST", path: "/v2/{catalog}:setDefaultBranch", operationId: "setDefaultBranch" },
  { method: "DELETE", path: "/v2/{name}", operationId: "deleteServingConfig" },
  { method: "GET", path: "/v2/{name}", operationId: "getOperation" },
  { method: "PATCH", path: "/v2/{name}", operationId: "patchServingConfig" },
  { method: "GET", path: "/v2/{name}/operations", operationId: "listOperations" },
  { method: "POST", path: "/v2/{name}:pause", operationId: "pauseModel" },
  { method: "POST", path: "/v2/{name}:resume", operationId: "resumeModel" },
  { method: "POST", path: "/v2/{name}:setInventory", operationId: "setInventory" },
  { method: "POST", path: "/v2/{name}:tune", operationId: "tuneModel" },
  { method: "GET", path: "/v2/{parent}/catalogs", operationId: "listCatalogs" },
  { method: "POST", path: "/v2/{parent}/completionData:import", operationId: "importCompletionData" },
  { method: "GET", path: "/v2/{parent}/controls", operationId: "listControls" },
  { method: "POST", path: "/v2/{parent}/controls", operationId: "createControl" },
  { method: "GET", path: "/v2/{parent}/models", operationId: "listModels" },
  { method: "POST", path: "/v2/{parent}/models", operationId: "createModel" },
  { method: "GET", path: "/v2/{parent}/products", operationId: "listProducts" },
  { method: "POST", path: "/v2/{parent}/products", operationId: "createProduct" },
  { method: "POST", path: "/v2/{parent}/products:import", operationId: "importProducts" },
  { method: "POST", path: "/v2/{parent}/products:purge", operationId: "purgeProducts" },
  { method: "GET", path: "/v2/{parent}/servingConfigs", operationId: "listServingConfigs" },
  { method: "POST", path: "/v2/{parent}/servingConfigs", operationId: "createServingConfig" },
  { method: "GET", path: "/v2/{parent}/userEvents:collect", operationId: "collectUserEvent" },
  { method: "POST", path: "/v2/{parent}/userEvents:import", operationId: "importUserEvents" },
  { method: "POST", path: "/v2/{parent}/userEvents:purge", operationId: "purgeUserEvents" },
  { method: "POST", path: "/v2/{parent}/userEvents:rejoin", operationId: "rejoinUserEvents" },
  { method: "POST", path: "/v2/{parent}/userEvents:write", operationId: "writeUserEvent" },
  { method: "POST", path: "/v2/{placement}:predict", operationId: "predict" },
  { method: "POST", path: "/v2/{placement}:search", operationId: "search" },
  { method: "POST", path: "/v2/{product}:addFulfillmentPlaces", operationId: "addFulfillmentPlaces" },
  { method: "POST", path: "/v2/{product}:addLocalInventories", operationId: "addLocalInventories" },
  { method: "POST", path: "/v2/{product}:removeFulfillmentPlaces", operationId: "removeFulfillmentPlaces" },
  { method: "POST", path: "/v2/{product}:removeLocalInventories", operationId: "removeLocalInventories" },
  { method: "POST", path: "/v2/{servingConfig}:addControl", operationId: "addControl" },
  { method: "POST", path: "/v2/{servingConfig}:removeControl", operationId: "removeControl" },
];

/** JSON object returned by the Retail API. */
export type JsonObject = Record<string, unknown>;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /** API key sent as the `key` query parameter when no token is set. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  /** Signal cancelling the in-flight request. */
  signal?: AbortSignal;
}

/** Query string and JSON body accepted by every generated method. */
export interface CallParams {
  /** Query string parameters (camelCase names from the OpenAPI document). */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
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

const DEFAULT_BASE_URL = "https://retail.googleapis.com";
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

/** Fill `{param}` placeholders, encoding each path segment but keeping `/`. */
export function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return value
      .split("/")
      .map((segment) => encodeURIComponent(segment))
      .join("/");
  });
}

/**
 * Typed client for the Vertex AI Search for Retail API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.TOKEN });
 * const catalogs = await client.listCatalogs("projects/p/locations/global");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//") || relative.includes("://")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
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

  /** POST `/v2/{attributesConfig}:addCatalogAttribute` */
  addCatalogAttribute(attributesConfig: string, params: CallParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v2/{attributesConfig}:addCatalogAttribute", { attributesConfig }, params, options);
  }

  /** POST `/v2/{attributesConfig}:removeCatalogAttribute` */
  removeCatalogAttribute(attributesConfig: string, params: CallParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v2/{attributesConfig}:removeCatalogAttribute", { attributesConfig }, params, options);
  }

  /** POST `/v2/{attributesConfig}:replaceCatalogAttribute` */
  replaceCatalogAttribute(attributesConfig: string, params: CallParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v2/{attributesConfig}:replaceCatalogAttribute", { attributesConfig }, params, options);
  }

  /** GET `/v2/{catalog}:completeQuery` */
  completeQuery(catalog: string, params: CallParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/v2/{catalog}:completeQuery", { catalog }, params, options);
  }

  /** POST `/v2/{catalog}:exportAnalyticsMetrics` */
  exportAnalyticsMetrics(catalog: string, params: CallParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v2/{catalog}:exportAnalyticsMetrics", { catalog }, params, options);
  }

  /** GET `/v2/{catalog}:getDefaultBranch` */
  getDefaultBranch(catalog: string, params: CallParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/v2/{catalog}:getDefaultBranch", { catalog }, params, options);
  }

  /** POST `/v2/{catalog}:setDefaultBranch` */
  setDefaultBranch(catalog: string, params: CallParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v2/{catalog}:setDefaultBranch", { catalog }, params, options);
  }

  /** DELETE `/v2/{name}` */
  deleteServingConfig(name: string, params: CallParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("DELETE", "/v2/{name}", { name }, params, options);
  }

  /** GET `/v2/{name}` */
  getOperation(name: string, params: CallParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/v2/{name}", { name }, params, options);
  }

  /** PATCH `/v2/{name}` */
  patchServingConfig(name: string, params: CallParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("PATCH", "/v2/{name}", { name }, params, options);
  }

  /** GET `/v2/{name}/operations` */
  listOperations(name: string, params: CallParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/v2/{name}/operations", { name }, params, options);
  }

  /** POST `/v2/{name}:pause` */
  pauseModel(name: string, params: CallParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v2/{name}:pause", { name }, params, options);
  }

  /** POST `/v2/{name}:resume` */
  resumeModel(name: string, params: CallParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v2/{name}:resume", { name }, params, options);
  }

  /** POST `/v2/{name}:setInventory` */
  setInventory(name: string, params: CallParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v2/{name}:setInventory", { name }, params, options);
  }

  /** POST `/v2/{name}:tune` */
  tuneModel(name: string, params: CallParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v2/{name}:tune", { name }, params, options);
  }

  /** GET `/v2/{parent}/catalogs` */
  listCatalogs(parent: string, params: CallParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/v2/{parent}/catalogs", { parent }, params, options);
  }

  /** POST `/v2/{parent}/completionData:import` */
  importCompletionData(parent: string, params: CallParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v2/{parent}/completionData:import", { parent }, params, options);
  }

  /** GET `/v2/{parent}/controls` */
  listControls(parent: string, params: CallParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/v2/{parent}/controls", { parent }, params, options);
  }

  /** POST `/v2/{parent}/controls` */
  createControl(parent: string, params: CallParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v2/{parent}/controls", { parent }, params, options);
  }

  /** GET `/v2/{parent}/models` */
  listModels(parent: string, params: CallParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/v2/{parent}/models", { parent }, params, options);
  }

  /** POST `/v2/{parent}/models` */
  createModel(parent: string, params: CallParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v2/{parent}/models", { parent }, params, options);
  }

  /** GET `/v2/{parent}/products` */
  listProducts(parent: string, params: CallParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/v2/{parent}/products", { parent }, params, options);
  }

  /** POST `/v2/{parent}/products` */
  createProduct(parent: string, params: CallParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v2/{parent}/products", { parent }, params, options);
  }

  /** POST `/v2/{parent}/products:import` */
  importProducts(parent: string, params: CallParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v2/{parent}/products:import", { parent }, params, options);
  }

  /** POST `/v2/{parent}/products:purge` */
  purgeProducts(parent: string, params: CallParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v2/{parent}/products:purge", { parent }, params, options);
  }

  /** GET `/v2/{parent}/servingConfigs` */
  listServingConfigs(parent: string, params: CallParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/v2/{parent}/servingConfigs", { parent }, params, options);
  }

  /** POST `/v2/{parent}/servingConfigs` */
  createServingConfig(parent: string, params: CallParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v2/{parent}/servingConfigs", { parent }, params, options);
  }

  /** GET `/v2/{parent}/userEvents:collect` */
  collectUserEvent(parent: string, params: CallParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/v2/{parent}/userEvents:collect", { parent }, params, options);
  }

  /** POST `/v2/{parent}/userEvents:import` */
  importUserEvents(parent: string, params: CallParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v2/{parent}/userEvents:import", { parent }, params, options);
  }

  /** POST `/v2/{parent}/userEvents:purge` */
  purgeUserEvents(parent: string, params: CallParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v2/{parent}/userEvents:purge", { parent }, params, options);
  }

  /** POST `/v2/{parent}/userEvents:rejoin` */
  rejoinUserEvents(parent: string, params: CallParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v2/{parent}/userEvents:rejoin", { parent }, params, options);
  }

  /** POST `/v2/{parent}/userEvents:write` */
  writeUserEvent(parent: string, params: CallParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v2/{parent}/userEvents:write", { parent }, params, options);
  }

  /** POST `/v2/{placement}:predict` */
  predict(placement: string, params: CallParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v2/{placement}:predict", { placement }, params, options);
  }

  /** POST `/v2/{placement}:search` */
  search(placement: string, params: CallParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v2/{placement}:search", { placement }, params, options);
  }

  /** POST `/v2/{product}:addFulfillmentPlaces` */
  addFulfillmentPlaces(product: string, params: CallParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v2/{product}:addFulfillmentPlaces", { product }, params, options);
  }

  /** POST `/v2/{product}:addLocalInventories` */
  addLocalInventories(product: string, params: CallParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v2/{product}:addLocalInventories", { product }, params, options);
  }

  /** POST `/v2/{product}:removeFulfillmentPlaces` */
  removeFulfillmentPlaces(product: string, params: CallParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v2/{product}:removeFulfillmentPlaces", { product }, params, options);
  }

  /** POST `/v2/{product}:removeLocalInventories` */
  removeLocalInventories(product: string, params: CallParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v2/{product}:removeLocalInventories", { product }, params, options);
  }

  /** POST `/v2/{servingConfig}:addControl` */
  addControl(servingConfig: string, params: CallParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v2/{servingConfig}:addControl", { servingConfig }, params, options);
  }

  /** POST `/v2/{servingConfig}:removeControl` */
  removeControl(servingConfig: string, params: CallParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v2/{servingConfig}:removeControl", { servingConfig }, params, options);
  }

  /** Execute an arbitrary operation described by {@link SDK_ENDPOINTS}. */
  async call(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    params: CallParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    const path = fillPath(template, pathParams);
    const query: Record<string, QueryValue> = { ...(params.query ?? {}) };
    if (this.accessToken === undefined && this.apiKey !== undefined && query["key"] === undefined) {
      query["key"] = this.apiKey;
    }
    const url = this.buildUrl(path, query);
    const body = params.body === undefined ? undefined : JSON.stringify(params.body);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
            return parsed as JsonObject;
          }
          return { data: parsed };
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
      return Math.min(retryAfter * 1000, 4_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
