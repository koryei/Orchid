/**
 * Zero-dependency TypeScript SDK for the Azure Dev Spaces Controller
 * management API (`apisguru-apis-azure.com-devspaces-2019-01-01-preview-swagger`).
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

/** The name of the SKU for Azure Dev Spaces Controller. */
export type SkuName = "S1";

/** The tier of the SKU for Azure Dev Spaces Controller. */
export type SkuTier = "Standard";

/** Model representing SKU for Azure Dev Spaces Controller. */
export interface Sku {
  readonly name: SkuName;
  readonly tier?: SkuTier;
}

/** Base shape shared by every Azure resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** An ARM tracked top level resource. */
export interface TrackedResource extends Resource {
  readonly location: string;
  readonly tags?: Record<string, string>;
}

/** Properties of an Azure Dev Spaces Controller. */
export interface ControllerProperties {
  readonly dataPlaneFqdn?: string;
  readonly hostSuffix?: string;
  readonly provisioningState?: ProvisioningState;
  readonly targetContainerHostCredentialsBase64?: string;
  readonly targetContainerHostResourceId?: string;
}

/** An Azure Dev Spaces Controller resource. */
export interface Controller extends TrackedResource {
  readonly properties: ControllerProperties;
  readonly sku: Sku;
}

/** Parameters for updating an Azure Dev Spaces Controller. */
export interface ControllerUpdateParameters {
  readonly tags?: Record<string, string>;
}

/** List of Azure Dev Spaces Controllers. */
export interface ControllerList {
  readonly nextLink?: string;
  readonly value?: readonly Controller[];
}

/** Base class for types supplying container orchestrator connection details. */
export interface OrchestratorSpecificConnectionDetails {
  readonly instanceType?: string;
}

/** Contains information used to connect to a Kubernetes cluster. */
export interface KubernetesConnectionDetails extends OrchestratorSpecificConnectionDetails {
  readonly instanceType?: "Kubernetes";
  readonly kubeConfig?: string;
}

/** Connection details of one controller component. */
export interface ControllerConnectionDetails {
  readonly authKey?: string;
  readonly orchestratorSpecificConnectionDetails?: KubernetesConnectionDetails;
}

/** List of controller connection details. */
export interface ControllerConnectionDetailsList {
  readonly connectionDetailsList?: readonly ControllerConnectionDetails[];
}

/** Container host mapping object. */
export interface ContainerHostMapping {
  readonly containerHostResourceId?: string;
  readonly mappedControllerResourceId?: string;
}

/** Display metadata of one Dev Spaces RP operation. */
export interface ResourceProviderOperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** One operation supported by the Dev Spaces resource provider. */
export interface ResourceProviderOperationDefinition {
  readonly display?: ResourceProviderOperationDisplay;
  readonly name?: string;
}

/** List of supported operations. */
export interface ResourceProviderOperationList {
  readonly nextLink?: string;
  readonly value?: readonly ResourceProviderOperationDefinition[];
}

/** Details of an error returned by the service. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error response returned when the service cannot process a request. */
export interface ErrorResponse {
  readonly error?: ErrorDetails;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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

/** Options accepted by `Operations_List`. */
export interface OperationsListParams {
  apiVersion?: string;
}

/** Options accepted by subscription scoped list operations. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by resource-group scoped list operations. */
export interface ResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by per-controller operations. */
export interface ControllerParams {
  subscriptionId: string;
  resourceGroupName: string;
  name: string;
  apiVersion?: string;
}

/** Options accepted by `Controllers_Update`. */
export interface ControllerUpdateParams extends ControllerParams {
  body: ControllerUpdateParameters;
}

/** Options accepted by `Controllers_Create`. */
export interface ControllerCreateParams extends ControllerParams {
  body: Controller;
}

/** Options accepted by `ContainerHostMappings_GetContainerHostMapping`. */
export interface ContainerHostMappingParams {
  subscriptionId: string;
  resourceGroupName: string;
  location: string;
  body: ContainerHostMapping;
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2019-01-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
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
 * Typed client for the Azure Dev Spaces Controller management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const controllers = await client.controllersList({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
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

  /** `GET /providers/Microsoft.DevSpaces/operations` — list Dev Spaces RP operations. */
  async operationsList(params: OperationsListParams = {}, options: RequestOptions = {}): Promise<ResourceProviderOperationList> {
    return this.request<ResourceProviderOperationList>(
      "GET",
      "/providers/Microsoft.DevSpaces/operations",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.DevSpaces/controllers`. */
  async controllersList(params: SubscriptionParams, options: RequestOptions = {}): Promise<ControllerList> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.DevSpaces/controllers`;
    return this.request<ControllerList>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers`. */
  async controllersListByResourceGroup(params: ResourceGroupParams, options: RequestOptions = {}): Promise<ControllerList> {
    return this.request<ControllerList>(
      "GET",
      this.collectionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../controllers/{name}` — delete an Azure Dev Spaces Controller. */
  async controllersDelete(params: ControllerParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.itemPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../controllers/{name}` — get an Azure Dev Spaces Controller. */
  async controllersGet(params: ControllerParams, options: RequestOptions = {}): Promise<Controller> {
    return this.request<Controller>(
      "GET",
      this.itemPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../controllers/{name}` — update an Azure Dev Spaces Controller. */
  async controllersUpdate(params: ControllerUpdateParams, options: RequestOptions = {}): Promise<Controller> {
    return this.request<Controller>(
      "PATCH",
      this.itemPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PUT .../controllers/{name}` — create an Azure Dev Spaces Controller. */
  async controllersCreate(params: ControllerCreateParams, options: RequestOptions = {}): Promise<Controller> {
    return this.request<Controller>(
      "PUT",
      this.itemPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST .../controllers/{name}/listConnectionDetails`. */
  async controllersListConnectionDetails(
    params: ControllerParams,
    options: RequestOptions = {}
  ): Promise<ControllerConnectionDetailsList> {
    const path = `${this.itemPath(params)}/listConnectionDetails`;
    return this.request<ControllerConnectionDetailsList>(
      "POST",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../locations/{location}/checkContainerHostMapping`. */
  async containerHostMappingsGetContainerHostMapping(
    params: ContainerHostMappingParams,
    options: RequestOptions = {}
  ): Promise<ContainerHostMapping> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/Microsoft.DevSpaces/locations/${encodeSegment(params.location, "location")}` +
      "/checkContainerHostMapping";
    return this.request<ContainerHostMapping>(
      "POST",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  private collectionPath(params: ResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.DevSpaces/controllers"
    );
  }

  private itemPath(params: ControllerParams): string {
    return `${this.collectionPath(params)}/${encodeSegment(params.name, "name")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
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
