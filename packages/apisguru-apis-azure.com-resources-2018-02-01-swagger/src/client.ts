/**
 * Zero-dependency TypeScript SDK for the Azure Resource Management API (2018-02-01).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface AzureResource {
  id?: string;
  name?: string;
  type?: string;
}

export interface Resource extends AzureResource {
  location?: string;
  tags?: Record<string, string>;
}

export interface GenericResource extends Resource {
  identity?: Identity;
  kind?: string;
  managedBy?: string;
  plan?: Plan;
  properties?: Record<string, unknown>;
  sku?: Sku;
}

export interface Identity {
  principalId?: string;
  tenantId?: string;
  type?: "SystemAssigned" | "UserAssigned" | "SystemAssigned, UserAssigned" | "None";
}

export interface Plan {
  name?: string;
  product?: string;
  promotionCode?: string;
  publisher?: string;
  version?: string;
}

export interface Sku {
  capacity?: number;
  family?: string;
  model?: string;
  name?: string;
  size?: string;
  tier?: string;
}

export interface ProviderResourceType {
  aliases?: AliasType[];
  apiVersions?: string[];
  locations?: string[];
  properties?: Record<string, string>;
  resourceType?: string;
}

export interface AliasType {
  name?: string;
  paths?: AliasPathType[];
}

export interface AliasPathType {
  apiVersions?: string[];
  path?: string;
}

export interface Provider {
  id?: string;
  namespace?: string;
  registrationState?: string;
  resourceTypes?: ProviderResourceType[];
}

export interface ProviderListResult {
  nextLink?: string;
  value?: Provider[];
}

export interface ResourceGroupProperties {
  provisioningState?: string;
}

export interface ResourceGroup extends Resource {
  managedBy?: string;
  properties?: ResourceGroupProperties;
}

export interface ResourceGroupPatchable {
  managedBy?: string;
  name?: string;
  properties?: ResourceGroupProperties;
  tags?: Record<string, string>;
}

export interface ResourceGroupListResult {
  nextLink?: string;
  value?: ResourceGroup[];
}

export interface ResourceGroupExportResult {
  error?: ResourceManagementErrorWithDetails;
  template?: Record<string, unknown>;
}

export interface ResourceListResult {
  nextLink?: string;
  value?: GenericResource[];
}

export interface ResourcesMoveInfo {
  resources?: string[];
  targetResourceGroup?: string;
}

export interface ExportTemplateRequest {
  options?: string;
  resources?: string[];
}

export interface TagCount {
  type?: string;
  value?: number;
}

export interface TagValue extends AzureResource {
  count?: TagCount;
  tagValue?: string;
}

export interface TagDetails extends AzureResource {
  count?: TagCount;
  tagName?: string;
  values?: TagValue[];
}

export interface TagsListResult {
  nextLink?: string;
  value?: TagDetails[];
}

export interface TemplateHashResult {
  minifiedTemplate?: string;
  templateHash?: string;
}

export interface DebugSetting {
  detailLevel?: string;
}

export interface OnErrorDeployment {
  deploymentName?: string;
  type?: "LastSuccessful" | "SpecificDeployment";
}

export interface OnErrorDeploymentExtended extends OnErrorDeployment {
  provisioningState?: string;
}

export interface ParametersLink {
  contentVersion?: string;
  uri: string;
}

export interface TemplateLink {
  contentVersion?: string;
  uri: string;
}

export interface DeploymentProperties {
  debugSetting?: DebugSetting;
  mode: "Incremental" | "Complete";
  onErrorDeployment?: OnErrorDeployment;
  parameters?: Record<string, unknown>;
  parametersLink?: ParametersLink;
  template?: Record<string, unknown>;
  templateLink?: TemplateLink;
}

export interface Deployment {
  properties: DeploymentProperties;
}

export interface DeploymentPropertiesExtended {
  correlationId?: string;
  debugSetting?: DebugSetting;
  dependencies?: Dependency[];
  mode?: "Incremental" | "Complete";
  onErrorDeployment?: OnErrorDeploymentExtended;
  outputs?: Record<string, unknown>;
  parameters?: Record<string, unknown>;
  parametersLink?: ParametersLink;
  providers?: Provider[];
  provisioningState?: string;
  template?: Record<string, unknown>;
  templateLink?: TemplateLink;
  timestamp?: string;
}

export interface BasicDependency {
  id?: string;
  resourceName?: string;
  resourceType?: string;
}

export interface Dependency extends BasicDependency {
  dependsOn?: BasicDependency[];
}

export interface DeploymentExtended extends AzureResource {
  properties?: DeploymentPropertiesExtended;
}

export interface DeploymentListResult {
  nextLink?: string;
  value?: DeploymentExtended[];
}

export interface DeploymentExportResult {
  template?: Record<string, unknown>;
}

export interface ResourceManagementErrorWithDetails {
  code?: string;
  details?: ResourceManagementErrorWithDetails[];
  message?: string;
  target?: string;
}

export interface DeploymentValidateResult {
  error?: ResourceManagementErrorWithDetails;
  properties?: DeploymentPropertiesExtended;
}

export interface HttpMessage {
  content?: Record<string, unknown>;
}

export interface TargetResource {
  id?: string;
  resourceName?: string;
  resourceType?: string;
}

export interface DeploymentOperationProperties {
  provisioningState?: string;
  request?: HttpMessage;
  response?: HttpMessage;
  serviceRequestId?: string;
  statusCode?: string;
  statusMessage?: Record<string, unknown>;
  targetResource?: TargetResource;
  timestamp?: string;
}

export interface DeploymentOperation extends AzureResource {
  operationId?: string;
  properties?: DeploymentOperationProperties;
}

export interface DeploymentOperationsListResult {
  nextLink?: string;
  value?: DeploymentOperation[];
}

export interface CloudError {
  error?: {
    additionalInfo?: { info?: Record<string, unknown>; type?: string }[];
    code?: string;
    details?: ResourceManagementErrorWithDetails[];
    message?: string;
    target?: string;
  };
}

export interface OAuthToken {
  readonly accessToken: string;
  readonly tokenType?: string;
  readonly expiresAt?: number;
}

export interface TokenProvider {
  getToken(): Promise<OAuthToken> | OAuthToken;
}

export interface ClientOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiVersion?: string;
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
  maxDelayMs?: number;
  maxAuthRetries?: number;
  tokenProvider?: TokenProvider;
}

export interface SubscriptionScope {
  subscriptionId: string;
}

export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

export interface DeploymentScope extends ResourceGroupScope {
  deploymentName: string;
}

export interface ResourceScope extends ResourceGroupScope {
  resourceProviderNamespace: string;
  parentResourcePath: string;
  resourceType: string;
  resourceName: string;
}

export interface ResourceIdScope {
  resourceId: string;
}

export interface TagScope extends SubscriptionScope {
  tagName: string;
}

export interface TagValueScope extends TagScope {
  tagValue: string;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/providers/Microsoft.Resources/calculateTemplateHash", operationId: "Deployments_CalculateTemplateHash" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers", operationId: "Providers_List" },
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-02-01";
const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);
const AUTH_STATUS = new Set([401, 403]);

/** Traversal markers, backslashes, control characters and percent-encoded separators are refused. */
const UNSAFE_PATH_SEQUENCE = /\.\.|\\|[\u0000-\u001f\u007f]|%(?:2e|2f|5c|00|0a|0d)/i;

/** Prototype-pollution keys refused anywhere inside a request payload. */
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum nesting depth accepted for a request payload. */
const MAX_DEPTH = 32;

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (raw.length === 0 || UNSAFE_PATH_SEQUENCE.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

/**
 * Rejects prototype-polluting payloads and absurdly nested documents.
 * Iterative on purpose: a deeply nested hostile payload cannot overflow the stack.
 */
export function assertSafePayload(value: unknown): void {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current) {
      break;
    }
    const { node, depth } = current;
    if (depth > MAX_DEPTH) {
      throw new Error(`Payload nesting exceeds ${MAX_DEPTH} levels`);
    }
    if (node === null || typeof node !== "object") {
      continue;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push({ node: item, depth: depth + 1 });
      }
      continue;
    }
    for (const key of Object.keys(node)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Unsafe payload key: ${key}`);
      }
      stack.push({ node: (node as Record<string, unknown>)[key], depth: depth + 1 });
    }
  }
}

/** Rejects header names/values that could smuggle a second header line. */
export function assertSafeHeader(name: string, value: string): void {
  if (name.length === 0 || /[^\w!#$%&'*+.^`|~-]/.test(name)) {
    throw new Error("Invalid header name");
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
}

/** Strips credentials so they can never reach an error message or a log. */
export function redactSecrets(text: string): string {
  return text
    .replace(/(Bearer|Basic)\s+[^\s"',;]+/gi, "$1 <redacted>")
    .replace(/(access_token=)[^&"\s]+/gi, "$1<redacted>");
}

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Parses a Retry-After header value expressed either in seconds or as an HTTP date. */
export function parseRetryAfter(value: string | null, now: number = Date.now()): number | undefined {
  if (value === null) {
    return undefined;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  if (/^\d+$/.test(trimmed)) {
    return Number(trimmed) * 1000;
  }
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) {
    return undefined;
  }
  return Math.max(0, date - now);
}

type QueryValue = string | number | boolean | undefined;

export class ResourceManagementClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly maxDelayMs: number;
  private readonly maxAuthRetries: number;
  private readonly apiVersion: string;
  private readonly tokenProvider: TokenProvider | undefined;
  private token: OAuthToken | undefined;
  private inflightToken: Promise<OAuthToken> | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.maxAuthRetries = options.maxAuthRetries ?? 1;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.tokenProvider = options.tokenProvider;
  }

  /** Current cached OAuth token, if one has been acquired. */
  getToken(): OAuthToken | undefined {
    return this.token;
  }

  /**
   * Single-flight token acquisition. Concurrent callers share one in-flight
   * refresh promise, so a burst of requests never triggers a token stampede.
   */
  private async acquireToken(force: boolean): Promise<OAuthToken> {
    const provider = this.tokenProvider;
    if (!provider) {
      throw new Error("No token provider configured");
    }
    const cached = this.token;
    if (!force && cached && (cached.expiresAt === undefined || cached.expiresAt > Date.now())) {
      return cached;
    }
    if (this.inflightToken) {
      return this.inflightToken;
    }
    const pending = (async (): Promise<OAuthToken> => {
      try {
        const fresh = await provider.getToken();
        if (!fresh || typeof fresh.accessToken !== "string" || fresh.accessToken.length === 0) {
          throw new Error("Token provider returned an empty access token");
        }
        if (/[\r\n\u0000]/.test(fresh.accessToken)) {
          throw new Error("Invalid CRLF sequence in access token");
        }
        this.token = fresh;
        return fresh;
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        throw new Error(`Token acquisition failed: ${redactSecrets(reason)}`);
      } finally {
        this.inflightToken = undefined;
      }
    })();
    this.inflightToken = pending;
    return pending;
  }

  private buildUrl(path: string, query: Record<string, QueryValue>): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const url = new URL(`${base.origin}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async buildHeaders(payload: string | undefined, forced: boolean): Promise<Headers> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      assertSafeHeader(key, value);
      headers.set(key, value);
    }
    if (this.tokenProvider) {
      const token = await this.acquireToken(forced);
      headers.set("Authorization", `${token.tokenType ?? "Bearer"} ${token.accessToken}`);
    }
    if (payload !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    return headers;
  }

  private async send<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue> = {},
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(buildPath(template, pathParams), query);
    if (body !== undefined) {
      assertSafePayload(body);
    }
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");
    let authAttempts = 0;

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = await this.buildHeaders(payload, authAttempts > 0);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (AUTH_STATUS.has(response.status) && this.tokenProvider && authAttempts < this.maxAuthRetries) {
          authAttempts++;
          this.token = undefined;
          attempt--;
          continue;
        }
        const retryable = RETRYABLE_STATUS.has(response.status);
        if (retryable && attempt < this.maxRetries) {
          const retryAfterMs = parseRetryAfter(response.headers.get("Retry-After"));
          const backoff = this.baseDelayMs * 2 ** attempt;
          const wait =
            retryAfterMs === undefined
              ? Math.min(backoff, this.maxDelayMs)
              : Math.min(retryAfterMs > 0 ? retryAfterMs : backoff, this.maxDelayMs);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        const aborted = controller.signal.aborted;
        if (error instanceof ApiError && !RETRYABLE_STATUS.has(error.status)) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(Math.min(this.baseDelayMs * 2 ** attempt, this.maxDelayMs));
          continue;
        }
        if (aborted) {
          throw new ApiError(`Request timed out after ${this.timeoutMs}ms`, 0, lastError);
        }
        if (error instanceof Error && !(error instanceof ApiError)) {
          throw new Error(redactSecrets(error.message));
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  private async exists(
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue> = {}
  ): Promise<boolean> {
    try {
      await this.send<undefined>("HEAD", template, pathParams, query);
      return true;
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        return false;
      }
      throw error;
    }
  }

  /** Calculates the hash of the provided template. */
  async calculateTemplateHash(template: Record<string, unknown>): Promise<TemplateHashResult | undefined> {
    return this.send<TemplateHashResult | undefined>(
      "POST",
      "/providers/Microsoft.Resources/calculateTemplateHash",
      {},
      {},
      template
    );
  }

  /** Gets all resource providers for a subscription. */
  async listProviders(params: SubscriptionScope & { top?: number; expand?: string }): Promise<ProviderListResult | undefined> {
    return this.send<ProviderListResult | undefined>(
      "GET",
      "/subscriptions/{subscriptionId}/providers",
      { subscriptionId: requireValue("subscriptionId", params.subscriptionId) },
      { $top: params.top, $expand: params.expand }
    );
  }

  /** Gets the specified resource provider. */
  async getProvider(
    params: SubscriptionScope & { resourceProviderNamespace: string; expand?: string }
  ): Promise<Provider | undefined> {
    return this.send<Provider | undefined>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}",
      {
        subscriptionId: requireValue("subscriptionId", params.subscriptionId),
        resourceProviderNamespace: requireValue("resourceProviderNamespace", params.resourceProviderNamespace),
      },
      { $expand: params.expand }
    );
  }

  /** Registers a subscription with a resource provider. */
  async registerProvider(
    params: SubscriptionScope & { resourceProviderNamespace: string }
  ): Promise<Provider | undefined> {
    return this.send<Provider | undefined>(
      "POST",
      "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/register",
      {
        subscriptionId: requireValue("subscriptionId", params.subscriptionId),
        resourceProviderNamespace: requireValue("resourceProviderNamespace", params.resourceProviderNamespace),
      }
    );
  }

  /** Unregisters a subscription from a resource provider. */
  async unregisterProvider(
    params: SubscriptionScope & { resourceProviderNamespace: string }
  ): Promise<Provider | undefined> {
    return this.send<Provider | undefined>(
      "POST",
      "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/unregister",
      {
        subscriptionId: requireValue("subscriptionId", params.subscriptionId),
        resourceProviderNamespace: requireValue("resourceProviderNamespace", params.resourceProviderNamespace),
      }
    );
  }

  /** Get all the resources for a resource group. */
  async listResourcesByResourceGroup(
    params: ResourceGroupScope & { filter?: string; expand?: string; top?: number }
  ): Promise<ResourceListResult | undefined> {
    return this.send<ResourceListResult | undefined>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/resources",
      {
        subscriptionId: requireValue("subscriptionId", params.subscriptionId),
        resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
      },
      { $filter: params.filter, $expand: params.expand, $top: params.top }
    );
  }

  /** Moves resources from one resource group to another resource group. */
  async moveResources(
    params: SubscriptionScope & { sourceResourceGroupName: string; body: ResourcesMoveInfo }
  ): Promise<void> {
    await this.send<undefined>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/moveResources",
      {
        subscriptionId: requireValue("subscriptionId", params.subscriptionId),
        sourceResourceGroupName: requireValue("sourceResourceGroupName", params.sourceResourceGroupName),
      },
      {},
      params.body
    );
  }

  /** Validates whether resources can be moved from one resource group to another. */
  async validateMoveResources(
    params: SubscriptionScope & { sourceResourceGroupName: string; body: ResourcesMoveInfo }
  ): Promise<void> {
    await this.send<undefined>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/validateMoveResources",
      {
        subscriptionId: requireValue("subscriptionId", params.subscriptionId),
        sourceResourceGroupName: requireValue("sourceResourceGroupName", params.sourceResourceGroupName),
      },
      {},
      params.body
    );
  }

  /** Gets all the resource groups for a subscription. */
  async listResourceGroups(params: SubscriptionScope & { filter?: string; top?: number }): Promise<ResourceGroupListResult | undefined> {
    return this.send<ResourceGroupListResult | undefined>(
      "GET",
      "/subscriptions/{subscriptionId}/resourcegroups",
      { subscriptionId: requireValue("subscriptionId", params.subscriptionId) },
      { $filter: params.filter, $top: params.top }
    );
  }

  /** Deletes a resource group. */
  async deleteResourceGroup(params: ResourceGroupScope): Promise<void> {
    await this.send<undefined>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}",
      {
        subscriptionId: requireValue("subscriptionId", params.subscriptionId),
        resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
      }
    );
  }

  /** Gets a resource group. */
  async getResourceGroup(params: ResourceGroupScope): Promise<ResourceGroup | undefined> {
    return this.send<ResourceGroup | undefined>(
      "GET",
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}",
      {
        subscriptionId: requireValue("subscriptionId", params.subscriptionId),
        resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
      }
    );
  }

  /** Checks whether a resource group exists. */
  async checkResourceGroupExistence(params: ResourceGroupScope): Promise<boolean> {
    return this.exists("/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", {
      subscriptionId: requireValue("subscriptionId", params.subscriptionId),
      resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
    });
  }

  /** Updates a resource group. */
  async updateResourceGroup(
    params: ResourceGroupScope & { body: ResourceGroupPatchable }
  ): Promise<ResourceGroup | undefined> {
    return this.send<ResourceGroup | undefined>(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}",
      {
        subscriptionId: requireValue("subscriptionId", params.subscriptionId),
        resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
      },
      {},
      params.body
    );
  }

  /** Creates or updates a resource group. */
  async createOrUpdateResourceGroup(params: ResourceGroupScope & { body: ResourceGroup }): Promise<ResourceGroup | undefined> {
    return this.send<ResourceGroup | undefined>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}",
      {
        subscriptionId: requireValue("subscriptionId", params.subscriptionId),
        resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
      },
      {},
      params.body
    );
  }

  /** Gets all deployments operations for a deployment. */
  async listDeploymentOperations(params: DeploymentScope & { top?: number }): Promise<DeploymentOperationsListResult | undefined> {
    return this.send<DeploymentOperationsListResult | undefined>(
      "GET",
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations",
      {
        subscriptionId: requireValue("subscriptionId", params.subscriptionId),
        resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
        deploymentName: requireValue("deploymentName", params.deploymentName),
      },
      { $top: params.top }
    );
  }

  /** Gets a deployments operation. */
  async getDeploymentOperation(params: DeploymentScope & { operationId: string }): Promise<DeploymentOperation | undefined> {
    return this.send<DeploymentOperation | undefined>(
      "GET",
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations/{operationId}",
      {
        subscriptionId: requireValue("subscriptionId", params.subscriptionId),
        resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
        deploymentName: requireValue("deploymentName", params.deploymentName),
        operationId: requireValue("operationId", params.operationId),
      }
    );
  }

  /** Captures the specified resource group as a template. */
  async exportResourceGroupTemplate(
    params: ResourceGroupScope & { body: ExportTemplateRequest }
  ): Promise<ResourceGroupExportResult | undefined> {
    return this.send<ResourceGroupExportResult | undefined>(
      "POST",
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/exportTemplate",
      {
        subscriptionId: requireValue("subscriptionId", params.subscriptionId),
        resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
      },
      {},
      params.body
    );
  }

  /** Get all the deployments for a resource group. */
  async listDeploymentsByResourceGroup(
    params: ResourceGroupScope & { filter?: string; top?: number }
  ): Promise<DeploymentListResult | undefined> {
    return this.send<DeploymentListResult | undefined>(
      "GET",
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/",
      {
        subscriptionId: requireValue("subscriptionId", params.subscriptionId),
        resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
      },
      { $filter: params.filter, $top: params.top }
    );
  }

  /** Deletes a deployment from the deployment history. */
  async deleteDeployment(params: DeploymentScope): Promise<void> {
    await this.send<undefined>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}",
      {
        subscriptionId: requireValue("subscriptionId", params.subscriptionId),
        resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
        deploymentName: requireValue("deploymentName", params.deploymentName),
      }
    );
  }

  /** Gets a deployment. */
  async getDeployment(params: DeploymentScope): Promise<DeploymentExtended | undefined> {
    return this.send<DeploymentExtended | undefined>(
      "GET",
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}",
      {
        subscriptionId: requireValue("subscriptionId", params.subscriptionId),
        resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
        deploymentName: requireValue("deploymentName", params.deploymentName),
      }
    );
  }

  /** Checks whether the deployment exists. */
  async checkDeploymentExistence(params: DeploymentScope): Promise<boolean> {
    return this.exists(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}",
      {
        subscriptionId: requireValue("subscriptionId", params.subscriptionId),
        resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
        deploymentName: requireValue("deploymentName", params.deploymentName),
      }
    );
  }

  /** Deploys resources to a resource group. */
  async createOrUpdateDeployment(params: DeploymentScope & { body: Deployment }): Promise<DeploymentExtended | undefined> {
    return this.send<DeploymentExtended | undefined>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}",
      {
        subscriptionId: requireValue("subscriptionId", params.subscriptionId),
        resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
        deploymentName: requireValue("deploymentName", params.deploymentName),
      },
      {},
      params.body
    );
  }

  /** Cancels a currently running template deployment. */
  async cancelDeployment(params: DeploymentScope): Promise<void> {
    await this.send<undefined>(
      "POST",
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel",
      {
        subscriptionId: requireValue("subscriptionId", params.subscriptionId),
        resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
        deploymentName: requireValue("deploymentName", params.deploymentName),
      }
    );
  }

  /** Exports the template used for specified deployment. */
  async exportDeploymentTemplate(params: DeploymentScope): Promise<DeploymentExportResult | undefined> {
    return this.send<DeploymentExportResult | undefined>(
      "POST",
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate",
      {
        subscriptionId: requireValue("subscriptionId", params.subscriptionId),
        resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
        deploymentName: requireValue("deploymentName", params.deploymentName),
      }
    );
  }

  /** Validates whether the specified template is syntactically correct. */
  async validateDeployment(params: DeploymentScope & { body: Deployment }): Promise<DeploymentValidateResult | undefined> {
    return this.send<DeploymentValidateResult | undefined>(
      "POST",
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/validate",
      {
        subscriptionId: requireValue("subscriptionId", params.subscriptionId),
        resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
        deploymentName: requireValue("deploymentName", params.deploymentName),
      },
      {},
      params.body
    );
  }

  /** Deletes a resource. */
  async deleteResource(params: ResourceScope): Promise<void> {
    await this.send<undefined>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}",
      this.resourcePathParams(params)
    );
  }

  /** Gets a resource. */
  async getResource(params: ResourceScope): Promise<GenericResource | undefined> {
    return this.send<GenericResource | undefined>(
      "GET",
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}",
      this.resourcePathParams(params)
    );
  }

  /** Checks whether a resource exists. */
  async checkResourceExistence(params: ResourceScope): Promise<boolean> {
    return this.exists(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}",
      this.resourcePathParams(params)
    );
  }

  /** Updates a resource. */
  async updateResource(params: ResourceScope & { body: GenericResource }): Promise<GenericResource | undefined> {
    return this.send<GenericResource | undefined>(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}",
      this.resourcePathParams(params),
      {},
      params.body
    );
  }

  /** Creates a resource. */
  async createOrUpdateResource(params: ResourceScope & { body: GenericResource }): Promise<GenericResource | undefined> {
    return this.send<GenericResource | undefined>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}",
      this.resourcePathParams(params),
      {},
      params.body
    );
  }

  private resourcePathParams(params: ResourceScope): Record<string, string> {
    return {
      subscriptionId: requireValue("subscriptionId", params.subscriptionId),
      resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
      resourceProviderNamespace: requireValue("resourceProviderNamespace", params.resourceProviderNamespace),
      parentResourcePath: requireValue("parentResourcePath", params.parentResourcePath),
      resourceType: requireValue("resourceType", params.resourceType),
      resourceName: requireValue("resourceName", params.resourceName),
    };
  }

  /** Get all the resources in a subscription. */
  async listResources(params: SubscriptionScope & { filter?: string; expand?: string; top?: number }): Promise<ResourceListResult | undefined> {
    return this.send<ResourceListResult | undefined>(
      "GET",
      "/subscriptions/{subscriptionId}/resources",
      { subscriptionId: requireValue("subscriptionId", params.subscriptionId) },
      { $filter: params.filter, $expand: params.expand, $top: params.top }
    );
  }

  /** Gets the names and values of all resource tags in a subscription. */
  async listTags(params: SubscriptionScope): Promise<TagsListResult | undefined> {
    return this.send<TagsListResult | undefined>(
      "GET",
      "/subscriptions/{subscriptionId}/tagNames",
      { subscriptionId: requireValue("subscriptionId", params.subscriptionId) }
    );
  }

  /** Deletes a tag from the subscription. */
  async deleteTag(params: TagScope): Promise<void> {
    await this.send<undefined>("DELETE", "/subscriptions/{subscriptionId}/tagNames/{tagName}", {
      subscriptionId: requireValue("subscriptionId", params.subscriptionId),
      tagName: requireValue("tagName", params.tagName),
    });
  }

  /** Creates a tag in the subscription. */
  async createOrUpdateTag(params: TagScope): Promise<TagDetails | undefined> {
    return this.send<TagDetails | undefined>(
      "PUT",
      "/subscriptions/{subscriptionId}/tagNames/{tagName}",
      {
        subscriptionId: requireValue("subscriptionId", params.subscriptionId),
        tagName: requireValue("tagName", params.tagName),
      }
    );
  }

  /** Deletes a tag value. */
  async deleteTagValue(params: TagValueScope): Promise<void> {
    await this.send<undefined>("DELETE", "/subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}", {
      subscriptionId: requireValue("subscriptionId", params.subscriptionId),
      tagName: requireValue("tagName", params.tagName),
      tagValue: requireValue("tagValue", params.tagValue),
    });
  }

  /** Creates a tag value. The name of the tag must already exist. */
  async createOrUpdateTagValue(params: TagValueScope): Promise<TagValue | undefined> {
    return this.send<TagValue | undefined>(
      "PUT",
      "/subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}",
      {
        subscriptionId: requireValue("subscriptionId", params.subscriptionId),
        tagName: requireValue("tagName", params.tagName),
        tagValue: requireValue("tagValue", params.tagValue),
      }
    );
  }

  /** Deletes a resource by ID. */
  async deleteResourceById(params: ResourceIdScope & { apiVersion?: string }): Promise<void> {
    await this.send<undefined>("DELETE", "/{resourceId}", { resourceId: requireValue("resourceId", params.resourceId) });
  }

  /** Gets a resource by ID. */
  async getResourceById(params: ResourceIdScope): Promise<GenericResource | undefined> {
    return this.send<GenericResource | undefined>("GET", "/{resourceId}", {
      resourceId: requireValue("resourceId", params.resourceId),
    });
  }

  /** Checks by ID whether a resource exists. */
  async checkResourceExistenceById(params: ResourceIdScope): Promise<boolean> {
    return this.exists("/{resourceId}", { resourceId: requireValue("resourceId", params.resourceId) });
  }

  /** Updates a resource by ID. */
  async updateResourceById(params: ResourceIdScope & { body: GenericResource }): Promise<GenericResource | undefined> {
    return this.send<GenericResource | undefined>(
      "PATCH",
      "/{resourceId}",
      { resourceId: requireValue("resourceId", params.resourceId) },
      {},
      params.body
    );
  }

  /** Create a resource by ID. */
  async createOrUpdateResourceById(params: ResourceIdScope & { body: GenericResource }): Promise<GenericResource | undefined> {
    return this.send<GenericResource | undefined>(
      "PUT",
      "/{resourceId}",
      { resourceId: requireValue("resourceId", params.resourceId) },
      {},
      params.body
    );
  }
}

export function createClient(options: ClientOptions = {}): ResourceManagementClient {
  return new ResourceManagementClient(options);
}
