/**
 * Zero-dependency TypeScript SDK for the Azure Security Center assessment
 * metadata API (`apisguru-apis-azure.com-security-assessmentmetadata-2020-01-01-swagger`).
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
    path: "/providers/Microsoft.Security/assessmentMetadata",
    operationId: "AssessmentsMetadata_List",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Security/assessmentMetadata/{assessmentMetadataName}",
    operationId: "AssessmentsMetadata_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/assessmentMetadata",
    operationId: "AssessmentsMetadataSubscription_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/assessmentMetadata/{assessmentMetadataName}",
    operationId: "AssessmentsMetadataSubscription_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/assessmentMetadata/{assessmentMetadataName}",
    operationId: "AssessmentsMetadataSubscription_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/assessmentMetadata/{assessmentMetadataName}",
    operationId: "AssessmentsMetadataSubscription_Create",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The assessment type discriminator. */
export type AssessmentType = "BuiltIn" | "CustomPolicy" | "CustomerManaged" | "VerifiedPartner";

/** The category of resource at risk when the assessment is unhealthy. */
export type AssessmentCategory = "Compute" | "Networking" | "Data" | "IdentityAndAccess" | "IoT";

/** The implementation effort required to remediate an assessment. */
export type ImplementationEffort = "Low" | "Moderate" | "High";

/** The severity level of an assessment. */
export type AssessmentSeverity = "Low" | "Medium" | "High";

/** The user impact of an assessment. */
export type UserImpact = "Low" | "Moderate" | "High";

/** The threats impact of an assessment. */
export type AssessmentThreat =
  | "accountBreach"
  | "dataExfiltration"
  | "dataSpillage"
  | "maliciousInsider"
  | "elevationOfPrivilege"
  | "threatResistance"
  | "missingCoverage"
  | "denialOfService";

/** Base shape of every Azure Resource Manager resource. */
export interface ArmResource {
  id?: string;
  name?: string;
  type?: string;
}

/** Describes the partner that created the assessment. */
export interface SecurityAssessmentMetadataPartnerData {
  partnerName?: string;
  productName?: string;
  secret?: string;
}

/** Describes properties of an assessment metadata. */
export interface SecurityAssessmentMetadataProperties {
  assessmentType: AssessmentType;
  category?: AssessmentCategory[];
  description?: string;
  displayName: string;
  implementationEffort?: ImplementationEffort;
  partnerData?: SecurityAssessmentMetadataPartnerData;
  policyDefinitionId?: string;
  preview?: boolean;
  remediationDescription?: string;
  severity: AssessmentSeverity;
  threats?: AssessmentThreat[];
  userImpact?: UserImpact;
}

/** Security assessment metadata. */
export interface SecurityAssessmentMetadata extends ArmResource {
  properties?: SecurityAssessmentMetadataProperties;
}

/** List of security assessment metadata. */
export interface SecurityAssessmentMetadataList {
  nextLink?: string;
  value?: SecurityAssessmentMetadata[];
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
  /** Default subscription id used by subscription-scoped operations. */
  subscriptionId?: string;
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

/** Options accepted by the paged list operations. */
export interface ListParams {
  subscriptionId?: string;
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
 * Typed client for the Azure Security Center assessment metadata API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const metadata = await client.listAssessmentMetadata();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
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

  private subscriptionOf(subscriptionId: string | undefined): string {
    const resolved = subscriptionId ?? this.subscriptionId;
    if (!resolved) {
      throw new Error("Missing required path parameter: subscriptionId");
    }
    return resolved;
  }

  private metadataPath(assessmentMetadataName: string): string {
    return `/providers/Microsoft.Security/assessmentMetadata/${encodeSegment(assessmentMetadataName)}`;
  }

  private subscriptionMetadataPath(subscriptionId: string, assessmentMetadataName: string): string {
    return `/subscriptions/${encodeSegment(
      subscriptionId
    )}/providers/Microsoft.Security/assessmentMetadata/${encodeSegment(assessmentMetadataName)}`;
  }

  /** `GET /providers/Microsoft.Security/assessmentMetadata` — list all assessment metadata. */
  async listAssessmentMetadata(options: RequestOptions = {}): Promise<SecurityAssessmentMetadataList> {
    return this.request<SecurityAssessmentMetadataList>(
      "GET",
      "/providers/Microsoft.Security/assessmentMetadata",
      {},
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.Security/assessmentMetadata/{assessmentMetadataName}`. */
  async getAssessmentMetadata(
    assessmentMetadataName: string,
    options: RequestOptions = {}
  ): Promise<SecurityAssessmentMetadata> {
    return this.request<SecurityAssessmentMetadata>(
      "GET",
      this.metadataPath(assessmentMetadataName),
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/assessmentMetadata`. */
  async listSubscriptionAssessmentMetadata(
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<SecurityAssessmentMetadataList> {
    const sub = this.subscriptionOf(params.subscriptionId);
    return this.request<SecurityAssessmentMetadataList>(
      "GET",
      `/subscriptions/${encodeSegment(sub)}/providers/Microsoft.Security/assessmentMetadata`,
      {},
      undefined,
      options
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Security/assessmentMetadata/{assessmentMetadataName}`. */
  async deleteSubscriptionAssessmentMetadata(
    assessmentMetadataName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const sub = this.subscriptionOf(subscriptionId);
    await this.request<unknown>(
      "DELETE",
      this.subscriptionMetadataPath(sub, assessmentMetadataName),
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/assessmentMetadata/{assessmentMetadataName}`. */
  async getSubscriptionAssessmentMetadata(
    assessmentMetadataName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<SecurityAssessmentMetadata> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<SecurityAssessmentMetadata>(
      "GET",
      this.subscriptionMetadataPath(sub, assessmentMetadataName),
      {},
      undefined,
      options
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Security/assessmentMetadata/{assessmentMetadataName}`. */
  async createSubscriptionAssessmentMetadata(
    assessmentMetadataName: string,
    body: SecurityAssessmentMetadata,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<SecurityAssessmentMetadata> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<SecurityAssessmentMetadata>(
      "PUT",
      this.subscriptionMetadataPath(sub, assessmentMetadataName),
      {},
      body,
      options
    );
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
