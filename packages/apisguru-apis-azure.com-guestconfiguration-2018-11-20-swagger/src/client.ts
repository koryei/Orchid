/**
 * Zero-dependency TypeScript SDK for the Azure Guest Configuration Resource
 * Provider (`apisguru-apis-azure.com-guestconfiguration-2018-11-20-swagger`).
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
    path: "/providers/Microsoft.GuestConfiguration/operations",
    operationId: "Operations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/providers/Microsoft.GuestConfiguration/guestConfigurationAssignments",
    operationId: "GuestConfigurationAssignments_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/providers/Microsoft.GuestConfiguration/guestConfigurationAssignments/{guestConfigurationAssignmentName}",
    operationId: "GuestConfigurationAssignments_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/providers/Microsoft.GuestConfiguration/guestConfigurationAssignments/{guestConfigurationAssignmentName}",
    operationId: "GuestConfigurationAssignments_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/providers/Microsoft.GuestConfiguration/guestConfigurationAssignments/{guestConfigurationAssignmentName}",
    operationId: "GuestConfigurationAssignments_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/providers/Microsoft.GuestConfiguration/guestConfigurationAssignments/{guestConfigurationAssignmentName}/reports",
    operationId: "GuestConfigurationAssignmentReports_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/providers/Microsoft.GuestConfiguration/guestConfigurationAssignments/{guestConfigurationAssignmentName}/reports/{reportId}",
    operationId: "GuestConfigurationAssignmentReports_Get",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Compliance status of a virtual machine for an assigned guest configuration. */
export type ComplianceStatus = "Compliant" | "NonCompliant" | "Pending";

/** Provisioning state of a guest configuration assignment. */
export type ProvisioningState = "Succeeded" | "Failed" | "Canceled" | "Created";

/** Display metadata of one GuestConfiguration RP operation. */
export interface OperationsDisplayDefinition {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Properties of one GuestConfiguration RP operation. */
export interface OperationPropertiesDefinition {
  readonly statusCode?: string;
}

/** One GuestConfiguration RP operation. */
export interface OperationsDefinition {
  readonly display?: OperationsDisplayDefinition;
  readonly name?: string;
  readonly properties?: OperationPropertiesDefinition;
}

/** Result of the operations list operation. */
export interface OperationList {
  readonly value?: readonly OperationsDefinition[];
}

/** Information about a configuration. */
export interface ConfigurationInfo {
  readonly name?: string;
  readonly version?: string;
}

/** Represents a configuration parameter. */
export interface ConfigurationParameter {
  readonly name?: string;
  readonly value?: string;
}

/** Configuration setting of the Local Configuration Manager. */
export interface ConfigurationSetting {
  readonly actionAfterReboot?: "ContinueConfiguration" | "StopConfiguration";
  readonly allowModuleOverwrite?: "True" | "False";
  readonly configurationMode?: "ApplyOnly" | "ApplyAndMonitor" | "ApplyAndAutoCorrect";
  readonly configurationModeFrequencyMins?: number;
  readonly rebootIfNeeded?: "True" | "False";
  readonly refreshFrequencyMins?: number;
}

/** Artifact encapsulating a DSC configuration and its dependencies. */
export interface GuestConfigurationNavigation {
  readonly configurationParameter?: readonly ConfigurationParameter[];
  readonly configurationSetting?: ConfigurationSetting;
  readonly contentHash?: string;
  readonly contentUri?: string;
  readonly kind?: "DSC";
  readonly name?: string;
  readonly version?: string;
}

/** Guest configuration assignment properties. */
export interface GuestConfigurationAssignmentProperties {
  readonly assignmentHash?: string | null;
  readonly complianceStatus?: ComplianceStatus;
  readonly context?: string;
  readonly guestConfiguration?: GuestConfigurationNavigation;
  readonly lastComplianceStatusChecked?: string | null;
  readonly latestReportId?: string | null;
  readonly provisioningState?: ProvisioningState | null;
}

/** Association between a virtual machine and a guest configuration. */
export interface GuestConfigurationAssignment {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: GuestConfigurationAssignmentProperties;
}

/** Response of the list guest configuration assignment operation. */
export interface GuestConfigurationAssignmentList {
  readonly value?: readonly GuestConfigurationAssignment[];
}

/** Information about the guest configuration assignment inside a report. */
export interface AssignmentInfo {
  readonly configuration?: ConfigurationInfo;
  readonly name?: string;
}

/** Reason and code for the compliance of a guest configuration resource. */
export interface AssignmentReportResourceComplianceReason {
  readonly code?: string;
  readonly phrase?: string;
}

/** One guest configuration assignment resource. */
export interface AssignmentReportResource {
  readonly complianceStatus?: ComplianceStatus;
  readonly properties?: Record<string, unknown>;
  readonly reasons?: readonly AssignmentReportResourceComplianceReason[];
}

/** Details of a guest configuration assignment report. */
export interface AssignmentReportDetails {
  readonly complianceStatus?: ComplianceStatus;
  readonly endTime?: string;
  readonly jobId?: string;
  readonly operationType?: "Consistency" | "Initial";
  readonly resources?: readonly AssignmentReportResource[];
  readonly startTime?: string;
}

/** Information about the virtual machine of a report. */
export interface VMInfo {
  readonly id?: string;
  readonly uuid?: string;
}

/** Report properties for a guest configuration assignment. */
export interface GuestConfigurationAssignmentReportProperties {
  readonly assignment?: AssignmentInfo;
  readonly complianceStatus?: ComplianceStatus;
  readonly details?: AssignmentReportDetails;
  readonly endTime?: string;
  readonly reportId?: string;
  readonly startTime?: string;
  readonly vm?: VMInfo;
}

/** Report for a guest configuration assignment. */
export interface GuestConfigurationAssignmentReport {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: GuestConfigurationAssignmentReportProperties;
}

/** List of guest configuration assignment reports. */
export interface GuestConfigurationAssignmentReportList {
  readonly value?: readonly GuestConfigurationAssignmentReport[];
}

/** Error response of an operation failure. */
export interface ErrorResponse {
  readonly message?: string;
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

/** Path parameters shared by the virtual-machine scoped operations. */
export interface VmScopeParams {
  subscriptionId: string;
  resourceGroupName: string;
  vmName: string;
  apiVersion?: string;
}

/** Path parameters of the per-assignment operations. */
export interface AssignmentParams extends VmScopeParams {
  guestConfigurationAssignmentName: string;
}

/** Options accepted by `GuestConfigurationAssignments_CreateOrUpdate`. */
export interface CreateOrUpdateParams extends AssignmentParams {
  body: GuestConfigurationAssignment;
}

/** Options accepted by `GuestConfigurationAssignmentReports_Get`. */
export interface ReportGetParams extends AssignmentParams {
  reportId: string;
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
const DEFAULT_API_VERSION = "2018-11-20";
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
 * Typed client for the Azure Guest Configuration Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const operations = await client.operationsList();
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

  /** `GET /providers/Microsoft.GuestConfiguration/operations` — list available operations. */
  async operationsList(
    params: OperationsListParams = {},
    options: RequestOptions = {}
  ): Promise<OperationList> {
    return this.request<OperationList>(
      "GET",
      "/providers/Microsoft.GuestConfiguration/operations",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../guestConfigurationAssignments` — list all assignments for a virtual machine. */
  async guestConfigurationAssignmentsList(
    params: VmScopeParams,
    options: RequestOptions = {}
  ): Promise<GuestConfigurationAssignmentList> {
    return this.request<GuestConfigurationAssignmentList>(
      "GET",
      this.assignmentsPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../guestConfigurationAssignments/{name}` — delete an assignment. */
  async guestConfigurationAssignmentsDelete(
    params: AssignmentParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.assignmentPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../guestConfigurationAssignments/{name}` — get one assignment. */
  async guestConfigurationAssignmentsGet(
    params: AssignmentParams,
    options: RequestOptions = {}
  ): Promise<GuestConfigurationAssignment> {
    return this.request<GuestConfigurationAssignment>(
      "GET",
      this.assignmentPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../guestConfigurationAssignments/{name}` — create or update an assignment. */
  async guestConfigurationAssignmentsCreateOrUpdate(
    params: CreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<GuestConfigurationAssignment> {
    return this.request<GuestConfigurationAssignment>(
      "PUT",
      this.assignmentPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET .../guestConfigurationAssignments/{name}/reports` — list reports, latest first. */
  async guestConfigurationAssignmentReportsList(
    params: AssignmentParams,
    options: RequestOptions = {}
  ): Promise<GuestConfigurationAssignmentReportList> {
    return this.request<GuestConfigurationAssignmentReportList>(
      "GET",
      `${this.assignmentPath(params)}/reports`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../guestConfigurationAssignments/{name}/reports/{reportId}` — get one report. */
  async guestConfigurationAssignmentReportsGet(
    params: ReportGetParams,
    options: RequestOptions = {}
  ): Promise<GuestConfigurationAssignmentReport> {
    return this.request<GuestConfigurationAssignmentReport>(
      "GET",
      `${this.assignmentPath(params)}/reports/${encodeSegment(params.reportId, "reportId")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private assignmentsPath(params: VmScopeParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/Microsoft.Compute/virtualMachines/${encodeSegment(params.vmName, "vmName")}` +
      "/providers/Microsoft.GuestConfiguration/guestConfigurationAssignments"
    );
  }

  private assignmentPath(params: AssignmentParams): string {
    return `${this.assignmentsPath(params)}/${encodeSegment(
      params.guestConfigurationAssignmentName,
      "guestConfigurationAssignmentName"
    )}`;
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
