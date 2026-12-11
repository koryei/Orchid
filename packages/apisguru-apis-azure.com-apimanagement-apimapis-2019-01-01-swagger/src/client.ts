/**
 * Zero-dependency TypeScript SDK for the Azure API Management "Apis" resource provider
 * (api-version `2019-01-01`).
 *
 * Every operation of the OpenAPI document is addressable through the typed
 * {@link OrchidClient.invoke} dispatcher: the path parameters of an operation are
 * required (and checked) at compile time because they are derived from the literal
 * path template. Only Web Standards are used: `fetch`, `URL`, `Headers` and
 * `AbortController`.
 */

/** HTTP verbs supported by the OpenAPI document. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Root of every API Management resource path. */
const SERVICE_SCOPE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

/** `.../apis/{apiId}` prefix shared by every API scoped operation. */
const API_SCOPE = `${SERVICE_SCOPE}/apis/{apiId}`;

/** Shape of one operation entry of {@link OPERATIONS}. */
export interface Operation {
  readonly method: HttpMethod;
  readonly path: string;
}

/**
 * Every operation of the API Management "Apis" API, keyed by `operationId`.
 * The entries are the single source of truth for {@link SDK_ENDPOINTS}.
 */
export const OPERATIONS = {
  Api_ListByService: { method: "GET", path: `${SERVICE_SCOPE}/apis` },
  Api_Get: { method: "GET", path: API_SCOPE },
  Api_CreateOrUpdate: { method: "PUT", path: API_SCOPE },
  Api_Update: { method: "PATCH", path: API_SCOPE },
  Api_Delete: { method: "DELETE", path: API_SCOPE },
  Api_GetEntityTag: { method: "HEAD", path: API_SCOPE },
  ApiDiagnostic_ListByService: { method: "GET", path: `${API_SCOPE}/diagnostics` },
  ApiDiagnostic_Get: { method: "GET", path: `${API_SCOPE}/diagnostics/{diagnosticId}` },
  ApiDiagnostic_CreateOrUpdate: { method: "PUT", path: `${API_SCOPE}/diagnostics/{diagnosticId}` },
  ApiDiagnostic_Update: { method: "PATCH", path: `${API_SCOPE}/diagnostics/{diagnosticId}` },
  ApiDiagnostic_Delete: { method: "DELETE", path: `${API_SCOPE}/diagnostics/{diagnosticId}` },
  ApiDiagnostic_GetEntityTag: { method: "HEAD", path: `${API_SCOPE}/diagnostics/{diagnosticId}` },
  ApiIssue_ListByService: { method: "GET", path: `${API_SCOPE}/issues` },
  ApiIssue_Get: { method: "GET", path: `${API_SCOPE}/issues/{issueId}` },
  ApiIssue_CreateOrUpdate: { method: "PUT", path: `${API_SCOPE}/issues/{issueId}` },
  ApiIssue_Update: { method: "PATCH", path: `${API_SCOPE}/issues/{issueId}` },
  ApiIssue_Delete: { method: "DELETE", path: `${API_SCOPE}/issues/{issueId}` },
  ApiIssue_GetEntityTag: { method: "HEAD", path: `${API_SCOPE}/issues/{issueId}` },
  ApiIssueAttachment_ListByService: { method: "GET", path: `${API_SCOPE}/issues/{issueId}/attachments` },
  ApiIssueAttachment_Get: { method: "GET", path: `${API_SCOPE}/issues/{issueId}/attachments/{attachmentId}` },
  ApiIssueAttachment_CreateOrUpdate: { method: "PUT", path: `${API_SCOPE}/issues/{issueId}/attachments/{attachmentId}` },
  ApiIssueAttachment_Delete: { method: "DELETE", path: `${API_SCOPE}/issues/{issueId}/attachments/{attachmentId}` },
  ApiIssueAttachment_GetEntityTag: { method: "HEAD", path: `${API_SCOPE}/issues/{issueId}/attachments/{attachmentId}` },
  ApiIssueComment_ListByService: { method: "GET", path: `${API_SCOPE}/issues/{issueId}/comments` },
  ApiIssueComment_Get: { method: "GET", path: `${API_SCOPE}/issues/{issueId}/comments/{commentId}` },
  ApiIssueComment_CreateOrUpdate: { method: "PUT", path: `${API_SCOPE}/issues/{issueId}/comments/{commentId}` },
  ApiIssueComment_Delete: { method: "DELETE", path: `${API_SCOPE}/issues/{issueId}/comments/{commentId}` },
  ApiIssueComment_GetEntityTag: { method: "HEAD", path: `${API_SCOPE}/issues/{issueId}/comments/{commentId}` },
  ApiOperation_ListByApi: { method: "GET", path: `${API_SCOPE}/operations` },
  ApiOperation_Get: { method: "GET", path: `${API_SCOPE}/operations/{operationId}` },
  ApiOperation_CreateOrUpdate: { method: "PUT", path: `${API_SCOPE}/operations/{operationId}` },
  ApiOperation_Update: { method: "PATCH", path: `${API_SCOPE}/operations/{operationId}` },
  ApiOperation_Delete: { method: "DELETE", path: `${API_SCOPE}/operations/{operationId}` },
  ApiOperation_GetEntityTag: { method: "HEAD", path: `${API_SCOPE}/operations/{operationId}` },
  ApiOperationPolicy_ListByOperation: { method: "GET", path: `${API_SCOPE}/operations/{operationId}/policies` },
  ApiOperationPolicy_Get: { method: "GET", path: `${API_SCOPE}/operations/{operationId}/policies/{policyId}` },
  ApiOperationPolicy_CreateOrUpdate: {
    method: "PUT",
    path: `${API_SCOPE}/operations/{operationId}/policies/{policyId}`,
  },
  ApiOperationPolicy_Delete: { method: "DELETE", path: `${API_SCOPE}/operations/{operationId}/policies/{policyId}` },
  ApiOperationPolicy_GetEntityTag: {
    method: "HEAD",
    path: `${API_SCOPE}/operations/{operationId}/policies/{policyId}`,
  },
  Tag_ListByOperation: { method: "GET", path: `${API_SCOPE}/operations/{operationId}/tags` },
  Tag_GetByOperation: { method: "GET", path: `${API_SCOPE}/operations/{operationId}/tags/{tagId}` },
  Tag_AssignToOperation: { method: "PUT", path: `${API_SCOPE}/operations/{operationId}/tags/{tagId}` },
  Tag_DetachFromOperation: { method: "DELETE", path: `${API_SCOPE}/operations/{operationId}/tags/{tagId}` },
  Tag_GetEntityStateByOperation: { method: "HEAD", path: `${API_SCOPE}/operations/{operationId}/tags/{tagId}` },
  Operation_ListByTags: { method: "GET", path: `${API_SCOPE}/operationsByTags` },
  ApiPolicy_ListByApi: { method: "GET", path: `${API_SCOPE}/policies` },
  ApiPolicy_Get: { method: "GET", path: `${API_SCOPE}/policies/{policyId}` },
  ApiPolicy_CreateOrUpdate: { method: "PUT", path: `${API_SCOPE}/policies/{policyId}` },
  ApiPolicy_Delete: { method: "DELETE", path: `${API_SCOPE}/policies/{policyId}` },
  ApiPolicy_GetEntityTag: { method: "HEAD", path: `${API_SCOPE}/policies/{policyId}` },
  ApiProduct_ListByApis: { method: "GET", path: `${API_SCOPE}/products` },
  ApiRelease_ListByService: { method: "GET", path: `${API_SCOPE}/releases` },
  ApiRelease_Get: { method: "GET", path: `${API_SCOPE}/releases/{releaseId}` },
  ApiRelease_CreateOrUpdate: { method: "PUT", path: `${API_SCOPE}/releases/{releaseId}` },
  ApiRelease_Update: { method: "PATCH", path: `${API_SCOPE}/releases/{releaseId}` },
  ApiRelease_Delete: { method: "DELETE", path: `${API_SCOPE}/releases/{releaseId}` },
  ApiRelease_GetEntityTag: { method: "HEAD", path: `${API_SCOPE}/releases/{releaseId}` },
  ApiRevision_ListByService: { method: "GET", path: `${API_SCOPE}/revisions` },
  ApiSchema_ListByApi: { method: "GET", path: `${API_SCOPE}/schemas` },
  ApiSchema_Get: { method: "GET", path: `${API_SCOPE}/schemas/{schemaId}` },
  ApiSchema_CreateOrUpdate: { method: "PUT", path: `${API_SCOPE}/schemas/{schemaId}` },
  ApiSchema_Delete: { method: "DELETE", path: `${API_SCOPE}/schemas/{schemaId}` },
  ApiSchema_GetEntityTag: { method: "HEAD", path: `${API_SCOPE}/schemas/{schemaId}` },
  ApiTagDescription_ListByService: { method: "GET", path: `${API_SCOPE}/tagDescriptions` },
  ApiTagDescription_Get: { method: "GET", path: `${API_SCOPE}/tagDescriptions/{tagId}` },
  ApiTagDescription_CreateOrUpdate: { method: "PUT", path: `${API_SCOPE}/tagDescriptions/{tagId}` },
  ApiTagDescription_Delete: { method: "DELETE", path: `${API_SCOPE}/tagDescriptions/{tagId}` },
  ApiTagDescription_GetEntityTag: { method: "HEAD", path: `${API_SCOPE}/tagDescriptions/{tagId}` },
  Tag_ListByApi: { method: "GET", path: `${API_SCOPE}/tags` },
  Tag_GetByApi: { method: "GET", path: `${API_SCOPE}/tags/{tagId}` },
  Tag_AssignToApi: { method: "PUT", path: `${API_SCOPE}/tags/{tagId}` },
  Tag_DetachFromApi: { method: "DELETE", path: `${API_SCOPE}/tags/{tagId}` },
  Tag_GetEntityStateByApi: { method: "HEAD", path: `${API_SCOPE}/tags/{tagId}` },
} as const satisfies Record<string, Operation>;

/** Identifier of an operation of the API Management "Apis" API. */
export type OperationId = keyof typeof OPERATIONS;

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = Object.entries(OPERATIONS).map(([operationId, operation]) => ({
  method: operation.method,
  path: operation.path,
  operationId,
}));

/** Names of the path parameters of a literal path template. */
export type PathParamNames<Template extends string> = Template extends `${string}{${infer Name}}${infer Rest}`
  ? Name | PathParamNames<Rest>
  : never;

/** Path template of an operation. */
export type PathOf<Id extends OperationId> = (typeof OPERATIONS)[Id]["path"];

/** Optional OData style query parameters supported by the API. */
export interface QueryOptions {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
  readonly tags?: string;
  readonly expandApiVersionSet?: boolean;
  readonly expandCommentsAttachments?: boolean;
  readonly deleteRevisions?: boolean;
  readonly apiVersion?: string;
}

/** Conditional request header accepted by mutating operations. */
export interface ConditionalOptions {
  readonly ifMatch?: string;
}

/** Parameters accepted by an operation: path parameters are required, the rest optional. */
export type CallParams<Id extends OperationId> = {
  [Name in PathParamNames<PathOf<Id>>]: string;
} & QueryOptions &
  ConditionalOptions;

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
  readonly body?: unknown;
  readonly headers?: Readonly<Record<string, string>>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** API Management subscription key (`Ocp-Apim-Subscription-Key`). */
  subscriptionKey?: string;
  /** Azure AD bearer token, static or refreshed lazily. */
  accessToken?: string | (() => string | Promise<string>);
  /** Extra headers merged into every request. */
  headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** One page of a paged Azure response. */
export interface Page<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Envelope returned by the entity-tag (HEAD) operations. */
export interface EntityTag {
  readonly etag: string | null;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-01-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

interface ResponseEnvelope {
  readonly status: number;
  readonly etag: string | null;
  readonly data: unknown;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathValue(value: string): string {
  if (value.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (value.includes("..") || value.includes("/") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error(`Control character in path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

function toQuery(params: QueryOptions & ConditionalOptions): Record<string, string> {
  const query: Record<string, string> = {};
  if (params.filter !== undefined && params.filter !== "") {
    query["$filter"] = params.filter;
  }
  if (params.top !== undefined) {
    query["$top"] = String(params.top);
  }
  if (params.skip !== undefined) {
    query["$skip"] = String(params.skip);
  }
  if (params.tags !== undefined && params.tags !== "") {
    query["tags"] = params.tags;
  }
  if (params.expandApiVersionSet !== undefined) {
    query["expandApiVersionSet"] = String(params.expandApiVersionSet);
  }
  if (params.expandCommentsAttachments !== undefined) {
    query["expandCommentsAttachments"] = String(params.expandCommentsAttachments);
  }
  if (params.deleteRevisions !== undefined) {
    query["deleteRevisions"] = String(params.deleteRevisions);
  }
  return query;
}

function parseBody(text: string, response: Response): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (response.ok) {
      throw new ApiError("Malformed JSON response", response.status, text);
    }
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Typed client for the Azure API Management "Apis" resource provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const apis = await client.listAll<"Api_ListByService", ApiContract>("Api_ListByService", {
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly subscriptionKey: string | undefined;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionKey = options.subscriptionKey;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Execute one operation by its OpenAPI `operationId`. */
  async invoke<Id extends OperationId, T = unknown>(
    id: Id,
    params: CallParams<Id>,
    options: RequestOptions = {}
  ): Promise<T> {
    const operation: Operation = OPERATIONS[id];
    const url = this.resolveUrl(operation.path, params, toQuery(params), options.apiVersion);
    const ifMatch: unknown = Reflect.get(params, "ifMatch");
    const headers: Record<string, string> = { ...options.headers };
    if (typeof ifMatch === "string" && ifMatch.length > 0) {
      headers["If-Match"] = ifMatch;
    }
    const response = await this.send(operation.method, url, { ...options, headers });
    if (operation.method === "HEAD") {
      const entityTag: EntityTag = { etag: response.etag };
      return entityTag as T;
    }
    return response.data as T;
  }

  /** Execute one operation and follow `nextLink` until every page is collected. */
  async listAll<Id extends OperationId, T>(id: Id, params: CallParams<Id>, options: RequestOptions = {}): Promise<T[]> {
    const items: T[] = [];
    let page = await this.invoke<Id, Page<T>>(id, params, options);
    for (const item of page.value ?? []) {
      items.push(item);
    }
    let nextLink = page.nextLink;
    while (nextLink !== undefined && nextLink !== "") {
      const url = this.absoluteUrl(nextLink);
      const response = await this.send("GET", url, options);
      page = response.data as Page<T>;
      for (const item of page.value ?? []) {
        items.push(item);
      }
      nextLink = page.nextLink;
    }
    return items;
  }

  /** Resolve a (possibly relative) `nextLink` against the configured base URL. */
  absoluteUrl(link: string): URL {
    const base = new URL(this.baseUrl);
    const url = new URL(link, base);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return url;
  }

  private resolveUrl(
    pathTemplate: string,
    pathValues: object,
    query: Record<string, string>,
    apiVersion: string | undefined
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value: unknown = Reflect.get(pathValues, key);
      if (typeof value !== "string" && typeof value !== "number") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathValue(String(value));
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      url.searchParams.set(key, value);
    }
    url.searchParams.set("api-version", apiVersion ?? this.apiVersion);
    return url;
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async send(method: HttpMethod, url: URL, options: RequestOptions): Promise<ResponseEnvelope> {
    const hasBody = options.body !== undefined;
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }
        if (this.subscriptionKey !== undefined) {
          headers.set("Ocp-Apim-Subscription-Key", sanitizeHeaderValue(this.subscriptionKey));
        }
        const token = await this.resolveToken();
        if (token !== undefined && token !== "") {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: hasBody ? JSON.stringify(options.body) : undefined,
          signal: controller.signal,
        });
        const text = await response.text();
        const data = parseBody(text, response);
        const etag = response.headers.get("ETag");

        if (response.ok) {
          return { status: response.status, etag, data };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${url.pathname}`, response.status, data);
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
    throw new Error(`Request failed: ${method} ${url.pathname}`);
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
