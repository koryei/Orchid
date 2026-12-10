/**
 * Zero-dependency TypeScript SDK for the Amazon EventBridge Schema Registry
 * API (2019-12-02).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation in the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-schemas-2019-12-02-openapi.json` is
 * implemented here and declared in {@link SDK_ENDPOINTS}.
 */
import {
  appendQuery,
  resolveSameOrigin,
  splitFragment,
  substitutePathParams,
  type QueryParams,
} from "./url";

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
  /** Query string parameters; `undefined` and empty values are dropped. */
  query?: QueryParams;
}

/** Configuration for {@link SchemasClient}. */
export interface SchemasClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class SchemasApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "SchemasApiError";
    this.status = status;
    this.body = body;
  }
}

/** Region used when the caller does not pick one. */
export const DEFAULT_REGION = "us-east-1";

/** Base URL for {@link DEFAULT_REGION}. */
export const DEFAULT_BASE_URL = `https://schemas.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Opaque identifier of a registry, schema, discoverer or AWS resource. */
export type ArnOrName = string;

/** The type of a schema definition. */
export type SchemaType = "OpenApi3" | "JSONSchemaDraft4";

/** Key-value pairs associated with a resource. */
export type Tags = Record<string, string>;

/** State of a discoverer. */
export type DiscovererState = "STARTED" | "STOPPED";

/** Status of a code binding generation job. */
export type CodeGenerationStatus = "CREATE_IN_PROGRESS" | "CREATE_COMPLETE" | "CREATE_FAILED";

/** A discoverer resource summary. */
export interface DiscovererSummary {
  DiscovererArn?: ArnOrName;
  DiscovererId?: ArnOrName;
  SourceArn?: ArnOrName;
  State?: DiscovererState;
  CrossAccount?: boolean;
  Tags?: Tags;
}

/** A registry resource summary. */
export interface RegistrySummary {
  RegistryArn?: ArnOrName;
  RegistryName?: ArnOrName;
  Tags?: Tags;
}

/** A schema version summary. */
export interface SchemaVersionSummary {
  SchemaArn?: ArnOrName;
  SchemaName?: ArnOrName;
  SchemaVersion?: ArnOrName;
  Type?: SchemaType;
}

/** A schema resource summary. */
export interface SchemaSummary {
  LastModified?: string;
  SchemaArn?: ArnOrName;
  SchemaName?: ArnOrName;
  Tags?: Tags;
  VersionCount?: number;
}

/** A search result schema version summary. */
export interface SearchSchemaVersionSummary {
  CreatedDate?: string;
  SchemaVersion?: ArnOrName;
  Type?: SchemaType;
}

/** A search result schema summary. */
export interface SearchSchemaSummary {
  RegistryName?: ArnOrName;
  SchemaArn?: ArnOrName;
  SchemaName?: ArnOrName;
  SchemaVersions?: SearchSchemaVersionSummary[];
}

/** Request body for creating a discoverer. */
export interface CreateDiscovererRequest extends JsonObject {
  Description?: string;
  SourceArn: ArnOrName;
  CrossAccount?: boolean;
  tags?: Tags;
}

/** Request body for creating a registry. */
export interface CreateRegistryRequest extends JsonObject {
  Description?: string;
  tags?: Tags;
}

/** Request body for creating a schema. */
export interface CreateSchemaRequest extends JsonObject {
  Content: string;
  Description?: string;
  tags?: Tags;
  Type: SchemaType;
}

/** Request body for updating a schema. */
export interface UpdateSchemaRequest extends JsonObject {
  ClientTokenId?: string;
  Content?: string;
  Description?: string;
  Type?: SchemaType;
}

/** Request body for updating a registry. */
export interface UpdateRegistryRequest extends JsonObject {
  Description?: string;
}

/** Request body for updating a discoverer. */
export interface UpdateDiscovererRequest extends JsonObject {
  Description?: string;
  CrossAccount?: boolean;
}

/** Request body for putting a resource policy. */
export interface PutResourcePolicyRequest extends JsonObject {
  Policy: string;
  RevisionId?: string;
}

/** Request body for tagging a resource. */
export interface TagResourceRequest extends JsonObject {
  tags: Tags;
}

/** Request body for retrieving a discovered schema. */
export interface GetDiscoveredSchemaRequest extends JsonObject {
  Events: string[];
  Type: SchemaType;
}

/** Query parameters accepted when listing discoverers. */
export interface ListDiscoverersQuery {
  discovererIdPrefix?: string;
  limit?: number;
  nextToken?: string;
  sourceArnPrefix?: string;
  Limit?: string;
  NextToken?: string;
}

/** Query parameters accepted when listing registries. */
export interface ListRegistriesQuery {
  limit?: number;
  nextToken?: string;
  registryNamePrefix?: string;
  scope?: string;
  Limit?: string;
  NextToken?: string;
}

/** Query parameters accepted when listing schemas. */
export interface ListSchemasQuery {
  limit?: number;
  nextToken?: string;
  schemaNamePrefix?: string;
  Limit?: string;
  NextToken?: string;
}

/** Query parameters accepted when listing schema versions. */
export interface ListSchemaVersionsQuery {
  limit?: number;
  nextToken?: string;
  Limit?: string;
  NextToken?: string;
}

/** Query parameters accepted when searching schemas. */
export interface SearchSchemasQuery {
  keywords: string;
  limit?: number;
  nextToken?: string;
  Limit?: string;
  NextToken?: string;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/v1/discoverers", operationId: "CreateDiscoverer" },
  { method: "GET", path: "/v1/discoverers", operationId: "ListDiscoverers" },
  { method: "POST", path: "/v1/registries/name/{registryName}", operationId: "CreateRegistry" },
  { method: "DELETE", path: "/v1/registries/name/{registryName}", operationId: "DeleteRegistry" },
  { method: "GET", path: "/v1/registries/name/{registryName}", operationId: "DescribeRegistry" },
  { method: "PUT", path: "/v1/registries/name/{registryName}", operationId: "UpdateRegistry" },
  {
    method: "POST",
    path: "/v1/registries/name/{registryName}/schemas/name/{schemaName}",
    operationId: "CreateSchema",
  },
  {
    method: "DELETE",
    path: "/v1/registries/name/{registryName}/schemas/name/{schemaName}",
    operationId: "DeleteSchema",
  },
  {
    method: "GET",
    path: "/v1/registries/name/{registryName}/schemas/name/{schemaName}",
    operationId: "DescribeSchema",
  },
  {
    method: "PUT",
    path: "/v1/registries/name/{registryName}/schemas/name/{schemaName}",
    operationId: "UpdateSchema",
  },
  { method: "DELETE", path: "/v1/discoverers/id/{discovererId}", operationId: "DeleteDiscoverer" },
  { method: "GET", path: "/v1/discoverers/id/{discovererId}", operationId: "DescribeDiscoverer" },
  { method: "PUT", path: "/v1/discoverers/id/{discovererId}", operationId: "UpdateDiscoverer" },
  { method: "DELETE", path: "/v1/policy", operationId: "DeleteResourcePolicy" },
  { method: "GET", path: "/v1/policy", operationId: "GetResourcePolicy" },
  { method: "PUT", path: "/v1/policy", operationId: "PutResourcePolicy" },
  {
    method: "DELETE",
    path: "/v1/registries/name/{registryName}/schemas/name/{schemaName}/version/{schemaVersion}",
    operationId: "DeleteSchemaVersion",
  },
  {
    method: "GET",
    path: "/v1/registries/name/{registryName}/schemas/name/{schemaName}/language/{language}",
    operationId: "DescribeCodeBinding",
  },
  {
    method: "POST",
    path: "/v1/registries/name/{registryName}/schemas/name/{schemaName}/language/{language}",
    operationId: "PutCodeBinding",
  },
  {
    method: "GET",
    path: "/v1/registries/name/{registryName}/schemas/name/{schemaName}/export#type",
    operationId: "ExportSchema",
  },
  {
    method: "GET",
    path: "/v1/registries/name/{registryName}/schemas/name/{schemaName}/language/{language}/source",
    operationId: "GetCodeBindingSource",
  },
  { method: "POST", path: "/v1/discover", operationId: "GetDiscoveredSchema" },
  { method: "GET", path: "/v1/registries", operationId: "ListRegistries" },
  {
    method: "GET",
    path: "/v1/registries/name/{registryName}/schemas/name/{schemaName}/versions",
    operationId: "ListSchemaVersions",
  },
  { method: "GET", path: "/v1/registries/name/{registryName}/schemas", operationId: "ListSchemas" },
  { method: "GET", path: "/tags/{resource-arn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resource-arn}", operationId: "TagResource" },
  {
    method: "GET",
    path: "/v1/registries/name/{registryName}/schemas/search#keywords",
    operationId: "SearchSchemas",
  },
  {
    method: "POST",
    path: "/v1/discoverers/id/{discovererId}/start",
    operationId: "StartDiscoverer",
  },
  {
    method: "POST",
    path: "/v1/discoverers/id/{discovererId}/stop",
    operationId: "StopDiscoverer",
  },
  { method: "DELETE", path: "/tags/{resource-arn}#tagKeys", operationId: "UntagResource" },
] as const;

/** One entry of {@link SDK_ENDPOINTS}. */
export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** Extra per-call options used internally by the endpoint methods. */
interface CallOptions extends RequestOptions {
  pathParams?: Record<string, string | number>;
  body?: JsonObject;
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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for the Amazon EventBridge Schema Registry API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class SchemasClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: SchemasClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://schemas.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** The base URL every request is resolved against. */
  get endpoint(): string {
    return this.baseUrl;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async request<T>(
    operationId: string,
    method: string,
    pathTemplate: string,
    options?: CallOptions
  ): Promise<T> {
    const substituted = substitutePathParams(pathTemplate, options?.pathParams);
    const withQuery = appendQuery(substituted, options?.query);
    const url = this.buildUrl(splitFragment(withQuery).path);
    const payload = options?.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        headers.set("X-Amz-Target", `Schemas.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new SchemasApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof SchemasApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Creates a discoverer. */
  createDiscoverer(body: CreateDiscovererRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("CreateDiscoverer", "POST", "/v1/discoverers", {
      ...options,
      body,
    });
  }

  /** Lists the discoverers, optionally filtered by ID or source ARN prefix. */
  listDiscoverers(query: ListDiscoverersQuery = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("ListDiscoverers", "GET", "/v1/discoverers", {
      ...options,
      query: { ...query, ...options?.query },
    });
  }

  /** Creates a registry with the given name. */
  createRegistry(
    registryName: string,
    body: CreateRegistryRequest = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "CreateRegistry",
      "POST",
      "/v1/registries/name/{registryName}",
      { ...options, pathParams: { registryName }, body }
    );
  }

  /** Deletes a registry. */
  deleteRegistry(registryName: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DeleteRegistry",
      "DELETE",
      "/v1/registries/name/{registryName}",
      { ...options, pathParams: { registryName } }
    );
  }

  /** Describes a registry. */
  describeRegistry(registryName: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DescribeRegistry",
      "GET",
      "/v1/registries/name/{registryName}",
      { ...options, pathParams: { registryName } }
    );
  }

  /** Updates a registry description. */
  updateRegistry(
    registryName: string,
    body: UpdateRegistryRequest = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "UpdateRegistry",
      "PUT",
      "/v1/registries/name/{registryName}",
      { ...options, pathParams: { registryName }, body }
    );
  }

  /** Creates a schema definition in a registry. */
  createSchema(
    registryName: string,
    schemaName: string,
    body: CreateSchemaRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "CreateSchema",
      "POST",
      "/v1/registries/name/{registryName}/schemas/name/{schemaName}",
      { ...options, pathParams: { registryName, schemaName }, body }
    );
  }

  /** Deletes a schema definition. */
  deleteSchema(
    registryName: string,
    schemaName: string,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DeleteSchema",
      "DELETE",
      "/v1/registries/name/{registryName}/schemas/name/{schemaName}",
      { ...options, pathParams: { registryName, schemaName } }
    );
  }

  /** Retrieves a schema definition, optionally at a specific version. */
  describeSchema(
    registryName: string,
    schemaName: string,
    query: { schemaVersion?: string } = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DescribeSchema",
      "GET",
      "/v1/registries/name/{registryName}/schemas/name/{schemaName}",
      {
        ...options,
        pathParams: { registryName, schemaName },
        query: { ...query, ...options?.query },
      }
    );
  }

  /** Updates a schema definition. */
  updateSchema(
    registryName: string,
    schemaName: string,
    body: UpdateSchemaRequest = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "UpdateSchema",
      "PUT",
      "/v1/registries/name/{registryName}/schemas/name/{schemaName}",
      { ...options, pathParams: { registryName, schemaName }, body }
    );
  }

  /** Deletes a discoverer. */
  deleteDiscoverer(discovererId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DeleteDiscoverer",
      "DELETE",
      "/v1/discoverers/id/{discovererId}",
      { ...options, pathParams: { discovererId } }
    );
  }

  /** Describes a discoverer. */
  describeDiscoverer(discovererId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DescribeDiscoverer",
      "GET",
      "/v1/discoverers/id/{discovererId}",
      { ...options, pathParams: { discovererId } }
    );
  }

  /** Updates a discoverer's description or cross-account support. */
  updateDiscoverer(
    discovererId: string,
    body: UpdateDiscovererRequest = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "UpdateDiscoverer",
      "PUT",
      "/v1/discoverers/id/{discovererId}",
      { ...options, pathParams: { discovererId }, body }
    );
  }

  /** Deletes the resource-based policy attached to a registry. */
  deleteResourcePolicy(
    query: { registryName?: string } = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("DeleteResourcePolicy", "DELETE", "/v1/policy", {
      ...options,
      query: { ...query, ...options?.query },
    });
  }

  /** Retrieves the resource-based policy attached to a registry. */
  getResourcePolicy(
    query: { registryName?: string } = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GetResourcePolicy", "GET", "/v1/policy", {
      ...options,
      query: { ...query, ...options?.query },
    });
  }

  /** Attaches a resource-based policy to a registry. */
  putResourcePolicy(
    body: PutResourcePolicyRequest,
    query: { registryName?: string } = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("PutResourcePolicy", "PUT", "/v1/policy", {
      ...options,
      query: { ...query, ...options?.query },
      body,
    });
  }

  /** Deletes a specific schema version. */
  deleteSchemaVersion(
    registryName: string,
    schemaName: string,
    schemaVersion: string,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DeleteSchemaVersion",
      "DELETE",
      "/v1/registries/name/{registryName}/schemas/name/{schemaName}/version/{schemaVersion}",
      { ...options, pathParams: { registryName, schemaName, schemaVersion } }
    );
  }

  /** Describes a code binding URI for a schema and language. */
  describeCodeBinding(
    registryName: string,
    schemaName: string,
    language: string,
    query: { schemaVersion?: string } = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DescribeCodeBinding",
      "GET",
      "/v1/registries/name/{registryName}/schemas/name/{schemaName}/language/{language}",
      {
        ...options,
        pathParams: { registryName, schemaName, language },
        query: { ...query, ...options?.query },
      }
    );
  }

  /** Starts generating a code binding for a schema and language. */
  putCodeBinding(
    registryName: string,
    schemaName: string,
    language: string,
    query: { schemaVersion?: string } = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "PutCodeBinding",
      "POST",
      "/v1/registries/name/{registryName}/schemas/name/{schemaName}/language/{language}",
      {
        ...options,
        pathParams: { registryName, schemaName, language },
        query: { ...query, ...options?.query },
      }
    );
  }

  /** Exports a schema definition in the requested format. */
  exportSchema(
    registryName: string,
    schemaName: string,
    type: string,
    query: { schemaVersion?: string } = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "ExportSchema",
      "GET",
      "/v1/registries/name/{registryName}/schemas/name/{schemaName}/export",
      {
        ...options,
        pathParams: { registryName, schemaName },
        query: { type, ...query, ...options?.query },
      }
    );
  }

  /** Downloads the source of a generated code binding. */
  getCodeBindingSource(
    registryName: string,
    schemaName: string,
    language: string,
    query: { schemaVersion?: string } = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GetCodeBindingSource",
      "GET",
      "/v1/registries/name/{registryName}/schemas/name/{schemaName}/language/{language}/source",
      {
        ...options,
        pathParams: { registryName, schemaName, language },
        query: { ...query, ...options?.query },
      }
    );
  }

  /** Infers a schema from a sample of events. */
  getDiscoveredSchema(
    body: GetDiscoveredSchemaRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GetDiscoveredSchema", "POST", "/v1/discover", {
      ...options,
      body,
    });
  }

  /** Lists the registries. */
  listRegistries(query: ListRegistriesQuery = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("ListRegistries", "GET", "/v1/registries", {
      ...options,
      query: { ...query, ...options?.query },
    });
  }

  /** Lists the versions of a schema. */
  listSchemaVersions(
    registryName: string,
    schemaName: string,
    query: ListSchemaVersionsQuery = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "ListSchemaVersions",
      "GET",
      "/v1/registries/name/{registryName}/schemas/name/{schemaName}/versions",
      {
        ...options,
        pathParams: { registryName, schemaName },
        query: { ...query, ...options?.query },
      }
    );
  }

  /** Lists the schemas in a registry. */
  listSchemas(
    registryName: string,
    query: ListSchemasQuery = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "ListSchemas",
      "GET",
      "/v1/registries/name/{registryName}/schemas",
      { ...options, pathParams: { registryName }, query: { ...query, ...options?.query } }
    );
  }

  /** Lists the tags attached to a resource. */
  listTagsForResource(resourceArn: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("ListTagsForResource", "GET", "/tags/{resource-arn}", {
      ...options,
      pathParams: { "resource-arn": resourceArn },
    });
  }

  /** Adds tags to a resource. */
  tagResource(
    resourceArn: string,
    body: TagResourceRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("TagResource", "POST", "/tags/{resource-arn}", {
      ...options,
      pathParams: { "resource-arn": resourceArn },
      body,
    });
  }

  /** Searches the schemas in a registry by keyword. */
  searchSchemas(
    registryName: string,
    query: SearchSchemasQuery,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "SearchSchemas",
      "GET",
      "/v1/registries/name/{registryName}/schemas/search",
      { ...options, pathParams: { registryName }, query: { ...query, ...options?.query } }
    );
  }

  /** Starts a discoverer. */
  startDiscoverer(discovererId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "StartDiscoverer",
      "POST",
      "/v1/discoverers/id/{discovererId}/start",
      { ...options, pathParams: { discovererId } }
    );
  }

  /** Stops a discoverer. */
  stopDiscoverer(discovererId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "StopDiscoverer",
      "POST",
      "/v1/discoverers/id/{discovererId}/stop",
      { ...options, pathParams: { discovererId } }
    );
  }

  /** Removes tags from a resource. */
  untagResource(
    resourceArn: string,
    tagKeys: string[],
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("UntagResource", "DELETE", "/tags/{resource-arn}", {
      ...options,
      pathParams: { "resource-arn": resourceArn },
      query: { tagKeys, ...options?.query },
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: SchemasClientConfig = {}): SchemasClient {
  return new SchemasClient(config);
}
