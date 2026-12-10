/**
 * Zero-dependency TypeScript SDK for the Azure HDInsight Applications API
 * (`apisguru-apis-azure.com-hdinsight-applications-2015-03-01-preview-swagger`).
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}/applications",
    operationId: "Applications_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}/applications/{applicationName}",
    operationId: "Applications_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}/applications/{applicationName}",
    operationId: "Applications_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}/applications/{applicationName}",
    operationId: "Applications_Create",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Describes the format of an error response. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** The SSH endpoint of an HDInsight application. */
export interface ApplicationGetEndpoint {
  readonly destinationPort?: number;
  readonly location?: string;
  readonly publicPort?: number;
}

/** The HTTPS endpoint of an HDInsight application. */
export interface ApplicationGetHttpsEndpoint {
  readonly accessModes?: readonly string[];
  readonly destinationPort?: number;
  readonly disableGatewayAuth?: boolean;
  readonly location?: string;
  readonly publicPort?: number;
  readonly subDomainSuffix?: string;
}

/** A script action executed on a running cluster. */
export interface RuntimeScriptAction {
  readonly applicationName?: string;
  readonly name: string;
  readonly parameters?: string;
  readonly roles: readonly string[];
  readonly uri: string;
}

/** A script action defined on a role of the cluster. */
export interface ScriptAction {
  readonly name: string;
  readonly parameters: string;
  readonly uri: string;
}

/** The SSH public key for the cluster nodes. */
export interface SshPublicKey {
  readonly certificateData?: string;
}

/** The list of SSH public keys. */
export interface SshProfile {
  readonly publicKeys?: readonly SshPublicKey[];
}

/** The ssh username, password and ssh public key. */
export interface LinuxOperatingSystemProfile {
  readonly password?: string;
  readonly sshProfile?: SshProfile;
  readonly username?: string;
}

/** The Linux operation system profile. */
export interface OsProfile {
  readonly linuxOperatingSystemProfile?: LinuxOperatingSystemProfile;
}

/** The virtual network properties of a role. */
export interface VirtualNetworkProfile {
  readonly id?: string;
  readonly subnet?: string;
}

/** The hardware profile of a role. */
export interface HardwareProfile {
  readonly vmSize?: string;
}

/** Load-based autoscale request parameters. */
export interface AutoscaleCapacity {
  readonly maxInstanceCount?: number;
  readonly minInstanceCount?: number;
}

/** Time and capacity request parameters. */
export interface AutoscaleTimeAndCapacity {
  readonly maxInstanceCount?: number;
  readonly minInstanceCount?: number;
  readonly time?: string;
}

/** A schedule-based autoscale rule. */
export interface AutoscaleSchedule {
  readonly days?: readonly ("Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday" | "Sunday")[];
  readonly timeAndCapacity?: AutoscaleTimeAndCapacity;
}

/** Schedule-based autoscale request parameters. */
export interface AutoscaleRecurrence {
  readonly schedule?: readonly AutoscaleSchedule[];
  readonly timeZone?: string;
}

/** The autoscale request parameters. */
export interface Autoscale {
  readonly capacity?: AutoscaleCapacity;
  readonly recurrence?: AutoscaleRecurrence;
}

/** The data disks groups for a role. */
export interface DataDisksGroups {
  readonly diskSizeGB?: number;
  readonly disksPerNode?: number;
  readonly storageAccountType?: string;
}

/** Describes a role on the cluster. */
export interface Role {
  readonly autoscale?: Autoscale;
  readonly dataDisksGroups?: readonly DataDisksGroups[];
  readonly hardwareProfile?: HardwareProfile;
  readonly minInstanceCount?: number;
  readonly name?: string;
  readonly osProfile?: OsProfile;
  readonly scriptActions?: readonly ScriptAction[];
  readonly targetInstanceCount?: number;
  readonly virtualNetworkProfile?: VirtualNetworkProfile;
}

/** Describes the compute profile. */
export interface ComputeProfile {
  readonly roles?: readonly Role[];
}

/** The error message associated with the cluster creation. */
export interface Errors {
  readonly code?: string;
  readonly message?: string;
}

/** The HDInsight cluster application GET response. */
export interface ApplicationProperties {
  readonly applicationState?: string;
  readonly applicationType?: string;
  readonly computeProfile?: ComputeProfile;
  readonly createdDate?: string;
  readonly errors?: readonly Errors[];
  readonly httpsEndpoints?: readonly ApplicationGetHttpsEndpoint[];
  readonly installScriptActions?: readonly RuntimeScriptAction[];
  readonly marketplaceIdentifier?: string;
  readonly provisioningState?: string;
  readonly sshEndpoints?: readonly ApplicationGetEndpoint[];
  readonly uninstallScriptActions?: readonly RuntimeScriptAction[];
}

/** The HDInsight cluster application. */
export interface Application {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ApplicationProperties;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Result of the request to list cluster applications. */
export interface ApplicationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Application[];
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

/** Path parameters shared by every HDInsight application operation. */
export interface ClusterParams {
  subscriptionId: string;
  resourceGroupName: string;
  clusterName: string;
  apiVersion?: string;
}

/** Options accepted by `Applications_List`. */
export type ApplicationsListParams = ClusterParams;

/** Options accepted by the per-application operations. */
export interface ApplicationParams extends ClusterParams {
  applicationName: string;
}

/** Options accepted by `Applications_Create`. */
export interface ApplicationsCreateParams extends ApplicationParams {
  application: Application;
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
const DEFAULT_API_VERSION = "2015-03-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const CLUSTER_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.HDInsight/clusters/{clusterName}";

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
 * Typed client for the Azure HDInsight Applications API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const apps = await client.applicationsList({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   clusterName: "cluster",
 * });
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

  /** `GET .../clusters/{clusterName}/applications` — list all applications for the cluster. */
  async applicationsList(
    params: ApplicationsListParams,
    options: RequestOptions = {}
  ): Promise<ApplicationListResult> {
    return this.request<ApplicationListResult>(
      "GET",
      this.clusterPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../applications/{applicationName}` — list properties of the specified application. */
  async applicationsGet(
    params: ApplicationParams,
    options: RequestOptions = {}
  ): Promise<Application> {
    return this.request<Application>(
      "GET",
      this.applicationPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../applications/{applicationName}` — create an application for the cluster. */
  async applicationsCreate(
    params: ApplicationsCreateParams,
    options: RequestOptions = {}
  ): Promise<Application> {
    return this.request<Application>(
      "PUT",
      this.applicationPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.application,
      options
    );
  }

  /** `DELETE .../applications/{applicationName}` — delete the specified application. */
  async applicationsDelete(
    params: ApplicationParams,
    options: RequestOptions = {}
  ): Promise<Application | undefined> {
    return this.request<Application | undefined>(
      "DELETE",
      this.applicationPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private clusterPath(params: ClusterParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/Microsoft.HDInsight/clusters/${encodeSegment(params.clusterName, "clusterName")}` +
      "/applications"
    );
  }

  private applicationPath(params: ApplicationParams): string {
    return `${this.clusterPath(params)}/${encodeSegment(params.applicationName, "applicationName")}`;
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

/** The cluster-scoped path prefix shared by every operation. */
export const CLUSTER_PATH_TEMPLATE = CLUSTER_PATH;
