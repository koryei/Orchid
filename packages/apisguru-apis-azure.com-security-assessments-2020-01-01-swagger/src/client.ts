/**
 * Zero-dependency TypeScript SDK for the Azure Security Center assessments API
 * (`apisguru-apis-azure.com-security-assessments-2020-01-01-swagger`).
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
    method: "DELETE",
    path: "/{resourceId}/providers/Microsoft.Security/assessments/{assessmentName}",
    operationId: "Assessments_Delete",
  },
  {
    method: "GET",
    path: "/{resourceId}/providers/Microsoft.Security/assessments/{assessmentName}",
    operationId: "Assessments_Get",
  },
  {
    method: "PUT",
    path: "/{resourceId}/providers/Microsoft.Security/assessments/{assessmentName}",
    operationId: "Assessments_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Security/assessments",
    operationId: "Assessments_List",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** OData expand values supported by the assessments API. */
export type ExpandAssessments = "links" | "metadata";

/** Base shape of every Azure Resource Manager resource. */
export interface ArmResource {
  id?: string;
  name?: string;
  type?: string;
}

/** Links relevant to the assessment. */
export interface AssessmentLinks {
  azurePortalUri?: string;
}

/** Programmatic code for the status of the assessment. */
export type AssessmentStatusCode = "Healthy" | "Unhealthy" | "NotApplicable";

/** The result of the assessment. */
export interface AssessmentStatus {
  cause?: string;
  code: AssessmentStatusCode;
  description?: string;
}

/** Data regarding 3rd party partner integration. */
export interface SecurityAssessmentPartnerData {
  secret?: string;
}

/** Describes the partner that created the assessment. */
export interface AssessmentPartner {
  partnerName?: string;
  productName?: string;
  secret?: string;
}

/** Details of the resource that was assessed. */
export interface ResourceDetails {
  source: "Azure" | "OnPremise";
  [key: string]: unknown;
}

/** Describes properties of an assessment metadata. */
export interface AssessmentMetadata {
  assessmentType?: "BuiltIn" | "CustomPolicy" | "CustomerManaged" | "VerifiedPartner";
  category?: ("Compute" | "Networking" | "Data" | "IdentityAndAccess" | "IoT")[];
  description?: string;
  displayName: string;
  implementationEffort?: "Low" | "Moderate" | "High";
  partnerData?: AssessmentPartner;
  policyDefinitionId?: string;
  preview?: boolean;
  remediationDescription?: string;
  severity: "Low" | "Medium" | "High";
  threats?: (
    | "accountBreach"
    | "dataExfiltration"
    | "dataSpillage"
    | "maliciousInsider"
    | "elevationOfPrivilege"
    | "threatResistance"
    | "missingCoverage"
    | "denialOfService"
  )[];
  userImpact?: "Low" | "Moderate" | "High";
}

/** Describes properties of an assessment. */
export interface SecurityAssessmentProperties {
  additionalData?: Record<string, string>;
  displayName?: string;
  links?: AssessmentLinks;
  metadata?: AssessmentMetadata;
  partnersData?: SecurityAssessmentPartnerData;
  resourceDetails: ResourceDetails;
  status: AssessmentStatus;
}

/** Security assessment on a resource. */
export interface SecurityAssessment extends ArmResource {
  properties?: SecurityAssessmentProperties;
}

/** Page of a security assessments list. */
export interface SecurityAssessmentList {
  nextLink?: string;
  value?: SecurityAssessment[];
}

/** Error details. */
export interface ErrorDetails {
  code?: string;
  message?: string;
}

/** Error response structure. */
export interface ErrorResponse {
  error?: ErrorDetails;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2020-01-01`. */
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

/** Options accepted by `Assessments_Get`. */
export interface GetAssessmentParams {
  resourceId: string;
  assessmentName: string;
  expand?: ExpandAssessments;
}

/** Options accepted by `Assessments_Delete`. */
export interface DeleteAssessmentParams {
  resourceId: string;
  assessmentName: string;
}

/** Options accepted by `Assessments_CreateOrUpdate`. */
export interface CreateOrUpdateAssessmentParams {
  resourceId: string;
  assessmentName: string;
  body: SecurityAssessment;
}

/** Options accepted by `Assessments_List`. */
export interface ListAssessmentsParams {
  scope: string;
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
const DEFAULT_API_VERSION = "2020-01-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (raw.includes("..") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function encodeResourcePath(value: string): string {
  return value
    .split("/")
    .filter((segment) => segment.length > 0)
    .map((segment) => encodeSegment(segment))
    .join("/");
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
 * Typed client for the Azure Security Center assessments API.
 *
 * @example
 * const client = new OrchidClient();
 * const assessment = await client.getAssessment({
 *   resourceId: "/subscriptions/{id}/resourceGroups/myRg/providers/Microsoft.Compute/virtualMachineScaleSets/vmss2",
 *   assessmentName: "21300918-b2e3-0346-785f-c77ff57d243b",
 *   expand: "links",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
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

  /** `DELETE /{resourceId}/providers/Microsoft.Security/assessments/{assessmentName}`. */
  async deleteAssessment(params: DeleteAssessmentParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.assessmentPath(params.resourceId, params.assessmentName), {}, undefined, options);
  }

  /** `GET /{resourceId}/providers/Microsoft.Security/assessments/{assessmentName}`. */
  async getAssessment(params: GetAssessmentParams, options: RequestOptions = {}): Promise<SecurityAssessment> {
    return this.request<SecurityAssessment>(
      "GET",
      this.assessmentPath(params.resourceId, params.assessmentName),
      { $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PUT /{resourceId}/providers/Microsoft.Security/assessments/{assessmentName}`. */
  async createOrUpdateAssessment(
    params: CreateOrUpdateAssessmentParams,
    options: RequestOptions = {}
  ): Promise<SecurityAssessment> {
    return this.request<SecurityAssessment>(
      "PUT",
      this.assessmentPath(params.resourceId, params.assessmentName),
      {},
      params.body,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.Security/assessments` — list assessments inside a scope. */
  async listAssessments(params: ListAssessmentsParams, options: RequestOptions = {}): Promise<SecurityAssessmentList> {
    return this.request<SecurityAssessmentList>(
      "GET",
      `/${encodeResourcePath(params.scope)}/providers/Microsoft.Security/assessments`,
      {},
      undefined,
      options
    );
  }

  private assessmentPath(resourceId: string, assessmentName: string): string {
    return `/${encodeResourcePath(resourceId)}/providers/Microsoft.Security/assessments/${encodeSegment(assessmentName)}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
