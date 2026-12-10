/**
 * Zero-dependency TypeScript SDK for the Azure Container Service client
 * (`apisguru-apis-azure.com-compute-containerservice-2015-11-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const RESOURCE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: RESOURCE_BASE, operationId: "ContainerService_ListByResourceGroup" },
  { method: "DELETE", path: `${RESOURCE_BASE}/{containerServiceName}`, operationId: "ContainerService_Delete" },
  { method: "GET", path: `${RESOURCE_BASE}/{containerServiceName}`, operationId: "ContainerService_Get" },
  { method: "PUT", path: `${RESOURCE_BASE}/{containerServiceName}`, operationId: "ContainerService_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Azure resource envelope shared by container service payloads. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Agent pool profile of a container service. */
export interface ContainerServiceAgentPoolProfile {
  readonly count?: number;
  readonly dnsPrefix: string;
  readonly fqdn?: string;
  readonly name: string;
  readonly vmSize?: string;
}

/** Master profile of a container service. */
export interface ContainerServiceMasterProfile {
  readonly count?: number;
  readonly dnsPrefix: string;
  readonly fqdn?: string;
}

/** Orchestrator profile of a container service. */
export interface ContainerServiceOrchestratorProfile {
  readonly orchestratorType?: "Mesos" | "SwarmPreview" | "DCOS" | (string & {});
}

/** SSH public key used to authenticate Linux VMs. */
export interface ContainerServiceSshPublicKey {
  readonly keyData: string;
}

/** SSH configuration for Linux based VMs. */
export interface ContainerServiceSshConfiguration {
  readonly publicKeys?: readonly ContainerServiceSshPublicKey[];
}

/** Linux profile of a container service. */
export interface ContainerServiceLinuxProfile {
  readonly adminUsername: string;
  readonly ssh: ContainerServiceSshConfiguration;
}

/** Windows jumpbox profile of a container service. */
export interface ContainerServiceWindowsProfile {
  readonly adminPassword: string;
  readonly adminUsername: string;
}

/** VM diagnostics descriptor. */
export interface ContainerServiceVMDiagnostics {
  readonly enabled?: boolean;
  readonly storageUri?: string;
}

/** Diagnostics profile of a container service. */
export interface ContainerServiceDiagnosticsProfile {
  readonly vmDiagnostics?: ContainerServiceVMDiagnostics;
}

/** Properties of a container service. */
export interface ContainerServiceProperties {
  readonly agentPoolProfiles: readonly ContainerServiceAgentPoolProfile[];
  readonly diagnosticsProfile?: ContainerServiceDiagnosticsProfile;
  readonly linuxProfile: ContainerServiceLinuxProfile;
  readonly masterProfile: ContainerServiceMasterProfile;
  readonly orchestratorProfile?: ContainerServiceOrchestratorProfile;
  readonly provisioningState?: string;
  readonly windowsProfile?: ContainerServiceWindowsProfile;
}

/** A container service resource. */
export interface ContainerService extends Resource {
  readonly properties?: ContainerServiceProperties;
}

/** Result envelope of the list operation. */
export interface ContainerServiceListResult {
  readonly value?: readonly ContainerService[];
}

/** Path parameters shared by every operation. */
export interface ScopeParams {
  /** Subscription credentials which uniquely identify the Azure subscription. */
  subscriptionId: string;
  /** Name of the resource group. */
  resourceGroupName: string;
  /** Client API version, defaults to `2015-11-01-preview`. */
  apiVersion?: string;
}

/** Path parameters of operations scoped to a single container service. */
export interface ContainerServiceParams extends ScopeParams {
  /** Name of the container service within the subscription and resource group. */
  containerServiceName: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** Default `api-version` query value. */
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
const DEFAULT_API_VERSION = "2015-11-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (/[/\\?#\u0000-\u001f]/.test(value) || value === "." || value === "..") {
    throw new Error(`Invalid path parameter ${label}: ${value}`);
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
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const services = await client.containerServiceListByResourceGroup({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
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

  /** GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices */
  async containerServiceListByResourceGroup(
    params: ScopeParams,
    options: RequestOptions = {}
  ): Promise<ContainerServiceListResult> {
    const path = `/subscriptions/${sanitizePathSegment(params.subscriptionId, "subscriptionId")}/resourceGroups/${sanitizePathSegment(params.resourceGroupName, "resourceGroupName")}/providers/Microsoft.ContainerService/containerServices`;
    return this.request<ContainerServiceListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName} */
  async containerServiceDelete(params: ContainerServiceParams, options: RequestOptions = {}): Promise<void> {
    const path = `${this.containerServicePath(params)}`;
    await this.request<unknown>(
      "DELETE",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName} */
  async containerServiceGet(
    params: ContainerServiceParams,
    options: RequestOptions = {}
  ): Promise<ContainerService> {
    return this.request<ContainerService>(
      "GET",
      this.containerServicePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName} */
  async containerServiceCreateOrUpdate(
    params: ContainerServiceParams,
    body: ContainerService,
    options: RequestOptions = {}
  ): Promise<ContainerService> {
    return this.request<ContainerService>(
      "PUT",
      this.containerServicePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  private containerServicePath(params: ContainerServiceParams): string {
    const subscriptionId = sanitizePathSegment(params.subscriptionId, "subscriptionId");
    const resourceGroupName = sanitizePathSegment(params.resourceGroupName, "resourceGroupName");
    const name = sanitizePathSegment(params.containerServiceName, "containerServiceName");
    return `/subscriptions/${subscriptionId}/resourceGroups/${resourceGroupName}/providers/Microsoft.ContainerService/containerServices/${name}`;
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
