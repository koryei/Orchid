/**
 * Zero-dependency TypeScript SDK for the AWS Application Cost Profiler API
 * (version 2020-09-10).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

/** Free-form JSON object used for request and response payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call overrides accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Pagination query parameters for ListReportDefinitions. */
export interface PaginationQuery {
  nextToken?: string;
  maxResults?: number;
}

/** Amazon S3 location where generated reports are written. */
export interface S3Location {
  bucket: string;
  prefix: string;
}

/** Amazon S3 location usage data is imported from. */
export interface SourceS3Location {
  bucket: string;
  key: string;
  region?: "ap-east-1" | "me-south-1" | "eu-south-1" | "af-south-1";
}

/** Cadence used to generate a report. */
export type ReportFrequency = "MONTHLY" | "DAILY" | "ALL";

/** Format of a generated report. */
export type ReportFormat = "CSV" | "PARQUET";

/** Request body for PutReportDefinition. */
export interface PutReportDefinitionRequest extends JsonObject {
  reportId: string;
  reportDescription: string;
  reportFrequency: ReportFrequency;
  format: ReportFormat;
  destinationS3Location: S3Location;
}

/** Request body for UpdateReportDefinition. */
export interface UpdateReportDefinitionRequest extends JsonObject {
  reportDescription: string;
  reportFrequency: ReportFrequency;
  format: ReportFormat;
  destinationS3Location: S3Location;
}

/** Request body for ImportApplicationUsage. */
export interface ImportApplicationUsageRequest extends JsonObject {
  sourceS3Location: SourceS3Location;
}

/** Result of DeleteReportDefinition. */
export interface DeleteReportDefinitionResult extends JsonObject {
  reportId?: string;
}

/** Result of GetReportDefinition. */
export interface GetReportDefinitionResult extends JsonObject {
  reportId: string;
  reportDescription: string;
  reportFrequency: ReportFrequency;
  format: ReportFormat;
  destinationS3Location: S3Location;
  createdAt: string;
  lastUpdated: string;
}

/** Result of PutReportDefinition and UpdateReportDefinition. */
export interface PutReportDefinitionResult extends JsonObject {
  reportId?: string;
}

/** Result of ImportApplicationUsage. */
export interface ImportApplicationUsageResult extends JsonObject {
  importId: string;
}

/** Configuration for {@link ApplicationCostProfilerClient}. */
export interface ApplicationCostProfilerClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class ApplicationCostProfilerApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApplicationCostProfilerApiError";
    this.status = status;
    this.body = body;
  }
}

/** Default region used when none is supplied. */
export const DEFAULT_REGION = "us-east-1";

/** Default service endpoint for {@link DEFAULT_REGION}. */
export const DEFAULT_BASE_URL = `https://application-cost-profiler.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function retryDelayMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? 0 : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "DELETE", path: "/reportDefinition/{reportId}", operationId: "DeleteReportDefinition" },
  { method: "GET", path: "/reportDefinition/{reportId}", operationId: "GetReportDefinition" },
  { method: "PUT", path: "/reportDefinition/{reportId}", operationId: "UpdateReportDefinition" },
  { method: "POST", path: "/importApplicationUsage", operationId: "ImportApplicationUsage" },
  { method: "GET", path: "/reportDefinition", operationId: "ListReportDefinitions" },
  { method: "POST", path: "/reportDefinition", operationId: "PutReportDefinition" },
] as const satisfies ReadonlyArray<EndpointSpec>;

/** One entry of {@link SDK_ENDPOINTS}. */
export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/**
 * Client for the AWS Application Cost Profiler REST API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in a
 * single private helper so each endpoint method stays a one-liner.
 */
export class ApplicationCostProfilerClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ApplicationCostProfilerClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://application-cost-profiler.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Fills `{name}` placeholders in a path template from `params`. */
  static fillPath(pathTemplate: string, params: Record<string, string>): string {
    return pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string> = {},
    query?: Record<string, unknown>
  ): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = ApplicationCostProfilerClient.fillPath(pathTemplate, pathParams);
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    if (query) {
      for (const [key, value] of Object.entries(query)) {
        if (value === undefined || value === null) continue;
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    options: {
      pathParams?: Record<string, string>;
      query?: Record<string, unknown>;
      body?: unknown;
      headers?: Record<string, string>;
      signal?: AbortSignal;
    } = {}
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, options.pathParams, options.query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          if (/[\r\n]/.test(value)) {
            throw new Error("Invalid CRLF sequence in header value");
          }
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelayMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new ApplicationCostProfilerApiError(
          `HTTP ${response.status} for ${method} ${pathTemplate}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof ApplicationCostProfilerApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(retryDelayMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  deleteReportDefinition(
    reportId: string,
    options?: RequestOptions
  ): Promise<DeleteReportDefinitionResult> {
    return this.request("DELETE", "/reportDefinition/{reportId}", {
      pathParams: { reportId },
      ...options,
    });
  }

  getReportDefinition(reportId: string, options?: RequestOptions): Promise<GetReportDefinitionResult> {
    return this.request("GET", "/reportDefinition/{reportId}", {
      pathParams: { reportId },
      ...options,
    });
  }

  updateReportDefinition(
    reportId: string,
    body: UpdateReportDefinitionRequest,
    options?: RequestOptions
  ): Promise<PutReportDefinitionResult> {
    return this.request("PUT", "/reportDefinition/{reportId}", {
      pathParams: { reportId },
      body,
      ...options,
    });
  }

  importApplicationUsage(
    body: ImportApplicationUsageRequest,
    options?: RequestOptions
  ): Promise<ImportApplicationUsageResult> {
    return this.request("POST", "/importApplicationUsage", { body, ...options });
  }

  listReportDefinitions(
    query: PaginationQuery = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("GET", "/reportDefinition", { query: { ...query }, ...options });
  }

  putReportDefinition(
    body: PutReportDefinitionRequest,
    options?: RequestOptions
  ): Promise<PutReportDefinitionResult> {
    return this.request("POST", "/reportDefinition", { body, ...options });
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: ApplicationCostProfilerClientConfig = {}
): ApplicationCostProfilerClient {
  return new ApplicationCostProfilerClient(config);
}
