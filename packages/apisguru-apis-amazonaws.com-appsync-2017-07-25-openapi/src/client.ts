/**
 * Zero-dependency TypeScript SDK for the AWS AppSync API (2017-07-25).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a plain REST call against
 * `https://appsync.{region}.amazonaws.com`, signed with AWS Signature V4
 * (the `Authorization` header is supplied by the caller).
 */
import { abortError, backoffDelay, sleep } from "./resilience";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link AppSyncClient}. */
export interface AppSyncClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** A single query-string value. */
export type QueryValue = string | number | boolean | readonly string[] | undefined;

/** Query-string parameters for a request. */
export type QueryParams = Record<string, QueryValue>;

/** Query parameters shared by the paginated list operations. */
export type PageQuery = { nextToken?: string; maxResults?: number };

/** Schema format selector used by the type and schema operations. */
export type DefinitionFormat = "SDL" | "JSON";

/** Error thrown for every non-2xx response. */
export class AppSyncApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly retryAfter: string | null;

  constructor(message: string, status: number, body: unknown, retryAfter: string | null = null) {
    super(message);
    this.name = "AppSyncApiError";
    this.status = status;
    this.body = body;
    this.retryAfter = retryAfter;
  }
}

export const DEFAULT_REGION = "us-east-1";

/** Base URL for the default region. */
export const DEFAULT_BASE_URL = `https://appsync.${DEFAULT_REGION}.amazonaws.com`;

/** Response payload returned by every operation. */
export type ApiResult = JsonObject;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/v1/domainnames/{domainName}/apiassociation", operationId: "AssociateApi" },
  { method: "DELETE", path: "/v1/domainnames/{domainName}/apiassociation", operationId: "DisassociateApi" },
  { method: "GET", path: "/v1/domainnames/{domainName}/apiassociation", operationId: "GetApiAssociation" },
  {
    method: "POST",
    path: "/v1/sourceApis/{sourceApiIdentifier}/mergedApiAssociations",
    operationId: "AssociateMergedGraphqlApi",
  },
  {
    method: "POST",
    path: "/v1/mergedApis/{mergedApiIdentifier}/sourceApiAssociations",
    operationId: "AssociateSourceGraphqlApi",
  },
  { method: "POST", path: "/v1/apis/{apiId}/ApiCaches", operationId: "CreateApiCache" },
  { method: "DELETE", path: "/v1/apis/{apiId}/ApiCaches", operationId: "DeleteApiCache" },
  { method: "GET", path: "/v1/apis/{apiId}/ApiCaches", operationId: "GetApiCache" },
  { method: "POST", path: "/v1/apis/{apiId}/apikeys", operationId: "CreateApiKey" },
  { method: "GET", path: "/v1/apis/{apiId}/apikeys", operationId: "ListApiKeys" },
  { method: "POST", path: "/v1/apis/{apiId}/datasources", operationId: "CreateDataSource" },
  { method: "GET", path: "/v1/apis/{apiId}/datasources", operationId: "ListDataSources" },
  { method: "POST", path: "/v1/domainnames", operationId: "CreateDomainName" },
  { method: "GET", path: "/v1/domainnames", operationId: "ListDomainNames" },
  { method: "POST", path: "/v1/apis/{apiId}/functions", operationId: "CreateFunction" },
  { method: "GET", path: "/v1/apis/{apiId}/functions", operationId: "ListFunctions" },
  { method: "POST", path: "/v1/apis", operationId: "CreateGraphqlApi" },
  { method: "GET", path: "/v1/apis", operationId: "ListGraphqlApis" },
  { method: "POST", path: "/v1/apis/{apiId}/types/{typeName}/resolvers", operationId: "CreateResolver" },
  { method: "GET", path: "/v1/apis/{apiId}/types/{typeName}/resolvers", operationId: "ListResolvers" },
  { method: "POST", path: "/v1/apis/{apiId}/types", operationId: "CreateType" },
  { method: "DELETE", path: "/v1/apis/{apiId}/apikeys/{id}", operationId: "DeleteApiKey" },
  { method: "POST", path: "/v1/apis/{apiId}/apikeys/{id}", operationId: "UpdateApiKey" },
  { method: "DELETE", path: "/v1/apis/{apiId}/datasources/{name}", operationId: "DeleteDataSource" },
  { method: "GET", path: "/v1/apis/{apiId}/datasources/{name}", operationId: "GetDataSource" },
  { method: "POST", path: "/v1/apis/{apiId}/datasources/{name}", operationId: "UpdateDataSource" },
  { method: "DELETE", path: "/v1/domainnames/{domainName}", operationId: "DeleteDomainName" },
  { method: "GET", path: "/v1/domainnames/{domainName}", operationId: "GetDomainName" },
  { method: "POST", path: "/v1/domainnames/{domainName}", operationId: "UpdateDomainName" },
  { method: "DELETE", path: "/v1/apis/{apiId}/functions/{functionId}", operationId: "DeleteFunction" },
  { method: "GET", path: "/v1/apis/{apiId}/functions/{functionId}", operationId: "GetFunction" },
  { method: "POST", path: "/v1/apis/{apiId}/functions/{functionId}", operationId: "UpdateFunction" },
  { method: "DELETE", path: "/v1/apis/{apiId}", operationId: "DeleteGraphqlApi" },
  { method: "GET", path: "/v1/apis/{apiId}", operationId: "GetGraphqlApi" },
  { method: "POST", path: "/v1/apis/{apiId}", operationId: "UpdateGraphqlApi" },
  {
    method: "DELETE",
    path: "/v1/apis/{apiId}/types/{typeName}/resolvers/{fieldName}",
    operationId: "DeleteResolver",
  },
  {
    method: "GET",
    path: "/v1/apis/{apiId}/types/{typeName}/resolvers/{fieldName}",
    operationId: "GetResolver",
  },
  {
    method: "POST",
    path: "/v1/apis/{apiId}/types/{typeName}/resolvers/{fieldName}",
    operationId: "UpdateResolver",
  },
  { method: "DELETE", path: "/v1/apis/{apiId}/types/{typeName}", operationId: "DeleteType" },
  { method: "POST", path: "/v1/apis/{apiId}/types/{typeName}", operationId: "UpdateType" },
  {
    method: "DELETE",
    path: "/v1/sourceApis/{sourceApiIdentifier}/mergedApiAssociations/{associationId}",
    operationId: "DisassociateMergedGraphqlApi",
  },
  {
    method: "DELETE",
    path: "/v1/mergedApis/{mergedApiIdentifier}/sourceApiAssociations/{associationId}",
    operationId: "DisassociateSourceGraphqlApi",
  },
  {
    method: "GET",
    path: "/v1/mergedApis/{mergedApiIdentifier}/sourceApiAssociations/{associationId}",
    operationId: "GetSourceApiAssociation",
  },
  {
    method: "POST",
    path: "/v1/mergedApis/{mergedApiIdentifier}/sourceApiAssociations/{associationId}",
    operationId: "UpdateSourceApiAssociation",
  },
  { method: "POST", path: "/v1/dataplane-evaluatecode", operationId: "EvaluateCode" },
  { method: "POST", path: "/v1/dataplane-evaluatetemplate", operationId: "EvaluateMappingTemplate" },
  { method: "DELETE", path: "/v1/apis/{apiId}/FlushCache", operationId: "FlushApiCache" },
  { method: "GET", path: "/v1/apis/{apiId}/schema#format", operationId: "GetIntrospectionSchema" },
  { method: "GET", path: "/v1/apis/{apiId}/schemacreation", operationId: "GetSchemaCreationStatus" },
  { method: "POST", path: "/v1/apis/{apiId}/schemacreation", operationId: "StartSchemaCreation" },
  { method: "GET", path: "/v1/apis/{apiId}/types/{typeName}#format", operationId: "GetType" },
  {
    method: "GET",
    path: "/v1/apis/{apiId}/functions/{functionId}/resolvers",
    operationId: "ListResolversByFunction",
  },
  { method: "GET", path: "/v1/apis/{apiId}/sourceApiAssociations", operationId: "ListSourceApiAssociations" },
  { method: "GET", path: "/v1/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/v1/tags/{resourceArn}", operationId: "TagResource" },
  { method: "GET", path: "/v1/apis/{apiId}/types#format", operationId: "ListTypes" },
  {
    method: "GET",
    path: "/v1/mergedApis/{mergedApiIdentifier}/sourceApiAssociations/{associationId}/types#format",
    operationId: "ListTypesByAssociation",
  },
  {
    method: "POST",
    path: "/v1/mergedApis/{mergedApiIdentifier}/sourceApiAssociations/{associationId}/merge",
    operationId: "StartSchemaMerge",
  },
  { method: "DELETE", path: "/v1/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
  { method: "POST", path: "/v1/apis/{apiId}/ApiCaches/update", operationId: "UpdateApiCache" },
];

const TEMPLATE_PARAM = /\{([A-Za-z0-9_]+)\}/g;

/**
 * Substitutes `{name}` placeholders in a path template with URL-encoded values.
 *
 * @throws Error when a placeholder has no matching value.
 */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(TEMPLATE_PARAM, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Appends query parameters before the `#fragment` of `path`. `undefined` and
 * empty values are dropped so callers can pass optional fields directly.
 */
export function appendQuery(path: string, params: QueryParams): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      entries.push([key, String(value)]);
      continue;
    }
    for (const item of value) {
      entries.push([key, item]);
    }
  }
  if (entries.length === 0) {
    return path;
  }
  const qs = new URLSearchParams(entries).toString();
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin (SSRF guard).
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Base delay for exponential backoff between retries. */
const RETRY_BASE_MS = 20;

/**
 * Client for the AWS AppSync API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class AppSyncClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: AppSyncClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://appsync.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /**
   * Performs one HTTP call with retries.
   *
   * Retries cover transient statuses (429/500/502/503/504), network failures
   * and per-attempt timeouts, honouring `Retry-After`. A caller-initiated abort
   * is terminal: it is never retried and never wrapped in {@link AppSyncApiError}.
   */
  private async request<T>(
    method: string,
    path: string,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    const timeoutMs = this.timeoutMs;
    let lastError: unknown = new Error(`Request failed: ${method} ${path}`);

    const attemptOnce = async (): Promise<T> => {
      if (external?.aborted === true) {
        throw abortError();
      }
      const controller = new AbortController();
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort, { once: true });
      const timer = timeoutMs > 0 ? setTimeout(() => controller.abort(), timeoutMs) : undefined;
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchImpl(url, init);
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        throw new AppSyncApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parsed,
          response.headers.get("Retry-After")
        );
      } finally {
        if (timer !== undefined) {
          clearTimeout(timer);
        }
        external?.removeEventListener("abort", onAbort);
      }
    };

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      try {
        return await attemptOnce();
      } catch (error) {
        if (external?.aborted === true) {
          throw abortError();
        }
        lastError = error;
        const retryable = error instanceof AppSyncApiError ? RETRYABLE_STATUS.has(error.status) : true;
        if (!retryable || attempt >= this.maxRetries) {
          throw error;
        }
        const retryAfter = error instanceof AppSyncApiError ? error.retryAfter : null;
        await sleep(backoffDelay(attempt, RETRY_BASE_MS, retryAfter), external);
      }
    }
    throw lastError;
  }

  private send<T>(
    method: string,
    template: string,
    params: Record<string, string>,
    body: JsonObject | undefined,
    query: QueryParams = {},
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>(method, appendQuery(fillPath(template, params), query), body, options);
  }

  /** Maps an endpoint to a custom domain. */
  associateApi(domainName: string, body: JsonObject, options?: RequestOptions): Promise<ApiResult> {
    return this.send("POST", "/v1/domainnames/{domainName}/apiassociation", { domainName }, body, {}, options);
  }

  /** Removes an ApiAssociation object from a custom domain. */
  disassociateApi(domainName: string, options?: RequestOptions): Promise<ApiResult> {
    return this.send("DELETE", "/v1/domainnames/{domainName}/apiassociation", { domainName }, undefined, {}, options);
  }

  /** Retrieves an ApiAssociation object. */
  getApiAssociation(domainName: string, options?: RequestOptions): Promise<ApiResult> {
    return this.send("GET", "/v1/domainnames/{domainName}/apiassociation", { domainName }, undefined, {}, options);
  }

  /** Associates a Merged API with a source API. */
  associateMergedGraphqlApi(
    sourceApiIdentifier: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<ApiResult> {
    return this.send(
      "POST",
      "/v1/sourceApis/{sourceApiIdentifier}/mergedApiAssociations",
      { sourceApiIdentifier },
      body,
      {},
      options
    );
  }

  /** Associates a source API with a Merged API. */
  associateSourceGraphqlApi(
    mergedApiIdentifier: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<ApiResult> {
    return this.send(
      "POST",
      "/v1/mergedApis/{mergedApiIdentifier}/sourceApiAssociations",
      { mergedApiIdentifier },
      body,
      {},
      options
    );
  }

  /** Creates a cache for the GraphQL API. */
  createApiCache(apiId: string, body: JsonObject, options?: RequestOptions): Promise<ApiResult> {
    return this.send("POST", "/v1/apis/{apiId}/ApiCaches", { apiId }, body, {}, options);
  }

  /** Deletes an ApiCache object. */
  deleteApiCache(apiId: string, options?: RequestOptions): Promise<ApiResult> {
    return this.send("DELETE", "/v1/apis/{apiId}/ApiCaches", { apiId }, undefined, {}, options);
  }

  /** Retrieves an ApiCache object. */
  getApiCache(apiId: string, options?: RequestOptions): Promise<ApiResult> {
    return this.send("GET", "/v1/apis/{apiId}/ApiCaches", { apiId }, undefined, {}, options);
  }

  /** Creates a unique key that clients can use to invoke the API. */
  createApiKey(apiId: string, body: JsonObject = {}, options?: RequestOptions): Promise<ApiResult> {
    return this.send("POST", "/v1/apis/{apiId}/apikeys", { apiId }, body, {}, options);
  }

  /** Lists the API keys for a given API. */
  listApiKeys(apiId: string, query: PageQuery = {}, options?: RequestOptions): Promise<ApiResult> {
    return this.send("GET", "/v1/apis/{apiId}/apikeys", { apiId }, undefined, query, options);
  }

  /** Creates a DataSource object. */
  createDataSource(apiId: string, body: JsonObject, options?: RequestOptions): Promise<ApiResult> {
    return this.send("POST", "/v1/apis/{apiId}/datasources", { apiId }, body, {}, options);
  }

  /** Lists the data sources for a given API. */
  listDataSources(apiId: string, query: PageQuery = {}, options?: RequestOptions): Promise<ApiResult> {
    return this.send("GET", "/v1/apis/{apiId}/datasources", { apiId }, undefined, query, options);
  }

  /** Creates a custom DomainName object. */
  createDomainName(body: JsonObject, options?: RequestOptions): Promise<ApiResult> {
    return this.send("POST", "/v1/domainnames", {}, body, {}, options);
  }

  /** Lists multiple custom domain names. */
  listDomainNames(query: PageQuery = {}, options?: RequestOptions): Promise<ApiResult> {
    return this.send("GET", "/v1/domainnames", {}, undefined, query, options);
  }

  /** Creates a Function object. */
  createFunction(apiId: string, body: JsonObject, options?: RequestOptions): Promise<ApiResult> {
    return this.send("POST", "/v1/apis/{apiId}/functions", { apiId }, body, {}, options);
  }

  /** Lists multiple functions. */
  listFunctions(apiId: string, query: PageQuery = {}, options?: RequestOptions): Promise<ApiResult> {
    return this.send("GET", "/v1/apis/{apiId}/functions", { apiId }, undefined, query, options);
  }

  /** Creates a GraphqlApi object. */
  createGraphqlApi(body: JsonObject, options?: RequestOptions): Promise<ApiResult> {
    return this.send("POST", "/v1/apis", {}, body, {}, options);
  }

  /** Lists your GraphQL APIs. */
  listGraphqlApis(
    query: PageQuery & { apiType?: string; owner?: string } = {},
    options?: RequestOptions
  ): Promise<ApiResult> {
    return this.send("GET", "/v1/apis", {}, undefined, query, options);
  }

  /** Creates a Resolver object. */
  createResolver(
    apiId: string,
    typeName: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<ApiResult> {
    return this.send(
      "POST",
      "/v1/apis/{apiId}/types/{typeName}/resolvers",
      { apiId, typeName },
      body,
      {},
      options
    );
  }

  /** Lists the resolvers for a given API and type. */
  listResolvers(
    apiId: string,
    typeName: string,
    query: PageQuery = {},
    options?: RequestOptions
  ): Promise<ApiResult> {
    return this.send(
      "GET",
      "/v1/apis/{apiId}/types/{typeName}/resolvers",
      { apiId, typeName },
      undefined,
      query,
      options
    );
  }

  /** Creates a Type object. */
  createType(apiId: string, body: JsonObject, options?: RequestOptions): Promise<ApiResult> {
    return this.send("POST", "/v1/apis/{apiId}/types", { apiId }, body, {}, options);
  }

  /** Deletes an API key. */
  deleteApiKey(apiId: string, id: string, options?: RequestOptions): Promise<ApiResult> {
    return this.send("DELETE", "/v1/apis/{apiId}/apikeys/{id}", { apiId, id }, undefined, {}, options);
  }

  /** Updates an API key. */
  updateApiKey(apiId: string, id: string, body: JsonObject = {}, options?: RequestOptions): Promise<ApiResult> {
    return this.send("POST", "/v1/apis/{apiId}/apikeys/{id}", { apiId, id }, body, {}, options);
  }

  /** Deletes a DataSource object. */
  deleteDataSource(apiId: string, name: string, options?: RequestOptions): Promise<ApiResult> {
    return this.send("DELETE", "/v1/apis/{apiId}/datasources/{name}", { apiId, name }, undefined, {}, options);
  }

  /** Retrieves a DataSource object. */
  getDataSource(apiId: string, name: string, options?: RequestOptions): Promise<ApiResult> {
    return this.send("GET", "/v1/apis/{apiId}/datasources/{name}", { apiId, name }, undefined, {}, options);
  }

  /** Updates a DataSource object. */
  updateDataSource(
    apiId: string,
    name: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<ApiResult> {
    return this.send("POST", "/v1/apis/{apiId}/datasources/{name}", { apiId, name }, body, {}, options);
  }

  /** Deletes a custom DomainName object. */
  deleteDomainName(domainName: string, options?: RequestOptions): Promise<ApiResult> {
    return this.send("DELETE", "/v1/domainnames/{domainName}", { domainName }, undefined, {}, options);
  }

  /** Retrieves a custom DomainName object. */
  getDomainName(domainName: string, options?: RequestOptions): Promise<ApiResult> {
    return this.send("GET", "/v1/domainnames/{domainName}", { domainName }, undefined, {}, options);
  }

  /** Updates a custom DomainName object. */
  updateDomainName(
    domainName: string,
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<ApiResult> {
    return this.send("POST", "/v1/domainnames/{domainName}", { domainName }, body, {}, options);
  }

  /** Deletes a Function. */
  deleteFunction(apiId: string, functionId: string, options?: RequestOptions): Promise<ApiResult> {
    return this.send(
      "DELETE",
      "/v1/apis/{apiId}/functions/{functionId}",
      { apiId, functionId },
      undefined,
      {},
      options
    );
  }

  /** Gets a Function. */
  getFunction(apiId: string, functionId: string, options?: RequestOptions): Promise<ApiResult> {
    return this.send(
      "GET",
      "/v1/apis/{apiId}/functions/{functionId}",
      { apiId, functionId },
      undefined,
      {},
      options
    );
  }

  /** Updates a Function object. */
  updateFunction(
    apiId: string,
    functionId: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<ApiResult> {
    return this.send(
      "POST",
      "/v1/apis/{apiId}/functions/{functionId}",
      { apiId, functionId },
      body,
      {},
      options
    );
  }

  /** Deletes a GraphqlApi object. */
  deleteGraphqlApi(apiId: string, options?: RequestOptions): Promise<ApiResult> {
    return this.send("DELETE", "/v1/apis/{apiId}", { apiId }, undefined, {}, options);
  }

  /** Retrieves a GraphqlApi object. */
  getGraphqlApi(apiId: string, options?: RequestOptions): Promise<ApiResult> {
    return this.send("GET", "/v1/apis/{apiId}", { apiId }, undefined, {}, options);
  }

  /** Updates a GraphqlApi object. */
  updateGraphqlApi(apiId: string, body: JsonObject, options?: RequestOptions): Promise<ApiResult> {
    return this.send("POST", "/v1/apis/{apiId}", { apiId }, body, {}, options);
  }

  /** Deletes a Resolver object. */
  deleteResolver(
    apiId: string,
    typeName: string,
    fieldName: string,
    options?: RequestOptions
  ): Promise<ApiResult> {
    return this.send(
      "DELETE",
      "/v1/apis/{apiId}/types/{typeName}/resolvers/{fieldName}",
      { apiId, typeName, fieldName },
      undefined,
      {},
      options
    );
  }

  /** Retrieves a Resolver object. */
  getResolver(
    apiId: string,
    typeName: string,
    fieldName: string,
    options?: RequestOptions
  ): Promise<ApiResult> {
    return this.send(
      "GET",
      "/v1/apis/{apiId}/types/{typeName}/resolvers/{fieldName}",
      { apiId, typeName, fieldName },
      undefined,
      {},
      options
    );
  }

  /** Updates a Resolver object. */
  updateResolver(
    apiId: string,
    typeName: string,
    fieldName: string,
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<ApiResult> {
    return this.send(
      "POST",
      "/v1/apis/{apiId}/types/{typeName}/resolvers/{fieldName}",
      { apiId, typeName, fieldName },
      body,
      {},
      options
    );
  }

  /** Deletes a Type object. */
  deleteType(apiId: string, typeName: string, options?: RequestOptions): Promise<ApiResult> {
    return this.send("DELETE", "/v1/apis/{apiId}/types/{typeName}", { apiId, typeName }, undefined, {}, options);
  }

  /** Updates a Type object. */
  updateType(
    apiId: string,
    typeName: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<ApiResult> {
    return this.send("POST", "/v1/apis/{apiId}/types/{typeName}", { apiId, typeName }, body, {}, options);
  }

  /** Deletes a source API association using the source API identifier. */
  disassociateMergedGraphqlApi(
    sourceApiIdentifier: string,
    associationId: string,
    options?: RequestOptions
  ): Promise<ApiResult> {
    return this.send(
      "DELETE",
      "/v1/sourceApis/{sourceApiIdentifier}/mergedApiAssociations/{associationId}",
      { sourceApiIdentifier, associationId },
      undefined,
      {},
      options
    );
  }

  /** Deletes a source API association using the Merged API identifier. */
  disassociateSourceGraphqlApi(
    mergedApiIdentifier: string,
    associationId: string,
    options?: RequestOptions
  ): Promise<ApiResult> {
    return this.send(
      "DELETE",
      "/v1/mergedApis/{mergedApiIdentifier}/sourceApiAssociations/{associationId}",
      { mergedApiIdentifier, associationId },
      undefined,
      {},
      options
    );
  }

  /** Retrieves a SourceApiAssociation object. */
  getSourceApiAssociation(
    mergedApiIdentifier: string,
    associationId: string,
    options?: RequestOptions
  ): Promise<ApiResult> {
    return this.send(
      "GET",
      "/v1/mergedApis/{mergedApiIdentifier}/sourceApiAssociations/{associationId}",
      { mergedApiIdentifier, associationId },
      undefined,
      {},
      options
    );
  }

  /** Updates the configuration of a source API association. */
  updateSourceApiAssociation(
    mergedApiIdentifier: string,
    associationId: string,
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<ApiResult> {
    return this.send(
      "POST",
      "/v1/mergedApis/{mergedApiIdentifier}/sourceApiAssociations/{associationId}",
      { mergedApiIdentifier, associationId },
      body,
      {},
      options
    );
  }

  /** Evaluates the given code and returns the response. */
  evaluateCode(body: JsonObject, options?: RequestOptions): Promise<ApiResult> {
    return this.send("POST", "/v1/dataplane-evaluatecode", {}, body, {}, options);
  }

  /** Evaluates a given mapping template and returns the response. */
  evaluateMappingTemplate(body: JsonObject, options?: RequestOptions): Promise<ApiResult> {
    return this.send("POST", "/v1/dataplane-evaluatetemplate", {}, body, {}, options);
  }

  /** Flushes an ApiCache object. */
  flushApiCache(apiId: string, options?: RequestOptions): Promise<ApiResult> {
    return this.send("DELETE", "/v1/apis/{apiId}/FlushCache", { apiId }, undefined, {}, options);
  }

  /** Retrieves the introspection schema for a GraphQL API. */
  getIntrospectionSchema(
    apiId: string,
    format: DefinitionFormat,
    includeDirectives?: boolean,
    options?: RequestOptions
  ): Promise<ApiResult> {
    return this.send(
      "GET",
      "/v1/apis/{apiId}/schema#format",
      { apiId },
      undefined,
      { format, includeDirectives },
      options
    );
  }

  /** Retrieves the current status of a schema creation operation. */
  getSchemaCreationStatus(apiId: string, options?: RequestOptions): Promise<ApiResult> {
    return this.send("GET", "/v1/apis/{apiId}/schemacreation", { apiId }, undefined, {}, options);
  }

  /** Adds a new schema to your GraphQL API. */
  startSchemaCreation(apiId: string, body: JsonObject, options?: RequestOptions): Promise<ApiResult> {
    return this.send("POST", "/v1/apis/{apiId}/schemacreation", { apiId }, body, {}, options);
  }

  /** Retrieves a Type object. */
  getType(
    apiId: string,
    typeName: string,
    format: DefinitionFormat,
    options?: RequestOptions
  ): Promise<ApiResult> {
    return this.send(
      "GET",
      "/v1/apis/{apiId}/types/{typeName}#format",
      { apiId, typeName },
      undefined,
      { format },
      options
    );
  }

  /** Lists the resolvers associated with a specific function. */
  listResolversByFunction(
    apiId: string,
    functionId: string,
    query: PageQuery = {},
    options?: RequestOptions
  ): Promise<ApiResult> {
    return this.send(
      "GET",
      "/v1/apis/{apiId}/functions/{functionId}/resolvers",
      { apiId, functionId },
      undefined,
      query,
      options
    );
  }

  /** Lists SourceApiAssociationSummary data. */
  listSourceApiAssociations(
    apiId: string,
    query: PageQuery = {},
    options?: RequestOptions
  ): Promise<ApiResult> {
    return this.send(
      "GET",
      "/v1/apis/{apiId}/sourceApiAssociations",
      { apiId },
      undefined,
      query,
      options
    );
  }

  /** Lists the tags for a resource. */
  listTagsForResource(resourceArn: string, options?: RequestOptions): Promise<ApiResult> {
    return this.send("GET", "/v1/tags/{resourceArn}", { resourceArn }, undefined, {}, options);
  }

  /** Tags a resource with user-supplied tags. */
  tagResource(resourceArn: string, body: JsonObject, options?: RequestOptions): Promise<ApiResult> {
    return this.send("POST", "/v1/tags/{resourceArn}", { resourceArn }, body, {}, options);
  }

  /** Lists the types for a given API. */
  listTypes(
    apiId: string,
    format: DefinitionFormat,
    query: PageQuery = {},
    options?: RequestOptions
  ): Promise<ApiResult> {
    return this.send(
      "GET",
      "/v1/apis/{apiId}/types#format",
      { apiId },
      undefined,
      { format, ...query },
      options
    );
  }

  /** Lists Type objects by the source API association ID. */
  listTypesByAssociation(
    mergedApiIdentifier: string,
    associationId: string,
    format: DefinitionFormat,
    query: PageQuery = {},
    options?: RequestOptions
  ): Promise<ApiResult> {
    return this.send(
      "GET",
      "/v1/mergedApis/{mergedApiIdentifier}/sourceApiAssociations/{associationId}/types#format",
      { mergedApiIdentifier, associationId },
      undefined,
      { format, ...query },
      options
    );
  }

  /** Initiates a merge operation. */
  startSchemaMerge(
    mergedApiIdentifier: string,
    associationId: string,
    options?: RequestOptions
  ): Promise<ApiResult> {
    return this.send(
      "POST",
      "/v1/mergedApis/{mergedApiIdentifier}/sourceApiAssociations/{associationId}/merge",
      { mergedApiIdentifier, associationId },
      undefined,
      {},
      options
    );
  }

  /** Untags a resource. */
  untagResource(
    resourceArn: string,
    tagKeys: readonly string[],
    options?: RequestOptions
  ): Promise<ApiResult> {
    return this.send(
      "DELETE",
      "/v1/tags/{resourceArn}#tagKeys",
      { resourceArn },
      undefined,
      { tagKeys },
      options
    );
  }

  /** Updates the cache for the GraphQL API. */
  updateApiCache(apiId: string, body: JsonObject, options?: RequestOptions): Promise<ApiResult> {
    return this.send("POST", "/v1/apis/{apiId}/ApiCaches/update", { apiId }, body, {}, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: AppSyncClientConfig = {}): AppSyncClient {
  return new AppSyncClient(config);
}
