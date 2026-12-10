/**
 * Zero-dependency TypeScript SDK for the Azure Security Center Regulatory
 * Compliance Resource Provider
 * (`apisguru-apis-azure.com-security-regulatorycompliance-2019-01-01-preview-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/regulatoryComplianceStandards",
    operationId: "RegulatoryComplianceStandards_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/regulatoryComplianceStandards/{regulatoryComplianceStandardName}",
    operationId: "RegulatoryComplianceStandards_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/regulatoryComplianceStandards/{regulatoryComplianceStandardName}/regulatoryComplianceControls",
    operationId: "RegulatoryComplianceControls_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/regulatoryComplianceStandards/{regulatoryComplianceStandardName}/regulatoryComplianceControls/{regulatoryComplianceControlName}",
    operationId: "RegulatoryComplianceControls_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/regulatoryComplianceStandards/{regulatoryComplianceStandardName}/regulatoryComplianceControls/{regulatoryComplianceControlName}/regulatoryComplianceAssessments",
    operationId: "RegulatoryComplianceAssessments_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/regulatoryComplianceStandards/{regulatoryComplianceStandardName}/regulatoryComplianceControls/{regulatoryComplianceControlName}/regulatoryComplianceAssessments/{regulatoryComplianceAssessmentName}",
    operationId: "RegulatoryComplianceAssessments_Get",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Aggregative compliance state of a standard, control or assessment. */
export type ComplianceState = "Passed" | "Failed" | "Skipped" | "Unsupported";

/** Common Azure resource envelope fields. */
export interface AzureResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Properties of a regulatory compliance standard. */
export interface RegulatoryComplianceStandardProperties {
  readonly failedControls?: number;
  readonly passedControls?: number;
  readonly skippedControls?: number;
  readonly state?: ComplianceState;
  readonly unsupportedControls?: number;
}

/** Regulatory compliance standard details and state. */
export interface RegulatoryComplianceStandard extends AzureResource {
  readonly properties?: RegulatoryComplianceStandardProperties;
}

/** List of regulatory compliance standards response. */
export interface RegulatoryComplianceStandardList {
  readonly nextLink?: string;
  readonly value: readonly RegulatoryComplianceStandard[];
}

/** Properties of a regulatory compliance control. */
export interface RegulatoryComplianceControlProperties {
  readonly description?: string;
  readonly failedAssessments?: number;
  readonly passedAssessments?: number;
  readonly skippedAssessments?: number;
  readonly state?: ComplianceState;
}

/** Regulatory compliance control details and state. */
export interface RegulatoryComplianceControl extends AzureResource {
  readonly properties?: RegulatoryComplianceControlProperties;
}

/** List of regulatory compliance controls response. */
export interface RegulatoryComplianceControlList {
  readonly nextLink?: string;
  readonly value: readonly RegulatoryComplianceControl[];
}

/** Properties of a regulatory compliance assessment. */
export interface RegulatoryComplianceAssessmentProperties {
  readonly assessmentDetailsLink?: string;
  readonly assessmentType?: string;
  readonly description?: string;
  readonly failedResources?: number;
  readonly passedResources?: number;
  readonly skippedResources?: number;
  readonly state?: ComplianceState;
  readonly unsupportedResources?: number;
}

/** Regulatory compliance assessment details and state. */
export interface RegulatoryComplianceAssessment extends AzureResource {
  readonly properties?: RegulatoryComplianceAssessmentProperties;
}

/** List of regulatory compliance assessments response. */
export interface RegulatoryComplianceAssessmentList {
  readonly nextLink?: string;
  readonly value: readonly RegulatoryComplianceAssessment[];
}

/** Error details returned by the ARM error envelope. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
}

/** Error response structure. */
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

/** Options accepted by `RegulatoryComplianceStandards_List`. */
export interface StandardsListParams {
  subscriptionId: string;
  filter?: string;
  apiVersion?: string;
}

/** Options accepted by `RegulatoryComplianceStandards_Get`. */
export interface StandardGetParams {
  subscriptionId: string;
  regulatoryComplianceStandardName: string;
  apiVersion?: string;
}

/** Options accepted by `RegulatoryComplianceControls_List`. */
export interface ControlsListParams {
  subscriptionId: string;
  regulatoryComplianceStandardName: string;
  filter?: string;
  apiVersion?: string;
}

/** Options accepted by `RegulatoryComplianceControls_Get`. */
export interface ControlGetParams {
  subscriptionId: string;
  regulatoryComplianceStandardName: string;
  regulatoryComplianceControlName: string;
  apiVersion?: string;
}

/** Options accepted by `RegulatoryComplianceAssessments_List`. */
export interface AssessmentsListParams {
  subscriptionId: string;
  regulatoryComplianceStandardName: string;
  regulatoryComplianceControlName: string;
  filter?: string;
  apiVersion?: string;
}

/** Options accepted by `RegulatoryComplianceAssessments_Get`. */
export interface AssessmentGetParams {
  subscriptionId: string;
  regulatoryComplianceStandardName: string;
  regulatoryComplianceControlName: string;
  regulatoryComplianceAssessmentName: string;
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
 * Typed client for the Azure Security Center Regulatory Compliance RP.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const standards = await client.regulatoryComplianceStandardsList({ subscriptionId });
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

  /** `GET .../regulatoryComplianceStandards` — supported standards and their state. */
  async regulatoryComplianceStandardsList(
    params: StandardsListParams,
    options: RequestOptions = {}
  ): Promise<RegulatoryComplianceStandardList> {
    return this.request<RegulatoryComplianceStandardList>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
        "/providers/Microsoft.Security/regulatoryComplianceStandards",
      { "api-version": params.apiVersion ?? this.apiVersion, $filter: params.filter },
      options
    );
  }

  /** `GET .../regulatoryComplianceStandards/{name}` — details of one standard. */
  async regulatoryComplianceStandardsGet(
    params: StandardGetParams,
    options: RequestOptions = {}
  ): Promise<RegulatoryComplianceStandard> {
    return this.request<RegulatoryComplianceStandard>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
        "/providers/Microsoft.Security/regulatoryComplianceStandards/" +
        encodeSegment(params.regulatoryComplianceStandardName, "regulatoryComplianceStandardName"),
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET .../regulatoryComplianceControls` — controls of the selected standard. */
  async regulatoryComplianceControlsList(
    params: ControlsListParams,
    options: RequestOptions = {}
  ): Promise<RegulatoryComplianceControlList> {
    return this.request<RegulatoryComplianceControlList>(
      "GET",
      `${this.standardPath(params.subscriptionId, params.regulatoryComplianceStandardName)}` +
        "/regulatoryComplianceControls",
      { "api-version": params.apiVersion ?? this.apiVersion, $filter: params.filter },
      options
    );
  }

  /** `GET .../regulatoryComplianceControls/{name}` — details of one control. */
  async regulatoryComplianceControlsGet(
    params: ControlGetParams,
    options: RequestOptions = {}
  ): Promise<RegulatoryComplianceControl> {
    return this.request<RegulatoryComplianceControl>(
      "GET",
      `${this.controlPath(
        params.subscriptionId,
        params.regulatoryComplianceStandardName,
        params.regulatoryComplianceControlName
      )}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET .../regulatoryComplianceAssessments` — assessments mapped to a control. */
  async regulatoryComplianceAssessmentsList(
    params: AssessmentsListParams,
    options: RequestOptions = {}
  ): Promise<RegulatoryComplianceAssessmentList> {
    return this.request<RegulatoryComplianceAssessmentList>(
      "GET",
      `${this.controlPath(
        params.subscriptionId,
        params.regulatoryComplianceStandardName,
        params.regulatoryComplianceControlName
      )}/regulatoryComplianceAssessments`,
      { "api-version": params.apiVersion ?? this.apiVersion, $filter: params.filter },
      options
    );
  }

  /** `GET .../regulatoryComplianceAssessments/{name}` — details of one assessment. */
  async regulatoryComplianceAssessmentsGet(
    params: AssessmentGetParams,
    options: RequestOptions = {}
  ): Promise<RegulatoryComplianceAssessment> {
    return this.request<RegulatoryComplianceAssessment>(
      "GET",
      `${this.controlPath(
        params.subscriptionId,
        params.regulatoryComplianceStandardName,
        params.regulatoryComplianceControlName
      )}/regulatoryComplianceAssessments/` +
        encodeSegment(params.regulatoryComplianceAssessmentName, "regulatoryComplianceAssessmentName"),
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  private standardPath(subscriptionId: string, standardName: string): string {
    return (
      `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}` +
      "/providers/Microsoft.Security/regulatoryComplianceStandards/" +
      encodeSegment(standardName, "regulatoryComplianceStandardName")
    );
  }

  private controlPath(subscriptionId: string, standardName: string, controlName: string): string {
    return (
      `${this.standardPath(subscriptionId, standardName)}/regulatoryComplianceControls/` +
      encodeSegment(controlName, "regulatoryComplianceControlName")
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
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

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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
