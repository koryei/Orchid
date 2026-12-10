/**
 * Zero-dependency TypeScript SDK for the Azure API Management AI Gateway
 * resource provider (api-version 2026-09-01-preview).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface TrackedResource {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
}

export type SkuTier = "Free" | "Basic" | "Standard" | "Premium";

export interface Sku {
  name?: string;
  tier?: SkuTier;
  size?: string;
  family?: string;
  capacity?: number;
}

export type ManagedServiceIdentityType =
  | "None"
  | "SystemAssigned"
  | "UserAssigned"
  | "SystemAssigned, UserAssigned";

export interface UserAssignedIdentity {
  principalId?: string;
  clientId?: string;
}

export interface ManagedServiceIdentity {
  type?: ManagedServiceIdentityType;
  principalId?: string;
  tenantId?: string;
  userAssignedIdentities?: Record<string, UserAssignedIdentity>;
}

export type AiGatewayProvisioningState = "Succeeded" | "Failed" | "Canceled";

export interface AiGatewaySubnet {
  id: string;
}

export interface AiGatewayBackend {
  subnet?: AiGatewaySubnet;
}

export interface AiGatewayFrontend {
  defaultHostname?: string;
}

export interface AiGatewayProperties {
  provisioningState?: AiGatewayProvisioningState;
  frontend?: AiGatewayFrontend;
  backend?: AiGatewayBackend;
}

export interface AiGatewayResource extends TrackedResource {
  properties: AiGatewayProperties;
  identity?: ManagedServiceIdentity;
  sku?: Sku;
  eTag?: string;
}

export interface AiGatewayResourceListResult {
  value: AiGatewayResource[];
  nextLink?: string;
}

export interface AiGatewaySkuUpdate {
  name?: string;
  tier?: SkuTier;
  size?: string;
  family?: string;
  capacity?: number;
}

export interface AiGatewayUpdateParameters {
  tags?: Record<string, string>;
  identity?: ManagedServiceIdentity;
  sku?: AiGatewaySkuUpdate;
}

export interface OperationDisplay {
  provider?: string;
  resource?: string;
  operation?: string;
  description?: string;
}

export interface Operation {
  name?: string;
  display?: OperationDisplay;
  origin?: string;
}

export interface OperationListResult {
  value?: Operation[];
  nextLink?: string;
}

export interface RequestOptions {
  signal?: AbortSignal;
}

export interface ClientOptions {
  baseUrl?: string;
  apiVersion?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  token?: string;
  getToken?: () => Promise<string> | string;
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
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

const OPERATIONS_PATH = "/providers/Microsoft.ApiManagement/operations";
const AIGATEWAYS_BY_SUBSCRIPTION = "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/aigateways";
const AIGATEWAYS_BY_RESOURCE_GROUP =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/aigateways";
const AIGATEWAY_PATH = `${AIGATEWAYS_BY_RESOURCE_GROUP}/{aiGatewayName}`;

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: OPERATIONS_PATH, operationId: "Operations_List" },
  { method: "GET", path: AIGATEWAYS_BY_SUBSCRIPTION, operationId: "AiGatewayResources_ListBySubscription" },
  { method: "GET", path: AIGATEWAYS_BY_RESOURCE_GROUP, operationId: "AiGatewayResources_ListByResourceGroup" },
  { method: "GET", path: AIGATEWAY_PATH, operationId: "AiGatewayResources_Get" },
  { method: "PUT", path: AIGATEWAY_PATH, operationId: "AiGatewayResources_CreateOrUpdate" },
  { method: "PATCH", path: AIGATEWAY_PATH, operationId: "AiGatewayResources_Update" },
  { method: "DELETE", path: AIGATEWAY_PATH, operationId: "AiGatewayResources_Delete" },
];

export const DEFAULT_API_VERSION = "2026-09-01-preview";

const DEFAULT_BASE_URL = "https://management.azure.com";
const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const MAX_RETRY_AFTER_MS = 5_000;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function sanitizeHeaderValue(name: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in header "${name}"`);
  }
  return value;
}

function assertSegment(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${name}`);
  }
  if (value === "." || value === ".." || /[/\\]/.test(value)) {
    throw new Error(`Invalid path parameter "${name}": ${value}`);
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawName: string) => {
    const value = params[rawName];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${rawName}`);
    }
    return assertSegment(rawName, value);
  });
}

function parseRetryAfter(header: string | null): number | undefined {
  if (!header) return undefined;
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000;
  const date = Date.parse(header);
  if (!Number.isNaN(date)) return Math.max(0, date - Date.now());
  return undefined;
}

export class AiGatewayClient {
  private readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string> | string;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.token = options.token;
    this.getToken = options.getToken;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  private buildUrl(path: string, query: Record<string, string | undefined>): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const prefix = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${prefix}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== "") {
        url.searchParams.set(key, value);
      }
    }
    return url.toString();
  }

  private async resolveToken(): Promise<string | undefined> {
    if (this.getToken) return await this.getToken();
    return this.token;
  }

  private async request(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    body?: unknown,
    extraHeaders: Record<string, string | undefined> = {},
    options: RequestOptions = {},
  ): Promise<unknown> {
    const url = this.buildUrl(fillPath(pathTemplate, pathParams), {});
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const signal = options.signal;

    for (let attempt = 0; ; attempt++) {
      const headers = new Headers();
      headers.set("Accept", "application/json");
      for (const [name, value] of Object.entries(this.headers)) {
        headers.set(name, sanitizeHeaderValue(name, value));
      }
      const token = await this.resolveToken();
      if (token) {
        headers.set("Authorization", sanitizeHeaderValue("Authorization", `Bearer ${token}`));
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      for (const [name, value] of Object.entries(extraHeaders)) {
        if (value !== undefined && value !== "") {
          headers.set(name, sanitizeHeaderValue(name, value));
        }
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      signal?.addEventListener("abort", onAbort);

      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) init.body = payload;
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            parsed = text;
          }
        }
        if (response.ok) {
          if (text.length > 0 && typeof parsed === "string") {
            throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
          }
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
          await delay(
            retryAfter !== undefined ? Math.min(retryAfter, MAX_RETRY_AFTER_MS) : this.baseDelayMs * 2 ** attempt,
          );
          continue;
        }
        throw new ApiError(`HTTP ${response.status} ${response.statusText}`.trim(), response.status, parsed);
      } catch (error) {
        const aborted = signal?.aborted === true;
        const retryable = !(error instanceof ApiError) || RETRYABLE_STATUS.has(error.status);
        if (aborted || !retryable || attempt >= this.maxRetries) throw error;
        await delay(this.baseDelayMs * 2 ** attempt);
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", onAbort);
      }
    }
  }

  /** Lists all Microsoft.ApiManagement provider operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return (await this.request("GET", OPERATIONS_PATH, {}, undefined, {}, options)) as OperationListResult;
  }

  /** Lists AI Gateway resources in a subscription. */
  async listBySubscription(subscriptionId: string, options: RequestOptions = {}): Promise<AiGatewayResourceListResult> {
    return (await this.request(
      "GET",
      AIGATEWAYS_BY_SUBSCRIPTION,
      { subscriptionId },
      undefined,
      {},
      options,
    )) as AiGatewayResourceListResult;
  }

  /** Lists AI Gateway resources in a resource group. */
  async listByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {},
  ): Promise<AiGatewayResourceListResult> {
    return (await this.request(
      "GET",
      AIGATEWAYS_BY_RESOURCE_GROUP,
      { subscriptionId, resourceGroupName },
      undefined,
      {},
      options,
    )) as AiGatewayResourceListResult;
  }

  /** Gets a single AI Gateway resource. */
  async get(
    subscriptionId: string,
    resourceGroupName: string,
    aiGatewayName: string,
    options: RequestOptions = {},
  ): Promise<AiGatewayResource> {
    return (await this.request(
      "GET",
      AIGATEWAY_PATH,
      { subscriptionId, resourceGroupName, aiGatewayName },
      undefined,
      {},
      options,
    )) as AiGatewayResource;
  }

  /** Creates or replaces an AI Gateway resource. */
  async createOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    aiGatewayName: string,
    body: AiGatewayResource,
    options: RequestOptions = {},
  ): Promise<AiGatewayResource> {
    return (await this.request(
      "PUT",
      AIGATEWAY_PATH,
      { subscriptionId, resourceGroupName, aiGatewayName },
      body,
      {},
      options,
    )) as AiGatewayResource;
  }

  /** Updates an AI Gateway resource, optionally guarded by If-Match. */
  async update(
    subscriptionId: string,
    resourceGroupName: string,
    aiGatewayName: string,
    body: AiGatewayUpdateParameters,
    ifMatch?: string,
    options: RequestOptions = {},
  ): Promise<AiGatewayResource> {
    return (await this.request(
      "PATCH",
      AIGATEWAY_PATH,
      { subscriptionId, resourceGroupName, aiGatewayName },
      body,
      { "If-Match": ifMatch },
      options,
    )) as AiGatewayResource;
  }

  /** Deletes an AI Gateway resource, optionally guarded by If-Match. */
  async remove(
    subscriptionId: string,
    resourceGroupName: string,
    aiGatewayName: string,
    ifMatch?: string,
    options: RequestOptions = {},
  ): Promise<void> {
    await this.request(
      "DELETE",
      AIGATEWAY_PATH,
      { subscriptionId, resourceGroupName, aiGatewayName },
      undefined,
      { "If-Match": ifMatch },
      options,
    );
  }
}

export function createClient(options: ClientOptions = {}): AiGatewayClient {
  return new AiGatewayClient(options);
}
