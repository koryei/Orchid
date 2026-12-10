/**
 * Zero-dependency TypeScript SDK for the Azure Custom Providers Web API
 * (`apisguru-apis-azure.com-customproviders-2018-09-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const RP_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomProviders/resourceProviders/{resourceProviderName}";
const ASSOCIATIONS_PATH = "/{scope}/providers/Microsoft.CustomProviders/associations";
const ASSOCIATION_PATH = "/{scope}/providers/Microsoft.CustomProviders/associations/{associationName}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/providers/Microsoft.CustomProviders/operations",
    operationId: "Operations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.CustomProviders/resourceProviders",
    operationId: "CustomResourceProvider_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomProviders/resourceProviders",
    operationId: "CustomResourceProvider_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: RP_PATH,
    operationId: "CustomResourceProvider_Delete",
  },
  {
    method: "GET",
    path: RP_PATH,
    operationId: "CustomResourceProvider_Get",
  },
  {
    method: "PATCH",
    path: RP_PATH,
    operationId: "CustomResourceProvider_Update",
  },
  {
    method: "PUT",
    path: RP_PATH,
    operationId: "CustomResourceProvider_CreateOrUpdate",
  },
  {
    method: "GET",
    path: ASSOCIATIONS_PATH,
    operationId: "Associations_ListAll",
  },
  {
    method: "DELETE",
    path: ASSOCIATION_PATH,
    operationId: "Associations_Delete",
  },
  {
    method: "GET",
    path: ASSOCIATION_PATH,
    operationId: "Associations_Get",
  },
  {
    method: "PUT",
    path: ASSOCIATION_PATH,
    operationId: "Associations_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Provisioning state reported by the Custom Providers resource provider. */
export type ProvisioningState = "Accepted" | "Deleting" | "Running" | "Succeeded" | "Failed";

/** The routing types supported for action requests. */
export type ActionRouting = "Proxy";

/** The routing types supported for resource requests. */
export type ResourceTypeRouting = "Proxy" | "Proxy,Cache";

/** The type of validation to run against a matching request. */
export type ValidationType = "Swagger";

/** A route definition that defines an action or resource reachable through the provider. */
export interface CustomRPRouteDefinition {
  readonly endpoint: string;
  readonly name: string;
}

/** The route definition for an action implemented by the custom resource provider. */
export interface CustomRPActionRouteDefinition extends CustomRPRouteDefinition {
  readonly routingType?: ActionRouting;
}

/** The route definition for a resource implemented by the custom resource provider. */
export interface CustomRPResourceTypeRouteDefinition extends CustomRPRouteDefinition {
  readonly routingType?: ResourceTypeRouting;
}

/** A validation to apply on custom resource provider requests. */
export interface CustomRPValidations {
  readonly specification: string;
  readonly validationType?: ValidationType;
}

/** The resource definition. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** A manifest file that defines the custom resource provider resources. */
export interface CustomRPManifest extends Resource {
  readonly properties?: {
    readonly actions?: readonly CustomRPActionRouteDefinition[];
    readonly provisioningState?: ProvisioningState;
    readonly resourceTypes?: readonly CustomRPResourceTypeRouteDefinition[];
    readonly validations?: readonly CustomRPValidations[];
  };
}

/** Custom resource provider update information. */
export interface ResourceProvidersUpdate {
  readonly tags?: Record<string, string>;
}

/** The resource definition of an association. */
export interface Association {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: {
    readonly provisioningState?: ProvisioningState;
    readonly targetResourceId?: string;
  };
  readonly type?: string;
}

/** List of associations. */
export interface AssociationsList {
  readonly nextLink?: string;
  readonly value?: readonly Association[];
}

/** List of custom resource providers. */
export interface ListByCustomRPManifest {
  readonly nextLink?: string;
  readonly value?: readonly CustomRPManifest[];
}

/** Supported operation of this resource provider. */
export interface ResourceProviderOperation {
  readonly display?: {
    readonly description?: string;
    readonly operation?: string;
    readonly provider?: string;
    readonly resource?: string;
  };
  readonly name?: string;
}

/** Results of the request to list operations. */
export interface ResourceProviderOperationList {
  readonly nextLink?: string;
  readonly value?: readonly ResourceProviderOperation[];
}

/** Error definition. */
export interface ErrorDefinition {
  readonly code?: string;
  readonly details?: readonly ErrorDefinition[];
  readonly message?: string;
}

/** Error response. */
export interface ErrorResponse {
  readonly error?: ErrorDefinition;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  readonly apiVersion?: string;
}

/** Parameters identifying one custom resource provider. */
export interface ResourceProviderParams {
  readonly resourceGroupName: string;
  readonly resourceProviderName: string;
}

/** Parameters identifying one association. */
export interface AssociationParams {
  readonly scope: string;
  readonly associationName: string;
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
const DEFAULT_API_VERSION = "2018-09-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Normalises a REST resource scope into a safe URL path.
 *
 * A scope is a full resource id such as
 * `/subscriptions/{subscription-id}/resourceGroups/{resource-group-name}` and is
 * therefore allowed to contain slashes, but never traversal or control characters.
 */
export function sanitizeScope(scope: string): string {
  if (/[\r\n\\]/.test(scope)) {
    throw new Error(`Unsafe scope: ${scope}`);
  }
  const segments = scope.split("/").filter((segment) => segment.length > 0);
  if (segments.length === 0) {
    throw new Error("Missing required path parameter: scope");
  }
  const encoded = segments.map((segment) => {
    if (segment === "." || segment === "..") {
      throw new Error(`Unsafe scope: ${scope}`);
    }
    return encodeURIComponent(segment);
  });
  return `/${encoded.join("/")}`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Custom Providers Web API.
 *
 * @example
 * const client = new OrchidClient({ accessToken, subscriptionId });
 * const providers = await client.listBySubscription();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    let resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      if (key === "scope") {
        return sanitizeScope(String(value)).slice(1);
      }
      return sanitizePathParam(value);
    });
    if (resolved.startsWith("/{")) {
      throw new Error("Unresolved path template");
    }
    resolved = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${resolved}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.CustomProviders/operations` — list provider operations. */
  async listOperations(options: RequestOptions = {}): Promise<ResourceProviderOperationList> {
    return this.request<ResourceProviderOperationList>(
      "GET",
      "/providers/Microsoft.CustomProviders/operations",
      {},
      undefined,
      options
    );
  }

  /** `GET .../resourceProviders` on a subscription — list every custom resource provider. */
  async listBySubscription(options: RequestOptions = {}): Promise<ListByCustomRPManifest> {
    return this.request<ListByCustomRPManifest>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.CustomProviders/resourceProviders",
      {},
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../resourceProviders` — providers in a group. */
  async listByResourceGroup(resourceGroupName: string, options: RequestOptions = {}): Promise<ListByCustomRPManifest> {
    return this.request<ListByCustomRPManifest>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomProviders/resourceProviders",
      { resourceGroupName },
      undefined,
      options
    );
  }

  /** `GET .../resourceProviders/{resourceProviderName}` — get one provider manifest. */
  async get(params: ResourceProviderParams, options: RequestOptions = {}): Promise<CustomRPManifest> {
    return this.request<CustomRPManifest>("GET", RP_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../resourceProviders/{resourceProviderName}` — create or update (long running). */
  async createOrUpdate(
    params: ResourceProviderParams,
    body: CustomRPManifest,
    options: RequestOptions = {}
  ): Promise<CustomRPManifest> {
    return this.request<CustomRPManifest>("PUT", RP_PATH, { ...params }, body, options);
  }

  /** `PATCH .../resourceProviders/{resourceProviderName}` — update tags only. */
  async update(
    params: ResourceProviderParams,
    body: ResourceProvidersUpdate,
    options: RequestOptions = {}
  ): Promise<CustomRPManifest> {
    return this.request<CustomRPManifest>("PATCH", RP_PATH, { ...params }, body, options);
  }

  /** `DELETE .../resourceProviders/{resourceProviderName}` — delete one provider (long running). */
  async deleteResourceProvider(params: ResourceProviderParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", RP_PATH, { ...params }, undefined, options);
  }

  /** `GET /{scope}/.../associations` — list all associations for a scope. */
  async listAssociations(scope: string, options: RequestOptions = {}): Promise<AssociationsList> {
    return this.request<AssociationsList>("GET", ASSOCIATIONS_PATH, { scope }, undefined, options);
  }

  /** `GET /{scope}/.../associations/{associationName}` — get one association. */
  async getAssociation(params: AssociationParams, options: RequestOptions = {}): Promise<Association> {
    return this.request<Association>("GET", ASSOCIATION_PATH, { ...params }, undefined, options);
  }

  /** `PUT /{scope}/.../associations/{associationName}` — create or update (long running). */
  async createOrUpdateAssociation(
    params: AssociationParams,
    body: Association,
    options: RequestOptions = {}
  ): Promise<Association> {
    return this.request<Association>("PUT", ASSOCIATION_PATH, { ...params }, body, options);
  }

  /** `DELETE /{scope}/.../associations/{associationName}` — delete one association (long running). */
  async deleteAssociation(params: AssociationParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", ASSOCIATION_PATH, { ...params }, undefined, options);
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}
