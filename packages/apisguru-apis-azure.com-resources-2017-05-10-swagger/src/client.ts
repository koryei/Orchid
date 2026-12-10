/**
 * Zero-dependency TypeScript SDK for the Azure Resource Management API
 * (`apisguru-apis-azure.com-resources-2017-05-10-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Bag of query-string parameters. */
export type QueryInput = { readonly [key: string]: QueryValue };

/** Any JSON value returned by the API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** A JSON object returned by the API. */
export type JsonObject = { [key: string]: JsonValue };

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Primitive type of an OpenAPI parameter. */
export type ParamType = "string" | "int";

/** Description of one non-path OpenAPI parameter. */
export interface OperationParam {
  readonly name: string;
  readonly type: ParamType;
}

/** Full description of one OpenAPI operation. */
export interface OperationSpec extends EndpointSpec {
  readonly summary: string;
  readonly query: readonly OperationParam[];
  readonly body: boolean;
}

function P(name: string, type: ParamType = "string"): OperationParam {
  return { name, type };
}

function op(
  method: string,
  path: string,
  operationId: string,
  summary: string,
  query: readonly OperationParam[] = [],
  body = false
): OperationSpec {
  return { method, path, operationId, summary, query, body };
}

/**
 * Every operation of the Azure Resource Management 2017-05-10 document.
 * The path templates are kept byte-for-byte identical to the OpenAPI document.
 */
export const OPERATIONS: readonly OperationSpec[] = [
  op("POST", "/providers/Microsoft.Resources/calculateTemplateHash", "Deployments_CalculateTemplateHash", "Calculates the hash of a deployment template.", [], true),
  op("GET", "/subscriptions/{subscriptionId}/providers", "Providers_List", "Gets all resource providers for a subscription.", [P("$top", "int"), P("$expand")]),
  op("GET", "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}", "Providers_Get", "Gets the specified resource provider.", [P("$expand")]),
  op("POST", "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/register", "Providers_Register", "Registers a subscription with a resource provider."),
  op("POST", "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/unregister", "Providers_Unregister", "Unregisters a subscription from a resource provider."),
  op("GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/resources", "Resources_ListByResourceGroup", "Gets all resources for a resource group.", [P("$filter"), P("$expand"), P("$top", "int")]),
  op("POST", "/subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/moveResources", "Resources_MoveResources", "Moves resources between resource groups.", [], true),
  op("POST", "/subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/validateMoveResources", "Resources_ValidateMoveResources", "Validates that resources can be moved between resource groups.", [], true),
  op("GET", "/subscriptions/{subscriptionId}/resourcegroups", "ResourceGroups_List", "Gets all resource groups for a subscription.", [P("$filter"), P("$top", "int")]),
  op("DELETE", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", "ResourceGroups_Delete", "Deletes a resource group and all of its resources."),
  op("GET", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", "ResourceGroups_Get", "Gets a resource group."),
  op("HEAD", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", "ResourceGroups_CheckExistence", "Checks whether a resource group exists."),
  op("PATCH", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", "ResourceGroups_Update", "Updates a resource group.", [], true),
  op("PUT", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", "ResourceGroups_CreateOrUpdate", "Creates or updates a resource group.", [], true),
  op("GET", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations", "DeploymentOperations_List", "Gets all operations for a deployment.", [P("$top", "int")]),
  op("GET", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations/{operationId}", "DeploymentOperations_Get", "Gets one operation of a deployment."),
  op("POST", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/exportTemplate", "ResourceGroups_ExportTemplate", "Captures a resource group as a template.", [], true),
  op("GET", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/", "Deployments_ListByResourceGroup", "Gets all deployments for a resource group.", [P("$filter"), P("$top", "int")]),
  op("DELETE", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}", "Deployments_Delete", "Deletes a deployment from the deployment history."),
  op("GET", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}", "Deployments_Get", "Gets a deployment."),
  op("HEAD", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}", "Deployments_CheckExistence", "Checks whether a deployment exists."),
  op("PUT", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}", "Deployments_CreateOrUpdate", "Deploys resources to a resource group.", [], true),
  op("POST", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel", "Deployments_Cancel", "Cancels a currently running template deployment."),
  op("POST", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate", "Deployments_ExportTemplate", "Exports the template used by a deployment."),
  op("POST", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/validate", "Deployments_Validate", "Validates a template deployment.", [], true),
  op("DELETE", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}", "Resources_Delete", "Deletes a resource."),
  op("GET", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}", "Resources_Get", "Gets a resource."),
  op("HEAD", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}", "Resources_CheckExistence", "Checks whether a resource exists."),
  op("PATCH", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}", "Resources_Update", "Updates a resource.", [], true),
  op("PUT", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}", "Resources_CreateOrUpdate", "Creates a resource.", [], true),
  op("GET", "/subscriptions/{subscriptionId}/resources", "Resources_List", "Gets all resources in a subscription.", [P("$filter"), P("$expand"), P("$top", "int")]),
  op("GET", "/subscriptions/{subscriptionId}/tagNames", "Tags_List", "Gets the tag names and values defined in a subscription."),
  op("DELETE", "/subscriptions/{subscriptionId}/tagNames/{tagName}", "Tags_Delete", "Deletes a tag from the subscription."),
  op("PUT", "/subscriptions/{subscriptionId}/tagNames/{tagName}", "Tags_CreateOrUpdate", "Creates a tag in the subscription."),
  op("DELETE", "/subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}", "Tags_DeleteValue", "Deletes a tag value."),
  op("PUT", "/subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}", "Tags_CreateOrUpdateValue", "Creates a tag value."),
  op("DELETE", "/{resourceId}", "Resources_DeleteById", "Deletes a resource by ID."),
  op("GET", "/{resourceId}", "Resources_GetById", "Gets a resource by ID."),
  op("HEAD", "/{resourceId}", "Resources_CheckExistenceById", "Checks whether a resource exists by ID."),
  op("PATCH", "/{resourceId}", "Resources_UpdateById", "Updates a resource by ID.", [], true),
  op("PUT", "/{resourceId}", "Resources_CreateOrUpdateById", "Creates a resource by ID.", [], true),
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map(({ method, path, operationId }) => ({
  method,
  path,
  operationId,
}));

const OPERATION_INDEX: ReadonlyMap<string, OperationSpec> = new Map(
  OPERATIONS.map((spec) => [spec.operationId, spec] as const)
);

const RAW_PATH_PARAMS: ReadonlySet<string> = new Set(["resourceId", "parentResourcePath", "resourceType"]);

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API version sent as the `api-version` query parameter (default `2017-05-10`). */
  apiVersion?: string;
  /** Bearer token used for the `azure_auth` OAuth2 security scheme. */
  token?: string;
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Options for one generated operation call. */
export interface CallOptions extends RequestOptions {
  /** Values for the `{placeholders}` of the operation path. */
  pathParams?: Record<string, string>;
  /** Query-string parameters declared by the operation. */
  query?: QueryInput;
  /** JSON request body. */
  body?: unknown;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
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
const DEFAULT_API_VERSION = "2017-05-10";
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

function encodeSegment(value: string, raw: boolean): string {
  return raw ? value : encodeURIComponent(value);
}

/**
 * Typed client for the Azure Resource Management API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const groups = await client.call("ResourceGroups_List", {
 *   pathParams: { subscriptionId: "0000" },
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build the absolute URL for an operation, filling path placeholders. */
  buildUrl(
    path: string,
    pathParams: Record<string, string> = {},
    query: QueryInput = {}
  ): URL {
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(path)) {
      throw new Error(`Absolute URLs are not allowed: ${path}`);
    }
    const filled = path.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
      const value = pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeSegment(value, RAW_PATH_PARAMS.has(name));
    });
    const relative = filled.startsWith("/") ? filled : `/${filled}`;
    if (relative.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseUrl = new URL(base);
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    const url = new URL(`${base}${relative}`);
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute one operation by its OpenAPI `operationId`. */
  async call<T = unknown>(operationId: string, options: CallOptions = {}): Promise<T> {
    const spec = OPERATION_INDEX.get(operationId);
    if (!spec) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    const query: Record<string, QueryValue> = { ...(options.query ?? {}) };
    if (query["api-version"] === undefined) {
      query["api-version"] = this.apiVersion;
    }
    const headers: Record<string, string> = { ...this.headers, ...(options.headers ?? {}) };
    if (this.token !== undefined && headers["Authorization"] === undefined) {
      headers["Authorization"] = `Bearer ${this.token}`;
    }
    return this.request<T>(spec.method, spec.path, {
      pathParams: options.pathParams,
      query,
      body: options.body,
      headers,
      signal: options.signal,
    });
  }

  private async request<T>(method: string, path: string, options: CallOptions): Promise<T> {
    const url = this.buildUrl(path, options.pathParams, options.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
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

/** Bind an operation to a method with a fixed `operationId`. */
export type BoundOperation<T> = (options?: CallOptions) => Promise<T>;

/** Typed methods, one per OpenAPI operation, keyed by `operationId`. */
export type OperationMethods = { readonly [operationId: string]: BoundOperation<unknown> };

/** Create one typed method per operation that shares the client's configuration. */
export function createOperationMethods(client: OrchidClient): OperationMethods {
  const methods: Record<string, BoundOperation<unknown>> = {};
  for (const spec of OPERATIONS) {
    const operationId = spec.operationId;
    methods[operationId] = (options: CallOptions = {}) => client.call(operationId, options);
  }
  return methods;
}
