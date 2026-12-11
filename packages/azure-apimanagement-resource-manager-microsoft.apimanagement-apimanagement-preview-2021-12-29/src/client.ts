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
export const SERVICE_SCOPE_PARAMS: readonly string[] = ["subscriptionId", "resourceGroupName", "serviceName"];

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

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2021-12-01-preview";
const RETRYABLE = [429, 502, 503, 504];

/** `[method, path suffix, operationId, query parameters, hasBody]`. */
type Seed = readonly [string, string, string, string?, boolean?];

/** Every operation of the OpenAPI document, in document order. */
const SEEDS: readonly Seed[] = [
  ["GET", "/apis", "Api_ListByService", "$filter,$top,$skip,tags,expandApiVersionSet"],
  ["HEAD", "/apis/{apiId}", "Api_GetEntityTag"],
  ["GET", "/apis/{apiId}", "Api_Get"],
  ["PUT", "/apis/{apiId}", "Api_CreateOrUpdate", "", true],
  ["PATCH", "/apis/{apiId}", "Api_Update", "", true],
  ["DELETE", "/apis/{apiId}", "Api_Delete", "deleteRevisions"],
  ["GET", "/apis/{apiId}/revisions", "ApiRevision_ListByService", "$filter,$top,$skip"],
  ["GET", "/apis/{apiId}/releases", "ApiRelease_ListByService", "$filter,$top,$skip"],
  ["HEAD", "/apis/{apiId}/releases/{releaseId}", "ApiRelease_GetEntityTag"],
  ["GET", "/apis/{apiId}/releases/{releaseId}", "ApiRelease_Get"],
  ["PUT", "/apis/{apiId}/releases/{releaseId}", "ApiRelease_CreateOrUpdate", "", true],
  ["PATCH", "/apis/{apiId}/releases/{releaseId}", "ApiRelease_Update", "", true],
  ["DELETE", "/apis/{apiId}/releases/{releaseId}", "ApiRelease_Delete"],
  ["GET", "/apis/{apiId}/operations", "ApiOperation_ListByApi", "$filter,$top,$skip,tags"],
  ["HEAD", "/apis/{apiId}/operations/{operationId}", "ApiOperation_GetEntityTag"],
  ["GET", "/apis/{apiId}/operations/{operationId}", "ApiOperation_Get"],
  ["PUT", "/apis/{apiId}/operations/{operationId}", "ApiOperation_CreateOrUpdate", "", true],
  ["PATCH", "/apis/{apiId}/operations/{operationId}", "ApiOperation_Update", "", true],
  ["DELETE", "/apis/{apiId}/operations/{operationId}", "ApiOperation_Delete"],
  ["GET", "/apis/{apiId}/operations/{operationId}/policies", "ApiOperationPolicy_ListByOperation"],
  ["HEAD", "/apis/{apiId}/operations/{operationId}/policies/{policyId}", "ApiOperationPolicy_GetEntityTag"],
  ["GET", "/apis/{apiId}/operations/{operationId}/policies/{policyId}", "ApiOperationPolicy_Get", "format"],
  ["PUT", "/apis/{apiId}/operations/{operationId}/policies/{policyId}", "ApiOperationPolicy_CreateOrUpdate", "", true],
  ["DELETE", "/apis/{apiId}/operations/{operationId}/policies/{policyId}", "ApiOperationPolicy_Delete"],
  ["GET", "/apis/{apiId}/operations/{operationId}/tags", "Tag_ListByOperation", "$filter,$top,$skip"],
  ["HEAD", "/apis/{apiId}/operations/{operationId}/tags/{tagId}", "Tag_GetEntityStateByOperation"],
  ["GET", "/apis/{apiId}/operations/{operationId}/tags/{tagId}", "Tag_GetByOperation"],
  ["PUT", "/apis/{apiId}/operations/{operationId}/tags/{tagId}", "Tag_AssignToOperation"],
  ["DELETE", "/apis/{apiId}/operations/{operationId}/tags/{tagId}", "Tag_DetachFromOperation"],
  ["GET", "/apis/{apiId}/products", "ApiProduct_ListByApis", "$filter,$top,$skip"],
  ["GET", "/apis/{apiId}/policies", "ApiPolicy_ListByApi"],
  ["HEAD", "/apis/{apiId}/policies/{policyId}", "ApiPolicy_GetEntityTag"],
  ["GET", "/apis/{apiId}/policies/{policyId}", "ApiPolicy_Get", "format"],
  ["PUT", "/apis/{apiId}/policies/{policyId}", "ApiPolicy_CreateOrUpdate", "", true],
  ["DELETE", "/apis/{apiId}/policies/{policyId}", "ApiPolicy_Delete"],
  ["GET", "/apis/{apiId}/schemas", "ApiSchema_ListByApi", "$filter,$top,$skip"],
  ["HEAD", "/apis/{apiId}/schemas/{schemaId}", "ApiSchema_GetEntityTag"],
  ["GET", "/apis/{apiId}/schemas/{schemaId}", "ApiSchema_Get"],
  ["PUT", "/apis/{apiId}/schemas/{schemaId}", "ApiSchema_CreateOrUpdate", "", true],
  ["DELETE", "/apis/{apiId}/schemas/{schemaId}", "ApiSchema_Delete", "force"],
  ["GET", "/apis/{apiId}/diagnostics", "ApiDiagnostic_ListByService", "$filter,$top,$skip"],
  ["HEAD", "/apis/{apiId}/diagnostics/{diagnosticId}", "ApiDiagnostic_GetEntityTag"],
  ["GET", "/apis/{apiId}/diagnostics/{diagnosticId}", "ApiDiagnostic_Get"],
  ["PUT", "/apis/{apiId}/diagnostics/{diagnosticId}", "ApiDiagnostic_CreateOrUpdate", "", true],
  ["PATCH", "/apis/{apiId}/diagnostics/{diagnosticId}", "ApiDiagnostic_Update", "", true],
  ["DELETE", "/apis/{apiId}/diagnostics/{diagnosticId}", "ApiDiagnostic_Delete"],
  ["GET", "/apis/{apiId}/issues", "ApiIssue_ListByService", "$filter,expandCommentsAttachments,$top,$skip"],
  ["HEAD", "/apis/{apiId}/issues/{issueId}", "ApiIssue_GetEntityTag"],
  ["GET", "/apis/{apiId}/issues/{issueId}", "ApiIssue_Get", "expandCommentsAttachments"],
  ["PUT", "/apis/{apiId}/issues/{issueId}", "ApiIssue_CreateOrUpdate", "", true],
  ["PATCH", "/apis/{apiId}/issues/{issueId}", "ApiIssue_Update", "", true],
  ["DELETE", "/apis/{apiId}/issues/{issueId}", "ApiIssue_Delete"],
  ["GET", "/apis/{apiId}/issues/{issueId}/comments", "ApiIssueComment_ListByService", "$filter,$top,$skip"],
  ["HEAD", "/apis/{apiId}/issues/{issueId}/comments/{commentId}", "ApiIssueComment_GetEntityTag"],
  ["GET", "/apis/{apiId}/issues/{issueId}/comments/{commentId}", "ApiIssueComment_Get"],
  ["PUT", "/apis/{apiId}/issues/{issueId}/comments/{commentId}", "ApiIssueComment_CreateOrUpdate", "", true],
  ["DELETE", "/apis/{apiId}/issues/{issueId}/comments/{commentId}", "ApiIssueComment_Delete"],
  ["GET", "/apis/{apiId}/issues/{issueId}/attachments", "ApiIssueAttachment_ListByService", "$filter,$top,$skip"],
  ["HEAD", "/apis/{apiId}/issues/{issueId}/attachments/{attachmentId}", "ApiIssueAttachment_GetEntityTag"],
  ["GET", "/apis/{apiId}/issues/{issueId}/attachments/{attachmentId}", "ApiIssueAttachment_Get"],
  ["PUT", "/apis/{apiId}/issues/{issueId}/attachments/{attachmentId}", "ApiIssueAttachment_CreateOrUpdate", "", true],
  ["DELETE", "/apis/{apiId}/issues/{issueId}/attachments/{attachmentId}", "ApiIssueAttachment_Delete"],
  ["GET", "/apis/{apiId}/tagDescriptions", "ApiTagDescription_ListByService", "$filter,$top,$skip"],
  ["HEAD", "/apis/{apiId}/tagDescriptions/{tagDescriptionId}", "ApiTagDescription_GetEntityTag"],
  ["GET", "/apis/{apiId}/tagDescriptions/{tagDescriptionId}", "ApiTagDescription_Get"],
  ["PUT", "/apis/{apiId}/tagDescriptions/{tagDescriptionId}", "ApiTagDescription_CreateOrUpdate", "", true],
  ["DELETE", "/apis/{apiId}/tagDescriptions/{tagDescriptionId}", "ApiTagDescription_Delete"],
  ["GET", "/apis/{apiId}/tags", "Tag_ListByApi", "$filter,$top,$skip"],
  ["HEAD", "/apis/{apiId}/tags/{tagId}", "Tag_GetEntityStateByApi"],
  ["GET", "/apis/{apiId}/tags/{tagId}", "Tag_GetByApi"],
  ["PUT", "/apis/{apiId}/tags/{tagId}", "Tag_AssignToApi"],
  ["DELETE", "/apis/{apiId}/tags/{tagId}", "Tag_DetachFromApi"],
  ["GET", "/apis/{apiId}/operationsByTags", "Operation_ListByTags", "$filter,$top,$skip,includeNotTaggedOperations"],
  ["GET", "/apis/{apiId}?export=true", "ApiExport_Get", "format"],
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

/** Camel-cased SDK method name for an operation id (e.g. `Api_Get` -> `apiGet`). */
export function operationMethodName(operationId: string): string {
  const [head = "", ...rest] = operationId.split("_");
  return `${head.charAt(0).toLowerCase()}${head.slice(1)}${rest.join("")}`;
}

function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

/** Operations of the OpenAPI document with derived tool metadata. */
export const OPERATIONS: readonly OperationSpec[] = SEEDS.map(
  ([method, suffix, operationId, query, hasBody]): OperationSpec => {
    const path = `${SERVICE_PATH}${suffix}`;
    return {
      method,
      path,
      operationId,
      name: toolName(operationId),
      description: `${operationId} (${method} ${path}).`,
      pathParams: collectPathParams(path),
      queryParams: query ? query.split(",") : [],
      hasBody: hasBody === true,
    };
  }
);

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map(({ method, path, operationId }) => ({
  method,
  path,
  operationId,
}));

function cleanHeader(value: string): string {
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
  if (text.length === 0 || /[/\\]|\.\./.test(text)) {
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
  private readonly scope: Readonly<Record<string, string | undefined>>;
  private readonly token: string | undefined;
  private readonly extra: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly delayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.scope = {
      subscriptionId: options.subscriptionId,
      resourceGroupName: options.resourceGroupName,
      serviceName: options.serviceName,
    };
    this.token = options.accessToken;
    this.extra = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.delayMs = options.baseDelayMs ?? 50;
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
  async request(operationId: string, input?: OperationInput): Promise<unknown> {
    const operation = OPERATIONS.find((entry) => entry.operationId === operationId);
    if (!operation) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.invoke(operation, input);
  }

  /** Execute an operation from its metadata record. */
  async invoke(operation: OperationSpec, input: OperationInput = {}): Promise<unknown> {
    const pathParams: Record<string, string | number> = {};
    for (const name of operation.pathParams) {
      const value = input.pathParams?.[name] ?? this.scope[name];
      if (value !== undefined) {
        pathParams[name] = value;
      }
    }
    const url = this.buildUrl(operation.path, pathParams, {
      ...input.query,
      "api-version": this.apiVersion,
    });
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.extra)) {
      headers.set(key, cleanHeader(value));
    }
    for (const [key, value] of Object.entries(input.headers ?? {})) {
      headers.set(key, cleanHeader(value));
    }
    headers.set("Accept", "application/json");
    if (this.token !== undefined) {
      headers.set("Authorization", `Bearer ${cleanHeader(this.token)}`);
    }
    if (input.ifMatch !== undefined) {
      headers.set("If-Match", cleanHeader(input.ifMatch));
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
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      signal?.addEventListener("abort", forward, { once: true });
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
        const failure = new ApiError(
          `HTTP ${response.status} for ${operation.method} ${operation.path}`,
          response.status,
          parseText(text)
        );
        if (!RETRYABLE.includes(response.status) || attempt >= this.maxRetries) {
          throw failure;
        }
        await sleep(this.retryDelay(response, attempt));
      } catch (thrown) {
        if (thrown instanceof ApiError || attempt >= this.maxRetries) {
          throw thrown;
        }
        await sleep(this.delayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forward);
      }
    }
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
    const head = text.trimStart();
    if (contentType.includes("json") || head.startsWith("{") || head.startsWith("[")) {
      try {
        return JSON.parse(text) as JsonValue;
      } catch {
        throw new ApiError("Malformed JSON response", response.status, text);
      }
    }
    return text;
  }

  private retryDelay(response: Response, attempt: number): number {
    const after = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(after) && after > 0) {
      return Math.min(after * 1000, 2_000);
    }
    return this.delayMs * (attempt + 1);
  }
}

/** Typed convenience methods, one per OpenAPI operation (installed on the prototype below). */
export interface ApiManagementClient {
  apiListByService(input?: OperationInput): Promise<unknown>;
  apiGetEntityTag(input?: OperationInput): Promise<unknown>;
  apiGet(input?: OperationInput): Promise<unknown>;
  apiCreateOrUpdate(input?: OperationInput): Promise<unknown>;
  apiUpdate(input?: OperationInput): Promise<unknown>;
  apiDelete(input?: OperationInput): Promise<unknown>;
  apiRevisionListByService(input?: OperationInput): Promise<unknown>;
  apiReleaseListByService(input?: OperationInput): Promise<unknown>;
  apiReleaseGetEntityTag(input?: OperationInput): Promise<unknown>;
  apiReleaseGet(input?: OperationInput): Promise<unknown>;
  apiReleaseCreateOrUpdate(input?: OperationInput): Promise<unknown>;
  apiReleaseUpdate(input?: OperationInput): Promise<unknown>;
  apiReleaseDelete(input?: OperationInput): Promise<unknown>;
  apiOperationListByApi(input?: OperationInput): Promise<unknown>;
  apiOperationGetEntityTag(input?: OperationInput): Promise<unknown>;
  apiOperationGet(input?: OperationInput): Promise<unknown>;
  apiOperationCreateOrUpdate(input?: OperationInput): Promise<unknown>;
  apiOperationUpdate(input?: OperationInput): Promise<unknown>;
  apiOperationDelete(input?: OperationInput): Promise<unknown>;
  apiOperationPolicyListByOperation(input?: OperationInput): Promise<unknown>;
  apiOperationPolicyGetEntityTag(input?: OperationInput): Promise<unknown>;
  apiOperationPolicyGet(input?: OperationInput): Promise<unknown>;
  apiOperationPolicyCreateOrUpdate(input?: OperationInput): Promise<unknown>;
  apiOperationPolicyDelete(input?: OperationInput): Promise<unknown>;
  tagListByOperation(input?: OperationInput): Promise<unknown>;
  tagGetEntityStateByOperation(input?: OperationInput): Promise<unknown>;
  tagGetByOperation(input?: OperationInput): Promise<unknown>;
  tagAssignToOperation(input?: OperationInput): Promise<unknown>;
  tagDetachFromOperation(input?: OperationInput): Promise<unknown>;
  apiProductListByApis(input?: OperationInput): Promise<unknown>;
  apiPolicyListByApi(input?: OperationInput): Promise<unknown>;
  apiPolicyGetEntityTag(input?: OperationInput): Promise<unknown>;
  apiPolicyGet(input?: OperationInput): Promise<unknown>;
  apiPolicyCreateOrUpdate(input?: OperationInput): Promise<unknown>;
  apiPolicyDelete(input?: OperationInput): Promise<unknown>;
  apiSchemaListByApi(input?: OperationInput): Promise<unknown>;
  apiSchemaGetEntityTag(input?: OperationInput): Promise<unknown>;
  apiSchemaGet(input?: OperationInput): Promise<unknown>;
  apiSchemaCreateOrUpdate(input?: OperationInput): Promise<unknown>;
  apiSchemaDelete(input?: OperationInput): Promise<unknown>;
  apiDiagnosticListByService(input?: OperationInput): Promise<unknown>;
  apiDiagnosticGetEntityTag(input?: OperationInput): Promise<unknown>;
  apiDiagnosticGet(input?: OperationInput): Promise<unknown>;
  apiDiagnosticCreateOrUpdate(input?: OperationInput): Promise<unknown>;
  apiDiagnosticUpdate(input?: OperationInput): Promise<unknown>;
  apiDiagnosticDelete(input?: OperationInput): Promise<unknown>;
  apiIssueListByService(input?: OperationInput): Promise<unknown>;
  apiIssueGetEntityTag(input?: OperationInput): Promise<unknown>;
  apiIssueGet(input?: OperationInput): Promise<unknown>;
  apiIssueCreateOrUpdate(input?: OperationInput): Promise<unknown>;
  apiIssueUpdate(input?: OperationInput): Promise<unknown>;
  apiIssueDelete(input?: OperationInput): Promise<unknown>;
  apiIssueCommentListByService(input?: OperationInput): Promise<unknown>;
  apiIssueCommentGetEntityTag(input?: OperationInput): Promise<unknown>;
  apiIssueCommentGet(input?: OperationInput): Promise<unknown>;
  apiIssueCommentCreateOrUpdate(input?: OperationInput): Promise<unknown>;
  apiIssueCommentDelete(input?: OperationInput): Promise<unknown>;
  apiIssueAttachmentListByService(input?: OperationInput): Promise<unknown>;
  apiIssueAttachmentGetEntityTag(input?: OperationInput): Promise<unknown>;
  apiIssueAttachmentGet(input?: OperationInput): Promise<unknown>;
  apiIssueAttachmentCreateOrUpdate(input?: OperationInput): Promise<unknown>;
  apiIssueAttachmentDelete(input?: OperationInput): Promise<unknown>;
  apiTagDescriptionListByService(input?: OperationInput): Promise<unknown>;
  apiTagDescriptionGetEntityTag(input?: OperationInput): Promise<unknown>;
  apiTagDescriptionGet(input?: OperationInput): Promise<unknown>;
  apiTagDescriptionCreateOrUpdate(input?: OperationInput): Promise<unknown>;
  apiTagDescriptionDelete(input?: OperationInput): Promise<unknown>;
  tagListByApi(input?: OperationInput): Promise<unknown>;
  tagGetEntityStateByApi(input?: OperationInput): Promise<unknown>;
  tagGetByApi(input?: OperationInput): Promise<unknown>;
  tagAssignToApi(input?: OperationInput): Promise<unknown>;
  tagDetachFromApi(input?: OperationInput): Promise<unknown>;
  operationListByTags(input?: OperationInput): Promise<unknown>;
  apiExportGet(input?: OperationInput): Promise<unknown>;
}

type OperationMethod = (this: ApiManagementClient, input?: OperationInput) => Promise<unknown>;

const PROTOTYPE_METHODS: Record<string, OperationMethod> = ApiManagementClient.prototype as unknown as Record<
  string,
  OperationMethod
>;

for (const operation of OPERATIONS) {
  PROTOTYPE_METHODS[operationMethodName(operation.operationId)] = function (
    this: ApiManagementClient,
    input?: OperationInput
  ): Promise<unknown> {
    return this.request(operation.operationId, input);
  };
}

/** Convenience factory mirroring `new ApiManagementClient(options)`. */
export function createClient(options: ClientOptions = {}): ApiManagementClient {
  return new ApiManagementClient(options);
}
