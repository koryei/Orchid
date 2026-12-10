/**
 * Zero-dependency TypeScript SDK for the Azure Security Center assessments API
 * (`apisguru-apis-azure.com-security-assessments-2019-01-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Security Center assessments OpenAPI document. */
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

/** Programmatic code for the status of the assessment. */
export type AssessmentStatusCode = "Healthy" | "Unhealthy" | "NotApplicable";

/** OData expand values accepted by the get operation. */
export type ExpandEnum = "links" | "metadata";

/** Links relevant to the assessment. */
export interface AssessmentLinks {
  readonly azurePortalUri?: string;
}

/** The result of the assessment. */
export interface AssessmentStatus {
  readonly cause?: string;
  readonly code: AssessmentStatusCode | (string & {});
  readonly description?: string;
}

/** Details of the resource that was assessed. */
export interface ResourceDetails {
  readonly source: "Azure" | "OnPremise" | (string & {});
}

/** Describes properties of an assessment. */
export interface SecurityAssessmentProperties {
  readonly additionalData?: Readonly<Record<string, string>>;
  readonly displayName?: string;
  readonly links?: AssessmentLinks;
  readonly resourceDetails: ResourceDetails;
  readonly status: AssessmentStatus;
}

/** Security assessment on a resource. */
export interface SecurityAssessment {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: SecurityAssessmentProperties;
}

/** Page of a security assessments list. */
export interface SecurityAssessmentList {
  readonly nextLink?: string;
  readonly value?: readonly SecurityAssessment[];
}

/** Error details returned by the service. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
}

/** Error response structure. */
export interface ErrorResponse {
  readonly error?: ErrorDetails;
}

/** Parameters accepted by {@link SecurityAssessmentsClient.getAssessment}. */
export interface GetAssessmentParams {
  readonly expand?: ExpandEnum;
}

/** Constructor options for {@link SecurityAssessmentsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2019-01-01-preview`. */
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
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const PATH_LIKE_PARAMS: ReadonlySet<string> = new Set(["resourceId", "scope"]);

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

function encodeResourcePath(key: string, value: string): string {
  const segments: string[] = [];
  for (const part of value.split("/")) {
    if (part.length === 0) {
      continue;
    }
    if (part === "." || part === "..") {
      throw new Error("Path traversal segment rejected");
    }
    segments.push(encodeURIComponent(part));
  }
  if (segments.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return `/${segments.join("/")}`;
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

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return PATH_LIKE_PARAMS.has(key) ? encodeResourcePath(key, value) : encodeSegment(key, value);
  });
  return filled.replace(/\/{2,}/g, "/");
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
 * Typed client for the Azure Security Center assessments management API.
 *
 * @example
 * const client = new SecurityAssessmentsClient({ token: process.env.AZURE_TOKEN });
 * const assessment = await client.getAssessment(resourceId, assessmentName);
 */
export class SecurityAssessmentsClient {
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

  /** `DELETE /{resourceId}/providers/Microsoft.Security/assessments/{assessmentName}`. */
  async deleteAssessment(
    resourceId: string,
    assessmentName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath("/{resourceId}/providers/Microsoft.Security/assessments/{assessmentName}", {
      resourceId,
      assessmentName,
    });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /{resourceId}/providers/Microsoft.Security/assessments/{assessmentName}`. */
  async getAssessment(
    resourceId: string,
    assessmentName: string,
    params: GetAssessmentParams = {},
    options: RequestOptions = {}
  ): Promise<SecurityAssessment> {
    const path = fillPath("/{resourceId}/providers/Microsoft.Security/assessments/{assessmentName}", {
      resourceId,
      assessmentName,
    });
    return this.send<SecurityAssessment>("GET", path, {
      query: { "$expand": params.expand },
      signal: options.signal,
    });
  }

  /** `PUT /{resourceId}/providers/Microsoft.Security/assessments/{assessmentName}`. */
  async createOrUpdateAssessment(
    resourceId: string,
    assessmentName: string,
    body: SecurityAssessment,
    options: RequestOptions = {}
  ): Promise<SecurityAssessment> {
    const path = fillPath("/{resourceId}/providers/Microsoft.Security/assessments/{assessmentName}", {
      resourceId,
      assessmentName,
    });
    return this.send<SecurityAssessment>("PUT", path, { body, signal: options.signal });
  }

  /** `GET /{scope}/providers/Microsoft.Security/assessments`. */
  async listAssessments(scope: string, options: RequestOptions = {}): Promise<SecurityAssessmentList> {
    const path = fillPath("/{scope}/providers/Microsoft.Security/assessments", { scope });
    return this.send<SecurityAssessmentList>("GET", path, { signal: options.signal });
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

/** Convenience factory mirroring `new SecurityAssessmentsClient(options)`. */
export function createClient(options: ClientOptions = {}): SecurityAssessmentsClient {
  return new SecurityAssessmentsClient(options);
}
