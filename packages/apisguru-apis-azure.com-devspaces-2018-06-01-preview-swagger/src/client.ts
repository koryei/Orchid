/**
 * Zero-dependency TypeScript SDK for the Azure Dev Spaces Management API
 * (`apisguru-apis-azure.com-devspaces-2018-06-01-preview-swagger`).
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
  {
    method: "POST",
    path: "/providers/Microsoft.DevSpaces/locations/{location}/checkContainerHostMapping",
    operationId: "ContainerHostMappings_GetContainerHostMapping",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.DevSpaces/operations",
    operationId: "Operations_List",
  },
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

/** Model representing SKU for Azure Dev Spaces Controller. */
export interface Sku {
  readonly name?: SkuName;
  readonly tier?: SkuTier;
}

/** Container host mapping object specifying the container host and mapped controller. */
export interface ContainerHostMapping {
  readonly containerHostResourceId?: string;
  readonly mappedControllerResourceId?: string;
}

/** Properties of an Azure Dev Spaces Controller. */
export interface ControllerProperties {
  readonly dataPlaneFqdn?: string;
  readonly hostSuffix?: string;
  readonly provisioningState?: ProvisioningState;
  readonly targetContainerHostCredentialsBase64?: string;
  readonly targetContainerHostResourceId?: string;
}

/** An Azure resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** The resource model definition for an ARM tracked top level resource. */
export interface TrackedResource extends Resource {
  readonly location?: string;
  readonly tags?: Readonly<Record<string, string>>;
}

/** The Azure Dev Spaces Controller resource. */
export interface Controller extends TrackedResource {
  readonly properties?: ControllerProperties;
  readonly sku?: Sku;
}

/** Parameters for updating an Azure Dev Spaces Controller. */
export interface ControllerUpdateParameters {
  readonly tags?: Readonly<Record<string, string>>;
}

/** List of Azure Dev Spaces Controllers. */
export interface ControllerList {
  readonly nextLink?: string;
  readonly value?: readonly Controller[];
}

/** Base class for types that supply values used to connect to container orchestrators. */
export interface OrchestratorSpecificConnectionDetails {
  readonly instanceType?: string;
}

/** Contains information used to connect to a Kubernetes cluster. */
export interface KubernetesConnectionDetails extends OrchestratorSpecificConnectionDetails {
  readonly kubeConfig?: string;
}

/** Connection details for one Azure Dev Spaces Controller. */
export interface ControllerConnectionDetails {
  readonly authKey?: string;
  readonly orchestratorSpecificConnectionDetails?: OrchestratorSpecificConnectionDetails;
  readonly workspaceStorageAccountName?: string;
  readonly workspaceStorageSasToken?: string;
}

/** List of Azure Dev Spaces Controller connection details. */
export interface ControllerConnectionDetailsList {
  readonly connectionDetailsList?: readonly ControllerConnectionDetails[];
}

/** Display information of a resource provider operation. */
export interface ResourceProviderOperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Definition of one resource provider operation. */
export interface ResourceProviderOperationDefinition {
  readonly display?: ResourceProviderOperationDisplay;
  readonly name?: string;
}

/** Resource provider operations list. */
export interface ResourceProviderOperationList {
  readonly nextLink?: string;
  readonly value?: readonly ResourceProviderOperationDefinition[];
}

/** Error message describing an operation failure in detail. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error response indicating that the service could not process the request. */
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

/** Options accepted by `ContainerHostMappings_GetContainerHostMapping`. */
export interface ContainerHostMappingParams {
  location: string;
  body: ContainerHostMapping;
  apiVersion?: string;
}

/** Options accepted by `Controllers_List`. */
export interface ControllersListParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by `Controllers_ListByResourceGroup`. */
export interface ControllersListByResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by the single-controller operations. */
export interface ControllerParams {
  subscriptionId: string;
  resourceGroupName: string;
  name: string;
  apiVersion?: string;
}

/** Options accepted by `Controllers_Create`. */
export interface ControllerCreateParams extends ControllerParams {
  body: Controller;
}

/** Options accepted by `Controllers_Update`. */
export interface ControllerUpdateParams extends ControllerParams {
  body: ControllerUpdateParameters;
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
const DEFAULT_API_VERSION = "2018-06-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const CONTROLLERS_ROOT = "/providers/Microsoft.DevSpaces/controllers";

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

function parseBody(text: string, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (status >= 200 && status < 300) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Dev Spaces Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const controllers = await client.controllersList({ subscriptionId });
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

  /**
   * `POST /providers/Microsoft.DevSpaces/locations/{location}/checkContainerHostMapping`
   * — returns the container host mapping object for a container host resource ID.
   */
  async containerHostMappingsGetContainerHostMapping(
    params: ContainerHostMappingParams,
    options: RequestOptions = {}
  ): Promise<ContainerHostMapping> {
    const path = `/providers/Microsoft.DevSpaces/locations/${encodeSegment(params.location, "location")}/checkContainerHostMapping`;
    return this.request<ContainerHostMapping>(
      "POST",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET /providers/Microsoft.DevSpaces/operations` — lists supported operations. */
  async operationsList(
    params: OperationsListParams = {},
    options: RequestOptions = {}
  ): Promise<ResourceProviderOperationList> {
    return this.request<ResourceProviderOperationList>(
      "GET",
      "/providers/Microsoft.DevSpaces/operations",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.DevSpaces/controllers` — lists controllers. */
  async controllersList(
    params: ControllersListParams,
    options: RequestOptions = {}
  ): Promise<ControllerList> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}${CONTROLLERS_ROOT}`;
    return this.request<ControllerList>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers` — lists controllers in a group. */
  async controllersListByResourceGroup(
    params: ControllersListByResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ControllerList> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}${CONTROLLERS_ROOT}`;
    return this.request<ControllerList>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../controllers/{name}` — gets the properties of a controller. */
  async controllersGet(params: ControllerParams, options: RequestOptions = {}): Promise<Controller> {
    return this.request<Controller>(
      "GET",
      this.controllerPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../controllers/{name}` — creates a controller. */
  async controllersCreate(
    params: ControllerCreateParams,
    options: RequestOptions = {}
  ): Promise<Controller> {
    return this.request<Controller>(
      "PUT",
      this.controllerPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PATCH .../controllers/{name}` — updates a controller. */
  async controllersUpdate(
    params: ControllerUpdateParams,
    options: RequestOptions = {}
  ): Promise<Controller> {
    return this.request<Controller>(
      "PATCH",
      this.controllerPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../controllers/{name}` — deletes a controller. */
  async controllersDelete(
    params: ControllerParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.controllerPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../controllers/{name}/listConnectionDetails` — lists connection details. */
  async controllersListConnectionDetails(
    params: ControllerParams,
    options: RequestOptions = {}
  ): Promise<ControllerConnectionDetailsList> {
    return this.request<ControllerConnectionDetailsList>(
      "POST",
      `${this.controllerPath(params)}/listConnectionDetails`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private controllerPath(params: ControllerParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `${CONTROLLERS_ROOT}/${encodeSegment(params.name, "name")}`
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);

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
        const parsed = parseBody(text, response.status);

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
