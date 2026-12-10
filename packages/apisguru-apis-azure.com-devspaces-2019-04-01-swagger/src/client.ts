/**
 * Zero-dependency TypeScript SDK for the Azure Dev Spaces management API
 * (`apisguru-apis-azure.com-devspaces-2019-04-01-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.DevSpaces/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DevSpaces/controllers",
    operationId: "Controllers_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers",
    operationId: "Controllers_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers/{name}",
    operationId: "Controllers_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers/{name}",
    operationId: "Controllers_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers/{name}",
    operationId: "Controllers_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers/{name}",
    operationId: "Controllers_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers/{name}/listConnectionDetails",
    operationId: "Controllers_ListConnectionDetails",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/locations/{location}/checkContainerHostMapping",
    operationId: "ContainerHostMappings_GetContainerHostMapping",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Provisioning state of an Azure Dev Spaces Controller. */
export type ProvisioningState =
  | "Succeeded"
  | "Failed"
  | "Canceled"
  | "Updating"
  | "Creating"
  | "Deleting"
  | "Deleted";

/** The name of the SKU for an Azure Dev Spaces Controller. */
export type SkuName = "S1";

/** The tier of the SKU for an Azure Dev Spaces Controller. */
export type SkuTier = "Standard";

/** Display metadata of a resource provider operation. */
export interface ResourceProviderOperationDisplay {
  readonly provider?: string;
  readonly resource?: string;
  readonly operation?: string;
  readonly description?: string;
}

/** One resource provider operation definition. */
export interface ResourceProviderOperationDefinition {
  readonly name?: string;
  readonly display?: ResourceProviderOperationDisplay;
}

/** Paged list of resource provider operations. */
export interface ResourceProviderOperationList {
  readonly value?: readonly ResourceProviderOperationDefinition[];
  readonly nextLink?: string;
}

/** Fields shared by every ARM resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** An ARM tracked top level resource. */
export interface TrackedResource extends Resource {
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

/** Model representing a SKU for an Azure Dev Spaces Controller. */
export interface Sku {
  readonly name: SkuName;
  readonly tier?: SkuTier;
}

/** Properties of an Azure Dev Spaces Controller. */
export interface ControllerProperties {
  readonly provisioningState?: ProvisioningState;
  readonly hostSuffix?: string;
  readonly dataPlaneFqdn?: string;
  readonly targetContainerHostResourceId: string;
  readonly targetContainerHostCredentialsBase64: string;
}

/** An Azure Dev Spaces Controller resource. */
export interface Controller extends TrackedResource {
  readonly properties: ControllerProperties;
  readonly sku: Sku;
}

/** Paged list of Azure Dev Spaces Controllers. */
export interface ControllerList {
  readonly value?: readonly Controller[];
  readonly nextLink?: string;
}

/** Mutable properties accepted when updating a Controller. */
export interface ControllerUpdateParametersProperties {
  readonly targetContainerHostCredentialsBase64?: string;
}

/** Parameters for updating an Azure Dev Spaces Controller. */
export interface ControllerUpdateParameters {
  readonly tags?: Record<string, string>;
  readonly properties?: ControllerUpdateParametersProperties;
}

/** Connection details specific to the container orchestrator. */
export interface OrchestratorSpecificConnectionDetails {
  readonly instanceType?: string;
}

/** Kubernetes flavoured connection details. */
export interface KubernetesConnectionDetails extends OrchestratorSpecificConnectionDetails {
  readonly kubeConfig?: string;
}

/** Connection details for a single Controller. */
export interface ControllerConnectionDetails {
  readonly orchestratorSpecificConnectionDetails?: OrchestratorSpecificConnectionDetails;
}

/** List of Controller connection details. */
export interface ControllerConnectionDetailsList {
  readonly connectionDetailsList?: readonly ControllerConnectionDetails[];
}

/** Parameters for listing connection details of a Controller. */
export interface ListConnectionDetailsParameters {
  readonly targetContainerHostResourceId: string;
}

/** Container host mapping object. */
export interface ContainerHostMapping {
  readonly containerHostResourceId?: string;
  readonly mappedControllerResourceId?: string;
}

/** Error details returned by the service. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error envelope returned by the service. */
export interface DevSpacesErrorResponse {
  readonly error?: ErrorDetails;
}

/** Shared path parameters identifying a single Controller. */
export interface ControllerRef {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly name: string;
}

/** Shared path parameters identifying a subscription. */
export interface SubscriptionRef {
  readonly subscriptionId: string;
}

/** Shared path parameters identifying a resource group. */
export interface ResourceGroupRef extends SubscriptionRef {
  readonly resourceGroupName: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure API version query value (default `2019-04-01`). */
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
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
const DEFAULT_API_VERSION = "2019-04-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function fillPath(template: string, values: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^{}]+)\}/g, (_match: string, key: string): string => {
    const value = values[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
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

/**
 * Typed client for the Azure Dev Spaces management API.
 *
 * @example
 * const client = new OrchidClient();
 * const controllers = await client.listControllers({ subscriptionId: "0000" });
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
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.DevSpaces/operations` — supported operations. */
  async listOperations(options: RequestOptions = {}): Promise<ResourceProviderOperationList> {
    return this.request<ResourceProviderOperationList>(
      "GET",
      "/providers/Microsoft.DevSpaces/operations",
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.DevSpaces/controllers` — controllers in a subscription. */
  async listControllers(
    params: SubscriptionRef,
    options: RequestOptions = {}
  ): Promise<ControllerList> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.DevSpaces/controllers", {
      subscriptionId: params.subscriptionId,
    });
    return this.request<ControllerList>("GET", path, {}, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers` — controllers in a resource group. */
  async listControllersByResourceGroup(
    params: ResourceGroupRef,
    options: RequestOptions = {}
  ): Promise<ControllerList> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers",
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName }
    );
    return this.request<ControllerList>("GET", path, {}, undefined, options);
  }

  /** `GET .../controllers/{name}` — get one Controller. */
  async getController(params: ControllerRef, options: RequestOptions = {}): Promise<Controller> {
    return this.request<Controller>(
      "GET",
      this.controllerPath(params),
      {},
      undefined,
      options
    );
  }

  /** `PUT .../controllers/{name}` — create or replace a Controller. */
  async createController(
    params: ControllerRef,
    body: Controller,
    options: RequestOptions = {}
  ): Promise<Controller> {
    return this.request<Controller>("PUT", this.controllerPath(params), {}, body, options);
  }

  /** `PATCH .../controllers/{name}` — update a Controller. */
  async updateController(
    params: ControllerRef,
    body: ControllerUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Controller> {
    return this.request<Controller>("PATCH", this.controllerPath(params), {}, body, options);
  }

  /** `DELETE .../controllers/{name}` — delete a Controller. */
  async deleteController(params: ControllerRef, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", this.controllerPath(params), {}, undefined, options);
  }

  /** `POST .../controllers/{name}/listConnectionDetails` — connection details for a Controller. */
  async listConnectionDetails(
    params: ControllerRef,
    body: ListConnectionDetailsParameters,
    options: RequestOptions = {}
  ): Promise<ControllerConnectionDetailsList> {
    return this.request<ControllerConnectionDetailsList>(
      "POST",
      `${this.controllerPath(params)}/listConnectionDetails`,
      {},
      body,
      options
    );
  }

  /** `POST .../locations/{location}/checkContainerHostMapping` — container host mapping lookup. */
  async getContainerHostMapping(
    params: ResourceGroupRef & { location: string },
    body: ContainerHostMapping,
    options: RequestOptions = {}
  ): Promise<ContainerHostMapping | undefined> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/locations/{location}/checkContainerHostMapping",
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        location: params.location,
      }
    );
    return this.request<ContainerHostMapping | undefined>("POST", path, {}, body, options);
  }

  private controllerPath(params: ControllerRef): string {
    return fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers/{name}",
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        name: params.name,
      }
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...query });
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
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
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
