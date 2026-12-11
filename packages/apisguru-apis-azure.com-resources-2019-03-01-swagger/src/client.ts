/**
 * Zero-dependency TypeScript SDK for the Azure Resource Management API
 * (`apisguru-apis-azure.com-resources-2019-03-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is one short row in {@link ROWS}; a single generic request
 * function performs the HTTP work and one dispatcher turns each row into the
 * typed method described by the merged `OrchidClient` interface.
 */
import { linkAbort } from "./abort";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/* Path templates, declared once and referenced by every row that needs them. */
const pSubDepN = "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}";
const pRg = "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}";
const pRgProvDepN = "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}";
const pNested = "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}";
const pTag = "/subscriptions/{subscriptionId}/tagNames/{tagName}";
const pTagValue = "/subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}";
const pResourceId = "/{resourceId}";

/** Path parameters shared by the nested-resource rows. */
const nestedKeys = ["resourceGroupName", "resourceProviderNamespace", "parentResourcePath", "resourceType", "resourceName"];
/** Path parameters shared by the resource-group deployment rows. */
const depKeys = ["resourceGroupName", "deploymentName"];

/**
 * One row of the SDK table: HTTP method, path template, OpenAPI operation id,
 * extra path parameters, and `1` when the operation takes a request body.
 * The public method name is derived from the operation id.
 */
type Row = readonly [string, string, string, readonly string[], (1 | undefined)?];

/** 100% of the operations defined in the OpenAPI document. */
const ROWS: readonly Row[] = [
  ["POST", "/providers/Microsoft.Resources/calculateTemplateHash", "Deployments_CalculateTemplateHash", [], 1],
  ["GET", "/providers/Microsoft.Resources/operations", "Operations_List", []],
  ["GET", "/subscriptions/{subscriptionId}/providers", "Providers_List", []],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/", "Deployments_ListAtSubscriptionScope", []],
  ["DELETE", pSubDepN, "Deployments_DeleteAtSubscriptionScope", ["deploymentName"]],
  ["GET", pSubDepN, "Deployments_GetAtSubscriptionScope", ["deploymentName"]],
  ["HEAD", pSubDepN, "Deployments_CheckExistenceAtSubscriptionScope", ["deploymentName"]],
  ["PUT", pSubDepN, "Deployments_CreateOrUpdateAtSubscriptionScope", ["deploymentName"], 1],
  ["POST", "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel", "Deployments_CancelAtSubscriptionScope", ["deploymentName"]],
  ["POST", "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate", "Deployments_ExportTemplateAtSubscriptionScope", ["deploymentName"]],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/operations", "DeploymentOperations_ListAtSubscriptionScope", ["deploymentName"]],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/operations/{operationId}", "DeploymentOperations_GetAtSubscriptionScope", ["deploymentName", "operationId"]],
  ["POST", "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/validate", "Deployments_ValidateAtSubscriptionScope", ["deploymentName"], 1],
  ["GET", "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}", "Providers_Get", ["resourceProviderNamespace"]],
  ["POST", "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/register", "Providers_Register", ["resourceProviderNamespace"]],
  ["POST", "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/unregister", "Providers_Unregister", ["resourceProviderNamespace"]],
  ["GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/resources", "Resources_ListByResourceGroup", ["resourceGroupName"]],
  ["POST", "/subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/moveResources", "Resources_MoveResources", ["sourceResourceGroupName"], 1],
  ["POST", "/subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/validateMoveResources", "Resources_ValidateMoveResources", ["sourceResourceGroupName"], 1],
  ["GET", "/subscriptions/{subscriptionId}/resourcegroups", "ResourceGroups_List", []],
  ["DELETE", pRg, "ResourceGroups_Delete", ["resourceGroupName"]],
  ["GET", pRg, "ResourceGroups_Get", ["resourceGroupName"]],
  ["HEAD", pRg, "ResourceGroups_CheckExistence", ["resourceGroupName"]],
  ["PATCH", pRg, "ResourceGroups_Update", ["resourceGroupName"], 1],
  ["PUT", pRg, "ResourceGroups_CreateOrUpdate", ["resourceGroupName"], 1],
  ["GET", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations", "DeploymentOperations_List", depKeys],
  ["GET", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations/{operationId}", "DeploymentOperations_Get", [...depKeys, "operationId"]],
  ["POST", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/exportTemplate", "ResourceGroups_ExportTemplate", ["resourceGroupName"], 1],
  ["GET", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/", "Deployments_ListByResourceGroup", ["resourceGroupName"]],
  ["DELETE", pRgProvDepN, "Deployments_Delete", depKeys],
  ["GET", pRgProvDepN, "Deployments_Get", depKeys],
  ["HEAD", pRgProvDepN, "Deployments_CheckExistence", depKeys],
  ["PUT", pRgProvDepN, "Deployments_CreateOrUpdate", depKeys, 1],
  ["POST", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel", "Deployments_Cancel", depKeys],
  ["POST", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate", "Deployments_ExportTemplate", depKeys],
  ["POST", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/validate", "Deployments_Validate", depKeys, 1],
  ["DELETE", pNested, "Resources_Delete", nestedKeys],
  ["GET", pNested, "Resources_Get", nestedKeys],
  ["HEAD", pNested, "Resources_CheckExistence", nestedKeys],
  ["PATCH", pNested, "Resources_Update", nestedKeys, 1],
  ["PUT", pNested, "Resources_CreateOrUpdate", nestedKeys, 1],
  ["GET", "/subscriptions/{subscriptionId}/resources", "Resources_List", []],
  ["GET", "/subscriptions/{subscriptionId}/tagNames", "Tags_List", []],
  ["DELETE", pTag, "Tags_Delete", ["tagName"]],
  ["PUT", pTag, "Tags_CreateOrUpdate", ["tagName"]],
  ["DELETE", pTagValue, "Tags_DeleteValue", ["tagName", "tagValue"]],
  ["PUT", pTagValue, "Tags_CreateOrUpdateValue", ["tagName", "tagValue"]],
  ["DELETE", pResourceId, "Resources_DeleteById", ["resourceId"]],
  ["GET", pResourceId, "Resources_GetById", ["resourceId"]],
  ["HEAD", pResourceId, "Resources_CheckExistenceById", ["resourceId"]],
  ["PATCH", pResourceId, "Resources_UpdateById", ["resourceId"], 1],
  ["PUT", pResourceId, "Resources_CreateOrUpdateById", ["resourceId"], 1],
];

/** Public method name of an operation id (`ResourceGroups_Get` -> `resourceGroupsGet`). */
const methodName = (operationId: string): string =>
  operationId.charAt(0).toLowerCase() + operationId.slice(1).replace(/_/g, "");

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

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

/** Everything a single request can carry. */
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
const RETRYABLE = new Set([429, 502, 503, 504]);
/** Path parameters the specification marks with `x-ms-skip-url-encoding`. */
const RAW_PATH_KEYS = new Set(["parentResourcePath", "resourceType", "resourceId"]);
/** Keys that can pollute object prototypes when merged. */
const BAD_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const MAX_HEADER_LENGTH = 8192;
const MAX_PAYLOAD_DEPTH = 64;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]{1,128}$/;

function noControls(value: string, label: string): void {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code < 0x20 || code === 0x7f) {
      throw new Error(`Invalid control character in ${label}`);
    }
  }
}

function headerName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

function headerValue(value: string): string {
  noControls(value, "header value");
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

function safePath(name: string, value: string): void {
  noControls(value, `path parameter ${name}`);
  const decoded = decodeFully(value);
  noControls(decoded, `path parameter ${name}`);
  if (decoded.includes("\\")) {
    throw new Error(`Path traversal blocked in ${name}`);
  }
  for (const segment of decoded.split("/")) {
    if (segment === "." || segment === "..") {
      throw new Error(`Path traversal blocked in ${name}`);
    }
  }
}

function safeQuery(name: string, value: string): void {
  if (BAD_KEYS.has(name)) {
    throw new Error(`Unsafe query parameter: ${name}`);
  }
  noControls(name, "query parameter name");
  noControls(value, `query parameter ${name}`);
}

/** Reject prototype-polluting keys and unbounded nesting before serialisation. */
function safePayload(value: unknown, depth: number): void {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      safePayload(item, depth + 1);
    }
    return;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (BAD_KEYS.has(key)) {
      throw new Error(`Unsafe object key: ${key}`);
    }
    safePayload(record[key], depth + 1);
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

/** Query parameters a row forwards when the caller supplies them. */
const QUERY: Readonly<Record<string, string>> = {
  filter: "$filter",
  expand: "$expand",
  top: "$top",
};

/** Per-call arguments of a generated method: optional body, then options. */
interface Call {
  readonly body?: unknown;
  readonly options: Record<string, unknown>;
}

/**
 * Typed client for the Azure Resource Management API.
 *
 * Every method below is generated from {@link ROWS}: the row supplies the HTTP
 * method, the path template and the path parameters, and {@link request} does
 * the actual work. The signatures are declared through the merged interface.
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
    for (const [method, path, operationId, keys, hasBody] of ROWS) {
      (this as Record<string, unknown>)[methodName(operationId)] = async (...args: unknown[]) => {
        const body = hasBody === 1 ? args[0] : undefined;
        const options = (hasBody === 1 ? args[1] : args[0]) as Record<string, unknown> | undefined;
        const call: Call = { body, options: options ?? {} };
        const result = await this.dispatch(method, path, keys, call);
        return method === "HEAD" ? true : result;
      };
    }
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
    const url = new URL(`${base}/${path.replace(/^\/+/, "")}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        safeQuery(key, String(value));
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
      safePath(key, value);
      return RAW_PATH_KEYS.has(key) ? value : encodeURIComponent(value);
    });
  }

  /** Resolve the bearer token, sharing one in-flight refresh across callers. */
  private resolveToken(): Promise<string | undefined> {
    if (this.token !== undefined) {
      return Promise.resolve(this.token);
    }
    if (this.tokenProvider === undefined) {
      return Promise.resolve(undefined);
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

  /** Collect the path parameters of one row from the call options. */
  private rowPath(keys: readonly string[], options: Record<string, unknown>): Record<string, string | undefined> {
    const path: Record<string, string | undefined> = { subscriptionId: this.subscriptionId };
    const given = options["subscriptionId"];
    if (typeof given === "string") {
      path["subscriptionId"] = given;
    }
    for (const key of keys) {
      const value = options[key];
      if (typeof value === "string") {
        path[key] = value;
      }
    }
    return path;
  }

  /** Execute one row: path parameters, forwarded query values and body. */
  private dispatch(method: string, template: string, keys: readonly string[], call: Call): Promise<unknown> {
    const options = call.options;
    const query: Record<string, QueryValue> = {};
    for (const [field, name] of Object.entries(QUERY)) {
      const value = options[field];
      if (typeof value === "string" || typeof value === "number") {
        query[name] = value;
      }
    }
    const apiVersion = options["apiVersion"];
    return this.request(method, template, {
      path: this.rowPath(keys, options),
      query,
      body: call.body,
      signal: options["signal"] as AbortSignal | undefined,
      apiVersion: typeof apiVersion === "string" ? apiVersion : undefined,
    });
  }

  /** One generic request: path filling, query, auth, retries and timeouts. */
  async request<T>(method: string, template: string, options: SendOptions = {}): Promise<T> {
    const params: Record<string, string> = {};
    for (const [key, value] of Object.entries(options.path ?? {})) {
      if (value !== undefined) {
        params[key] = value;
      }
    }
    const path = this.fillPath(template, params);
    const url = this.buildUrl(path, { "api-version": options.apiVersion ?? this.apiVersion, ...(options.query ?? {}) });
    const hasBody = options.body !== undefined;
    if (hasBody) {
      safePayload(options.body, 0);
    }
    const token = await this.resolveToken();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const detach = linkAbort(options.signal, controller);
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(headerName(key), headerValue(value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${headerValue(token)}`);
        }
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (hasBody) {
          init.body = JSON.stringify(options.body);
        }
        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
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
        detach();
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

/** Typed signatures of every generated method, merged into {@link OrchidClient}. */
export interface OrchidClient {
  deploymentsCalculateTemplateHash(template: JsonObject, options?: RequestOptions): Promise<TemplateHashResult>;
  operationsList(options?: RequestOptions): Promise<OperationListResult>;
  providersList(options?: ListOptions): Promise<ProviderListResult>;
  deploymentsListAtSubscriptionScope(options?: ListOptions): Promise<DeploymentListResult>;
  deploymentsDeleteAtSubscriptionScope(options: DeploymentOptions): Promise<void>;
  deploymentsGetAtSubscriptionScope(options: DeploymentOptions): Promise<DeploymentExtended>;
  deploymentsCheckExistenceAtSubscriptionScope(options: DeploymentOptions): Promise<boolean>;
  deploymentsCreateOrUpdateAtSubscriptionScope(parameters: Deployment, options: DeploymentOptions): Promise<DeploymentExtended>;
  deploymentsCancelAtSubscriptionScope(options: DeploymentOptions): Promise<void>;
  deploymentsExportTemplateAtSubscriptionScope(options: DeploymentOptions): Promise<DeploymentExportResult>;
  deploymentOperationsListAtSubscriptionScope(options: DeploymentOptions & { top?: number }): Promise<DeploymentOperationsListResult>;
  deploymentOperationsGetAtSubscriptionScope(options: DeploymentOperationOptions): Promise<DeploymentOperation>;
  deploymentsValidateAtSubscriptionScope(parameters: Deployment, options: DeploymentOptions): Promise<DeploymentValidateResult>;
  providersGet(options: ProviderOptions): Promise<JsonObject>;
  providersRegister(options: ProviderOptions): Promise<JsonObject>;
  providersUnregister(options: ProviderOptions): Promise<JsonObject>;
  resourcesListByResourceGroup(options: ResourceGroupOptions & { filter?: string; expand?: string; top?: number }): Promise<ResourceListResult>;
  resourcesMoveResources(parameters: ResourcesMoveInfo, options: MoveResourcesOptions): Promise<void>;
  resourcesValidateMoveResources(parameters: ResourcesMoveInfo, options: MoveResourcesOptions): Promise<void>;
  resourceGroupsList(options?: ListOptions): Promise<ResourceGroupListResult>;
  resourceGroupsDelete(options: ResourceGroupOptions): Promise<void>;
  resourceGroupsGet(options: ResourceGroupOptions): Promise<ResourceGroup>;
  resourceGroupsCheckExistence(options: ResourceGroupOptions): Promise<boolean>;
  resourceGroupsUpdate(parameters: ResourceGroupPatchable, options: ResourceGroupOptions): Promise<ResourceGroup>;
  resourceGroupsCreateOrUpdate(parameters: ResourceGroup, options: ResourceGroupOptions): Promise<ResourceGroup>;
  deploymentOperationsList(options: ResourceGroupDeploymentOptions & { top?: number }): Promise<DeploymentOperationsListResult>;
  deploymentOperationsGet(options: ResourceGroupDeploymentOperationOptions): Promise<DeploymentOperation>;
  resourceGroupsExportTemplate(parameters: ExportTemplateRequest, options: ResourceGroupOptions): Promise<ResourceGroupExportResult>;
  deploymentsListByResourceGroup(options: ResourceGroupOptions & { filter?: string; top?: number }): Promise<DeploymentListResult>;
  deploymentsDelete(options: ResourceGroupDeploymentOptions): Promise<void>;
  deploymentsGet(options: ResourceGroupDeploymentOptions): Promise<DeploymentExtended>;
  deploymentsCheckExistence(options: ResourceGroupDeploymentOptions): Promise<boolean>;
  deploymentsCreateOrUpdate(parameters: Deployment, options: ResourceGroupDeploymentOptions): Promise<DeploymentExtended>;
  deploymentsCancel(options: ResourceGroupDeploymentOptions): Promise<void>;
  deploymentsExportTemplate(options: ResourceGroupDeploymentOptions): Promise<DeploymentExportResult>;
  deploymentsValidate(parameters: Deployment, options: ResourceGroupDeploymentOptions): Promise<DeploymentValidateResult>;
  resourcesDelete(options: NestedResourceOptions): Promise<void>;
  resourcesGet(options: NestedResourceOptions): Promise<GenericResource>;
  resourcesCheckExistence(options: NestedResourceOptions): Promise<boolean>;
  resourcesUpdate(parameters: GenericResource, options: NestedResourceOptions): Promise<GenericResource>;
  resourcesCreateOrUpdate(parameters: GenericResource, options: NestedResourceOptions): Promise<GenericResource>;
  resourcesList(options?: ListOptions): Promise<ResourceListResult>;
  tagsList(options?: SubscriptionOptions): Promise<TagsListResult>;
  tagsDelete(options: TagOptions): Promise<void>;
  tagsCreateOrUpdate(options: TagOptions): Promise<TagDetails>;
  tagsDeleteValue(options: TagValueOptions): Promise<void>;
  tagsCreateOrUpdateValue(options: TagValueOptions): Promise<TagValue>;
  resourcesDeleteById(options: ResourceIdOptions): Promise<void>;
  resourcesGetById(options: ResourceIdOptions): Promise<GenericResource>;
  resourcesCheckExistenceById(options: ResourceIdOptions): Promise<boolean>;
  resourcesUpdateById(parameters: GenericResource, options: ResourceIdOptions): Promise<GenericResource>;
  resourcesCreateOrUpdateById(parameters: GenericResource, options: ResourceIdOptions): Promise<GenericResource>;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
