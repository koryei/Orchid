/**
 * Zero-dependency TypeScript SDK for the Vertex AI Search for Retail API
 * (v2alpha).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-googleapis.com-retail-v2alpha-openapi.json`.
 */
import type { Query } from "./query";
import type {
  AttributesConfig,
  Control,
  HttpBody,
  JsonBody,
  JsonObject,
  Model,
  Operation,
  Product,
  ServingConfig,
  UserEvent,
} from "./types";

/** Operation table: short operation id to `[METHOD, path template]`. */
const OPS = {
  addCatalogAttribute: ["POST", "/v2alpha/{attributesConfig}:addCatalogAttribute"],
  batchRemoveCatalogAttributes: ["POST", "/v2alpha/{attributesConfig}:batchRemoveCatalogAttributes"],
  removeCatalogAttribute: ["POST", "/v2alpha/{attributesConfig}:removeCatalogAttribute"],
  replaceCatalogAttribute: ["POST", "/v2alpha/{attributesConfig}:replaceCatalogAttribute"],
  completeQuery: ["GET", "/v2alpha/{catalog}:completeQuery"],
  exportAnalyticsMetrics: ["POST", "/v2alpha/{catalog}:exportAnalyticsMetrics"],
  getDefaultBranch: ["GET", "/v2alpha/{catalog}:getDefaultBranch"],
  setDefaultBranch: ["POST", "/v2alpha/{catalog}:setDefaultBranch"],
  deleteServingConfig: ["DELETE", "/v2alpha/{name}"],
  getOperation: ["GET", "/v2alpha/{name}"],
  patchServingConfig: ["PATCH", "/v2alpha/{name}"],
  listOperations: ["GET", "/v2alpha/{name}/operations"],
  pauseModel: ["POST", "/v2alpha/{name}:pause"],
  resumeModel: ["POST", "/v2alpha/{name}:resume"],
  setInventory: ["POST", "/v2alpha/{name}:setInventory"],
  tuneModel: ["POST", "/v2alpha/{name}:tune"],
  listCatalogs: ["GET", "/v2alpha/{parent}/catalogs"],
  importCompletionData: ["POST", "/v2alpha/{parent}/completionData:import"],
  listControls: ["GET", "/v2alpha/{parent}/controls"],
  createControl: ["POST", "/v2alpha/{parent}/controls"],
  listMerchantCenterAccountLinks: ["GET", "/v2alpha/{parent}/merchantCenterAccountLinks"],
  createMerchantCenterAccountLink: ["POST", "/v2alpha/{parent}/merchantCenterAccountLinks"],
  listModels: ["GET", "/v2alpha/{parent}/models"],
  createModel: ["POST", "/v2alpha/{parent}/models"],
  listProducts: ["GET", "/v2alpha/{parent}/products"],
  createProduct: ["POST", "/v2alpha/{parent}/products"],
  importProducts: ["POST", "/v2alpha/{parent}/products:import"],
  purgeProducts: ["POST", "/v2alpha/{parent}/products:purge"],
  listServingConfigs: ["GET", "/v2alpha/{parent}/servingConfigs"],
  createServingConfig: ["POST", "/v2alpha/{parent}/servingConfigs"],
  collectUserEvent: ["GET", "/v2alpha/{parent}/userEvents:collect"],
  importUserEvents: ["POST", "/v2alpha/{parent}/userEvents:import"],
  purgeUserEvents: ["POST", "/v2alpha/{parent}/userEvents:purge"],
  rejoinUserEvents: ["POST", "/v2alpha/{parent}/userEvents:rejoin"],
  writeUserEvent: ["POST", "/v2alpha/{parent}/userEvents:write"],
  listEnrolledSolutions: ["GET", "/v2alpha/{parent}:enrolledSolutions"],
  predict: ["POST", "/v2alpha/{placement}:predict"],
  search: ["POST", "/v2alpha/{placement}:search"],
  addFulfillmentPlaces: ["POST", "/v2alpha/{product}:addFulfillmentPlaces"],
  addLocalInventories: ["POST", "/v2alpha/{product}:addLocalInventories"],
  removeFulfillmentPlaces: ["POST", "/v2alpha/{product}:removeFulfillmentPlaces"],
  removeLocalInventories: ["POST", "/v2alpha/{product}:removeLocalInventories"],
  acceptTerms: ["POST", "/v2alpha/{project}:acceptTerms"],
  enrollSolution: ["POST", "/v2alpha/{project}:enrollSolution"],
  addControl: ["POST", "/v2alpha/{servingConfig}:addControl"],
  removeControl: ["POST", "/v2alpha/{servingConfig}:removeControl"],
} as const;

/** Name of a single operation implemented by this SDK. */
export type OperationName = keyof typeof OPS;

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Parameters shared by every Google API method. */
export interface GaxParams {
  "$.xgafv"?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
}

/** Intersects endpoint-specific parameters with the shared Google parameters. */
export type WithGax<T> = T & GaxParams;

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Query;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Configuration for {@link RetailClient}. */
export interface RetailClientOptions {
  /** API root, defaults to `https://retail.googleapis.com`. */
  baseUrl?: string;
  /** Static bearer token. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Extra query parameters merged into every request (for example `key`). */
  query?: Query;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 30000. */
  timeoutMs?: number;
}

/** Error thrown for any non-2xx response or transport failure. */
export class RetailApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "RetailApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://retail.googleapis.com";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/** Encodes one path parameter while keeping resource-name separators intact. */
function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Query
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null) continue;
      if (Array.isArray(value)) {
        for (const item of value) url.searchParams.append(key, String(item));
      } else {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryable(err: unknown): boolean {
  if (err instanceof RetailApiError) return RETRYABLE_STATUS.has(err.status);
  return err instanceof Error && err.name !== "AbortError";
}

/** Typed client for the Vertex AI Search for Retail API. */
export class RetailClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly defaultQuery: Query;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private pendingToken?: Promise<string | undefined>;

  constructor(options: RetailClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.defaultQuery = options.query ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Low-level transport for an arbitrary method and path template. */
  async send<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, { ...this.defaultQuery, ...opts.query });
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) throw err;
        const hinted =
          err instanceof RetailApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  /** Invokes an operation declared in the OpenAPI document by name. */
  request<T>(op: OperationName, opts: RequestOptions = {}): Promise<T> {
    const [method, pathTemplate] = OPS[op];
    return this.send<T>(method, pathTemplate, opts);
  }

  private async resolveToken(): Promise<string | undefined> {
    if (this.token !== undefined) return this.token;
    if (!this.getToken) return undefined;
    if (!this.pendingToken) {
      this.pendingToken = Promise.resolve(this.getToken()).finally(() => {
        this.pendingToken = undefined;
      });
    }
    return this.pendingToken;
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    for (const [key, value] of Object.entries(opts.headers ?? {})) {
      headers.set(key, rejectHeaderInjection(value));
    }
    const bearer = await this.resolveToken();
    if (bearer) headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (typeof opts.body === "string" || opts.body instanceof FormData) {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const parsed = parseBody(await response.text());
      if (response.ok) return parsed as T;
      const error = new RetailApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  /** `POST /v2alpha/{attributesConfig}:addCatalogAttribute` */
  addCatalogAttribute(attributesConfig: string, body: JsonBody): Promise<AttributesConfig> {
    return this.request("addCatalogAttribute", { pathParams: { attributesConfig }, body });
  }

  /** `POST /v2alpha/{attributesConfig}:batchRemoveCatalogAttributes` */
  batchRemoveCatalogAttributes(attributesConfig: string, body: JsonBody): Promise<JsonObject> {
    return this.request("batchRemoveCatalogAttributes", { pathParams: { attributesConfig }, body });
  }

  /** `POST /v2alpha/{attributesConfig}:removeCatalogAttribute` */
  removeCatalogAttribute(attributesConfig: string, body: JsonBody): Promise<AttributesConfig> {
    return this.request("removeCatalogAttribute", { pathParams: { attributesConfig }, body });
  }

  /** `POST /v2alpha/{attributesConfig}:replaceCatalogAttribute` */
  replaceCatalogAttribute(attributesConfig: string, body: JsonBody): Promise<AttributesConfig> {
    return this.request("replaceCatalogAttribute", { pathParams: { attributesConfig }, body });
  }

  /** `GET /v2alpha/{catalog}:completeQuery` */
  completeQuery(
    catalog: string,
    params: WithGax<{
      dataset?: string;
      deviceType?: string;
      enableAttributeSuggestions?: boolean;
      entity?: string;
      languageCodes?: string[];
      maxSuggestions?: number;
      query?: string;
      visitorId?: string;
    }> = {}
  ): Promise<JsonObject> {
    return this.request("completeQuery", { pathParams: { catalog }, query: params });
  }

  /** `POST /v2alpha/{catalog}:exportAnalyticsMetrics` */
  exportAnalyticsMetrics(catalog: string, body: JsonBody): Promise<Operation> {
    return this.request("exportAnalyticsMetrics", { pathParams: { catalog }, body });
  }

  /** `GET /v2alpha/{catalog}:getDefaultBranch` */
  getDefaultBranch(catalog: string, params: GaxParams = {}): Promise<JsonObject> {
    return this.request("getDefaultBranch", { pathParams: { catalog }, query: params });
  }

  /** `POST /v2alpha/{catalog}:setDefaultBranch` */
  setDefaultBranch(catalog: string, body: JsonBody): Promise<JsonObject> {
    return this.request("setDefaultBranch", { pathParams: { catalog }, body });
  }

  /** `DELETE /v2alpha/{name}` - deletes a serving config. */
  deleteServingConfig(name: string, params: WithGax<{ force?: boolean }> = {}): Promise<JsonObject> {
    return this.request("deleteServingConfig", { pathParams: { name }, query: params });
  }

  /** `GET /v2alpha/{name}` - gets a long-running operation. */
  getOperation(name: string, params: GaxParams = {}): Promise<Operation> {
    return this.request("getOperation", { pathParams: { name }, query: params });
  }

  /** `PATCH /v2alpha/{name}` - updates a serving config. */
  patchServingConfig(
    name: string,
    body: JsonBody,
    params: WithGax<{ updateMask?: string }> = {}
  ): Promise<ServingConfig> {
    return this.request("patchServingConfig", { pathParams: { name }, body, query: params });
  }

  /** `GET /v2alpha/{name}/operations` - lists operations. */
  listOperations(
    name: string,
    params: WithGax<{ filter?: string; pageSize?: number; pageToken?: string }> = {}
  ): Promise<JsonObject> {
    return this.request("listOperations", { pathParams: { name }, query: params });
  }

  /** `POST /v2alpha/{name}:pause` */
  pauseModel(name: string, body: JsonBody): Promise<Model> {
    return this.request("pauseModel", { pathParams: { name }, body });
  }

  /** `POST /v2alpha/{name}:resume` */
  resumeModel(name: string, body: JsonBody): Promise<Model> {
    return this.request("resumeModel", { pathParams: { name }, body });
  }

  /** `POST /v2alpha/{name}:setInventory` */
  setInventory(name: string, body: JsonBody): Promise<Operation> {
    return this.request("setInventory", { pathParams: { name }, body });
  }

  /** `POST /v2alpha/{name}:tune` */
  tuneModel(name: string, body: JsonBody): Promise<Operation> {
    return this.request("tuneModel", { pathParams: { name }, body });
  }

  /** `GET /v2alpha/{parent}/catalogs` */
  listCatalogs(parent: string, params: WithGax<{ pageSize?: number; pageToken?: string }> = {}): Promise<JsonObject> {
    return this.request("listCatalogs", { pathParams: { parent }, query: params });
  }

  /** `POST /v2alpha/{parent}/completionData:import` */
  importCompletionData(parent: string, body: JsonBody): Promise<Operation> {
    return this.request("importCompletionData", { pathParams: { parent }, body });
  }

  /** `GET /v2alpha/{parent}/controls` */
  listControls(
    parent: string,
    params: WithGax<{ filter?: string; pageSize?: number; pageToken?: string }> = {}
  ): Promise<JsonObject> {
    return this.request("listControls", { pathParams: { parent }, query: params });
  }

  /** `POST /v2alpha/{parent}/controls` */
  createControl(parent: string, body: JsonBody, params: WithGax<{ controlId?: string }> = {}): Promise<Control> {
    return this.request("createControl", { pathParams: { parent }, body, query: params });
  }

  /** `GET /v2alpha/{parent}/merchantCenterAccountLinks` */
  listMerchantCenterAccountLinks(parent: string, params: GaxParams = {}): Promise<JsonObject> {
    return this.request("listMerchantCenterAccountLinks", { pathParams: { parent }, query: params });
  }

  /** `POST /v2alpha/{parent}/merchantCenterAccountLinks` */
  createMerchantCenterAccountLink(parent: string, body: JsonBody): Promise<Operation> {
    return this.request("createMerchantCenterAccountLink", { pathParams: { parent }, body });
  }

  /** `GET /v2alpha/{parent}/models` */
  listModels(parent: string, params: WithGax<{ pageSize?: number; pageToken?: string }> = {}): Promise<JsonObject> {
    return this.request("listModels", { pathParams: { parent }, query: params });
  }

  /** `POST /v2alpha/{parent}/models` */
  createModel(parent: string, body: JsonBody, params: WithGax<{ dryRun?: boolean }> = {}): Promise<Operation> {
    return this.request("createModel", { pathParams: { parent }, body, query: params });
  }

  /** `GET /v2alpha/{parent}/products` */
  listProducts(
    parent: string,
    params: WithGax<{
      filter?: string;
      pageSize?: number;
      pageToken?: string;
      readMask?: string;
      requireTotalSize?: boolean;
    }> = {}
  ): Promise<JsonObject> {
    return this.request("listProducts", { pathParams: { parent }, query: params });
  }

  /** `POST /v2alpha/{parent}/products` */
  createProduct(parent: string, body: JsonBody, params: WithGax<{ productId?: string }> = {}): Promise<Product> {
    return this.request("createProduct", { pathParams: { parent }, body, query: params });
  }

  /** `POST /v2alpha/{parent}/products:import` */
  importProducts(parent: string, body: JsonBody): Promise<Operation> {
    return this.request("importProducts", { pathParams: { parent }, body });
  }

  /** `POST /v2alpha/{parent}/products:purge` */
  purgeProducts(parent: string, body: JsonBody): Promise<Operation> {
    return this.request("purgeProducts", { pathParams: { parent }, body });
  }

  /** `GET /v2alpha/{parent}/servingConfigs` */
  listServingConfigs(
    parent: string,
    params: WithGax<{ pageSize?: number; pageToken?: string }> = {}
  ): Promise<JsonObject> {
    return this.request("listServingConfigs", { pathParams: { parent }, query: params });
  }

  /** `POST /v2alpha/{parent}/servingConfigs` */
  createServingConfig(
    parent: string,
    body: JsonBody,
    params: WithGax<{ servingConfigId?: string }> = {}
  ): Promise<ServingConfig> {
    return this.request("createServingConfig", { pathParams: { parent }, body, query: params });
  }

  /** `GET /v2alpha/{parent}/userEvents:collect` */
  collectUserEvent(
    parent: string,
    params: WithGax<{
      ets?: string;
      prebuiltRule?: string;
      rawJson?: string;
      uri?: string;
      userEvent?: string;
    }> = {}
  ): Promise<HttpBody> {
    return this.request("collectUserEvent", { pathParams: { parent }, query: params });
  }

  /** `POST /v2alpha/{parent}/userEvents:import` */
  importUserEvents(parent: string, body: JsonBody): Promise<Operation> {
    return this.request("importUserEvents", { pathParams: { parent }, body });
  }

  /** `POST /v2alpha/{parent}/userEvents:purge` */
  purgeUserEvents(parent: string, body: JsonBody): Promise<Operation> {
    return this.request("purgeUserEvents", { pathParams: { parent }, body });
  }

  /** `POST /v2alpha/{parent}/userEvents:rejoin` */
  rejoinUserEvents(parent: string, body: JsonBody): Promise<Operation> {
    return this.request("rejoinUserEvents", { pathParams: { parent }, body });
  }

  /** `POST /v2alpha/{parent}/userEvents:write` */
  writeUserEvent(
    parent: string,
    body: JsonBody,
    params: WithGax<{ writeAsync?: boolean }> = {}
  ): Promise<UserEvent> {
    return this.request("writeUserEvent", { pathParams: { parent }, body, query: params });
  }

  /** `GET /v2alpha/{parent}:enrolledSolutions` */
  listEnrolledSolutions(parent: string, params: GaxParams = {}): Promise<JsonObject> {
    return this.request("listEnrolledSolutions", { pathParams: { parent }, query: params });
  }

  /** `POST /v2alpha/{placement}:predict` */
  predict(placement: string, body: JsonBody): Promise<JsonObject> {
    return this.request("predict", { pathParams: { placement }, body });
  }

  /** `POST /v2alpha/{placement}:search` */
  search(placement: string, body: JsonBody): Promise<JsonObject> {
    return this.request("search", { pathParams: { placement }, body });
  }

  /** `POST /v2alpha/{product}:addFulfillmentPlaces` */
  addFulfillmentPlaces(product: string, body: JsonBody): Promise<Operation> {
    return this.request("addFulfillmentPlaces", { pathParams: { product }, body });
  }

  /** `POST /v2alpha/{product}:addLocalInventories` */
  addLocalInventories(product: string, body: JsonBody): Promise<Operation> {
    return this.request("addLocalInventories", { pathParams: { product }, body });
  }

  /** `POST /v2alpha/{product}:removeFulfillmentPlaces` */
  removeFulfillmentPlaces(product: string, body: JsonBody): Promise<Operation> {
    return this.request("removeFulfillmentPlaces", { pathParams: { product }, body });
  }

  /** `POST /v2alpha/{product}:removeLocalInventories` */
  removeLocalInventories(product: string, body: JsonBody): Promise<Operation> {
    return this.request("removeLocalInventories", { pathParams: { product }, body });
  }

  /** `POST /v2alpha/{project}:acceptTerms` */
  acceptTerms(project: string, body: JsonBody): Promise<JsonObject> {
    return this.request("acceptTerms", { pathParams: { project }, body });
  }

  /** `POST /v2alpha/{project}:enrollSolution` */
  enrollSolution(project: string, body: JsonBody): Promise<Operation> {
    return this.request("enrollSolution", { pathParams: { project }, body });
  }

  /** `POST /v2alpha/{servingConfig}:addControl` */
  addControl(servingConfig: string, body: JsonBody): Promise<ServingConfig> {
    return this.request("addControl", { pathParams: { servingConfig }, body });
  }

  /** `POST /v2alpha/{servingConfig}:removeControl` */
  removeControl(servingConfig: string, body: JsonBody): Promise<ServingConfig> {
    return this.request("removeControl", { pathParams: { servingConfig }, body });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = (
  Object.entries(OPS) as readonly [string, readonly [string, string]][]
).map(([operationId, [method, path]]) => ({ method, path, operationId }));
