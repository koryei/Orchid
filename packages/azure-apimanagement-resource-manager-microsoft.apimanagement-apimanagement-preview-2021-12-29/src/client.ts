/**
 * Zero-dependency TypeScript SDK for the Azure API Management service API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-29`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON value returned by the API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Endpoint plus the metadata needed to expose it as a semantic MCP tool. */
export interface OperationSpec extends EndpointSpec {
  readonly name: string;
  readonly description: string;
  readonly pathParams: readonly string[];
  readonly queryParams: readonly string[];
  readonly hasBody: boolean;
}

/** Entity state returned by the `HEAD` operations. */
export interface EntityState {
  readonly status: number;
  readonly etag?: string;
}

/** Input accepted by every operation method. */
export interface OperationInput {
  readonly pathParams?: Readonly<Record<string, string | number>>;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: unknown;
  readonly ifMatch?: string;
  readonly signal?: AbortSignal;
  readonly headers?: Readonly<Record<string, string>>;
}

/** Constructor options for {@link ApiManagementClient}. */
export interface ClientOptions {
  /** Management plane root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Default `subscriptionId` path parameter. */
  subscriptionId?: string;
  /** Default `resourceGroupName` path parameter. */
  resourceGroupName?: string;
  /** Default `serviceName` path parameter. */
  serviceName?: string;
  /** `api-version` query parameter, defaults to `2021-12-01-preview`. */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Path parameters that may be supplied by the client instead of each call. */
export const SERVICE_SCOPE_PARAMS: readonly string[] = [
  "subscriptionId",
  "resourceGroupName",
  "serviceName",
];

/** Service scope shared by every path of the OpenAPI document. */
export const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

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
const DEFAULT_API_VERSION = "2021-12-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

interface OperationSeed {
  readonly method: string;
  /** Path after {@link SERVICE_PATH}. */
  readonly suffix: string;
  readonly operationId: string;
  readonly query?: readonly string[];
  readonly body?: boolean;
}

/**
 * Every operation of the OpenAPI document, in document order.
 * `api-version` is supplied by the client for all operations.
 */
const OPERATION_SEEDS: readonly OperationSeed[] = [
  { method: "GET", suffix: "/apis", operationId: "Api_ListByService", query: ["$filter", "$top", "$skip", "tags", "expandApiVersionSet"] },
  { method: "HEAD", suffix: "/apis/{apiId}", operationId: "Api_GetEntityTag" },
  { method: "GET", suffix: "/apis/{apiId}", operationId: "Api_Get" },
  { method: "PUT", suffix: "/apis/{apiId}", operationId: "Api_CreateOrUpdate", body: true },
  { method: "PATCH", suffix: "/apis/{apiId}", operationId: "Api_Update", body: true },
  { method: "DELETE", suffix: "/apis/{apiId}", operationId: "Api_Delete", query: ["deleteRevisions"] },
  { method: "GET", suffix: "/apis/{apiId}/revisions", operationId: "ApiRevision_ListByService", query: ["$filter", "$top", "$skip"] },
  { method: "GET", suffix: "/apis/{apiId}/releases", operationId: "ApiRelease_ListByService", query: ["$filter", "$top", "$skip"] },
  { method: "HEAD", suffix: "/apis/{apiId}/releases/{releaseId}", operationId: "ApiRelease_GetEntityTag" },
  { method: "GET", suffix: "/apis/{apiId}/releases/{releaseId}", operationId: "ApiRelease_Get" },
  { method: "PUT", suffix: "/apis/{apiId}/releases/{releaseId}", operationId: "ApiRelease_CreateOrUpdate", body: true },
  { method: "PATCH", suffix: "/apis/{apiId}/releases/{releaseId}", operationId: "ApiRelease_Update", body: true },
  { method: "DELETE", suffix: "/apis/{apiId}/releases/{releaseId}", operationId: "ApiRelease_Delete" },
  { method: "GET", suffix: "/apis/{apiId}/operations", operationId: "ApiOperation_ListByApi", query: ["$filter", "$top", "$skip", "tags"] },
  { method: "HEAD", suffix: "/apis/{apiId}/operations/{operationId}", operationId: "ApiOperation_GetEntityTag" },
  { method: "GET", suffix: "/apis/{apiId}/operations/{operationId}", operationId: "ApiOperation_Get" },
  { method: "PUT", suffix: "/apis/{apiId}/operations/{operationId}", operationId: "ApiOperation_CreateOrUpdate", body: true },
  { method: "PATCH", suffix: "/apis/{apiId}/operations/{operationId}", operationId: "ApiOperation_Update", body: true },
  { method: "DELETE", suffix: "/apis/{apiId}/operations/{operationId}", operationId: "ApiOperation_Delete" },
  { method: "GET", suffix: "/apis/{apiId}/operations/{operationId}/policies", operationId: "ApiOperationPolicy_ListByOperation" },
  { method: "HEAD", suffix: "/apis/{apiId}/operations/{operationId}/policies/{policyId}", operationId: "ApiOperationPolicy_GetEntityTag" },
  { method: "GET", suffix: "/apis/{apiId}/operations/{operationId}/policies/{policyId}", operationId: "ApiOperationPolicy_Get", query: ["format"] },
  { method: "PUT", suffix: "/apis/{apiId}/operations/{operationId}/policies/{policyId}", operationId: "ApiOperationPolicy_CreateOrUpdate", body: true },
  { method: "DELETE", suffix: "/apis/{apiId}/operations/{operationId}/policies/{policyId}", operationId: "ApiOperationPolicy_Delete" },
  { method: "GET", suffix: "/apis/{apiId}/operations/{operationId}/tags", operationId: "Tag_ListByOperation", query: ["$filter", "$top", "$skip"] },
  { method: "HEAD", suffix: "/apis/{apiId}/operations/{operationId}/tags/{tagId}", operationId: "Tag_GetEntityStateByOperation" },
  { method: "GET", suffix: "/apis/{apiId}/operations/{operationId}/tags/{tagId}", operationId: "Tag_GetByOperation" },
  { method: "PUT", suffix: "/apis/{apiId}/operations/{operationId}/tags/{tagId}", operationId: "Tag_AssignToOperation" },
  { method: "DELETE", suffix: "/apis/{apiId}/operations/{operationId}/tags/{tagId}", operationId: "Tag_DetachFromOperation" },
  { method: "GET", suffix: "/apis/{apiId}/products", operationId: "ApiProduct_ListByApis", query: ["$filter", "$top", "$skip"] },
  { method: "GET", suffix: "/apis/{apiId}/policies", operationId: "ApiPolicy_ListByApi" },
  { method: "HEAD", suffix: "/apis/{apiId}/policies/{policyId}", operationId: "ApiPolicy_GetEntityTag" },
  { method: "GET", suffix: "/apis/{apiId}/policies/{policyId}", operationId: "ApiPolicy_Get", query: ["format"] },
  { method: "PUT", suffix: "/apis/{apiId}/policies/{policyId}", operationId: "ApiPolicy_CreateOrUpdate", body: true },
  { method: "DELETE", suffix: "/apis/{apiId}/policies/{policyId}", operationId: "ApiPolicy_Delete" },
  { method: "GET", suffix: "/apis/{apiId}/schemas", operationId: "ApiSchema_ListByApi", query: ["$filter", "$top", "$skip"] },
  { method: "HEAD", suffix: "/apis/{apiId}/schemas/{schemaId}", operationId: "ApiSchema_GetEntityTag" },
  { method: "GET", suffix: "/apis/{apiId}/schemas/{schemaId}", operationId: "ApiSchema_Get" },
  { method: "PUT", suffix: "/apis/{apiId}/schemas/{schemaId}", operationId: "ApiSchema_CreateOrUpdate", body: true },
  { method: "DELETE", suffix: "/apis/{apiId}/schemas/{schemaId}", operationId: "ApiSchema_Delete", query: ["force"] },
  { method: "GET", suffix: "/apis/{apiId}/diagnostics", operationId: "ApiDiagnostic_ListByService", query: ["$filter", "$top", "$skip"] },
  { method: "HEAD", suffix: "/apis/{apiId}/diagnostics/{diagnosticId}", operationId: "ApiDiagnostic_GetEntityTag" },
  { method: "GET", suffix: "/apis/{apiId}/diagnostics/{diagnosticId}", operationId: "ApiDiagnostic_Get" },
  { method: "PUT", suffix: "/apis/{apiId}/diagnostics/{diagnosticId}", operationId: "ApiDiagnostic_CreateOrUpdate", body: true },
  { method: "PATCH", suffix: "/apis/{apiId}/diagnostics/{diagnosticId}", operationId: "ApiDiagnostic_Update", body: true },
  { method: "DELETE", suffix: "/apis/{apiId}/diagnostics/{diagnosticId}", operationId: "ApiDiagnostic_Delete" },
  { method: "GET", suffix: "/apis/{apiId}/issues", operationId: "ApiIssue_ListByService", query: ["$filter", "expandCommentsAttachments", "$top", "$skip"] },
  { method: "HEAD", suffix: "/apis/{apiId}/issues/{issueId}", operationId: "ApiIssue_GetEntityTag" },
  { method: "GET", suffix: "/apis/{apiId}/issues/{issueId}", operationId: "ApiIssue_Get", query: ["expandCommentsAttachments"] },
  { method: "PUT", suffix: "/apis/{apiId}/issues/{issueId}", operationId: "ApiIssue_CreateOrUpdate", body: true },
  { method: "PATCH", suffix: "/apis/{apiId}/issues/{issueId}", operationId: "ApiIssue_Update", body: true },
  { method: "DELETE", suffix: "/apis/{apiId}/issues/{issueId}", operationId: "ApiIssue_Delete" },
  { method: "GET", suffix: "/apis/{apiId}/issues/{issueId}/comments", operationId: "ApiIssueComment_ListByService", query: ["$filter", "$top", "$skip"] },
  { method: "HEAD", suffix: "/apis/{apiId}/issues/{issueId}/comments/{commentId}", operationId: "ApiIssueComment_GetEntityTag" },
  { method: "GET", suffix: "/apis/{apiId}/issues/{issueId}/comments/{commentId}", operationId: "ApiIssueComment_Get" },
  { method: "PUT", suffix: "/apis/{apiId}/issues/{issueId}/comments/{commentId}", operationId: "ApiIssueComment_CreateOrUpdate", body: true },
  { method: "DELETE", suffix: "/apis/{apiId}/issues/{issueId}/comments/{commentId}", operationId: "ApiIssueComment_Delete" },
  { method: "GET", suffix: "/apis/{apiId}/issues/{issueId}/attachments", operationId: "ApiIssueAttachment_ListByService", query: ["$filter", "$top", "$skip"] },
  { method: "HEAD", suffix: "/apis/{apiId}/issues/{issueId}/attachments/{attachmentId}", operationId: "ApiIssueAttachment_GetEntityTag" },
  { method: "GET", suffix: "/apis/{apiId}/issues/{issueId}/attachments/{attachmentId}", operationId: "ApiIssueAttachment_Get" },
  { method: "PUT", suffix: "/apis/{apiId}/issues/{issueId}/attachments/{attachmentId}", operationId: "ApiIssueAttachment_CreateOrUpdate", body: true },
  { method: "DELETE", suffix: "/apis/{apiId}/issues/{issueId}/attachments/{attachmentId}", operationId: "ApiIssueAttachment_Delete" },
  { method: "GET", suffix: "/apis/{apiId}/tagDescriptions", operationId: "ApiTagDescription_ListByService", query: ["$filter", "$top", "$skip"] },
  { method: "HEAD", suffix: "/apis/{apiId}/tagDescriptions/{tagDescriptionId}", operationId: "ApiTagDescription_GetEntityTag" },
  { method: "GET", suffix: "/apis/{apiId}/tagDescriptions/{tagDescriptionId}", operationId: "ApiTagDescription_Get" },
  { method: "PUT", suffix: "/apis/{apiId}/tagDescriptions/{tagDescriptionId}", operationId: "ApiTagDescription_CreateOrUpdate", body: true },
  { method: "DELETE", suffix: "/apis/{apiId}/tagDescriptions/{tagDescriptionId}", operationId: "ApiTagDescription_Delete" },
  { method: "GET", suffix: "/apis/{apiId}/tags", operationId: "Tag_ListByApi", query: ["$filter", "$top", "$skip"] },
  { method: "HEAD", suffix: "/apis/{apiId}/tags/{tagId}", operationId: "Tag_GetEntityStateByApi" },
  { method: "GET", suffix: "/apis/{apiId}/tags/{tagId}", operationId: "Tag_GetByApi" },
  { method: "PUT", suffix: "/apis/{apiId}/tags/{tagId}", operationId: "Tag_AssignToApi" },
  { method: "DELETE", suffix: "/apis/{apiId}/tags/{tagId}", operationId: "Tag_DetachFromApi" },
  { method: "GET", suffix: "/apis/{apiId}/operationsByTags", operationId: "Operation_ListByTags", query: ["$filter", "$top", "$skip", "includeNotTaggedOperations"] },
  { method: "GET", suffix: "/apis/{apiId}?export=true", operationId: "ApiExport_Get", query: ["format"] },
];

/** Path parameters of a path template, in order of first appearance. */
export function collectPathParams(path: string): readonly string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([A-Za-z0-9_]+)\}/g)) {
    const name = match[1];
    if (name && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

function humanize(operationId: string): string {
  return operationId
    .replace(/_/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim();
}

function toToolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/_+/g, "_")
    .toLowerCase();
}

function toMethodName(operationId: string): string {
  const [head, ...rest] = operationId.split("_");
  const first = head ? `${head.charAt(0).toLowerCase()}${head.slice(1)}` : "";
  return `${first}${rest.join("")}`;
}

/** Camel-cased SDK method name for an operation id (e.g. `Api_Get` -> `apiGet`). */
export const operationMethodName = toMethodName;

/** Operations of the OpenAPI document with derived tool metadata. */
export const OPERATIONS: readonly OperationSpec[] = OPERATION_SEEDS.map((seed) => {
  const path = `${SERVICE_PATH}${seed.suffix}`;
  return {
    method: seed.method,
    path,
    operationId: seed.operationId,
    name: toToolName(seed.operationId),
    description: `${humanize(seed.operationId)} (${seed.method} ${path}).`,
    pathParams: collectPathParams(path),
    queryParams: seed.query ?? [],
    hasBody: seed.body === true,
  };
});

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map((op) => ({
  method: op.method,
  path: op.path,
  operationId: op.operationId,
}));

const OPERATION_INDEX: ReadonlyMap<string, OperationSpec> = new Map(
  OPERATIONS.map((op): [string, OperationSpec] => [op.operationId, op])
);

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

function encodePathParam(value: string | number): string {
  const text = String(value);
  if (text.length === 0 || text.includes("/") || text.includes("\\") || text.includes("..")) {
    throw new Error(`Invalid path parameter value: ${text}`);
  }
  return encodeURIComponent(text);
}

function parseText(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as JsonValue;
  } catch {
    return text;
  }
}

/**
 * Typed client for the Azure API Management service API.
 *
 * @example
 * const client = new ApiManagementClient({ subscriptionId, resourceGroupName, serviceName, accessToken });
 * const apis = await client.apiListByService({ query: { "$top": 10 } });
 */
export class ApiManagementClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly defaults: Readonly<Record<string, string | undefined>>;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.defaults = {
      subscriptionId: options.subscriptionId,
      resourceGroupName: options.resourceGroupName,
      serviceName: options.serviceName,
    };
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, string | number> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const [rawPath = path, fixedQuery] = path.split("?");
    const relative = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;
    const resolved = relative.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, name: string) => {
      const value = pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodePathParam(value);
    });
    const url = new URL(`${base}${resolved}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (fixedQuery) {
      for (const [key, value] of new URLSearchParams(fixedQuery)) {
        url.searchParams.set(key, value);
      }
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute an operation by its OpenAPI `operationId`. */
  async request(operationId: string, input: OperationInput = {}): Promise<unknown> {
    const operation = OPERATION_INDEX.get(operationId);
    if (!operation) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.invoke(operation, input);
  }

  /** Execute an operation from its metadata record. */
  async invoke(operation: OperationSpec, input: OperationInput = {}): Promise<unknown> {
    const pathParams: Record<string, string | number> = {};
    for (const name of operation.pathParams) {
      const provided = input.pathParams?.[name];
      const fallback = this.defaults[name];
      if (provided !== undefined) {
        pathParams[name] = provided;
      } else if (fallback !== undefined) {
        pathParams[name] = fallback;
      }
    }
    const query: Record<string, QueryValue> = { ...input.query, "api-version": this.apiVersion };
    const url = this.buildUrl(operation.path, pathParams, query);
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    for (const [key, value] of Object.entries(input.headers ?? {})) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (this.accessToken !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
    }
    if (input.ifMatch !== undefined) {
      headers.set("If-Match", sanitizeHeaderValue(input.ifMatch));
    }
    let payload: string | undefined;
    if (input.body !== undefined) {
      payload = JSON.stringify(input.body);
      headers.set("Content-Type", "application/json");
    }
    return this.execute(operation, url, headers, payload, input.signal);
  }

  private async execute(
    operation: OperationSpec,
    url: URL,
    headers: Headers,
    payload: string | undefined,
    signal: AbortSignal | undefined
  ): Promise<unknown> {
    let lastError: unknown = null;
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const init: RequestInit = { method: operation.method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        if (response.ok) {
          return this.decode(operation, response, text);
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${operation.method} ${operation.path}`,
          response.status,
          parseText(text)
        );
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
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${operation.method} ${operation.path}`);
  }

  private decode(operation: OperationSpec, response: Response, text: string): unknown {
    if (operation.method === "HEAD") {
      const etag = response.headers.get("ETag");
      return etag === null ? { status: response.status } : { status: response.status, etag };
    }
    if (text.length === 0) {
      return undefined;
    }
    const contentType = response.headers.get("Content-Type") ?? "";
    const trimmed = text.trimStart();
    if (contentType.includes("json") || trimmed.startsWith("{") || trimmed.startsWith("[")) {
      try {
        return JSON.parse(text) as JsonValue;
      } catch {
        throw new ApiError("Malformed JSON response", response.status, text);
      }
    }
    return text;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  apiListByService(input?: OperationInput): Promise<unknown> { return this.request("Api_ListByService", input); }
  apiGetEntityTag(input?: OperationInput): Promise<unknown> { return this.request("Api_GetEntityTag", input); }
  apiGet(input?: OperationInput): Promise<unknown> { return this.request("Api_Get", input); }
  apiCreateOrUpdate(input?: OperationInput): Promise<unknown> { return this.request("Api_CreateOrUpdate", input); }
  apiUpdate(input?: OperationInput): Promise<unknown> { return this.request("Api_Update", input); }
  apiDelete(input?: OperationInput): Promise<unknown> { return this.request("Api_Delete", input); }
  apiRevisionListByService(input?: OperationInput): Promise<unknown> { return this.request("ApiRevision_ListByService", input); }
  apiReleaseListByService(input?: OperationInput): Promise<unknown> { return this.request("ApiRelease_ListByService", input); }
  apiReleaseGetEntityTag(input?: OperationInput): Promise<unknown> { return this.request("ApiRelease_GetEntityTag", input); }
  apiReleaseGet(input?: OperationInput): Promise<unknown> { return this.request("ApiRelease_Get", input); }
  apiReleaseCreateOrUpdate(input?: OperationInput): Promise<unknown> { return this.request("ApiRelease_CreateOrUpdate", input); }
  apiReleaseUpdate(input?: OperationInput): Promise<unknown> { return this.request("ApiRelease_Update", input); }
  apiReleaseDelete(input?: OperationInput): Promise<unknown> { return this.request("ApiRelease_Delete", input); }
  apiOperationListByApi(input?: OperationInput): Promise<unknown> { return this.request("ApiOperation_ListByApi", input); }
  apiOperationGetEntityTag(input?: OperationInput): Promise<unknown> { return this.request("ApiOperation_GetEntityTag", input); }
  apiOperationGet(input?: OperationInput): Promise<unknown> { return this.request("ApiOperation_Get", input); }
  apiOperationCreateOrUpdate(input?: OperationInput): Promise<unknown> { return this.request("ApiOperation_CreateOrUpdate", input); }
  apiOperationUpdate(input?: OperationInput): Promise<unknown> { return this.request("ApiOperation_Update", input); }
  apiOperationDelete(input?: OperationInput): Promise<unknown> { return this.request("ApiOperation_Delete", input); }
  apiOperationPolicyListByOperation(input?: OperationInput): Promise<unknown> { return this.request("ApiOperationPolicy_ListByOperation", input); }
  apiOperationPolicyGetEntityTag(input?: OperationInput): Promise<unknown> { return this.request("ApiOperationPolicy_GetEntityTag", input); }
  apiOperationPolicyGet(input?: OperationInput): Promise<unknown> { return this.request("ApiOperationPolicy_Get", input); }
  apiOperationPolicyCreateOrUpdate(input?: OperationInput): Promise<unknown> { return this.request("ApiOperationPolicy_CreateOrUpdate", input); }
  apiOperationPolicyDelete(input?: OperationInput): Promise<unknown> { return this.request("ApiOperationPolicy_Delete", input); }
  tagListByOperation(input?: OperationInput): Promise<unknown> { return this.request("Tag_ListByOperation", input); }
  tagGetEntityStateByOperation(input?: OperationInput): Promise<unknown> { return this.request("Tag_GetEntityStateByOperation", input); }
  tagGetByOperation(input?: OperationInput): Promise<unknown> { return this.request("Tag_GetByOperation", input); }
  tagAssignToOperation(input?: OperationInput): Promise<unknown> { return this.request("Tag_AssignToOperation", input); }
  tagDetachFromOperation(input?: OperationInput): Promise<unknown> { return this.request("Tag_DetachFromOperation", input); }
  apiProductListByApis(input?: OperationInput): Promise<unknown> { return this.request("ApiProduct_ListByApis", input); }
  apiPolicyListByApi(input?: OperationInput): Promise<unknown> { return this.request("ApiPolicy_ListByApi", input); }
  apiPolicyGetEntityTag(input?: OperationInput): Promise<unknown> { return this.request("ApiPolicy_GetEntityTag", input); }
  apiPolicyGet(input?: OperationInput): Promise<unknown> { return this.request("ApiPolicy_Get", input); }
  apiPolicyCreateOrUpdate(input?: OperationInput): Promise<unknown> { return this.request("ApiPolicy_CreateOrUpdate", input); }
  apiPolicyDelete(input?: OperationInput): Promise<unknown> { return this.request("ApiPolicy_Delete", input); }
  apiSchemaListByApi(input?: OperationInput): Promise<unknown> { return this.request("ApiSchema_ListByApi", input); }
  apiSchemaGetEntityTag(input?: OperationInput): Promise<unknown> { return this.request("ApiSchema_GetEntityTag", input); }
  apiSchemaGet(input?: OperationInput): Promise<unknown> { return this.request("ApiSchema_Get", input); }
  apiSchemaCreateOrUpdate(input?: OperationInput): Promise<unknown> { return this.request("ApiSchema_CreateOrUpdate", input); }
  apiSchemaDelete(input?: OperationInput): Promise<unknown> { return this.request("ApiSchema_Delete", input); }
  apiDiagnosticListByService(input?: OperationInput): Promise<unknown> { return this.request("ApiDiagnostic_ListByService", input); }
  apiDiagnosticGetEntityTag(input?: OperationInput): Promise<unknown> { return this.request("ApiDiagnostic_GetEntityTag", input); }
  apiDiagnosticGet(input?: OperationInput): Promise<unknown> { return this.request("ApiDiagnostic_Get", input); }
  apiDiagnosticCreateOrUpdate(input?: OperationInput): Promise<unknown> { return this.request("ApiDiagnostic_CreateOrUpdate", input); }
  apiDiagnosticUpdate(input?: OperationInput): Promise<unknown> { return this.request("ApiDiagnostic_Update", input); }
  apiDiagnosticDelete(input?: OperationInput): Promise<unknown> { return this.request("ApiDiagnostic_Delete", input); }
  apiIssueListByService(input?: OperationInput): Promise<unknown> { return this.request("ApiIssue_ListByService", input); }
  apiIssueGetEntityTag(input?: OperationInput): Promise<unknown> { return this.request("ApiIssue_GetEntityTag", input); }
  apiIssueGet(input?: OperationInput): Promise<unknown> { return this.request("ApiIssue_Get", input); }
  apiIssueCreateOrUpdate(input?: OperationInput): Promise<unknown> { return this.request("ApiIssue_CreateOrUpdate", input); }
  apiIssueUpdate(input?: OperationInput): Promise<unknown> { return this.request("ApiIssue_Update", input); }
  apiIssueDelete(input?: OperationInput): Promise<unknown> { return this.request("ApiIssue_Delete", input); }
  apiIssueCommentListByService(input?: OperationInput): Promise<unknown> { return this.request("ApiIssueComment_ListByService", input); }
  apiIssueCommentGetEntityTag(input?: OperationInput): Promise<unknown> { return this.request("ApiIssueComment_GetEntityTag", input); }
  apiIssueCommentGet(input?: OperationInput): Promise<unknown> { return this.request("ApiIssueComment_Get", input); }
  apiIssueCommentCreateOrUpdate(input?: OperationInput): Promise<unknown> { return this.request("ApiIssueComment_CreateOrUpdate", input); }
  apiIssueCommentDelete(input?: OperationInput): Promise<unknown> { return this.request("ApiIssueComment_Delete", input); }
  apiIssueAttachmentListByService(input?: OperationInput): Promise<unknown> { return this.request("ApiIssueAttachment_ListByService", input); }
  apiIssueAttachmentGetEntityTag(input?: OperationInput): Promise<unknown> { return this.request("ApiIssueAttachment_GetEntityTag", input); }
  apiIssueAttachmentGet(input?: OperationInput): Promise<unknown> { return this.request("ApiIssueAttachment_Get", input); }
  apiIssueAttachmentCreateOrUpdate(input?: OperationInput): Promise<unknown> { return this.request("ApiIssueAttachment_CreateOrUpdate", input); }
  apiIssueAttachmentDelete(input?: OperationInput): Promise<unknown> { return this.request("ApiIssueAttachment_Delete", input); }
  apiTagDescriptionListByService(input?: OperationInput): Promise<unknown> { return this.request("ApiTagDescription_ListByService", input); }
  apiTagDescriptionGetEntityTag(input?: OperationInput): Promise<unknown> { return this.request("ApiTagDescription_GetEntityTag", input); }
  apiTagDescriptionGet(input?: OperationInput): Promise<unknown> { return this.request("ApiTagDescription_Get", input); }
  apiTagDescriptionCreateOrUpdate(input?: OperationInput): Promise<unknown> { return this.request("ApiTagDescription_CreateOrUpdate", input); }
  apiTagDescriptionDelete(input?: OperationInput): Promise<unknown> { return this.request("ApiTagDescription_Delete", input); }
  tagListByApi(input?: OperationInput): Promise<unknown> { return this.request("Tag_ListByApi", input); }
  tagGetEntityStateByApi(input?: OperationInput): Promise<unknown> { return this.request("Tag_GetEntityStateByApi", input); }
  tagGetByApi(input?: OperationInput): Promise<unknown> { return this.request("Tag_GetByApi", input); }
  tagAssignToApi(input?: OperationInput): Promise<unknown> { return this.request("Tag_AssignToApi", input); }
  tagDetachFromApi(input?: OperationInput): Promise<unknown> { return this.request("Tag_DetachFromApi", input); }
  operationListByTags(input?: OperationInput): Promise<unknown> { return this.request("Operation_ListByTags", input); }
  apiExportGet(input?: OperationInput): Promise<unknown> { return this.request("ApiExport_Get", input); }
}

/** Convenience factory mirroring `new ApiManagementClient(options)`. */
export function createClient(options: ClientOptions = {}): ApiManagementClient {
  return new ApiManagementClient(options);
}
