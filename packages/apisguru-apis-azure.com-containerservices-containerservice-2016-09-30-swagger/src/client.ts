/**
 * Zero-dependency TypeScript SDK for the Azure Container Service API
 * (`apisguru-apis-azure.com-containerservices-containerservice-2016-09-30-swagger`).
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

/** Azure resource envelope shared by every container service payload. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Agent pool sizing supported by Azure virtual machines. */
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
  | "Standard_GS5"
  | (string & {});

/** Orchestrator flavours accepted by the service. */
export type ContainerServiceOchestratorTypes = "Swarm" | "DCOS" | "Custom" | "Kubernetes";

/** Profile for a container service agent pool. */
export interface ContainerServiceAgentPoolProfile {
  readonly count: number;
  readonly dnsPrefix: string;
  readonly fqdn?: string;
  readonly name: string;
  readonly vmSize: ContainerServiceVMSizeTypes;
}

/** Properties of a custom orchestrator cluster. */
export interface ContainerServiceCustomProfile {
  readonly orchestrator: string;
}

/** VM diagnostics configuration. */
export interface ContainerServiceVMDiagnostics {
  readonly enabled: boolean;
  readonly storageUri?: string;
}

/** Diagnostics profile for the cluster. */
export interface ContainerServiceDiagnosticsProfile {
  readonly vmDiagnostics: ContainerServiceVMDiagnostics;
}

/** SSH public key entry. */
export interface ContainerServiceSshPublicKey {
  readonly keyData: string;
}

/** SSH configuration for Linux VMs. */
export interface ContainerServiceSshConfiguration {
  readonly publicKeys: readonly ContainerServiceSshPublicKey[];
}

/** Linux profile of the cluster. */
export interface ContainerServiceLinuxProfile {
  readonly adminUsername: string;
  readonly ssh: ContainerServiceSshConfiguration;
}

/** Master profile of the cluster. */
export interface ContainerServiceMasterProfile {
  readonly count?: 1 | 3 | 5;
  readonly dnsPrefix: string;
  readonly fqdn?: string;
}

/** Orchestrator profile of the cluster. */
export interface ContainerServiceOrchestratorProfile {
  readonly orchestratorType: ContainerServiceOchestratorTypes;
}

/** Service principal identity used by the cluster. */
export interface ContainerServiceServicePrincipalProfile {
  readonly clientId: string;
  readonly secret: string;
}

/** Windows VM profile. */
export interface ContainerServiceWindowsProfile {
  readonly adminPassword: string;
  readonly adminUsername: string;
}

/** Properties block of a container service. */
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

/** A container service resource. */
export interface ContainerService extends Resource {
  readonly properties?: ContainerServiceProperties;
}

/** Paged list of container services. */
export interface ContainerServiceListResult {
  readonly nextLink?: string;
  readonly value?: readonly ContainerService[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription identifier used to fill `{subscriptionId}`. */
  subscriptionId?: string;
  /** Azure API version, defaults to `2016-09-30`. */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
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
const DEFAULT_API_VERSION = "2016-09-30";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const CONTAINER_SERVICES = "/providers/Microsoft.ContainerService/containerServices";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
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
 * Typed client for the Azure Container Service API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "sub", token: azureToken });
 * const services = await client.listContainerServices();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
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

  private subscription(subscriptionId?: string): string {
    const value = subscriptionId ?? this.subscriptionId;
    if (value.length === 0) {
      throw new Error("subscriptionId is required");
    }
    return encodeSegment(value);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/containerServices`. */
  async listContainerServices(
    params: { subscriptionId?: string } = {},
    options: RequestOptions = {}
  ): Promise<ContainerServiceListResult> {
    return this.request<ContainerServiceListResult>(
      "GET",
      `/subscriptions/${this.subscription(params.subscriptionId)}${CONTAINER_SERVICES}`,
      { "api-version": this.apiVersion },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices`. */
  async listContainerServicesByResourceGroup(
    resourceGroupName: string,
    params: { subscriptionId?: string } = {},
    options: RequestOptions = {}
  ): Promise<ContainerServiceListResult> {
    return this.request<ContainerServiceListResult>(
      "GET",
      this.resourcePath(resourceGroupName, params.subscriptionId),
      { "api-version": this.apiVersion },
      options
    );
  }

  /** `GET .../containerServices/{containerServiceName}`. */
  async getContainerService(
    resourceGroupName: string,
    containerServiceName: string,
    params: { subscriptionId?: string } = {},
    options: RequestOptions = {}
  ): Promise<ContainerService> {
    return this.request<ContainerService>(
      "GET",
      this.servicePath(resourceGroupName, containerServiceName, params.subscriptionId),
      { "api-version": this.apiVersion },
      options
    );
  }

  /** `PUT .../containerServices/{containerServiceName}`. */
  async createOrUpdateContainerService(
    resourceGroupName: string,
    containerServiceName: string,
    body: ContainerService,
    params: { subscriptionId?: string } = {},
    options: RequestOptions = {}
  ): Promise<ContainerService> {
    return this.request<ContainerService>(
      "PUT",
      this.servicePath(resourceGroupName, containerServiceName, params.subscriptionId),
      { "api-version": this.apiVersion },
      options,
      body
    );
  }

  /** `DELETE .../containerServices/{containerServiceName}`. */
  async deleteContainerService(
    resourceGroupName: string,
    containerServiceName: string,
    params: { subscriptionId?: string } = {},
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.servicePath(resourceGroupName, containerServiceName, params.subscriptionId),
      { "api-version": this.apiVersion },
      options
    );
  }

  private resourcePath(resourceGroupName: string, subscriptionId?: string): string {
    return `/subscriptions/${this.subscription(subscriptionId)}/resourceGroups/${encodeSegment(resourceGroupName)}${CONTAINER_SERVICES}`;
  }

  private servicePath(
    resourceGroupName: string,
    containerServiceName: string,
    subscriptionId?: string
  ): string {
    return `${this.resourcePath(resourceGroupName, subscriptionId)}/${encodeSegment(containerServiceName)}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        headers.set("Accept", "application/json");
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: body === undefined ? undefined : JSON.stringify(body),
        });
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
