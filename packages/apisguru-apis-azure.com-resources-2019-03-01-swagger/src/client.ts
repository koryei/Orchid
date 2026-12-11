/**
 * Zero-dependency TypeScript SDK for the Azure Resource Management API
 * (`apisguru-apis-azure.com-resources-2019-03-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/providers/Microsoft.Resources/calculateTemplateHash", operationId: "Deployments_CalculateTemplateHash" },
  { method: "GET", path: "/providers/Microsoft.Resources/operations", operationId: "Operations_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers", operationId: "Providers_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/", operationId: "Deployments_ListAtSubscriptionScope" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}", operationId: "Deployments_DeleteAtSubscriptionScope" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}", operationId: "Deployments_GetAtSubscriptionScope" },
  { method: "HEAD", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}", operationId: "Deployments_CheckExistenceAtSubscriptionScope" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}", operationId: "Deployments_CreateOrUpdateAtSubscriptionScope" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel", operationId: "Deployments_CancelAtSubscriptionScope" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate", operationId: "Deployments_ExportTemplateAtSubscriptionScope" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/operations", operationId: "DeploymentOperations_ListAtSubscriptionScope" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/operations/{operationId}", operationId: "DeploymentOperations_GetAtSubscriptionScope" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/validate", operationId: "Deployments_ValidateAtSubscriptionScope" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}", operationId: "Providers_Get" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/register", operationId: "Providers_Register" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/unregister", operationId: "Providers_Unregister" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/resources", operationId: "Resources_ListByResourceGroup" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/moveResources", operationId: "Resources_MoveResources" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/validateMoveResources", operationId: "Resources_ValidateMoveResources" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourcegroups", operationId: "ResourceGroups_List" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", operationId: "ResourceGroups_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", operationId: "ResourceGroups_Get" },
  { method: "HEAD", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", operationId: "ResourceGroups_CheckExistence" },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", operationId: "ResourceGroups_Update" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", operationId: "ResourceGroups_CreateOrUpdate" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations", operationId: "DeploymentOperations_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations/{operationId}", operationId: "DeploymentOperations_Get" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/exportTemplate", operationId: "ResourceGroups_ExportTemplate" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/", operationId: "Deployments_ListByResourceGroup" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}", operationId: "Deployments_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}", operationId: "Deployments_Get" },
  { method: "HEAD", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}", operationId: "Deployments_CheckExistence" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}", operationId: "Deployments_CreateOrUpdate" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel", operationId: "Deployments_Cancel" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate", operationId: "Deployments_ExportTemplate" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/validate", operationId: "Deployments_Validate" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}", operationId: "Resources_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}", operationId: "Resources_Get" },
  { method: "HEAD", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}", operationId: "Resources_CheckExistence" },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}", operationId: "Resources_Update" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}", operationId: "Resources_CreateOrUpdate" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resources", operationId: "Resources_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/tagNames", operationId: "Tags_List" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/tagNames/{tagName}", operationId: "Tags_Delete" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/tagNames/{tagName}", operationId: "Tags_CreateOrUpdate" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}", operationId: "Tags_DeleteValue" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}", operationId: "Tags_CreateOrUpdateValue" },
  { method: "DELETE", path: "/{resourceId}", operationId: "Resources_DeleteById" },
  { method: "GET", path: "/{resourceId}", operationId: "Resources_GetById" },
  { method: "HEAD", path: "/{resourceId}", operationId: "Resources_CheckExistenceById" },
  { method: "PATCH", path: "/{resourceId}", operationId: "Resources_UpdateById" },
  { method: "PUT", path: "/{resourceId}", operationId: "Resources_CreateOrUpdateById" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object payload. */
export type JsonObject = Record<string, unknown>;

/** Common Azure resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

/** Extended generic resource as used by `/resources` endpoints. */
export interface GenericResource extends Resource {
  readonly kind?: string;
  readonly managedBy?: string;
  readonly identity?: JsonObject;
  readonly plan?: JsonObject;
  readonly sku?: JsonObject;
  readonly properties?: JsonObject;
}

/** Resource group representation. */
export interface ResourceGroup {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location: string;
  readonly managedBy?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: { readonly provisioningState?: string };
}

/** Resource group information accepted by PATCH. */
export interface ResourceGroupPatchable {
  readonly name?: string;
  readonly managedBy?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: { readonly provisioningState?: string };
}

/** Deployment information. */
export interface DeploymentExtended extends Resource {
  readonly properties?: JsonObject;
}

/** Deployment request payload. */
export interface Deployment {
  readonly location?: string;
  readonly properties: JsonObject;
}

/** List of deployments. */
export interface DeploymentListResult {
  readonly value?: DeploymentExtended[];
  readonly nextLink?: string;
}

/** Deployment operation information. */
export interface DeploymentOperation {
  readonly id?: string;
  readonly operationId?: string;
  readonly properties?: JsonObject;
}

/** List of deployment operations. */
export interface DeploymentOperationsListResult {
  readonly value?: DeploymentOperation[];
  readonly nextLink?: string;
}

/** Result of a template hash calculation. */
export interface TemplateHashResult {
  readonly minifiedTemplate?: string;
  readonly templateHash?: string;
}

/** Result of a deployment export. */
export interface DeploymentExportResult {
  readonly template?: JsonObject;
}

/** Result of a deployment validation. */
export interface DeploymentValidateResult {
  readonly error?: JsonObject;
  readonly properties?: JsonObject;
}

/** Result of exporting a resource group as a template. */
export interface ResourceGroupExportResult {
  readonly error?: JsonObject;
  readonly template?: JsonObject;
}

/** Result of listing resource providers. */
export interface ProviderListResult {
  readonly value?: JsonObject[];
  readonly nextLink?: string;
}

/** Result of listing resource groups. */
export interface ResourceGroupListResult {
  readonly value?: ResourceGroup[];
  readonly nextLink?: string;
}

/** Result of listing resources. */
export interface ResourceListResult {
  readonly value?: GenericResource[];
  readonly nextLink?: string;
}

/** Result of listing Microsoft.Resources operations. */
export interface OperationListResult {
  readonly value?: JsonObject[];
  readonly nextLink?: string;
}

/** Tag details. */
export interface TagDetails {
  readonly id?: string;
  readonly tagName?: string;
  readonly count?: { readonly type?: string; readonly value?: number };
  readonly values?: TagValue[];
}

/** Tag value. */
export interface TagValue {
  readonly id?: string;
  readonly tagValue?: string;
  readonly count?: { readonly type?: string; readonly value?: number };
}

/** Result of listing subscription tags. */
export interface TagsListResult {
  readonly value?: TagDetails[];
  readonly nextLink?: string;
}

/** Parameters for moving resources across resource groups. */
export interface ResourcesMoveInfo {
  readonly resources?: string[];
  readonly targetResourceGroup?: string;
}

/** Parameters for exporting a resource group template. */
export interface ExportTemplateRequest {
  readonly resources?: string[];
  readonly options?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Default subscription id used when an operation omits it. */
  subscriptionId?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /**
   * Single-flight OAuth token source. Concurrent requests share one refresh so
   * a token rotation race can never fan out into parallel refreshes.
   */
  tokenProvider?: () => Promise<string>;
  /** Default `api-version` query value (defaults to `2019-03-01`). */
  apiVersion?: string;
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

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Per-call options for operations scoped to a subscription. */
export interface SubscriptionOptions extends RequestOptions {
  readonly subscriptionId?: string;
}

/** Options for paged list operations. */
export interface ListOptions extends SubscriptionOptions {
  readonly filter?: string;
  readonly expand?: string;
  readonly top?: number;
}

/** Options for operations scoped to a deployment. */
export interface DeploymentOptions extends SubscriptionOptions {
  readonly deploymentName: string;
}

/** Options for operations scoped to a resource group and deployment. */
export interface ResourceGroupDeploymentOptions extends DeploymentOptions {
  readonly resourceGroupName: string;
}

/** Options for operations scoped to a deployment operation. */
export interface DeploymentOperationOptions extends DeploymentOptions {
  readonly operationId: string;
}

/** Options for operations scoped to a resource group deployment operation. */
export interface ResourceGroupDeploymentOperationOptions extends ResourceGroupDeploymentOptions {
  readonly operationId: string;
}

/** Options for operations scoped to a resource group. */
export interface ResourceGroupOptions extends SubscriptionOptions {
  readonly resourceGroupName: string;
}

/** Options for operations scoped to a single nested resource. */
export interface NestedResourceOptions extends ResourceGroupOptions {
  readonly resourceProviderNamespace: string;
  readonly parentResourcePath: string;
  readonly resourceType: string;
  readonly resourceName: string;
}

/** Options for operations addressed by a fully qualified resource id. */
export interface ResourceIdOptions extends RequestOptions {
  readonly resourceId: string;
}

/** Options for operations scoped to a tag name. */
export interface TagOptions extends SubscriptionOptions {
  readonly tagName: string;
}

/** Options for operations scoped to a tag value. */
export interface TagValueOptions extends TagOptions {
  readonly tagValue: string;
}

/** Options for operations scoped to a resource provider namespace. */
export interface ProviderOptions extends SubscriptionOptions {
  readonly resourceProviderNamespace: string;
  readonly expand?: string;
}

/** Options for operations scoped to a source resource group move. */
export interface MoveResourcesOptions extends SubscriptionOptions {
  readonly sourceResourceGroupName: string;
}

interface SendOptions {
  readonly path?: Record<string, string | undefined>;
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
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
const DEFAULT_API_VERSION = "2019-03-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
/** Path parameters the specification marks with `x-ms-skip-url-encoding`. */
const SKIP_URL_ENCODING = new Set<string>(["parentResourcePath", "resourceType", "resourceId"]);
/** Keys that can pollute object prototypes when merged. */
const DANGEROUS_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const MAX_HEADER_LENGTH = 8192;
const MAX_PAYLOAD_DEPTH = 64;
const HEADER_NAME_PATTERN = /^[A-Za-z0-9!#$%&'*+.^_`|~-]{1,128}$/;

function assertNoControlChars(value: string, label: string): void {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code < 0x20 || code === 0x7f) {
      throw new Error(`Invalid control character in ${label}`);
    }
  }
}

function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME_PATTERN.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

function sanitizeHeaderValue(value: string): string {
  assertNoControlChars(value, "header value");
  if (value.length > MAX_HEADER_LENGTH) {
    throw new Error("Header value too long");
  }
  return value;
}

/** Percent-decode until stable so double-encoded traversal is caught. */
function decodeFully(value: string): string {
  let current = value;
  for (let round = 0; round < 3; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      throw new Error("Malformed percent-encoding in path parameter");
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

function assertSafePathValue(name: string, value: string): void {
  assertNoControlChars(value, `path parameter ${name}`);
  const decoded = decodeFully(value);
  assertNoControlChars(decoded, `path parameter ${name}`);
  if (decoded.includes("\\")) {
    throw new Error(`Path traversal blocked in ${name}`);
  }
  for (const segment of decoded.split("/")) {
    if (segment === "." || segment === "..") {
      throw new Error(`Path traversal blocked in ${name}`);
    }
  }
}

function assertSafeQuery(name: string, value: string): void {
  if (DANGEROUS_KEYS.has(name)) {
    throw new Error(`Unsafe query parameter: ${name}`);
  }
  assertNoControlChars(name, "query parameter name");
  assertNoControlChars(value, `query parameter ${name}`);
}

/** Reject prototype-polluting keys and unbounded nesting before serialisation. */
function assertSafePayload(value: unknown, depth: number): void {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafePayload(item, depth + 1);
    }
    return;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (DANGEROUS_KEYS.has(key)) {
      throw new Error(`Unsafe object key: ${key}`);
    }
    assertSafePayload(record[key], depth + 1);
  }
}

function redact(message: string, secret: string | undefined): string {
  if (secret === undefined || secret.length === 0) {
    return message;
  }
  return message.split(secret).join("[redacted]");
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

function nestedPath(options: NestedResourceOptions): Record<string, string | undefined> {
  return {
    subscriptionId: options.subscriptionId,
    resourceGroupName: options.resourceGroupName,
    resourceProviderNamespace: options.resourceProviderNamespace,
    parentResourcePath: options.parentResourcePath,
    resourceType: options.resourceType,
    resourceName: options.resourceName,
  };
}

/**
 * Typed client for the Azure Resource Management API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, token });
 * const groups = await client.resourceGroupsList();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string | undefined;
  private readonly token: string | undefined;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private pendingToken: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.token = options.token;
    this.tokenProvider = options.tokenProvider;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for an endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseUrl = new URL(base);
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    if (baseUrl.username.length > 0 || baseUrl.password.length > 0) {
      throw new Error("Credentials in base URL are not allowed");
    }
    const relative = `/${path.replace(/^\/+/, "")}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        assertSafeQuery(key, String(value));
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private fillPath(template: string, params: Record<string, string>): string {
    return template.replace(/\{(\w+)\}/g, (_match: string, key: string): string => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      assertSafePathValue(key, value);
      return SKIP_URL_ENCODING.has(key) ? value : encodeURIComponent(value);
    });
  }

  /** Resolve the bearer token, sharing one in-flight refresh across callers. */
  private async resolveToken(): Promise<string | undefined> {
    if (this.token !== undefined) {
      return this.token;
    }
    if (this.tokenProvider === undefined) {
      return undefined;
    }
    if (this.pendingToken === null) {
      this.pendingToken = this.tokenProvider().then(
        (fresh) => {
          this.pendingToken = null;
          return fresh;
        },
        (error: unknown) => {
          this.pendingToken = null;
          throw error;
        }
      );
    }
    return this.pendingToken;
  }

  private async send<T>(method: string, template: string, options: SendOptions = {}): Promise<T> {
    const params: Record<string, string> = {};
    const subscriptionId = options.path?.subscriptionId ?? this.subscriptionId;
    if (subscriptionId !== undefined) {
      params["subscriptionId"] = subscriptionId;
    }
    for (const [key, value] of Object.entries(options.path ?? {})) {
      if (value !== undefined) {
        params[key] = value;
      }
    }
    const path = this.fillPath(template, params);
    const query: Record<string, QueryValue> = {
      "api-version": options.apiVersion ?? this.apiVersion,
      ...(options.query ?? {}),
    };
    const url = this.buildUrl(path, query);
    const hasBody = options.body !== undefined;
    if (hasBody) {
      assertSafePayload(options.body, 0);
    }
    const token = await this.resolveToken();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (hasBody) {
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
        throw new ApiError(redact(`HTTP ${response.status} for ${method} ${path}`, token), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        if (error instanceof Error && token !== undefined) {
          throw new Error(redact(error.message, token));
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

  /** `POST /providers/Microsoft.Resources/calculateTemplateHash` */
  deploymentsCalculateTemplateHash(template: JsonObject, options: RequestOptions = {}): Promise<TemplateHashResult> {
    return this.send("POST", "/providers/Microsoft.Resources/calculateTemplateHash", { body: template, ...options });
  }

  /** `GET /providers/Microsoft.Resources/operations` */
  operationsList(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.send("GET", "/providers/Microsoft.Resources/operations", { ...options });
  }

  /** `GET /subscriptions/{subscriptionId}/providers` */
  providersList(options: ListOptions = {}): Promise<ProviderListResult> {
    return this.send("GET", "/subscriptions/{subscriptionId}/providers", {
      path: { subscriptionId: options.subscriptionId },
      query: { $top: options.top, $expand: options.expand },
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/` */
  deploymentsListAtSubscriptionScope(options: ListOptions = {}): Promise<DeploymentListResult> {
    return this.send("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/", {
      path: { subscriptionId: options.subscriptionId },
      query: { $filter: options.filter, $top: options.top },
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}` */
  deploymentsDeleteAtSubscriptionScope(options: DeploymentOptions): Promise<void> {
    return this.send("DELETE", "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}", {
      path: { subscriptionId: options.subscriptionId, deploymentName: options.deploymentName },
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}` */
  deploymentsGetAtSubscriptionScope(options: DeploymentOptions): Promise<DeploymentExtended> {
    return this.send("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}", {
      path: { subscriptionId: options.subscriptionId, deploymentName: options.deploymentName },
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `HEAD /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}` */
  deploymentsCheckExistenceAtSubscriptionScope(options: DeploymentOptions): Promise<boolean> {
    return this.send("HEAD", "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}", {
      path: { subscriptionId: options.subscriptionId, deploymentName: options.deploymentName },
      signal: options.signal,
      apiVersion: options.apiVersion,
    }).then(() => true);
  }

  /** `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}` */
  deploymentsCreateOrUpdateAtSubscriptionScope(parameters: Deployment, options: DeploymentOptions): Promise<DeploymentExtended> {
    return this.send("PUT", "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}", {
      path: { subscriptionId: options.subscriptionId, deploymentName: options.deploymentName },
      body: parameters,
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel` */
  deploymentsCancelAtSubscriptionScope(options: DeploymentOptions): Promise<void> {
    return this.send("POST", "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel", {
      path: { subscriptionId: options.subscriptionId, deploymentName: options.deploymentName },
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate` */
  deploymentsExportTemplateAtSubscriptionScope(options: DeploymentOptions): Promise<DeploymentExportResult> {
    return this.send("POST", "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate", {
      path: { subscriptionId: options.subscriptionId, deploymentName: options.deploymentName },
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/operations` */
  deploymentOperationsListAtSubscriptionScope(options: DeploymentOptions & { top?: number }): Promise<DeploymentOperationsListResult> {
    return this.send("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/operations", {
      path: { subscriptionId: options.subscriptionId, deploymentName: options.deploymentName },
      query: { $top: options.top },
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/operations/{operationId}` */
  deploymentOperationsGetAtSubscriptionScope(options: DeploymentOperationOptions): Promise<DeploymentOperation> {
    return this.send("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/operations/{operationId}", {
      path: { subscriptionId: options.subscriptionId, deploymentName: options.deploymentName, operationId: options.operationId },
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/validate` */
  deploymentsValidateAtSubscriptionScope(parameters: Deployment, options: DeploymentOptions): Promise<DeploymentValidateResult> {
    return this.send("POST", "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/validate", {
      path: { subscriptionId: options.subscriptionId, deploymentName: options.deploymentName },
      body: parameters,
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}` */
  providersGet(options: ProviderOptions): Promise<JsonObject> {
    return this.send("GET", "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}", {
      path: { subscriptionId: options.subscriptionId, resourceProviderNamespace: options.resourceProviderNamespace },
      query: { $expand: options.expand },
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `POST /subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/register` */
  providersRegister(options: ProviderOptions): Promise<JsonObject> {
    return this.send("POST", "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/register", {
      path: { subscriptionId: options.subscriptionId, resourceProviderNamespace: options.resourceProviderNamespace },
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `POST /subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/unregister` */
  providersUnregister(options: ProviderOptions): Promise<JsonObject> {
    return this.send("POST", "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/unregister", {
      path: { subscriptionId: options.subscriptionId, resourceProviderNamespace: options.resourceProviderNamespace },
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/resources` */
  resourcesListByResourceGroup(options: ResourceGroupOptions & { filter?: string; expand?: string; top?: number }): Promise<ResourceListResult> {
    return this.send("GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/resources", {
      path: { subscriptionId: options.subscriptionId, resourceGroupName: options.resourceGroupName },
      query: { $filter: options.filter, $expand: options.expand, $top: options.top },
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/moveResources` */
  resourcesMoveResources(parameters: ResourcesMoveInfo, options: MoveResourcesOptions): Promise<void> {
    return this.send("POST", "/subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/moveResources", {
      path: { subscriptionId: options.subscriptionId, sourceResourceGroupName: options.sourceResourceGroupName },
      body: parameters,
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/validateMoveResources` */
  resourcesValidateMoveResources(parameters: ResourcesMoveInfo, options: MoveResourcesOptions): Promise<void> {
    return this.send("POST", "/subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/validateMoveResources", {
      path: { subscriptionId: options.subscriptionId, sourceResourceGroupName: options.sourceResourceGroupName },
      body: parameters,
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups` */
  resourceGroupsList(options: ListOptions = {}): Promise<ResourceGroupListResult> {
    return this.send("GET", "/subscriptions/{subscriptionId}/resourcegroups", {
      path: { subscriptionId: options.subscriptionId },
      query: { $filter: options.filter, $top: options.top },
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}` */
  resourceGroupsDelete(options: ResourceGroupOptions): Promise<void> {
    return this.send("DELETE", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", {
      path: { subscriptionId: options.subscriptionId, resourceGroupName: options.resourceGroupName },
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}` */
  resourceGroupsGet(options: ResourceGroupOptions): Promise<ResourceGroup> {
    return this.send("GET", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", {
      path: { subscriptionId: options.subscriptionId, resourceGroupName: options.resourceGroupName },
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `HEAD /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}` */
  resourceGroupsCheckExistence(options: ResourceGroupOptions): Promise<boolean> {
    return this.send("HEAD", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", {
      path: { subscriptionId: options.subscriptionId, resourceGroupName: options.resourceGroupName },
      signal: options.signal,
      apiVersion: options.apiVersion,
    }).then(() => true);
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}` */
  resourceGroupsUpdate(parameters: ResourceGroupPatchable, options: ResourceGroupOptions): Promise<ResourceGroup> {
    return this.send("PATCH", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", {
      path: { subscriptionId: options.subscriptionId, resourceGroupName: options.resourceGroupName },
      body: parameters,
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}` */
  resourceGroupsCreateOrUpdate(parameters: ResourceGroup, options: ResourceGroupOptions): Promise<ResourceGroup> {
    return this.send("PUT", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", {
      path: { subscriptionId: options.subscriptionId, resourceGroupName: options.resourceGroupName },
      body: parameters,
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations` */
  deploymentOperationsList(options: ResourceGroupDeploymentOptions & { top?: number }): Promise<DeploymentOperationsListResult> {
    return this.send("GET", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations", {
      path: { subscriptionId: options.subscriptionId, resourceGroupName: options.resourceGroupName, deploymentName: options.deploymentName },
      query: { $top: options.top },
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations/{operationId}` */
  deploymentOperationsGet(options: ResourceGroupDeploymentOperationOptions): Promise<DeploymentOperation> {
    return this.send("GET", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations/{operationId}", {
      path: {
        subscriptionId: options.subscriptionId,
        resourceGroupName: options.resourceGroupName,
        deploymentName: options.deploymentName,
        operationId: options.operationId,
      },
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/exportTemplate` */
  resourceGroupsExportTemplate(parameters: ExportTemplateRequest, options: ResourceGroupOptions): Promise<ResourceGroupExportResult> {
    return this.send("POST", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/exportTemplate", {
      path: { subscriptionId: options.subscriptionId, resourceGroupName: options.resourceGroupName },
      body: parameters,
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/` */
  deploymentsListByResourceGroup(options: ResourceGroupOptions & { filter?: string; top?: number }): Promise<DeploymentListResult> {
    return this.send("GET", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/", {
      path: { subscriptionId: options.subscriptionId, resourceGroupName: options.resourceGroupName },
      query: { $filter: options.filter, $top: options.top },
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}` */
  deploymentsDelete(options: ResourceGroupDeploymentOptions): Promise<void> {
    return this.send("DELETE", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}", {
      path: { subscriptionId: options.subscriptionId, resourceGroupName: options.resourceGroupName, deploymentName: options.deploymentName },
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}` */
  deploymentsGet(options: ResourceGroupDeploymentOptions): Promise<DeploymentExtended> {
    return this.send("GET", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}", {
      path: { subscriptionId: options.subscriptionId, resourceGroupName: options.resourceGroupName, deploymentName: options.deploymentName },
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `HEAD /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}` */
  deploymentsCheckExistence(options: ResourceGroupDeploymentOptions): Promise<boolean> {
    return this.send("HEAD", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}", {
      path: { subscriptionId: options.subscriptionId, resourceGroupName: options.resourceGroupName, deploymentName: options.deploymentName },
      signal: options.signal,
      apiVersion: options.apiVersion,
    }).then(() => true);
  }

  /** `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}` */
  deploymentsCreateOrUpdate(parameters: Deployment, options: ResourceGroupDeploymentOptions): Promise<DeploymentExtended> {
    return this.send("PUT", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}", {
      path: { subscriptionId: options.subscriptionId, resourceGroupName: options.resourceGroupName, deploymentName: options.deploymentName },
      body: parameters,
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel` */
  deploymentsCancel(options: ResourceGroupDeploymentOptions): Promise<void> {
    return this.send("POST", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel", {
      path: { subscriptionId: options.subscriptionId, resourceGroupName: options.resourceGroupName, deploymentName: options.deploymentName },
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate` */
  deploymentsExportTemplate(options: ResourceGroupDeploymentOptions): Promise<DeploymentExportResult> {
    return this.send("POST", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate", {
      path: { subscriptionId: options.subscriptionId, resourceGroupName: options.resourceGroupName, deploymentName: options.deploymentName },
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/validate` */
  deploymentsValidate(parameters: Deployment, options: ResourceGroupDeploymentOptions): Promise<DeploymentValidateResult> {
    return this.send("POST", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/validate", {
      path: { subscriptionId: options.subscriptionId, resourceGroupName: options.resourceGroupName, deploymentName: options.deploymentName },
      body: parameters,
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}` */
  resourcesDelete(options: NestedResourceOptions): Promise<void> {
    return this.send("DELETE", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}", {
      path: nestedPath(options),
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}` */
  resourcesGet(options: NestedResourceOptions): Promise<GenericResource> {
    return this.send("GET", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}", {
      path: nestedPath(options),
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `HEAD /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}` */
  resourcesCheckExistence(options: NestedResourceOptions): Promise<boolean> {
    return this.send("HEAD", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}", {
      path: nestedPath(options),
      signal: options.signal,
      apiVersion: options.apiVersion,
    }).then(() => true);
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}` */
  resourcesUpdate(parameters: GenericResource, options: NestedResourceOptions): Promise<GenericResource> {
    return this.send("PATCH", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}", {
      path: nestedPath(options),
      body: parameters,
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}` */
  resourcesCreateOrUpdate(parameters: GenericResource, options: NestedResourceOptions): Promise<GenericResource> {
    return this.send("PUT", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}", {
      path: nestedPath(options),
      body: parameters,
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/resources` */
  resourcesList(options: ListOptions = {}): Promise<ResourceListResult> {
    return this.send("GET", "/subscriptions/{subscriptionId}/resources", {
      path: { subscriptionId: options.subscriptionId },
      query: { $filter: options.filter, $expand: options.expand, $top: options.top },
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/tagNames` */
  tagsList(options: SubscriptionOptions = {}): Promise<TagsListResult> {
    return this.send("GET", "/subscriptions/{subscriptionId}/tagNames", {
      path: { subscriptionId: options.subscriptionId },
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `DELETE /subscriptions/{subscriptionId}/tagNames/{tagName}` */
  tagsDelete(options: TagOptions): Promise<void> {
    return this.send("DELETE", "/subscriptions/{subscriptionId}/tagNames/{tagName}", {
      path: { subscriptionId: options.subscriptionId, tagName: options.tagName },
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `PUT /subscriptions/{subscriptionId}/tagNames/{tagName}` */
  tagsCreateOrUpdate(options: TagOptions): Promise<TagDetails> {
    return this.send("PUT", "/subscriptions/{subscriptionId}/tagNames/{tagName}", {
      path: { subscriptionId: options.subscriptionId, tagName: options.tagName },
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `DELETE /subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}` */
  tagsDeleteValue(options: TagValueOptions): Promise<void> {
    return this.send("DELETE", "/subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}", {
      path: { subscriptionId: options.subscriptionId, tagName: options.tagName, tagValue: options.tagValue },
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `PUT /subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}` */
  tagsCreateOrUpdateValue(options: TagValueOptions): Promise<TagValue> {
    return this.send("PUT", "/subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}", {
      path: { subscriptionId: options.subscriptionId, tagName: options.tagName, tagValue: options.tagValue },
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `DELETE /{resourceId}` */
  resourcesDeleteById(options: ResourceIdOptions): Promise<void> {
    return this.send("DELETE", "/{resourceId}", {
      path: { resourceId: options.resourceId },
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `GET /{resourceId}` */
  resourcesGetById(options: ResourceIdOptions): Promise<GenericResource> {
    return this.send("GET", "/{resourceId}", {
      path: { resourceId: options.resourceId },
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `HEAD /{resourceId}` */
  resourcesCheckExistenceById(options: ResourceIdOptions): Promise<boolean> {
    return this.send("HEAD", "/{resourceId}", {
      path: { resourceId: options.resourceId },
      signal: options.signal,
      apiVersion: options.apiVersion,
    }).then(() => true);
  }

  /** `PATCH /{resourceId}` */
  resourcesUpdateById(parameters: GenericResource, options: ResourceIdOptions): Promise<GenericResource> {
    return this.send("PATCH", "/{resourceId}", {
      path: { resourceId: options.resourceId },
      body: parameters,
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `PUT /{resourceId}` */
  resourcesCreateOrUpdateById(parameters: GenericResource, options: ResourceIdOptions): Promise<GenericResource> {
    return this.send("PUT", "/{resourceId}", {
      path: { resourceId: options.resourceId },
      body: parameters,
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
