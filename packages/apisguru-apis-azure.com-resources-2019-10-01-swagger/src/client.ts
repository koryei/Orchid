/**
 * Zero-dependency TypeScript SDK for the Azure Resource Management API
 * (`apisguru-apis-azure.com-resources-2019-10-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** API version used when a caller does not pass one explicitly. */
export const DEFAULT_API_VERSION = "2019-10-01";

/** API root taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Parsed JSON object returned by most operations. */
export type JsonObject = Record<string, unknown>;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** A fully resolved operation definition. */
export interface OperationSpec {
  readonly operationId: string;
  readonly method: string;
  readonly path: string;
  /** Path parameter names, in the order they appear in {@link OperationSpec.path}. */
  readonly pathParams: readonly string[];
  /** Query parameter names documented by the OpenAPI operation. */
  readonly queryParams: readonly string[];
  /** Whether the operation accepts a JSON request body. */
  readonly acceptsBody: boolean;
}

type OperationSeed = readonly [
  operationId: string,
  method: string,
  path: string,
  query?: string,
  acceptsBody?: boolean,
];

const OPERATION_SEEDS: readonly OperationSeed[] = [
  ["Providers_ListAtTenantScope", "GET", "/providers", "$top $expand"],
  [
    "Deployments_ListAtManagementGroupScope",
    "GET",
    "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/",
    "$filter $top",
  ],
  [
    "Deployments_DeleteAtManagementGroupScope",
    "DELETE",
    "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}",
  ],
  [
    "Deployments_GetAtManagementGroupScope",
    "GET",
    "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}",
  ],
  [
    "Deployments_CheckExistenceAtManagementGroupScope",
    "HEAD",
    "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}",
  ],
  [
    "Deployments_CreateOrUpdateAtManagementGroupScope",
    "PUT",
    "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}",
    undefined,
    true,
  ],
  [
    "Deployments_CancelAtManagementGroupScope",
    "POST",
    "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel",
  ],
  [
    "Deployments_ExportTemplateAtManagementGroupScope",
    "POST",
    "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate",
  ],
  [
    "DeploymentOperations_ListAtManagementGroupScope",
    "GET",
    "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}/operations",
    "$top",
  ],
  [
    "DeploymentOperations_GetAtManagementGroupScope",
    "GET",
    "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}/operations/{operationId}",
  ],
  [
    "Deployments_ValidateAtManagementGroupScope",
    "POST",
    "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}/validate",
    undefined,
    true,
  ],
  ["Deployments_CalculateTemplateHash", "POST", "/providers/Microsoft.Resources/calculateTemplateHash", undefined, true],
  ["Deployments_ListAtTenantScope", "GET", "/providers/Microsoft.Resources/deployments/", "$filter $top"],
  ["Deployments_DeleteAtTenantScope", "DELETE", "/providers/Microsoft.Resources/deployments/{deploymentName}"],
  ["Deployments_GetAtTenantScope", "GET", "/providers/Microsoft.Resources/deployments/{deploymentName}"],
  ["Deployments_CheckExistenceAtTenantScope", "HEAD", "/providers/Microsoft.Resources/deployments/{deploymentName}"],
  [
    "Deployments_CreateOrUpdateAtTenantScope",
    "PUT",
    "/providers/Microsoft.Resources/deployments/{deploymentName}",
    undefined,
    true,
  ],
  ["Deployments_CancelAtTenantScope", "POST", "/providers/Microsoft.Resources/deployments/{deploymentName}/cancel"],
  [
    "Deployments_ExportTemplateAtTenantScope",
    "POST",
    "/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate",
  ],
  [
    "DeploymentOperations_ListAtTenantScope",
    "GET",
    "/providers/Microsoft.Resources/deployments/{deploymentName}/operations",
    "$top",
  ],
  [
    "DeploymentOperations_GetAtTenantScope",
    "GET",
    "/providers/Microsoft.Resources/deployments/{deploymentName}/operations/{operationId}",
  ],
  [
    "Deployments_ValidateAtTenantScope",
    "POST",
    "/providers/Microsoft.Resources/deployments/{deploymentName}/validate",
    undefined,
    true,
  ],
  ["Operations_List", "GET", "/providers/Microsoft.Resources/operations"],
  ["Providers_GetAtTenantScope", "GET", "/providers/{resourceProviderNamespace}", "$expand"],
  ["Providers_List", "GET", "/subscriptions/{subscriptionId}/providers", "$top $expand"],
  [
    "Deployments_ListAtSubscriptionScope",
    "GET",
    "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/",
    "$filter $top",
  ],
  [
    "Deployments_DeleteAtSubscriptionScope",
    "DELETE",
    "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}",
  ],
  [
    "Deployments_GetAtSubscriptionScope",
    "GET",
    "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}",
  ],
  [
    "Deployments_CheckExistenceAtSubscriptionScope",
    "HEAD",
    "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}",
  ],
  [
    "Deployments_CreateOrUpdateAtSubscriptionScope",
    "PUT",
    "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}",
    undefined,
    true,
  ],
  [
    "Deployments_CancelAtSubscriptionScope",
    "POST",
    "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel",
  ],
  [
    "Deployments_ExportTemplateAtSubscriptionScope",
    "POST",
    "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate",
  ],
  [
    "DeploymentOperations_ListAtSubscriptionScope",
    "GET",
    "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/operations",
    "$top",
  ],
  [
    "DeploymentOperations_GetAtSubscriptionScope",
    "GET",
    "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/operations/{operationId}",
  ],
  [
    "Deployments_ValidateAtSubscriptionScope",
    "POST",
    "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/validate",
    undefined,
    true,
  ],
  [
    "Deployments_WhatIfAtSubscriptionScope",
    "POST",
    "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/whatIf",
    undefined,
    true,
  ],
  ["Providers_Get", "GET", "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}", "$expand"],
  ["Providers_Register", "POST", "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/register"],
  ["Providers_Unregister", "POST", "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/unregister"],
  [
    "Resources_ListByResourceGroup",
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/resources",
    "$filter $expand $top",
  ],
  [
    "Resources_MoveResources",
    "POST",
    "/subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/moveResources",
    undefined,
    true,
  ],
  [
    "Resources_ValidateMoveResources",
    "POST",
    "/subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/validateMoveResources",
    undefined,
    true,
  ],
  ["ResourceGroups_List", "GET", "/subscriptions/{subscriptionId}/resourcegroups", "$filter $top"],
  ["ResourceGroups_Delete", "DELETE", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}"],
  ["ResourceGroups_Get", "GET", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}"],
  ["ResourceGroups_CheckExistence", "HEAD", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}"],
  [
    "ResourceGroups_Update",
    "PATCH",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}",
    undefined,
    true,
  ],
  [
    "ResourceGroups_CreateOrUpdate",
    "PUT",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}",
    undefined,
    true,
  ],
  [
    "DeploymentOperations_List",
    "GET",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations",
    "$top",
  ],
  [
    "DeploymentOperations_Get",
    "GET",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations/{operationId}",
  ],
  [
    "ResourceGroups_ExportTemplate",
    "POST",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/exportTemplate",
    undefined,
    true,
  ],
  [
    "Deployments_ListByResourceGroup",
    "GET",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/",
    "$filter $top",
  ],
  [
    "Deployments_Delete",
    "DELETE",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}",
  ],
  [
    "Deployments_Get",
    "GET",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}",
  ],
  [
    "Deployments_CheckExistence",
    "HEAD",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}",
  ],
  [
    "Deployments_CreateOrUpdate",
    "PUT",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}",
    undefined,
    true,
  ],
  [
    "Deployments_Cancel",
    "POST",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel",
  ],
  [
    "Deployments_ExportTemplate",
    "POST",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate",
  ],
  [
    "Deployments_Validate",
    "POST",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/validate",
    undefined,
    true,
  ],
  [
    "Deployments_WhatIf",
    "POST",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/whatIf",
    undefined,
    true,
  ],
  [
    "Resources_Delete",
    "DELETE",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}",
  ],
  [
    "Resources_Get",
    "GET",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}",
  ],
  [
    "Resources_CheckExistence",
    "HEAD",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}",
  ],
  [
    "Resources_Update",
    "PATCH",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}",
    undefined,
    true,
  ],
  [
    "Resources_CreateOrUpdate",
    "PUT",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}",
    undefined,
    true,
  ],
  ["Resources_List", "GET", "/subscriptions/{subscriptionId}/resources", "$filter $expand $top"],
  ["Tags_List", "GET", "/subscriptions/{subscriptionId}/tagNames"],
  ["Tags_Delete", "DELETE", "/subscriptions/{subscriptionId}/tagNames/{tagName}"],
  ["Tags_CreateOrUpdate", "PUT", "/subscriptions/{subscriptionId}/tagNames/{tagName}"],
  ["Tags_DeleteValue", "DELETE", "/subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}"],
  ["Tags_CreateOrUpdateValue", "PUT", "/subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}"],
  ["Resources_DeleteById", "DELETE", "/{resourceId}"],
  ["Resources_GetById", "GET", "/{resourceId}"],
  ["Resources_CheckExistenceById", "HEAD", "/{resourceId}"],
  ["Resources_UpdateById", "PATCH", "/{resourceId}", undefined, true],
  ["Resources_CreateOrUpdateById", "PUT", "/{resourceId}", undefined, true],
  ["Deployments_ListAtScope", "GET", "/{scope}/providers/Microsoft.Resources/deployments/", "$filter $top"],
  ["Deployments_DeleteAtScope", "DELETE", "/{scope}/providers/Microsoft.Resources/deployments/{deploymentName}"],
  ["Deployments_GetAtScope", "GET", "/{scope}/providers/Microsoft.Resources/deployments/{deploymentName}"],
  ["Deployments_CheckExistenceAtScope", "HEAD", "/{scope}/providers/Microsoft.Resources/deployments/{deploymentName}"],
  [
    "Deployments_CreateOrUpdateAtScope",
    "PUT",
    "/{scope}/providers/Microsoft.Resources/deployments/{deploymentName}",
    undefined,
    true,
  ],
  ["Deployments_CancelAtScope", "POST", "/{scope}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel"],
  [
    "Deployments_ExportTemplateAtScope",
    "POST",
    "/{scope}/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate",
  ],
  [
    "DeploymentOperations_ListAtScope",
    "GET",
    "/{scope}/providers/Microsoft.Resources/deployments/{deploymentName}/operations",
    "$top",
  ],
  [
    "DeploymentOperations_GetAtScope",
    "GET",
    "/{scope}/providers/Microsoft.Resources/deployments/{deploymentName}/operations/{operationId}",
  ],
  [
    "Deployments_ValidateAtScope",
    "POST",
    "/{scope}/providers/Microsoft.Resources/deployments/{deploymentName}/validate",
    undefined,
    true,
  ],
  ["Tags_DeleteAtScope", "DELETE", "/{scope}/providers/Microsoft.Resources/tags/default"],
  ["Tags_GetAtScope", "GET", "/{scope}/providers/Microsoft.Resources/tags/default"],
  ["Tags_UpdateAtScope", "PATCH", "/{scope}/providers/Microsoft.Resources/tags/default", undefined, true],
  ["Tags_CreateOrUpdateAtScope", "PUT", "/{scope}/providers/Microsoft.Resources/tags/default", undefined, true],
];

function pathParamNames(path: string): readonly string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^{}]+)\}/g)) {
    const name = match[1];
    if (name) {
      names.push(name);
    }
  }
  return names;
}

/** Every operation keyed by `operationId`. */
export const OPERATIONS: Readonly<Record<string, OperationSpec>> = Object.fromEntries(
  OPERATION_SEEDS.map((seed): [string, OperationSpec] => {
    const [operationId, method, path, query, acceptsBody] = seed;
    return [
      operationId,
      {
        operationId,
        method,
        path,
        pathParams: pathParamNames(path),
        queryParams: query ? query.split(" ") : [],
        acceptsBody: acceptsBody ?? false,
      },
    ];
  })
);

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATION_SEEDS.map(
  (seed): EndpointSpec => ({ method: seed[1], path: seed[2], operationId: seed[0] })
);

/** Normalise a caller-supplied query key to its OpenAPI wire name. */
export function queryParamName(key: string): string {
  return key === "apiVersion" ? "api-version" : key;
}

/** Arguments shared by every SDK call. */
export interface CallArgs {
  /** Values for the `{placeholders}` in the operation path. */
  path?: Record<string, PathValue>;
  /** Query-string parameters (`api-version` defaults to {@link DEFAULT_API_VERSION}). */
  query?: Record<string, QueryValue>;
  /** JSON request body for operations that accept one. */
  body?: unknown;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
  /** Abort signal for this call only. */
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root; defaults to {@link DEFAULT_BASE_URL}. */
  baseUrl?: string;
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

function fillPath(template: string, values: Record<string, PathValue>): string {
  return template.replace(/\{([^{}]+)\}/g, (_whole: string, name: string): string => {
    const value = values[name];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

/**
 * Typed client for the Azure Resource Management API.
 *
 * @example
 * const client = new OrchidClient();
 * const groups = await client.call("ResourceGroups_List", {
 *   path: { subscriptionId: "00000000-0000-0000-0000-000000000000" },
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(queryParamName(key), String(value));
      }
    }
    return url;
  }

  /** The operation definition for `operationId`, or `undefined`. */
  operation(operationId: string): OperationSpec | undefined {
    return OPERATIONS[operationId];
  }

  /** Execute any operation declared in {@link SDK_ENDPOINTS} by id. */
  async call<TResult = JsonObject>(operationId: string, args: CallArgs = {}): Promise<TResult> {
    const op = OPERATIONS[operationId];
    if (!op) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const path = fillPath(op.path, args.path ?? {});
    const query: Record<string, QueryValue> = {};
    for (const [key, value] of Object.entries(args.query ?? {})) {
      query[queryParamName(key)] = value;
    }
    if (query["api-version"] === undefined || query["api-version"] === null || query["api-version"] === "") {
      query["api-version"] = this.apiVersion;
    }
    return this.request<TResult>(op.method, path, query, args.body, { headers: args.headers, signal: args.signal });
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: { headers?: Record<string, string>; signal?: AbortSignal }
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: Error | null = null;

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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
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
        lastError = error instanceof Error ? error : new Error(String(error));
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
        }
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw lastError ?? new Error(`Request failed: ${method} ${path}`);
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
