/**
 * Zero-dependency TypeScript SDK for the Azure Container Service Web API
 * (`apisguru-apis-azure.com-containerservices-containerservice-2017-01-31-swagger`).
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

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Orchestrator supported by the container service resource provider. */
export type ContainerServiceOrchestratorType = "Swarm" | "DCOS" | "Custom" | "Kubernetes";

/** Virtual machine sizes accepted for agent pools, as declared by the OpenAPI enum. */
export const CONTAINER_SERVICE_VM_SIZES = [
  "Standard_A0",
  "Standard_A1",
  "Standard_A2",
  "Standard_A3",
  "Standard_A4",
  "Standard_A5",
  "Standard_A6",
  "Standard_A7",
  "Standard_A8",
  "Standard_A9",
  "Standard_A10",
  "Standard_A11",
  "Standard_D1",
  "Standard_D2",
  "Standard_D3",
  "Standard_D4",
  "Standard_D11",
  "Standard_D12",
  "Standard_D13",
  "Standard_D14",
  "Standard_D1_v2",
  "Standard_D2_v2",
  "Standard_D3_v2",
  "Standard_D4_v2",
  "Standard_D5_v2",
  "Standard_D11_v2",
  "Standard_D12_v2",
  "Standard_D13_v2",
  "Standard_D14_v2",
  "Standard_G1",
  "Standard_G2",
  "Standard_G3",
  "Standard_G4",
  "Standard_G5",
  "Standard_DS1",
  "Standard_DS2",
  "Standard_DS3",
  "Standard_DS4",
  "Standard_DS11",
  "Standard_DS12",
  "Standard_DS13",
  "Standard_DS14",
  "Standard_GS1",
  "Standard_GS2",
  "Standard_GS3",
  "Standard_GS4",
  "Standard_GS5",
] as const;

/** Virtual machine size accepted for agent pools. */
export type ContainerServiceVMSizeTypes = (typeof CONTAINER_SERVICE_VM_SIZES)[number];

/** Base Azure resource shape shared by container services. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Profile for one container service agent pool. */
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

/** Diagnostics profile for container service VMs. */
export interface ContainerServiceVMDiagnostics {
  readonly enabled: boolean;
  readonly storageUri?: string;
}

/** Diagnostics profile wrapper. */
export interface ContainerServiceDiagnosticsProfile {
  readonly vmDiagnostics: ContainerServiceVMDiagnostics;
}

/** SSH public key used to authenticate Linux VMs. */
export interface ContainerServiceSshPublicKey {
  readonly keyData: string;
}

/** SSH configuration for Linux-based VMs. */
export interface ContainerServiceSshConfiguration {
  readonly publicKeys: readonly ContainerServiceSshPublicKey[];
}

/** Profile for Linux VMs in the cluster. */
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

/** Profile for the container service orchestrator. */
export interface ContainerServiceOrchestratorProfile {
  readonly orchestratorType: ContainerServiceOrchestratorType;
}

/** Service principal identity used by the cluster. */
export interface ContainerServiceServicePrincipalProfile {
  readonly clientId: string;
  readonly secret: string;
}

/** Profile for Windows VMs in the cluster. */
export interface ContainerServiceWindowsProfile {
  readonly adminPassword: string;
  readonly adminUsername: string;
}

/** Properties of a container service. */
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

/** Parameters identifying one container service. */
export interface ContainerServiceParams {
  readonly resourceGroupName: string;
  readonly containerServiceName: string;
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
const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/containerServices";
const RESOURCE_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices";
const CONTAINER_SERVICE_PATH = `${RESOURCE_GROUP_PATH}/{containerServiceName}`;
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
 * Typed client for the Azure Container Service Web API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN, subscriptionId });
 * const services = await client.listContainerServices();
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
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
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

  /** `GET .../containerServices` — list container services in the subscription. */
  async listContainerServices(options: RequestOptions = {}): Promise<ContainerServiceListResult> {
    return this.request<ContainerServiceListResult>("GET", SUBSCRIPTION_PATH, {}, undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../containerServices` — list by resource group. */
  async listByResourceGroup(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ContainerServiceListResult> {
    return this.request<ContainerServiceListResult>(
      "GET",
      RESOURCE_GROUP_PATH,
      { resourceGroupName },
      undefined,
      options
    );
  }

  /** `GET .../containerServices/{containerServiceName}` — properties of one container service. */
  async getContainerService(
    params: ContainerServiceParams,
    options: RequestOptions = {}
  ): Promise<ContainerService> {
    return this.request<ContainerService>("GET", CONTAINER_SERVICE_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../containerServices/{containerServiceName}` — create or update (long running). */
  async createOrUpdate(
    params: ContainerServiceParams,
    body: ContainerService,
    options: RequestOptions = {}
  ): Promise<ContainerService> {
    return this.request<ContainerService>("PUT", CONTAINER_SERVICE_PATH, { ...params }, body, options);
  }

  /** `DELETE .../containerServices/{containerServiceName}` — delete (long running). */
  async deleteContainerService(params: ContainerServiceParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", CONTAINER_SERVICE_PATH, { ...params }, undefined, options);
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
