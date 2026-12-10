/**
 * Zero-dependency TypeScript SDK for the Azure Container Service client
 * (`apisguru-apis-azure.com-compute-containerservice-2017-01-31-swagger`).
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
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/containerServices",
    operationId: "ContainerServices_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices",
    operationId: "ContainerServices_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}",
    operationId: "ContainerServices_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}",
    operationId: "ContainerServices_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}",
    operationId: "ContainerServices_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The Azure Resource model shared by every container service payload. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** VM sizes accepted by the agent pool profile. */
export type ContainerServiceVMSizeTypes =
  | "Standard_A0"
  | "Standard_A1"
  | "Standard_A2"
  | "Standard_A3"
  | "Standard_A4"
  | "Standard_A5"
  | "Standard_A6"
  | "Standard_A7"
  | "Standard_A8"
  | "Standard_A9"
  | "Standard_A10"
  | "Standard_A11"
  | "Standard_D1"
  | "Standard_D2"
  | "Standard_D3"
  | "Standard_D4"
  | "Standard_D11"
  | "Standard_D12"
  | "Standard_D13"
  | "Standard_D14"
  | "Standard_D1_v2"
  | "Standard_D2_v2"
  | "Standard_D3_v2"
  | "Standard_D4_v2"
  | "Standard_D5_v2"
  | "Standard_D11_v2"
  | "Standard_D12_v2"
  | "Standard_D13_v2"
  | "Standard_D14_v2"
  | "Standard_G1"
  | "Standard_G2"
  | "Standard_G3"
  | "Standard_G4"
  | "Standard_G5"
  | "Standard_DS1"
  | "Standard_DS2"
  | "Standard_DS3"
  | "Standard_DS4"
  | "Standard_DS11"
  | "Standard_DS12"
  | "Standard_DS13"
  | "Standard_DS14"
  | "Standard_GS1"
  | "Standard_GS2"
  | "Standard_GS3"
  | "Standard_GS4"
  | "Standard_GS5";

/** Profile for the container service agent pool. */
export interface ContainerServiceAgentPoolProfile {
  readonly count: number;
  readonly dnsPrefix: string;
  readonly fqdn?: string;
  readonly name: string;
  readonly vmSize: ContainerServiceVMSizeTypes;
}

/** Properties to configure a custom container service cluster. */
export interface ContainerServiceCustomProfile {
  readonly orchestrator: string;
}

/** Profile for diagnostics on the container service VMs. */
export interface ContainerServiceVMDiagnostics {
  readonly enabled: boolean;
  readonly storageUri?: string;
}

/** Diagnostics profile of the container service. */
export interface ContainerServiceDiagnosticsProfile {
  readonly vmDiagnostics: ContainerServiceVMDiagnostics;
}

/** Contains SSH public key data used to authenticate with Linux VMs. */
export interface ContainerServiceSshPublicKey {
  readonly keyData: string;
}

/** SSH configuration for Linux-based VMs running on Azure. */
export interface ContainerServiceSshConfiguration {
  readonly publicKeys: readonly ContainerServiceSshPublicKey[];
}

/** Profile for Linux VMs in the container service cluster. */
export interface ContainerServiceLinuxProfile {
  readonly adminUsername: string;
  readonly ssh: ContainerServiceSshConfiguration;
}

/** Profile for the container service master. */
export interface ContainerServiceMasterProfile {
  readonly count?: 1 | 3 | 5;
  readonly dnsPrefix: string;
  readonly fqdn?: string;
}

/** Orchestrator types supported by the container service. */
export type ContainerServiceOrchestratorTypes = "Swarm" | "DCOS" | "Custom" | "Kubernetes";

/** Profile for the container service orchestrator. */
export interface ContainerServiceOrchestratorProfile {
  readonly orchestratorType: ContainerServiceOrchestratorTypes;
}

/** Information about a service principal identity for the cluster. */
export interface ContainerServiceServicePrincipalProfile {
  readonly clientId: string;
  readonly secret: string;
}

/** Profile for Windows VMs in the container service cluster. */
export interface ContainerServiceWindowsProfile {
  readonly adminPassword: string;
  readonly adminUsername: string;
}

/** Properties of the container service. */
export interface ContainerServiceProperties {
  readonly agentPoolProfiles: readonly ContainerServiceAgentPoolProfile[];
  readonly customProfile?: ContainerServiceCustomProfile;
  readonly diagnosticsProfile?: ContainerServiceDiagnosticsProfile;
  readonly linuxProfile: ContainerServiceLinuxProfile;
  readonly masterProfile: ContainerServiceMasterProfile;
  readonly orchestratorProfile?: ContainerServiceOrchestratorProfile;
  readonly provisioningState?: string;
  readonly servicePrincipalProfile?: ContainerServiceServicePrincipalProfile;
  readonly windowsProfile?: ContainerServiceWindowsProfile;
}

/** Container service resource. */
export interface ContainerService extends Resource {
  readonly properties?: ContainerServiceProperties;
}

/** The response from the List Container Services operation. */
export interface ContainerServiceListResult {
  readonly nextLink?: string;
  readonly value?: readonly ContainerService[];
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

/** Options accepted by the subscription-wide list operation. */
export interface ContainerServicesListParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by the resource-group list operation. */
export interface ContainerServicesListByResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by the single container service operations. */
export interface ContainerServiceParams {
  subscriptionId: string;
  resourceGroupName: string;
  containerServiceName: string;
  apiVersion?: string;
}

/** Options accepted by `ContainerServices_CreateOrUpdate`. */
export interface ContainerServiceCreateOrUpdateParams extends ContainerServiceParams {
  body: ContainerService;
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
const DEFAULT_API_VERSION = "2017-01-31";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ABSOLUTE_URL = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;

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
 * Typed client for the Azure Container Service client.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const services = await client.containerServicesList({ subscriptionId: "sub" });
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
    if (ABSOLUTE_URL.test(path) || path.startsWith("//")) {
      throw new Error("Absolute URL paths are rejected (SSRF blocked)");
    }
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
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/containerServices`
   * — gets a list of container services in the specified subscription.
   */
  async containerServicesList(
    params: ContainerServicesListParams,
    options: RequestOptions = {}
  ): Promise<ContainerServiceListResult> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      "/providers/Microsoft.ContainerService/containerServices";
    return this.request<ContainerServiceListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices`
   * — gets a list of container services in the specified subscription and resource group.
   */
  async containerServicesListByResourceGroup(
    params: ContainerServicesListByResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ContainerServiceListResult> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.ContainerService/containerServices";
    return this.request<ContainerServiceListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET .../containerServices/{containerServiceName}` — gets the properties of
   * the specified container service in the specified subscription and resource group.
   */
  async containerServicesGet(
    params: ContainerServiceParams,
    options: RequestOptions = {}
  ): Promise<ContainerService> {
    return this.request<ContainerService>(
      "GET",
      this.servicePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `PUT .../containerServices/{containerServiceName}` — creates or updates a
   * container service with the specified configuration of orchestrator, masters, and agents.
   */
  async containerServicesCreateOrUpdate(
    params: ContainerServiceCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<ContainerService> {
    return this.request<ContainerService>(
      "PUT",
      this.servicePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /**
   * `DELETE .../containerServices/{containerServiceName}` — deletes the specified
   * container service in the specified subscription and resource group.
   */
  async containerServicesDelete(
    params: ContainerServiceParams,
    options: RequestOptions = {}
  ): Promise<ContainerService | undefined> {
    return this.request<ContainerService | undefined>(
      "DELETE",
      this.servicePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private servicePath(params: ContainerServiceParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/Microsoft.ContainerService/containerServices/${encodeSegment(
        params.containerServiceName,
        "containerServiceName"
      )}`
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
          await sleep(this.baseDelayMs * 2 ** attempt);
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
    return this.baseDelayMs * 2 ** attempt;
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
