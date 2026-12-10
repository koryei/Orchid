/**
 * Zero-dependency TypeScript SDK for AWS Resource Explorer (2022-07-28).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation of the OpenAPI document
 * `specs/valid/apisguru-apis-amazonaws.com-resource-explorer-2-2022-07-28-openapi.json`
 * is exposed as one typed method and declared in {@link SDK_ENDPOINTS}.
 */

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

/** Configuration for {@link ResourceExplorerClient}. */
export interface ResourceExplorerClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class ResourceExplorerApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ResourceExplorerApiError";
    this.status = status;
    this.body = body;
  }
}

/** Default Amazon Web Services Region used when none is configured. */
export const DEFAULT_REGION = "us-east-1";

/** Builds the regional service endpoint for `region`. */
export function regionalBaseUrl(region: string): string {
  return `https://resource-explorer-2.${region}.api.aws`;
}

/** Default service endpoint. */
export const DEFAULT_BASE_URL = regionalBaseUrl(DEFAULT_REGION);

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin (SSRF guard).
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

/** Substitutes `{name}` placeholders in a path template. */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined`
 * and empty values are dropped; array values produce repeated keys.
 */
export function appendQuery(
  path: string,
  params: Record<string, string | number | readonly string[] | undefined>
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, item);
      }
    } else {
      search.append(key, String(value));
    }
  }
  const qs = search.toString();
  if (qs.length === 0) {
    return path;
  }
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
}

/** Index type: a local index or the account-wide aggregator index. */
export type IndexType = "LOCAL" | "AGGREGATOR";

/** Lifecycle state of an index. */
export type IndexState = "CREATING" | "ACTIVE" | "DELETING" | "DELETED" | "UPDATING";

/** Tag key and value pairs attached to a view or index. */
export type TagMap = Record<string, string>;

/** A search filter defines which resources can be part of a result set. */
export interface SearchFilter extends JsonObject {
  FilterString: string;
}

/** An additional resource property that a view can include. */
export interface IncludedProperty extends JsonObject {
  Name: string;
}

/** A view into the index with its filters and included properties. */
export interface View extends JsonObject {
  Filters?: SearchFilter;
  IncludedProperties?: IncludedProperty[];
  LastUpdatedAt?: string;
  Owner?: string;
  Scope?: string;
  ViewArn?: string;
}

/** An index in one Region. */
export interface Index extends JsonObject {
  Arn?: string;
  Region?: string;
  Type?: IndexType;
}

/** A property of a discovered resource. */
export interface ResourceProperty extends JsonObject {
  Data?: JsonObject;
  LastReportedAt?: string;
  Name?: string;
}

/** A resource discovered and indexed by Resource Explorer. */
export interface Resource extends JsonObject {
  Arn?: string;
  LastReportedAt?: string;
  OwningAccountId?: string;
  Properties?: ResourceProperty[];
  Region?: string;
  ResourceType?: string;
  Service?: string;
}

/** A resource type supported by Resource Explorer. */
export interface SupportedResourceType extends JsonObject {
  ResourceType?: string;
  Service?: string;
}

/** Information about how many resources matched a query. */
export interface ResourceCount extends JsonObject {
  Complete?: boolean;
  TotalResources?: number;
}

/** One per-view error returned by BatchGetView. */
export interface BatchGetViewError extends JsonObject {
  ErrorMessage: string;
  ViewArn: string;
}

export interface AssociateDefaultViewInput extends JsonObject {
  ViewArn: string;
}

export interface AssociateDefaultViewOutput extends JsonObject {
  ViewArn?: string;
}

export interface BatchGetViewInput extends JsonObject {
  ViewArns?: string[];
}

export interface BatchGetViewOutput extends JsonObject {
  Errors?: BatchGetViewError[];
  Views?: View[];
}

export interface CreateIndexInput extends JsonObject {
  ClientToken?: string;
  Tags?: TagMap;
}

export interface CreateIndexOutput extends JsonObject {
  Arn?: string;
  CreatedAt?: string;
  State?: IndexState;
}

export interface CreateViewInput extends JsonObject {
  ClientToken?: string;
  Filters?: SearchFilter;
  IncludedProperties?: IncludedProperty[];
  Tags?: TagMap;
  ViewName: string;
}

export interface CreateViewOutput extends JsonObject {
  View?: View;
}

export interface DeleteIndexInput extends JsonObject {
  Arn: string;
}

export interface DeleteIndexOutput extends JsonObject {
  Arn?: string;
  LastUpdatedAt?: string;
  State?: IndexState;
}

export interface DeleteViewInput extends JsonObject {
  ViewArn: string;
}

export interface DeleteViewOutput extends JsonObject {
  ViewArn?: string;
}

export interface GetDefaultViewOutput extends JsonObject {
  ViewArn?: string;
}

export interface GetIndexOutput extends JsonObject {
  Arn?: string;
  CreatedAt?: string;
  LastUpdatedAt?: string;
  ReplicatingFrom?: string[];
  ReplicatingTo?: string[];
  State?: IndexState;
  Tags?: TagMap;
  Type?: IndexType;
}

export interface GetViewInput extends JsonObject {
  ViewArn: string;
}

export interface GetViewOutput extends JsonObject {
  Tags?: TagMap;
  View?: View;
}

export interface ListIndexesInput extends JsonObject {
  MaxResults?: number;
  NextToken?: string;
  Regions?: string[];
  Type?: IndexType;
}

export interface ListIndexesOutput extends JsonObject {
  Indexes?: Index[];
  NextToken?: string;
}

export interface ListSupportedResourceTypesInput extends JsonObject {
  MaxResults?: number;
  NextToken?: string;
}

export interface ListSupportedResourceTypesOutput extends JsonObject {
  NextToken?: string;
  ResourceTypes?: SupportedResourceType[];
}

export interface ListTagsForResourceOutput extends JsonObject {
  Tags?: TagMap;
}

export interface ListViewsInput extends JsonObject {
  MaxResults?: number;
  NextToken?: string;
}

export interface ListViewsOutput extends JsonObject {
  NextToken?: string;
  Views?: string[];
}

export interface SearchInput extends JsonObject {
  MaxResults?: number;
  NextToken?: string;
  QueryString: string;
  ViewArn?: string;
}

export interface SearchOutput extends JsonObject {
  Count?: ResourceCount;
  NextToken?: string;
  Resources?: Resource[];
  ViewArn?: string;
}

export interface TagResourceInput extends JsonObject {
  Tags?: TagMap;
}

export interface TagResourceOutput extends JsonObject {
  [key: string]: unknown;
}

export interface UntagResourceOutput extends JsonObject {
  [key: string]: unknown;
}

export interface UpdateIndexTypeInput extends JsonObject {
  Arn: string;
  Type: IndexType;
}

export interface UpdateIndexTypeOutput extends JsonObject {
  Arn?: string;
  LastUpdatedAt?: string;
  State?: IndexState;
  Type?: IndexType;
}

export interface UpdateViewInput extends JsonObject {
  Filters?: SearchFilter;
  IncludedProperties?: IncludedProperty[];
  ViewArn: string;
}

export interface UpdateViewOutput extends JsonObject {
  View?: View;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/AssociateDefaultView", operationId: "AssociateDefaultView" },
  { method: "POST", path: "/BatchGetView", operationId: "BatchGetView" },
  { method: "POST", path: "/CreateIndex", operationId: "CreateIndex" },
  { method: "POST", path: "/CreateView", operationId: "CreateView" },
  { method: "POST", path: "/DeleteIndex", operationId: "DeleteIndex" },
  { method: "POST", path: "/DeleteView", operationId: "DeleteView" },
  { method: "POST", path: "/DisassociateDefaultView", operationId: "DisassociateDefaultView" },
  { method: "POST", path: "/GetDefaultView", operationId: "GetDefaultView" },
  { method: "POST", path: "/GetIndex", operationId: "GetIndex" },
  { method: "POST", path: "/GetView", operationId: "GetView" },
  { method: "POST", path: "/ListIndexes", operationId: "ListIndexes" },
  {
    method: "POST",
    path: "/ListSupportedResourceTypes",
    operationId: "ListSupportedResourceTypes",
  },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "POST", path: "/ListViews", operationId: "ListViews" },
  { method: "POST", path: "/Search", operationId: "Search" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
  { method: "POST", path: "/UpdateIndexType", operationId: "UpdateIndexType" },
  { method: "POST", path: "/UpdateView", operationId: "UpdateView" },
];

/** Union of every declared endpoint. */
export type SdkEndpoint = EndpointSpec;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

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
 * Client for AWS Resource Explorer.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live here so each endpoint method stays a thin typed wrapper.
 */
export class ResourceExplorerClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ResourceExplorerClientConfig = {}) {
    this.baseUrl = (
      config.baseUrl ?? regionalBaseUrl(config.region ?? DEFAULT_REGION)
    ).replace(/\/+$/, "");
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

  private async request<T>(
    operationId: string,
    method: string,
    path: string,
    body?: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new ResourceExplorerApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof ResourceExplorerApiError) {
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

  /** Sets the specified view as the default for the Region. */
  associateDefaultView(
    input: AssociateDefaultViewInput,
    options?: RequestOptions
  ): Promise<AssociateDefaultViewOutput> {
    return this.request("AssociateDefaultView", "POST", "/AssociateDefaultView", input, options);
  }

  /** Retrieves details about a list of views. */
  batchGetView(
    input: BatchGetViewInput,
    options?: RequestOptions
  ): Promise<BatchGetViewOutput> {
    return this.request("BatchGetView", "POST", "/BatchGetView", input, options);
  }

  /** Turns on Resource Explorer in the Region by creating an index. */
  createIndex(input: CreateIndexInput, options?: RequestOptions): Promise<CreateIndexOutput> {
    return this.request("CreateIndex", "POST", "/CreateIndex", input, options);
  }

  /** Creates a view that users can query with Search. */
  createView(input: CreateViewInput, options?: RequestOptions): Promise<CreateViewOutput> {
    return this.request("CreateView", "POST", "/CreateView", input, options);
  }

  /** Deletes the specified index and turns off Resource Explorer in the Region. */
  deleteIndex(input: DeleteIndexInput, options?: RequestOptions): Promise<DeleteIndexOutput> {
    return this.request("DeleteIndex", "POST", "/DeleteIndex", input, options);
  }

  /** Deletes the specified view. */
  deleteView(input: DeleteViewInput, options?: RequestOptions): Promise<DeleteViewOutput> {
    return this.request("DeleteView", "POST", "/DeleteView", input, options);
  }

  /** Removes the default view for the Region. */
  disassociateDefaultView(options?: RequestOptions): Promise<JsonObject> {
    return this.request("DisassociateDefaultView", "POST", "/DisassociateDefaultView", {}, options);
  }

  /** Retrieves the ARN of the default view for the Region. */
  getDefaultView(options?: RequestOptions): Promise<GetDefaultViewOutput> {
    return this.request("GetDefaultView", "POST", "/GetDefaultView", {}, options);
  }

  /** Retrieves details about the index in the Region. */
  getIndex(options?: RequestOptions): Promise<GetIndexOutput> {
    return this.request("GetIndex", "POST", "/GetIndex", {}, options);
  }

  /** Retrieves details of the specified view. */
  getView(input: GetViewInput, options?: RequestOptions): Promise<GetViewOutput> {
    return this.request("GetView", "POST", "/GetView", input, options);
  }

  /** Lists all indexes currently collecting resource information. */
  listIndexes(
    input: ListIndexesInput = {},
    options?: RequestOptions
  ): Promise<ListIndexesOutput> {
    return this.request("ListIndexes", "POST", "/ListIndexes", input, options);
  }

  /** Lists all resource types currently supported by Resource Explorer. */
  listSupportedResourceTypes(
    input: ListSupportedResourceTypesInput = {},
    options?: RequestOptions
  ): Promise<ListSupportedResourceTypesOutput> {
    return this.request(
      "ListSupportedResourceTypes",
      "POST",
      "/ListSupportedResourceTypes",
      input,
      options
    );
  }

  /** Lists the tags attached to the specified resource. */
  listTagsForResource(
    resourceArn: string,
    options?: RequestOptions
  ): Promise<ListTagsForResourceOutput> {
    return this.request(
      "ListTagsForResource",
      "GET",
      fillPath("/tags/{resourceArn}", { resourceArn }),
      undefined,
      options
    );
  }

  /** Lists the ARNs of the views available in the Region. */
  listViews(input: ListViewsInput = {}, options?: RequestOptions): Promise<ListViewsOutput> {
    return this.request("ListViews", "POST", "/ListViews", input, options);
  }

  /** Searches for resources that match the specified criteria. */
  search(input: SearchInput, options?: RequestOptions): Promise<SearchOutput> {
    return this.request("Search", "POST", "/Search", input, options);
  }

  /** Adds tag key and value pairs to a view or index. */
  tagResource(
    resourceArn: string,
    input: TagResourceInput = {},
    options?: RequestOptions
  ): Promise<TagResourceOutput> {
    return this.request(
      "TagResource",
      "POST",
      fillPath("/tags/{resourceArn}", { resourceArn }),
      input,
      options
    );
  }

  /** Removes tag key and value pairs from a view or index. */
  untagResource(
    resourceArn: string,
    tagKeys: readonly string[],
    options?: RequestOptions
  ): Promise<UntagResourceOutput> {
    const path = appendQuery(fillPath("/tags/{resourceArn}#tagKeys", { resourceArn }), {
      tagKeys,
    });
    return this.request("UntagResource", "DELETE", path, undefined, options);
  }

  /** Changes the index type between LOCAL and AGGREGATOR. */
  updateIndexType(
    input: UpdateIndexTypeInput,
    options?: RequestOptions
  ): Promise<UpdateIndexTypeOutput> {
    return this.request("UpdateIndexType", "POST", "/UpdateIndexType", input, options);
  }

  /** Modifies the filters and included properties of a view. */
  updateView(input: UpdateViewInput, options?: RequestOptions): Promise<UpdateViewOutput> {
    return this.request("UpdateView", "POST", "/UpdateView", input, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: ResourceExplorerClientConfig = {}
): ResourceExplorerClient {
  return new ResourceExplorerClient(config);
}
