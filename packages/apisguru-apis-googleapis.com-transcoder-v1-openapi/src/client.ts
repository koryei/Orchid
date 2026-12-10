/**
 * Zero-dependency TypeScript SDK for the Google Cloud Transcoder API (v1).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */
import {
  commonQuery,
  computeBackoffMs,
  delay,
  isRetryableStatus,
  sanitizeHeaderValue,
  type GoogleApiParams,
  type QueryValue,
} from "./http.js";
import { renderPath } from "./path.js";

export type { GoogleApiParams } from "./http.js";

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Input {
  key?: string;
  uri?: string;
  preprocessingConfig?: Record<string, unknown>;
}

export interface Output {
  uri?: string;
}

export interface PubsubDestination {
  topic?: string;
}

export interface Manifest {
  fileName?: string;
  type?: "MANIFEST_TYPE_UNSPECIFIED" | "HLS" | "DASH" | string;
  muxStreams?: string[];
  dash?: Record<string, unknown>;
}

export interface MuxStream {
  key?: string;
  fileName?: string;
  container?: string;
  elementaryStreams?: string[];
  encryptionId?: string;
  fmp4?: Record<string, unknown>;
  segmentSettings?: Record<string, unknown>;
}

export interface JobConfig {
  adBreaks?: Array<Record<string, unknown>>;
  editList?: Array<Record<string, unknown>>;
  elementaryStreams?: Array<Record<string, unknown>>;
  encryptions?: Array<Record<string, unknown>>;
  inputs?: Input[];
  manifests?: Manifest[];
  muxStreams?: MuxStream[];
  output?: Output;
  overlays?: Array<Record<string, unknown>>;
  pubsubDestination?: PubsubDestination;
  spriteSheets?: Array<Record<string, unknown>>;
}

export interface Status {
  code?: number;
  message?: string;
  details?: Array<Record<string, unknown>>;
}

export type Empty = Record<string, never>;

export interface JobTemplate {
  name?: string;
  labels?: Record<string, string>;
  config?: JobConfig;
}

export interface Job {
  name?: string;
  inputUri?: string;
  outputUri?: string;
  templateId?: string;
  config?: JobConfig;
  labels?: Record<string, string>;
  mode?: "PROCESSING_MODE_UNSPECIFIED" | "PROCESSING_MODE_INTERACTIVE" | "PROCESSING_MODE_BATCH" | string;
  optimization?: "OPTIMIZATION_STRATEGY_UNSPECIFIED" | "AUTODETECT" | "DISABLED" | string;
  state?: "PROCESSING_STATE_UNSPECIFIED" | "PENDING" | "RUNNING" | "SUCCEEDED" | "FAILED" | string;
  createTime?: string;
  startTime?: string;
  endTime?: string;
  ttlAfterCompletionDays?: number;
  batchModePriority?: number;
  error?: Status;
}

export interface ListJobTemplatesResponse {
  jobTemplates?: JobTemplate[];
  nextPageToken?: string;
  unreachable?: string[];
}

export interface ListJobsResponse {
  jobs?: Job[];
  nextPageToken?: string;
  unreachable?: string[];
}

export interface ListParams extends GoogleApiParams {
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
}

export interface RequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
  params?: GoogleApiParams;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  accessToken?: string;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "DELETE", path: "/v1/{name}", operationId: "transcoder.projects.locations.jobTemplates.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "transcoder.projects.locations.jobTemplates.get" },
  { method: "GET", path: "/v1/{parent}/jobTemplates", operationId: "transcoder.projects.locations.jobTemplates.list" },
  { method: "POST", path: "/v1/{parent}/jobTemplates", operationId: "transcoder.projects.locations.jobTemplates.create" },
  { method: "GET", path: "/v1/{parent}/jobs", operationId: "transcoder.projects.locations.jobs.list" },
  { method: "POST", path: "/v1/{parent}/jobs", operationId: "transcoder.projects.locations.jobs.create" },
];

export const DEFAULT_BASE_URL = "https://transcoder.googleapis.com";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, QueryValue>): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

interface RequestSpec {
  method: string;
  path: string;
  query: Record<string, QueryValue>;
  body?: unknown;
  options?: RequestOptions;
}

export class TranscoderClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly accessToken: string | undefined;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.accessToken = options.accessToken;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  private async request<T>(spec: RequestSpec): Promise<T> {
    const url = buildUrl(this.baseUrl, spec.path, { ...commonQuery(spec.options?.params), ...spec.query });
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers({ Accept: "application/json" });
      if (this.accessToken) {
        headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
      }
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(spec.options?.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (spec.body !== undefined) {
        headers.set("Content-Type", "application/json");
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      spec.options?.signal?.addEventListener("abort", onAbort);
      try {
        const response = await this.fetchFn(url, {
          method: spec.method,
          headers,
          body: spec.body === undefined ? undefined : JSON.stringify(spec.body),
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (isRetryableStatus(response.status) && attempt < this.maxRetries) {
          await delay(computeBackoffMs(attempt, this.baseDelayMs, response.headers.get("Retry-After")));
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(computeBackoffMs(attempt, this.baseDelayMs));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        spec.options?.signal?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Deletes a job template. `DELETE /v1/{name}` */
  async deleteJobTemplate(name: string, options?: RequestOptions & { allowMissing?: boolean }): Promise<Empty> {
    return this.request<Empty>({
      method: "DELETE",
      path: renderPath("/v1/{name}", { name }),
      query: { allowMissing: options?.allowMissing },
      options,
    });
  }

  /** Returns the job template data. `GET /v1/{name}` */
  async getJobTemplate(name: string, options?: RequestOptions): Promise<JobTemplate> {
    return this.request<JobTemplate>({
      method: "GET",
      path: renderPath("/v1/{name}", { name }),
      query: {},
      options,
    });
  }

  /** Lists job templates in the specified region. `GET /v1/{parent}/jobTemplates` */
  async listJobTemplates(parent: string, options?: RequestOptions & ListParams): Promise<ListJobTemplatesResponse> {
    return this.request<ListJobTemplatesResponse>({
      method: "GET",
      path: renderPath("/v1/{parent}/jobTemplates", { parent }),
      query: {
        filter: options?.filter,
        orderBy: options?.orderBy,
        pageSize: options?.pageSize,
        pageToken: options?.pageToken,
      },
      options,
    });
  }

  /** Creates a job template in the specified region. `POST /v1/{parent}/jobTemplates` */
  async createJobTemplate(
    parent: string,
    body: JobTemplate,
    options?: RequestOptions & { jobTemplateId?: string },
  ): Promise<JobTemplate> {
    return this.request<JobTemplate>({
      method: "POST",
      path: renderPath("/v1/{parent}/jobTemplates", { parent }),
      query: { jobTemplateId: options?.jobTemplateId },
      body,
      options,
    });
  }

  /** Lists jobs in the specified region. `GET /v1/{parent}/jobs` */
  async listJobs(parent: string, options?: RequestOptions & ListParams): Promise<ListJobsResponse> {
    return this.request<ListJobsResponse>({
      method: "GET",
      path: renderPath("/v1/{parent}/jobs", { parent }),
      query: {
        filter: options?.filter,
        orderBy: options?.orderBy,
        pageSize: options?.pageSize,
        pageToken: options?.pageToken,
      },
      options,
    });
  }

  /** Creates a job in the specified region. `POST /v1/{parent}/jobs` */
  async createJob(parent: string, body: Job, options?: RequestOptions): Promise<Job> {
    return this.request<Job>({
      method: "POST",
      path: renderPath("/v1/{parent}/jobs", { parent }),
      query: {},
      body,
      options,
    });
  }
}

export function createClient(options: ClientOptions = {}): TranscoderClient {
  return new TranscoderClient(options);
}
