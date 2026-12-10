/**
 * Zero-dependency TypeScript SDK for the Azure Container Service management API
 * (`apisguru-apis-azure.com-containerservice-containerservice-2016-09-30-swagger`).
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers`, `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Path of the container service collection scoped to a resource group. */
const RG_COLLECTION =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices";
/** Path of a single container service resource. */
const RG_ITEM = `${RG_COLLECTION}/{containerServiceName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/containerServices",
    operationId: "ContainerServices_List",
  },
  { method: "GET", path: RG_COLLECTION, operationId: "ContainerServices_ListByResourceGroup" },
  { method: "DELETE", path: RG_ITEM, operationId: "ContainerServices_Delete" },
  { method: "GET", path: RG_ITEM, operationId: "ContainerServices_Get" },
  { method: "PUT", path: RG_ITEM, operationId: "ContainerServices_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Orchestrator types accepted by the 2016-09-30 API. */
export type OrchestratorType = "Swarm" | "DCOS" | "Custom" | "Kubernetes";

/** VM sizes accepted for agent pools. */
export type VmSize =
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

/** Agent pool profile of a container service. */
export interface AgentPoolProfile {
  readonly name: string;
  readonly dnsPrefix: string;
  readonly count: number;
  readonly vmSize: VmSize | string;
  readonly fqdn?: string;
}

/** Master profile of a container service. */
export interface MasterProfile {
  readonly dnsPrefix: string;
  readonly count?: 1 | 3 | 5;
  readonly fqdn?: string;
}

/** Linux VM profile. */
export interface LinuxProfile {
  readonly adminUsername: string;
  readonly ssh: { readonly publicKeys: readonly { readonly keyData: string }[] };
}

/** Windows VM profile. */
export interface WindowsProfile {
  readonly adminUsername: string;
  readonly adminPassword: string;
}

/** Service principal used by the cluster. */
export interface ServicePrincipalProfile {
  readonly clientId: string;
  readonly secret: string;
}

/** Orchestrator profile. */
export interface OrchestratorProfile {
  readonly orchestratorType: OrchestratorType | string;
}

/** Custom orchestrator profile. */
export interface CustomProfile {
  readonly orchestrator: string;
}

/** VM diagnostics profile. */
export interface VmDiagnostics {
  readonly enabled: boolean;
  readonly storageUri?: string;
}

/** Diagnostics profile. */
export interface DiagnosticsProfile {
  readonly vmDiagnostics: VmDiagnostics;
}

/** Properties of a container service. */
export interface ContainerServiceProperties {
  readonly provisioningState?: string;
  readonly orchestratorProfile?: OrchestratorProfile;
  readonly customProfile?: CustomProfile;
  readonly servicePrincipalProfile?: ServicePrincipalProfile;
  readonly masterProfile: MasterProfile;
  readonly agentPoolProfiles: readonly AgentPoolProfile[];
  readonly windowsProfile?: WindowsProfile;
  readonly linuxProfile: LinuxProfile;
  readonly diagnosticsProfile?: DiagnosticsProfile;
}

/** A container service resource. */
export interface ContainerService {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location: string;
  readonly tags?: Record<string, string>;
  readonly properties?: ContainerServiceProperties;
}

/** Paged list of container services. */
export interface ContainerServiceListResult {
  readonly value?: readonly ContainerService[];
  readonly nextLink?: string;
}

/** Parameters shared by every container service call. */
export interface SubscriptionParams {
  /** Azure subscription id that scopes every request. */
  subscriptionId: string;
  /** Client API version, defaults to `2016-09-30`. */
  apiVersion?: string;
  /** Short-lived bearer token sent as `Authorization`. */
  accessToken?: string;
}

/** Parameters for resource-group scoped calls. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters for single-resource calls. */
export interface ContainerServiceParams extends ResourceGroupParams {
  containerServiceName: string;
}

/** Constructor options for {@link ContainerServiceClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI document server. */
  baseUrl?: string;
  /** Subscription id used when a call does not pass one. */
  subscriptionId?: string;
  /** Client API version, defaults to `2016-09-30`. */
  apiVersion?: string;
  /** Bearer token sent as `Authorization` when no per-call token is given. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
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
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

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

/** Substitute `{name}` placeholders with URL-encoded path parameters. */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure Container Service management API.
 *
 * @example
 * const client = new ContainerServiceClient({ subscriptionId, accessToken });
 * const services = await client.listContainerServices({ subscriptionId });
 */
export class ContainerServiceClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string | undefined;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/containerServices`. */
  async listContainerServices(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ContainerServiceListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/containerServices", {
      subscriptionId: this.subscription(params),
    });
    return this.request<ContainerServiceListResult>("GET", path, this.versioned(params), undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices`. */
  async listContainerServicesByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ContainerServiceListResult> {
    const path = fillPath(RG_COLLECTION, {
      subscriptionId: this.subscription(params),
      resourceGroupName: params.resourceGroupName,
    });
    return this.request<ContainerServiceListResult>("GET", path, this.versioned(params), undefined, options);
  }

  /** `GET .../containerServices/{containerServiceName}`. */
  async getContainerService(
    params: ContainerServiceParams,
    options: RequestOptions = {}
  ): Promise<ContainerService> {
    return this.request<ContainerService>(
      "GET",
      this.itemPath(params),
      this.versioned(params),
      undefined,
      options
    );
  }

  /** `PUT .../containerServices/{containerServiceName}` (long-running on the service side). */
  async createOrUpdateContainerService(
    params: ContainerServiceParams,
    body: ContainerService,
    options: RequestOptions = {}
  ): Promise<ContainerService> {
    return this.request<ContainerService>(
      "PUT",
      this.itemPath(params),
      this.versioned(params),
      body,
      options
    );
  }

  /** `DELETE .../containerServices/{containerServiceName}` (long-running on the service side). */
  async deleteContainerService(
    params: ContainerServiceParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>("DELETE", this.itemPath(params), this.versioned(params), undefined, options);
  }

  private subscription(params: SubscriptionParams): string {
    const value = params.subscriptionId || this.subscriptionId;
    if (!value) {
      throw new Error("subscriptionId is required");
    }
    return value;
  }

  private versioned(params: SubscriptionParams): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion };
  }

  private itemPath(params: ContainerServiceParams): string {
    return fillPath(RG_ITEM, {
      subscriptionId: this.subscription(params),
      resourceGroupName: params.resourceGroupName,
      containerServiceName: params.containerServiceName,
    });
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
        const token = this.accessToken;
        if (token) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        headers.set("Accept", "application/json");
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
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

/** Convenience factory mirroring `new ContainerServiceClient(options)`. */
export function createClient(options: ClientOptions = {}): ContainerServiceClient {
  return new ContainerServiceClient(options);
}
