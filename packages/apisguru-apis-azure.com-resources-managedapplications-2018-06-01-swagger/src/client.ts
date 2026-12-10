/**
 * Zero-dependency TypeScript SDK for the Azure Managed Applications API
 * (`apisguru-apis-azure.com-resources-managedapplications-2018-06-01-swagger`).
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
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Solutions/applications",
    operationId: "Applications_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applicationDefinitions",
    operationId: "ApplicationDefinitions_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applicationDefinitions/{applicationDefinitionName}",
    operationId: "ApplicationDefinitions_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applicationDefinitions/{applicationDefinitionName}",
    operationId: "ApplicationDefinitions_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applicationDefinitions/{applicationDefinitionName}",
    operationId: "ApplicationDefinitions_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applications",
    operationId: "Applications_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applications/{applicationName}",
    operationId: "Applications_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applications/{applicationName}",
    operationId: "Applications_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applications/{applicationName}",
    operationId: "Applications_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applications/{applicationName}",
    operationId: "Applications_CreateOrUpdate",
  },
  { method: "DELETE", path: "/{applicationId}", operationId: "Applications_DeleteById" },
  { method: "GET", path: "/{applicationId}", operationId: "Applications_GetById" },
  { method: "PATCH", path: "/{applicationId}", operationId: "Applications_UpdateById" },
  { method: "PUT", path: "/{applicationId}", operationId: "Applications_CreateOrUpdateById" },
  {
    method: "DELETE",
    path: "/{applicationDefinitionId}?disambiguation_dummy",
    operationId: "ApplicationDefinitions_DeleteById",
  },
  {
    method: "GET",
    path: "/{applicationDefinitionId}?disambiguation_dummy",
    operationId: "ApplicationDefinitions_GetById",
  },
  {
    method: "PUT",
    path: "/{applicationDefinitionId}?disambiguation_dummy",
    operationId: "ApplicationDefinitions_CreateOrUpdateById",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The managed application lock level. */
export type ApplicationLockLevel = "CanNotDelete" | "ReadOnly" | "None";

/** Provisioning status of the managed application. */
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

/** The managed application artifact type. */
export type ApplicationArtifactType = "Template" | "Custom";

/** The identity type. */
export type ResourceIdentityType = "SystemAssigned";

/** Resource information. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Identity for the resource. */
export interface Identity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type?: ResourceIdentityType;
}

/** SKU for the resource. */
export interface Sku {
  readonly capacity?: number;
  readonly family?: string;
  readonly model?: string;
  readonly name: string;
  readonly size?: string;
  readonly tier?: string;
}

/** Resource information including identity, managedBy and sku. */
export interface GenericResource extends Resource {
  readonly identity?: Identity;
  readonly managedBy?: string;
  readonly sku?: Sku;
}

/** Plan for the managed application. */
export interface Plan {
  readonly name: string;
  readonly product: string;
  readonly promotionCode?: string;
  readonly publisher: string;
  readonly version: string;
}

/** Patchable plan for the managed application. */
export interface PlanPatchable {
  readonly name?: string;
  readonly product?: string;
  readonly promotionCode?: string;
  readonly publisher?: string;
  readonly version?: string;
}

/** The managed application properties. */
export interface ApplicationProperties {
  readonly applicationDefinitionId?: string;
  readonly managedResourceGroupId: string;
  readonly outputs?: Readonly<Record<string, unknown>>;
  readonly parameters?: Readonly<Record<string, unknown>>;
  readonly provisioningState?: ProvisioningState;
}

/** The patchable managed application properties. */
export interface ApplicationPropertiesPatchable {
  readonly applicationDefinitionId?: string;
  readonly managedResourceGroupId?: string;
  readonly outputs?: Readonly<Record<string, unknown>>;
  readonly parameters?: Readonly<Record<string, unknown>>;
  readonly provisioningState?: ProvisioningState;
}

/** Information about a managed application. */
export interface Application extends GenericResource {
  readonly kind: string;
  readonly plan?: Plan;
  readonly properties: ApplicationProperties;
}

/** Information about a patchable managed application. */
export interface ApplicationPatchable extends GenericResource {
  readonly kind?: string;
  readonly plan?: PlanPatchable;
  readonly properties?: ApplicationPropertiesPatchable;
}

/** Managed application artifact. */
export interface ApplicationArtifact {
  readonly name?: string;
  readonly type?: ApplicationArtifactType;
  readonly uri?: string;
}

/** The managed application provider authorization. */
export interface ApplicationProviderAuthorization {
  readonly principalId: string;
  readonly roleDefinitionId: string;
}

/** The managed application definition properties. */
export interface ApplicationDefinitionProperties {
  readonly artifacts?: readonly ApplicationArtifact[];
  readonly authorizations: readonly ApplicationProviderAuthorization[];
  readonly createUiDefinition?: Readonly<Record<string, unknown>>;
  readonly description?: string;
  readonly displayName?: string;
  readonly isEnabled?: string;
  readonly lockLevel: ApplicationLockLevel;
  readonly mainTemplate?: Readonly<Record<string, unknown>>;
  readonly packageFileUri?: string;
}

/** Information about a managed application definition. */
export interface ApplicationDefinition extends GenericResource {
  readonly properties: ApplicationDefinitionProperties;
}

/** List of managed applications. */
export interface ApplicationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Application[];
}

/** List of managed application definitions. */
export interface ApplicationDefinitionListResult {
  readonly nextLink?: string;
  readonly value?: readonly ApplicationDefinition[];
}

/** Error response returned by the service. */
export interface ErrorResponse {
  readonly errorCode?: string;
  readonly errorMessage?: string;
  readonly httpStatus?: string;
}

/** Constructor options for {@link ManagedApplicationsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-06-01`. */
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
const DEFAULT_API_VERSION = "2018-06-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const PATH_LIKE_PARAMS: ReadonlySet<string> = new Set(["applicationId", "applicationDefinitionId"]);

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

function encodeResourcePath(key: string, value: string): string {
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
    throw new Error(`Missing path parameter: ${key}`);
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
    return PATH_LIKE_PARAMS.has(key) ? encodeResourcePath(key, value) : encodeSegment(key, value);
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
 * Typed client for the Azure Managed Applications management API.
 *
 * @example
 * const client = new ManagedApplicationsClient({ token: process.env.AZURE_TOKEN });
 * const applications = await client.listApplicationsBySubscription("sub-id");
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Solutions/applications`. */
  async listApplicationsBySubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ApplicationListResult> {
    return this.send<ApplicationListResult>(
      "GET",
      fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Solutions/applications", { subscriptionId }),
      { signal: options.signal }
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applicationDefinitions`. */
  async listApplicationDefinitionsByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ApplicationDefinitionListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applicationDefinitions",
      { subscriptionId, resourceGroupName }
    );
    return this.send<ApplicationDefinitionListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../applicationDefinitions/{applicationDefinitionName}`. */
  async deleteApplicationDefinition(
    subscriptionId: string,
    resourceGroupName: string,
    applicationDefinitionName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applicationDefinitions/{applicationDefinitionName}",
      { subscriptionId, resourceGroupName, applicationDefinitionName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../applicationDefinitions/{applicationDefinitionName}`. */
  async getApplicationDefinition(
    subscriptionId: string,
    resourceGroupName: string,
    applicationDefinitionName: string,
    options: RequestOptions = {}
  ): Promise<ApplicationDefinition> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applicationDefinitions/{applicationDefinitionName}",
      { subscriptionId, resourceGroupName, applicationDefinitionName }
    );
    return this.send<ApplicationDefinition>("GET", path, { signal: options.signal });
  }

  /** `PUT .../applicationDefinitions/{applicationDefinitionName}`. */
  async createOrUpdateApplicationDefinition(
    subscriptionId: string,
    resourceGroupName: string,
    applicationDefinitionName: string,
    body: ApplicationDefinition,
    options: RequestOptions = {}
  ): Promise<ApplicationDefinition> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applicationDefinitions/{applicationDefinitionName}",
      { subscriptionId, resourceGroupName, applicationDefinitionName }
    );
    return this.send<ApplicationDefinition>("PUT", path, { body, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applications`. */
  async listApplicationsByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ApplicationListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applications",
      { subscriptionId, resourceGroupName }
    );
    return this.send<ApplicationListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../applications/{applicationName}`. */
  async deleteApplication(
    subscriptionId: string,
    resourceGroupName: string,
    applicationName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applications/{applicationName}",
      { subscriptionId, resourceGroupName, applicationName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../applications/{applicationName}`. */
  async getApplication(
    subscriptionId: string,
    resourceGroupName: string,
    applicationName: string,
    options: RequestOptions = {}
  ): Promise<Application> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applications/{applicationName}",
      { subscriptionId, resourceGroupName, applicationName }
    );
    return this.send<Application>("GET", path, { signal: options.signal });
  }

  /** `PATCH .../applications/{applicationName}`. */
  async updateApplication(
    subscriptionId: string,
    resourceGroupName: string,
    applicationName: string,
    body: ApplicationPatchable,
    options: RequestOptions = {}
  ): Promise<Application> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applications/{applicationName}",
      { subscriptionId, resourceGroupName, applicationName }
    );
    return this.send<Application>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT .../applications/{applicationName}`. */
  async createOrUpdateApplication(
    subscriptionId: string,
    resourceGroupName: string,
    applicationName: string,
    body: Application,
    options: RequestOptions = {}
  ): Promise<Application> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applications/{applicationName}",
      { subscriptionId, resourceGroupName, applicationName }
    );
    return this.send<Application>("PUT", path, { body, signal: options.signal });
  }

  /** `DELETE /{applicationId}`. */
  async deleteApplicationById(applicationId: string, options: RequestOptions = {}): Promise<void> {
    const path = fillPath("/{applicationId}", { applicationId });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /{applicationId}`. */
  async getApplicationById(applicationId: string, options: RequestOptions = {}): Promise<Application> {
    const path = fillPath("/{applicationId}", { applicationId });
    return this.send<Application>("GET", path, { signal: options.signal });
  }

  /** `PATCH /{applicationId}`. */
  async updateApplicationById(
    applicationId: string,
    body: ApplicationPatchable,
    options: RequestOptions = {}
  ): Promise<Application> {
    const path = fillPath("/{applicationId}", { applicationId });
    return this.send<Application>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT /{applicationId}`. */
  async createOrUpdateApplicationById(
    applicationId: string,
    body: Application,
    options: RequestOptions = {}
  ): Promise<Application> {
    const path = fillPath("/{applicationId}", { applicationId });
    return this.send<Application>("PUT", path, { body, signal: options.signal });
  }

  /** `DELETE /{applicationDefinitionId}?disambiguation_dummy`. */
  async deleteApplicationDefinitionById(
    applicationDefinitionId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath("/{applicationDefinitionId}?disambiguation_dummy", { applicationDefinitionId });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /{applicationDefinitionId}?disambiguation_dummy`. */
  async getApplicationDefinitionById(
    applicationDefinitionId: string,
    options: RequestOptions = {}
  ): Promise<ApplicationDefinition> {
    const path = fillPath("/{applicationDefinitionId}?disambiguation_dummy", { applicationDefinitionId });
    return this.send<ApplicationDefinition>("GET", path, { signal: options.signal });
  }

  /** `PUT /{applicationDefinitionId}?disambiguation_dummy`. */
  async createOrUpdateApplicationDefinitionById(
    applicationDefinitionId: string,
    body: ApplicationDefinition,
    options: RequestOptions = {}
  ): Promise<ApplicationDefinition> {
    const path = fillPath("/{applicationDefinitionId}?disambiguation_dummy", { applicationDefinitionId });
    return this.send<ApplicationDefinition>("PUT", path, { body, signal: options.signal });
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
