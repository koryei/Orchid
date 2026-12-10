/**
 * Zero-dependency TypeScript SDK for the Azure Managed Applications API
 * (`apisguru-apis-azure.com-resources-managedapplications-2016-09-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Managed Applications OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.Solutions/operations", operationId: "ListOperations" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Solutions/appliances",
    operationId: "Appliances_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applianceDefinitions",
    operationId: "ApplianceDefinitions_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applianceDefinitions/{applianceDefinitionName}",
    operationId: "ApplianceDefinitions_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applianceDefinitions/{applianceDefinitionName}",
    operationId: "ApplianceDefinitions_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applianceDefinitions/{applianceDefinitionName}",
    operationId: "ApplianceDefinitions_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/appliances",
    operationId: "Appliances_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/appliances/{applianceName}",
    operationId: "Appliances_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/appliances/{applianceName}",
    operationId: "Appliances_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/appliances/{applianceName}",
    operationId: "Appliances_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/appliances/{applianceName}",
    operationId: "Appliances_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: "/{applianceDefinitionId}",
    operationId: "ApplianceDefinitions_DeleteById",
  },
  { method: "GET", path: "/{applianceDefinitionId}", operationId: "ApplianceDefinitions_GetById" },
  { method: "PUT", path: "/{applianceDefinitionId}", operationId: "ApplianceDefinitions_CreateOrUpdateById" },
  { method: "DELETE", path: "/{applianceId}", operationId: "Appliances_DeleteById" },
  { method: "GET", path: "/{applianceId}", operationId: "Appliances_GetById" },
  { method: "PATCH", path: "/{applianceId}", operationId: "Appliances_UpdateById" },
  { method: "PUT", path: "/{applianceId}", operationId: "Appliances_CreateOrUpdateById" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Base resource fields shared by every ARM resource. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Identity for a resource. */
export interface Identity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type?: "SystemAssigned";
}

/** SKU for a resource. */
export interface Sku {
  readonly capacity?: number;
  readonly family?: string;
  readonly model?: string;
  readonly name: string;
  readonly size?: string;
  readonly tier?: string;
}

/** Resource information with identity and SKU. */
export interface GenericResource extends Resource {
  readonly identity?: Identity;
  readonly managedBy?: string;
  readonly sku?: Sku;
}

/** Plan for an appliance. */
export interface Plan {
  readonly name: string;
  readonly product: string;
  readonly promotionCode?: string;
  readonly publisher: string;
  readonly version: string;
}

/** Plan accepted by a PATCH request. */
export interface PlanPatchable {
  readonly name?: string;
  readonly product?: string;
  readonly promotionCode?: string;
  readonly publisher?: string;
  readonly version?: string;
}

/** Provisioning status of an appliance. */
export type ProvisioningState =
  | "Accepted"
  | "Running"
  | "Ready"
  | "Creating"
  | "Created"
  | "Deleting"
  | "Deleted"
  | "Canceled"
  | "Failed"
  | "Succeeded"
  | "Updating";

/** The appliance lock level. */
export type ApplianceLockLevel = "CanNotDelete" | "ReadOnly" | "None";

/** The appliance artifact type. */
export type ApplianceArtifactType = "Template" | "Custom";

/** Appliance artifact. */
export interface ApplianceArtifact {
  readonly name?: string;
  readonly type?: ApplianceArtifactType;
  readonly uri?: string;
}

/** The appliance provider authorization. */
export interface ApplianceProviderAuthorization {
  readonly principalId: string;
  readonly roleDefinitionId: string;
}

/** The appliance properties. */
export interface ApplianceProperties {
  readonly applianceDefinitionId?: string;
  readonly managedResourceGroupId: string;
  readonly outputs?: Record<string, unknown>;
  readonly parameters?: Record<string, unknown>;
  readonly provisioningState?: ProvisioningState;
  readonly uiDefinitionUri?: string;
}

/** The patchable appliance properties. */
export interface AppliancePropertiesPatchable {
  readonly applianceDefinitionId?: string;
  readonly managedResourceGroupId?: string;
  readonly outputs?: Record<string, unknown>;
  readonly parameters?: Record<string, unknown>;
  readonly provisioningState?: ProvisioningState;
  readonly uiDefinitionUri?: string;
}

/** Information about an appliance. */
export interface Appliance extends GenericResource {
  readonly kind?: string;
  readonly plan?: Plan;
  readonly properties?: ApplianceProperties;
}

/** Information about an appliance accepted by PATCH. */
export interface AppliancePatchable extends GenericResource {
  readonly kind?: string;
  readonly plan?: PlanPatchable;
  readonly properties?: AppliancePropertiesPatchable;
}

/** The appliance definition properties. */
export interface ApplianceDefinitionProperties {
  readonly artifacts?: readonly ApplianceArtifact[];
  readonly authorizations: readonly ApplianceProviderAuthorization[];
  readonly description?: string;
  readonly displayName?: string;
  readonly lockLevel: ApplianceLockLevel;
  readonly packageFileUri: string;
}

/** Information about an appliance definition. */
export interface ApplianceDefinition extends GenericResource {
  readonly properties: ApplianceDefinitionProperties;
}

/** List of appliances. */
export interface ApplianceListResult {
  readonly nextLink?: string;
  readonly value?: readonly Appliance[];
}

/** List of appliance definitions. */
export interface ApplianceDefinitionListResult {
  readonly nextLink?: string;
  readonly value?: readonly ApplianceDefinition[];
}

/** Microsoft.Solutions operation display information. */
export interface OperationDisplay {
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Microsoft.Solutions operation. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
}

/** Result of the request to list Microsoft.Solutions operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** Error response returned by the ARM appliance service. */
export interface ErrorResponse {
  readonly errorCode?: string;
  readonly errorMessage?: string;
  readonly httpStatus?: string;
}

/** Constructor options for {@link ManagedApplicationsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2016-09-01-preview`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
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
  readonly signal?: AbortSignal;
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
const DEFAULT_API_VERSION = "2016-09-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const PATH_LIKE_PARAMS: ReadonlySet<string> = new Set(["applianceId", "applianceDefinitionId"]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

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

function encodeResourcePath(value: string): string {
  const segments: string[] = [];
  for (const part of value.split("/")) {
    if (part.length === 0) {
      continue;
    }
    if (part === "." || part === "..") {
      throw new Error("Path traversal segment rejected");
    }
    segments.push(encodeURIComponent(part));
  }
  if (segments.length === 0) {
    throw new Error("Missing path parameter");
  }
  return `/${segments.join("/")}`;
}

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return PATH_LIKE_PARAMS.has(key) ? encodeResourcePath(value) : encodeSegment(key, value);
  });
  return filled.replace(/\/{2,}/g, "/");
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

/**
 * Typed client for the Azure Managed Applications (appliances) management API.
 *
 * @example
 * const client = new ManagedApplicationsClient({ token: process.env.AZURE_TOKEN });
 * const operations = await client.listOperations();
 */
export class ManagedApplicationsClient {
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

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.Solutions/operations` - list every Microsoft.Solutions operation. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.send<OperationListResult>("GET", "/providers/Microsoft.Solutions/operations", {
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Solutions/appliances`. */
  async listAppliancesBySubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ApplianceListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Solutions/appliances", {
      subscriptionId,
    });
    return this.send<ApplianceListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applianceDefinitions`. */
  async listApplianceDefinitions(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ApplianceDefinitionListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applianceDefinitions",
      { subscriptionId, resourceGroupName }
    );
    return this.send<ApplianceDefinitionListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applianceDefinitions/{applianceDefinitionName}`. */
  async deleteApplianceDefinition(
    subscriptionId: string,
    resourceGroupName: string,
    applianceDefinitionName: string,
    options: RequestOptions = {}
  ): Promise<number> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applianceDefinitions/{applianceDefinitionName}",
      { subscriptionId, resourceGroupName, applianceDefinitionName }
    );
    const result = await this.sendRaw("DELETE", path, { signal: options.signal });
    return result.status;
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applianceDefinitions/{applianceDefinitionName}`. */
  async getApplianceDefinition(
    subscriptionId: string,
    resourceGroupName: string,
    applianceDefinitionName: string,
    options: RequestOptions = {}
  ): Promise<ApplianceDefinition> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applianceDefinitions/{applianceDefinitionName}",
      { subscriptionId, resourceGroupName, applianceDefinitionName }
    );
    return this.send<ApplianceDefinition>("GET", path, { signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applianceDefinitions/{applianceDefinitionName}`. */
  async createOrUpdateApplianceDefinition(
    subscriptionId: string,
    resourceGroupName: string,
    applianceDefinitionName: string,
    body: ApplianceDefinition,
    options: RequestOptions = {}
  ): Promise<ApplianceDefinition> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applianceDefinitions/{applianceDefinitionName}",
      { subscriptionId, resourceGroupName, applianceDefinitionName }
    );
    return this.send<ApplianceDefinition>("PUT", path, { body, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/appliances`. */
  async listAppliancesByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ApplianceListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/appliances",
      { subscriptionId, resourceGroupName }
    );
    return this.send<ApplianceListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/appliances/{applianceName}`. */
  async deleteAppliance(
    subscriptionId: string,
    resourceGroupName: string,
    applianceName: string,
    options: RequestOptions = {}
  ): Promise<number> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/appliances/{applianceName}",
      { subscriptionId, resourceGroupName, applianceName }
    );
    const result = await this.sendRaw("DELETE", path, { signal: options.signal });
    return result.status;
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/appliances/{applianceName}`. */
  async getAppliance(
    subscriptionId: string,
    resourceGroupName: string,
    applianceName: string,
    options: RequestOptions = {}
  ): Promise<Appliance> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/appliances/{applianceName}",
      { subscriptionId, resourceGroupName, applianceName }
    );
    return this.send<Appliance>("GET", path, { signal: options.signal });
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/appliances/{applianceName}`. */
  async updateAppliance(
    subscriptionId: string,
    resourceGroupName: string,
    applianceName: string,
    body: AppliancePatchable,
    options: RequestOptions = {}
  ): Promise<Appliance> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/appliances/{applianceName}",
      { subscriptionId, resourceGroupName, applianceName }
    );
    return this.send<Appliance>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/appliances/{applianceName}`. */
  async createOrUpdateAppliance(
    subscriptionId: string,
    resourceGroupName: string,
    applianceName: string,
    body: Appliance,
    options: RequestOptions = {}
  ): Promise<Appliance> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/appliances/{applianceName}",
      { subscriptionId, resourceGroupName, applianceName }
    );
    return this.send<Appliance>("PUT", path, { body, signal: options.signal });
  }

  /** `DELETE /{applianceDefinitionId}` - delete an appliance definition by its fully qualified ID. */
  async deleteApplianceDefinitionById(
    applianceDefinitionId: string,
    options: RequestOptions = {}
  ): Promise<number> {
    const path = fillPath("/{applianceDefinitionId}", { applianceDefinitionId });
    const result = await this.sendRaw("DELETE", path, { signal: options.signal });
    return result.status;
  }

  /** `GET /{applianceDefinitionId}` - get an appliance definition by its fully qualified ID. */
  async getApplianceDefinitionById(
    applianceDefinitionId: string,
    options: RequestOptions = {}
  ): Promise<ApplianceDefinition> {
    const path = fillPath("/{applianceDefinitionId}", { applianceDefinitionId });
    return this.send<ApplianceDefinition>("GET", path, { signal: options.signal });
  }

  /** `PUT /{applianceDefinitionId}` - create or update an appliance definition by its fully qualified ID. */
  async createOrUpdateApplianceDefinitionById(
    applianceDefinitionId: string,
    body: ApplianceDefinition,
    options: RequestOptions = {}
  ): Promise<ApplianceDefinition> {
    const path = fillPath("/{applianceDefinitionId}", { applianceDefinitionId });
    return this.send<ApplianceDefinition>("PUT", path, { body, signal: options.signal });
  }

  /** `DELETE /{applianceId}` - delete an appliance by its fully qualified ID. */
  async deleteApplianceById(applianceId: string, options: RequestOptions = {}): Promise<number> {
    const path = fillPath("/{applianceId}", { applianceId });
    const result = await this.sendRaw("DELETE", path, { signal: options.signal });
    return result.status;
  }

  /** `GET /{applianceId}` - get an appliance by its fully qualified ID. */
  async getApplianceById(applianceId: string, options: RequestOptions = {}): Promise<Appliance> {
    const path = fillPath("/{applianceId}", { applianceId });
    return this.send<Appliance>("GET", path, { signal: options.signal });
  }

  /** `PATCH /{applianceId}` - update the tags of an appliance by its fully qualified ID. */
  async updateApplianceById(
    applianceId: string,
    body: AppliancePatchable,
    options: RequestOptions = {}
  ): Promise<Appliance> {
    const path = fillPath("/{applianceId}", { applianceId });
    return this.send<Appliance>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT /{applianceId}` - create or update an appliance by its fully qualified ID. */
  async createOrUpdateApplianceById(
    applianceId: string,
    body: Appliance,
    options: RequestOptions = {}
  ): Promise<Appliance> {
    const path = fillPath("/{applianceId}", { applianceId });
    return this.send<Appliance>("PUT", path, { body, signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new ManagedApplicationsClient(options)`. */
export function createClient(options: ClientOptions = {}): ManagedApplicationsClient {
  return new ManagedApplicationsClient(options);
}
