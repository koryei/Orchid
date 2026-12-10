/**
 * Zero-dependency TypeScript SDK for the Azure Guest Configuration API
 * (`apisguru-apis-azure.com-guestconfiguration-2018-01-20-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ASSIGNMENT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/providers/Microsoft.GuestConfiguration/guestConfigurationAssignments/{guestConfigurationAssignmentName}";

/** 100% of the operations defined in the GuestConfiguration OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/providers/Microsoft.GuestConfiguration/operations",
    operationId: "Operations_List",
  },
  { method: "GET", path: ASSIGNMENT_PATH, operationId: "GuestConfigurationAssignments_Get" },
  { method: "PUT", path: ASSIGNMENT_PATH, operationId: "GuestConfigurationAssignments_CreateOrUpdate" },
  {
    method: "GET",
    path: `${ASSIGNMENT_PATH}/reports`,
    operationId: "GuestConfigurationAssignmentReports_List",
  },
  {
    method: "GET",
    path: `${ASSIGNMENT_PATH}/reports/{reportId}`,
    operationId: "GuestConfigurationAssignmentReports_Get",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Provider, resource, operation and description values of an operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Extra operation metadata such as the HTTP status code. */
export interface OperationProperties {
  readonly statusCode?: string;
}

/** One GuestConfiguration REST API operation. */
export interface OperationEntity {
  readonly display?: OperationDisplay;
  readonly name?: string;
  readonly properties?: OperationProperties;
}

/** The response model for the list of GuestConfiguration operations. */
export interface OperationListResult {
  readonly value?: readonly OperationEntity[];
}

/** Represents a configuration parameter. */
export interface ConfigurationParameter {
  readonly name?: string;
  readonly value?: string;
}

/** Represents the list of configuration parameters. */
export interface ConfigurationParameterList {
  readonly value?: readonly ConfigurationParameter[];
}

/** Guest configuration artifact navigation details. */
export interface GuestConfigurationNavigation {
  readonly configurationParameter?: ConfigurationParameterList;
  readonly kind?: "DSC" | string;
  readonly name?: string;
  readonly type?: string;
}

/** Properties of a guest configuration assignment object. */
export interface GuestConfigurationAssignmentProperties {
  readonly assignmentHash?: string;
  readonly complianceReason?: string;
  readonly complianceStatus?: "Compliant" | "NotCompliant" | "Pending" | string;
  readonly guestConfiguration?: GuestConfigurationNavigation;
  readonly latestReportId?: string;
  readonly location?: string;
  readonly provisioningState?: "Succeeded" | string;
}

/** Core ARM resource fields. */
export interface ArmResource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Guest configuration assignment: an association between a VM and guest configuration. */
export interface GuestConfigurationAssignment extends ArmResource {
  readonly properties?: GuestConfigurationAssignmentProperties;
}

/** The response of the list guest configuration assignment operation. */
export interface GuestConfigurationAssignmentList {
  readonly value?: readonly GuestConfigurationAssignment[];
}

/** Report for the guest configuration: compliance status, reason and more. */
export interface GuestConfigurationAssignmentReport {
  readonly configurationVersion?: string;
  readonly endTime?: string | null;
  readonly id?: string;
  readonly lastModifiedTime?: string;
  readonly rebootRequested?: "True" | "False" | string;
  readonly refreshMode?: "Push" | "Pull" | "Disabled" | string;
  readonly reportFormatVersion?: string;
  readonly reportId?: string;
  readonly startTime?: string | null;
  readonly status?: "Compliant" | "NotCompliant" | "Pending" | string;
  readonly type?: "Consistency" | "Initial" | string;
}

/** The response of the list guest configuration assignment report operation. */
export interface GuestConfigurationAssignmentReportList {
  readonly value?: readonly GuestConfigurationAssignmentReport[];
}

/** Constructor options for {@link GuestConfigurationClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-01-20-preview`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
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
  readonly signal?: AbortSignal;
}

/** Identifier of a guest configuration assignment on one virtual machine. */
export interface AssignmentScope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly vmName: string;
  readonly guestConfigurationAssignmentName: string;
}

/** Identifier of a single report of a guest configuration assignment. */
export interface ReportScope extends AssignmentScope {
  readonly reportId: string;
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
const DEFAULT_API_VERSION = "2018-01-20-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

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

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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
 * Typed client for the Azure Guest Configuration management API.
 *
 * @example
 * const client = new GuestConfigurationClient({ token: process.env.AZURE_TOKEN });
 * const operations = await client.listOperations();
 */
export class GuestConfigurationClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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

  /** `GET /providers/Microsoft.GuestConfiguration/operations` - list every REST operation. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.send<OperationListResult>("GET", "/providers/Microsoft.GuestConfiguration/operations", {
      signal: options.signal,
    });
  }

  /** `GET .../guestConfigurationAssignments/{guestConfigurationAssignmentName}`. */
  async getAssignment(
    scope: AssignmentScope,
    options: RequestOptions = {}
  ): Promise<GuestConfigurationAssignment> {
    return this.send<GuestConfigurationAssignment>("GET", this.assignmentPath(scope), {
      signal: options.signal,
    });
  }

  /** `PUT .../guestConfigurationAssignments/{guestConfigurationAssignmentName}`. */
  async createOrUpdateAssignment(
    scope: AssignmentScope,
    body: GuestConfigurationAssignment,
    options: RequestOptions = {}
  ): Promise<GuestConfigurationAssignment> {
    return this.send<GuestConfigurationAssignment>("PUT", this.assignmentPath(scope), {
      body,
      signal: options.signal,
    });
  }

  /** `GET .../guestConfigurationAssignments/{guestConfigurationAssignmentName}/reports`. */
  async listReports(
    scope: AssignmentScope,
    options: RequestOptions = {}
  ): Promise<GuestConfigurationAssignmentReportList> {
    return this.send<GuestConfigurationAssignmentReportList>("GET", `${this.assignmentPath(scope)}/reports`, {
      signal: options.signal,
    });
  }

  /** `GET .../guestConfigurationAssignments/{guestConfigurationAssignmentName}/reports/{reportId}`. */
  async getReport(
    scope: ReportScope,
    options: RequestOptions = {}
  ): Promise<GuestConfigurationAssignmentReport> {
    const path = `${this.assignmentPath(scope)}/reports/{reportId}`;
    return this.send<GuestConfigurationAssignmentReport>(
      "GET",
      fillPath(path, { reportId: scope.reportId }),
      { signal: options.signal }
    );
  }

  private assignmentPath(scope: AssignmentScope): string {
    return fillPath(ASSIGNMENT_PATH, {
      subscriptionId: scope.subscriptionId,
      resourceGroupName: scope.resourceGroupName,
      vmName: scope.vmName,
      guestConfigurationAssignmentName: scope.guestConfigurationAssignmentName,
    });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new GuestConfigurationClient(options)`. */
export function createClient(options: ClientOptions = {}): GuestConfigurationClient {
  return new GuestConfigurationClient(options);
}
