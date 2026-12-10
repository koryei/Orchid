/**
 * Zero-dependency TypeScript SDK for the Recommendations AI (Beta) API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Query parameters shared by every Google API method. */
export interface CommonParams {
  dollarXgafv?: "1" | "2";
  accessToken?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
}

export interface PageParams {
  pageSize?: number;
  pageToken?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  accessToken?: string;
  apiKey?: string;
}

/** JSON object returned by Google API methods. */
export type JsonObject = { [key: string]: JsonValue };
export type JsonValue = string | number | boolean | null | JsonObject | JsonValue[];

/**
 * A JSON-serializable request payload. Callers normally pass the object produced
 * by the matching Zod schema in `mcp.ts`, which is serialized with `JSON.stringify`.
 */
export type RequestBody = unknown;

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "DELETE",
    path: "/v1beta1/{name}",
    operationId: "recommendationengine.projects.locations.catalogs.eventStores.predictionApiKeyRegistrations.delete",
  },
  {
    method: "GET",
    path: "/v1beta1/{name}",
    operationId: "recommendationengine.projects.locations.catalogs.operations.get",
  },
  {
    method: "PATCH",
    path: "/v1beta1/{name}",
    operationId: "recommendationengine.projects.locations.catalogs.catalogItems.patch",
  },
  {
    method: "GET",
    path: "/v1beta1/{name}/operations",
    operationId: "recommendationengine.projects.locations.catalogs.operations.list",
  },
  {
    method: "POST",
    path: "/v1beta1/{name}:predict",
    operationId: "recommendationengine.projects.locations.catalogs.eventStores.placements.predict",
  },
  {
    method: "GET",
    path: "/v1beta1/{parent}/catalogItems",
    operationId: "recommendationengine.projects.locations.catalogs.catalogItems.list",
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}/catalogItems",
    operationId: "recommendationengine.projects.locations.catalogs.catalogItems.create",
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}/catalogItems:import",
    operationId: "recommendationengine.projects.locations.catalogs.catalogItems.import",
  },
  {
    method: "GET",
    path: "/v1beta1/{parent}/catalogs",
    operationId: "recommendationengine.projects.locations.catalogs.list",
  },
  {
    method: "GET",
    path: "/v1beta1/{parent}/predictionApiKeyRegistrations",
    operationId:
      "recommendationengine.projects.locations.catalogs.eventStores.predictionApiKeyRegistrations.list",
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}/predictionApiKeyRegistrations",
    operationId:
      "recommendationengine.projects.locations.catalogs.eventStores.predictionApiKeyRegistrations.create",
  },
  {
    method: "GET",
    path: "/v1beta1/{parent}/userEvents",
    operationId: "recommendationengine.projects.locations.catalogs.eventStores.userEvents.list",
  },
  {
    method: "GET",
    path: "/v1beta1/{parent}/userEvents:collect",
    operationId: "recommendationengine.projects.locations.catalogs.eventStores.userEvents.collect",
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}/userEvents:import",
    operationId: "recommendationengine.projects.locations.catalogs.eventStores.userEvents.import",
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}/userEvents:purge",
    operationId: "recommendationengine.projects.locations.catalogs.eventStores.userEvents.purge",
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}/userEvents:rejoin",
    operationId: "recommendationengine.projects.locations.catalogs.eventStores.userEvents.rejoin",
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}/userEvents:write",
    operationId: "recommendationengine.projects.locations.catalogs.eventStores.userEvents.write",
  },
];

const DEFAULT_BASE_URL = "https://recommendationengine.googleapis.com";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

/** Encodes a resource name segment by segment, keeping the slashes Google resource names use. */
function encodeResourceName(value: string): string {
  return value
    .split("/")
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error(`Invalid path segment: ${segment}`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

function expandPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, token: string) => {
    const value = values[token];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${token}`);
    }
    return encodeResourceName(value);
  });
}

function toQuery(entries: Record<string, string | number | boolean | undefined>): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(entries)) {
    if (value === undefined || value === null) continue;
    out[key] = String(value);
  }
  return out;
}

function commonQuery(params: CommonParams | undefined): Record<string, string | undefined> {
  if (!params) return {};
  return toQuery({
    "$.xgafv": params.dollarXgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  });
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class RecommendationEngineClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, string | undefined>,
    body?: RequestBody
  ): Promise<T> {
    const path = expandPath(pathTemplate, pathParams);
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (this.accessToken) {
        headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
      }
      if (body !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  private keyedQuery(params: CommonParams | undefined): Record<string, string | undefined> {
    const query = commonQuery(params);
    if (this.apiKey && query.key === undefined) query.key = this.apiKey;
    return query;
  }

  /** Unregister an apiKey from using for predict method. (DELETE /v1beta1/{name}) */
  async deletePredictionApiKeyRegistration(name: string, params?: CommonParams): Promise<JsonObject> {
    return this.request<JsonObject>("DELETE", "/v1beta1/{name}", { name }, this.keyedQuery(params));
  }

  /** Gets the latest state of a long-running operation. (GET /v1beta1/{name}) */
  async getOperation(name: string, params?: CommonParams): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1beta1/{name}", { name }, this.keyedQuery(params));
  }

  /** Updates a catalog item, creating it when missing. (PATCH /v1beta1/{name}) */
  async patchCatalogItem(
    name: string,
    body: RequestBody,
    options: { updateMask?: string; params?: CommonParams } = {}
  ): Promise<JsonObject> {
    const query = this.keyedQuery(options.params);
    if (options.updateMask !== undefined) query.updateMask = options.updateMask;
    return this.request<JsonObject>("PATCH", "/v1beta1/{name}", { name }, query, body);
  }

  /** Lists operations matching the specified filter. (GET /v1beta1/{name}/operations) */
  async listOperations(
    name: string,
    options: { filter?: string; params?: CommonParams } & PageParams = {}
  ): Promise<JsonObject> {
    const query = this.keyedQuery(options.params);
    if (options.filter !== undefined) query.filter = options.filter;
    if (options.pageSize !== undefined) query.pageSize = String(options.pageSize);
    if (options.pageToken !== undefined) query.pageToken = options.pageToken;
    return this.request<JsonObject>("GET", "/v1beta1/{name}/operations", { name }, query);
  }

  /** Makes a recommendation prediction. (POST /v1beta1/{name}:predict) */
  async predict(name: string, body: RequestBody, params?: CommonParams): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1beta1/{name}:predict", { name }, this.keyedQuery(params), body);
  }

  /** Gets a list of catalog items. (GET /v1beta1/{parent}/catalogItems) */
  async listCatalogItems(
    parent: string,
    options: { filter?: string; params?: CommonParams } & PageParams = {}
  ): Promise<JsonObject> {
    const query = this.keyedQuery(options.params);
    if (options.filter !== undefined) query.filter = options.filter;
    if (options.pageSize !== undefined) query.pageSize = String(options.pageSize);
    if (options.pageToken !== undefined) query.pageToken = options.pageToken;
    return this.request<JsonObject>("GET", "/v1beta1/{parent}/catalogItems", { parent }, query);
  }

  /** Creates a catalog item. (POST /v1beta1/{parent}/catalogItems) */
  async createCatalogItem(parent: string, body: RequestBody, params?: CommonParams): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1beta1/{parent}/catalogItems",
      { parent },
      this.keyedQuery(params),
      body
    );
  }

  /** Bulk imports multiple catalog items. (POST /v1beta1/{parent}/catalogItems:import) */
  async importCatalogItems(parent: string, body: RequestBody, params?: CommonParams): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1beta1/{parent}/catalogItems:import",
      { parent },
      this.keyedQuery(params),
      body
    );
  }

  /** Lists all catalog configurations for the project. (GET /v1beta1/{parent}/catalogs) */
  async listCatalogs(parent: string, options: PageParams & { params?: CommonParams } = {}): Promise<JsonObject> {
    const query = this.keyedQuery(options.params);
    if (options.pageSize !== undefined) query.pageSize = String(options.pageSize);
    if (options.pageToken !== undefined) query.pageToken = options.pageToken;
    return this.request<JsonObject>("GET", "/v1beta1/{parent}/catalogs", { parent }, query);
  }

  /** Lists registered apiKeys for the predict method. (GET /v1beta1/{parent}/predictionApiKeyRegistrations) */
  async listPredictionApiKeyRegistrations(
    parent: string,
    options: PageParams & { params?: CommonParams } = {}
  ): Promise<JsonObject> {
    const query = this.keyedQuery(options.params);
    if (options.pageSize !== undefined) query.pageSize = String(options.pageSize);
    if (options.pageToken !== undefined) query.pageToken = options.pageToken;
    return this.request<JsonObject>(
      "GET",
      "/v1beta1/{parent}/predictionApiKeyRegistrations",
      { parent },
      query
    );
  }

  /** Registers an API key for the predict method. (POST /v1beta1/{parent}/predictionApiKeyRegistrations) */
  async createPredictionApiKeyRegistration(
    parent: string,
    body: RequestBody,
    params?: CommonParams
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1beta1/{parent}/predictionApiKeyRegistrations",
      { parent },
      this.keyedQuery(params),
      body
    );
  }

  /** Lists user events within a time range. (GET /v1beta1/{parent}/userEvents) */
  async listUserEvents(
    parent: string,
    options: { filter?: string; params?: CommonParams } & PageParams = {}
  ): Promise<JsonObject> {
    const query = this.keyedQuery(options.params);
    if (options.filter !== undefined) query.filter = options.filter;
    if (options.pageSize !== undefined) query.pageSize = String(options.pageSize);
    if (options.pageToken !== undefined) query.pageToken = options.pageToken;
    return this.request<JsonObject>("GET", "/v1beta1/{parent}/userEvents", { parent }, query);
  }

  /** Writes a single user event from the browser. (GET /v1beta1/{parent}/userEvents:collect) */
  async collectUserEvent(
    parent: string,
    userEvent: string,
    options: { ets?: string; uri?: string; params?: CommonParams } = {}
  ): Promise<JsonObject> {
    const query = this.keyedQuery(options.params);
    query.userEvent = userEvent;
    if (options.ets !== undefined) query.ets = options.ets;
    if (options.uri !== undefined) query.uri = options.uri;
    return this.request<JsonObject>("GET", "/v1beta1/{parent}/userEvents:collect", { parent }, query);
  }

  /** Bulk imports user events. (POST /v1beta1/{parent}/userEvents:import) */
  async importUserEvents(parent: string, body: RequestBody, params?: CommonParams): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1beta1/{parent}/userEvents:import",
      { parent },
      this.keyedQuery(params),
      body
    );
  }

  /** Deletes user events matching the provided filter. (POST /v1beta1/{parent}/userEvents:purge) */
  async purgeUserEvents(parent: string, body: RequestBody, params?: CommonParams): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1beta1/{parent}/userEvents:purge",
      { parent },
      this.keyedQuery(params),
      body
    );
  }

  /** Triggers a user event rejoin with latest catalog data. (POST /v1beta1/{parent}/userEvents:rejoin) */
  async rejoinUserEvents(parent: string, body: RequestBody, params?: CommonParams): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1beta1/{parent}/userEvents:rejoin",
      { parent },
      this.keyedQuery(params),
      body
    );
  }

  /** Writes a single user event. (POST /v1beta1/{parent}/userEvents:write) */
  async writeUserEvent(parent: string, body: RequestBody, params?: CommonParams): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1beta1/{parent}/userEvents:write",
      { parent },
      this.keyedQuery(params),
      body
    );
  }
}

export function createClient(options: ClientOptions = {}): RecommendationEngineClient {
  return new RecommendationEngineClient(options);
}
