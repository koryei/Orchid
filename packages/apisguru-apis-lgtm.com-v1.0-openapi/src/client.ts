/**
 * Zero-dependency TypeScript SDK for the LGTM API v1.0
 * (`apisguru-apis-lgtm.com-v1.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the LGTM OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/", operationId: "getVersion" },
  { method: "GET", path: "/openapi", operationId: "getSpec" },
  { method: "GET", path: "/analyses/{analysis-id}", operationId: "getAnalysis" },
  { method: "GET", path: "/analyses/{analysis-id}/alerts", operationId: "getAlerts" },
  { method: "POST", path: "/analyses/{project-id}", operationId: "requestAnalysis" },
  { method: "GET", path: "/analyses/{project-id}/commits/{commit-id}", operationId: "getAnalysisForCommit" },
  { method: "POST", path: "/codereviews/{project-id}", operationId: "requestReview" },
  { method: "GET", path: "/codereviews/{review-id}", operationId: "getCodeReview" },
  { method: "GET", path: "/issues/{project-id}/{alert-key}", operationId: "getIssue" },
  { method: "GET", path: "/operations/{operation-id}", operationId: "getOperation" },
  { method: "GET", path: "/projects", operationId: "getProjects" },
  { method: "POST", path: "/projects", operationId: "addProject" },
  { method: "DELETE", path: "/projects/{project-id}", operationId: "deleteProject" },
  { method: "GET", path: "/projects/{project-id}", operationId: "getProject" },
  {
    method: "GET",
    path: "/projects/{project-id}/settings/analysis-configuration",
    operationId: "getProjectConfig",
  },
  {
    method: "PUT",
    path: "/projects/{project-id}/settings/analysis-configuration",
    operationId: "setProjectConfig",
  },
  { method: "GET", path: "/projects/{provider}/{org}/{name}", operationId: "getProjectByUrlIdentifier" },
  { method: "POST", path: "/queryjobs", operationId: "createQueryJob" },
  { method: "GET", path: "/queryjobs/{queryjob-id}", operationId: "getQueryJob" },
  { method: "GET", path: "/queryjobs/{queryjob-id}/results", operationId: "getQueryJobResultsOverview" },
  {
    method: "GET",
    path: "/queryjobs/{queryjob-id}/results/{project-id}",
    operationId: "getQueryJobResultsForProject",
  },
  { method: "DELETE", path: "/snapshots/uploads/{session-id}", operationId: "abortUpload" },
  { method: "POST", path: "/snapshots/uploads/{session-id}", operationId: "completeUpload" },
  { method: "PUT", path: "/snapshots/uploads/{session-id}", operationId: "uploadPart" },
  { method: "GET", path: "/snapshots/{project-id}/{language}", operationId: "getSnapshot" },
  { method: "POST", path: "/snapshots/{project-id}/{language}", operationId: "initSnapshotUpload" },
  { method: "GET", path: "/system/health", operationId: "getHealth" },
  { method: "GET", path: "/system/metrics", operationId: "getMetrics" },
  { method: "GET", path: "/system/metrics/{metric-id}", operationId: "getMetric" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter (arrays repeat the parameter). */
export type QueryValue = string | number | boolean | null | undefined | readonly string[] | readonly number[];

/** Query-string parameters keyed by their wire name. */
export type QueryParams = Record<string, QueryValue>;

/** Binary or textual request body content (both are valid `BodyInit` values). */
export type BodyContent = string | ArrayBuffer;

/** A request body sent by the SDK. */
export interface RequestPayload {
  readonly content: BodyContent;
  readonly contentType: string;
}

/** Constructor options for {@link LgtmClient}. */
export interface ClientOptions {
  /** API root, defaults to the server declared in the OpenAPI document. */
  baseUrl?: string;
  /** Bearer access token sent as `Authorization: Bearer <token>`. */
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

/** Version information of the API. */
export interface Version {
  readonly apiVersion?: string;
}

/** A project on LGTM. */
export interface Project {
  readonly id?: number;
  readonly name?: string;
  readonly url?: string;
  readonly "url-identifier"?: string;
}

/** Per-language statistics of a project. */
export interface LanguageStats {
  readonly alerts?: number;
  readonly "analysis-date"?: string;
  readonly "commit-date"?: string;
  readonly "commit-id"?: string;
  readonly language?: string;
  readonly lines?: number;
  readonly status?: "success" | "failure" | "pending";
}

/** Language statistics extended with a project grade. */
export interface ProjectLanguageStats extends LanguageStats {
  readonly grade?: "A+" | "A" | "B" | "C" | "D" | "E";
}

/** Project information extended with per-language details. */
export interface ProjectDetails extends Project {
  readonly languages?: readonly ProjectLanguageStats[];
}

/** A page of projects. */
export interface ProjectList {
  readonly data?: readonly Project[];
  readonly nextPageUrl?: string;
}

/** Summary of an analysis. */
export interface Analysis {
  readonly "commit-id"?: string;
  readonly id?: string;
  readonly languages?: readonly LanguageStats[];
  readonly "log-url"?: string;
  readonly project?: Project;
  readonly "results-url"?: string;
}

/** Long-running operation tracking data. */
export interface Operation {
  readonly id?: number;
  readonly status?: "pending" | "done";
  readonly "task-result"?: Analysis | CodeReview | QueryJob;
  readonly "task-result-url"?: string;
  readonly "task-type"?: "analysis" | "codereview" | "queryjob";
  readonly uploads?: Record<string, UploadSession>;
}

/** Result of a code review. */
export interface CodeReview {
  readonly id?: string;
  readonly languages?: readonly Record<string, unknown>[];
  readonly "results-url"?: string;
  readonly status?: "pending" | "failure" | "success";
  readonly "status-message"?: string;
}

/** Statistics for a query job. */
export interface QueryJobStats {
  readonly failed?: number;
  readonly pending?: number;
  readonly "success-with-result"?: number;
  readonly "success-without-result"?: number;
  readonly successful?: number;
}

/** Status of a query job. */
export interface QueryJob {
  readonly id?: string;
  readonly "result-url"?: string;
  readonly stats?: QueryJobStats;
}

/** Summary of the results of a query job. */
export interface QueryJobResultsOverview {
  readonly data?: readonly Record<string, unknown>[];
  readonly next?: string;
}

/** Results of a query job for a single project. */
export interface QueryJobProjectResults {
  readonly columns?: readonly string[];
  readonly data?: readonly (readonly Record<string, unknown>[])[];
  readonly next?: string;
  readonly project?: Project;
}

/** Upload session for a database snapshot. */
export interface UploadSession {
  readonly id?: string;
  readonly url?: string;
}

/** Health of the application. */
export interface Health {
  readonly description?: string;
  readonly details?: Record<string, Health>;
  readonly status?: "UNKNOWN" | "UP" | "DOWN";
}

/** A named metric available for download. */
export interface MetricName {
  readonly description?: string;
  readonly "metric-id"?: string;
}

/** The list of available metrics. */
export interface MetricsList {
  readonly data?: readonly MetricName[];
}

/** A single measurement of a metric. */
export interface Measurement {
  readonly timestamp?: string;
  readonly value?: number;
}

/** Time series values of a metric. */
export interface Metric {
  readonly measurements?: readonly Measurement[];
  readonly "metric-id"?: string;
}

const DEFAULT_BASE_URL = "https://lgtm.com/api/v1.0";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Extras accepted by the internal request helper. */
interface RequestExtras {
  readonly payload?: RequestPayload;
  readonly accept?: string;
  readonly redirect?: RequestRedirect;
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

/** Substitute `{name}` path parameters with URL-encoded values. */
export function fillPath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(String(value));
  });
}

function appendParam(params: URLSearchParams, key: string, value: QueryValue): void {
  if (value === undefined || value === null || value === "") {
    return;
  }
  if (typeof value === "object") {
    for (const item of value) {
      params.append(key, String(item));
    }
    return;
  }
  params.set(key, String(value));
}

/**
 * Typed client for the LGTM API.
 *
 * @example
 * const client = new LgtmClient({ token: process.env.LGTM_TOKEN });
 * const projects = await client.getProjects({ limit: 10 });
 */
export class LgtmClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: QueryParams): URL {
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
      appendParam(url.searchParams, key, value);
    }
    return url;
  }

  /** `GET /` — version information. */
  async getVersion(options: RequestOptions = {}): Promise<Version> {
    return this.json<Version>("GET", "/", {}, options);
  }

  /** `GET /openapi` — the API specification. */
  async getSpec(options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.json<Record<string, unknown>>("GET", "/openapi", {}, options);
  }

  /** `GET /analyses/{analysis-id}` — analysis summary. */
  async getAnalysis(analysisId: string, options: RequestOptions = {}): Promise<Analysis> {
    return this.json<Analysis>("GET", fillPath("/analyses/{analysis-id}", { "analysis-id": analysisId }), {}, options);
  }

  /** `GET /analyses/{analysis-id}/alerts` — detailed alert information. */
  async getAlerts(
    analysisId: string,
    params: { sarifVersion?: string; excludedFiles?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      fillPath("/analyses/{analysis-id}/alerts", { "analysis-id": analysisId }),
      { "sarif-version": params.sarifVersion, "excluded-files": params.excludedFiles },
      options,
      { accept: "application/sarif+json" }
    );
  }

  /** `POST /analyses/{project-id}` — run analysis of a commit. */
  async requestAnalysis(
    projectId: number,
    params: { commit: string; language?: readonly string[] },
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.json<Operation>(
      "POST",
      fillPath("/analyses/{project-id}", { "project-id": projectId }),
      { commit: params.commit, language: params.language },
      options
    );
  }

  /** `GET /analyses/{project-id}/commits/{commit-id}` — analysis summary for a commit. */
  async getAnalysisForCommit(
    projectId: number,
    commitId: string,
    options: RequestOptions = {}
  ): Promise<Analysis> {
    const path = fillPath("/analyses/{project-id}/commits/{commit-id}", {
      "project-id": projectId,
      "commit-id": commitId,
    });
    return this.json<Analysis>("GET", path, {}, options);
  }

  /** `POST /codereviews/{project-id}` — run a code review for a patch. */
  async requestReview(
    projectId: number,
    params: {
      base: string;
      externalId: number;
      reviewUrl?: string;
      callbackUrl?: string;
      callbackSecret?: string;
      patch: BodyContent;
    },
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.json<Operation>(
      "POST",
      fillPath("/codereviews/{project-id}", { "project-id": projectId }),
      {
        base: params.base,
        "external-id": params.externalId,
        "review-url": params.reviewUrl,
        "callback-url": params.callbackUrl,
        "callback-secret": params.callbackSecret,
      },
      options,
      { content: params.patch, contentType: "application/octet-stream" }
    );
  }

  /** `GET /codereviews/{review-id}` — results of a code review. */
  async getCodeReview(reviewId: string, options: RequestOptions = {}): Promise<CodeReview[]> {
    return this.json<CodeReview[]>(
      "GET",
      fillPath("/codereviews/{review-id}", { "review-id": reviewId }),
      {},
      options
    );
  }

  /** `GET /issues/{project-id}/{alert-key}` — alert information for an issue in SARIF form. */
  async getIssue(projectId: number, alertKey: string, options: RequestOptions = {}): Promise<unknown> {
    const path = fillPath("/issues/{project-id}/{alert-key}", {
      "project-id": projectId,
      "alert-key": alertKey,
    });
    return this.json<unknown>("GET", path, {}, options);
  }

  /** `GET /operations/{operation-id}` — operation status. */
  async getOperation(operationId: number, options: RequestOptions = {}): Promise<Operation> {
    return this.json<Operation>(
      "GET",
      fillPath("/operations/{operation-id}", { "operation-id": operationId }),
      {},
      options
    );
  }

  /** `GET /projects` — list projects. */
  async getProjects(
    params: { limit?: number; start?: string } = {},
    options: RequestOptions = {}
  ): Promise<ProjectList> {
    return this.json<ProjectList>("GET", "/projects", { limit: params.limit, start: params.start }, options);
  }

  /** `POST /projects` — add a project to LGTM. */
  async addProject(
    params: {
      repository: string;
      language?: readonly string[];
      mode?: "full" | "sparse" | "upload";
      commit?: string;
      date?: string;
      workerLabel?: readonly string[];
      lgtmYml?: string;
    },
    options: RequestOptions = {}
  ): Promise<Operation> {
    const payload =
      params.lgtmYml === undefined ? undefined : { content: params.lgtmYml, contentType: "application/x-yaml" };
    return this.json<Operation>(
      "POST",
      "/projects",
      {
        repository: params.repository,
        language: params.language,
        mode: params.mode,
        commit: params.commit,
        date: params.date,
        "worker-label": params.workerLabel,
      },
      options,
      payload
    );
  }

  /** `DELETE /projects/{project-id}` — delete a project. */
  async deleteProject(projectId: number, options: RequestOptions = {}): Promise<ProjectDetails> {
    return this.json<ProjectDetails>(
      "DELETE",
      fillPath("/projects/{project-id}", { "project-id": projectId }),
      {},
      options
    );
  }

  /** `GET /projects/{project-id}` — project summary by numeric identifier. */
  async getProject(projectId: number, options: RequestOptions = {}): Promise<ProjectDetails> {
    return this.json<ProjectDetails>(
      "GET",
      fillPath("/projects/{project-id}", { "project-id": projectId }),
      {},
      options
    );
  }

  /** `GET /projects/{project-id}/settings/analysis-configuration` — project configuration. */
  async getProjectConfig(
    projectId: number,
    params: { source?: "repository" | "administrator" } = {},
    options: RequestOptions = {}
  ): Promise<string> {
    return this.text(
      "GET",
      fillPath("/projects/{project-id}/settings/analysis-configuration", { "project-id": projectId }),
      { source: params.source },
      options
    );
  }

  /** `PUT /projects/{project-id}/settings/analysis-configuration` — set administrator configuration. */
  async setProjectConfig(projectId: number, config: string, options: RequestOptions = {}): Promise<string> {
    return this.text(
      "PUT",
      fillPath("/projects/{project-id}/settings/analysis-configuration", { "project-id": projectId }),
      {},
      options,
      { content: config, contentType: "application/x-yaml" }
    );
  }

  /** `GET /projects/{provider}/{org}/{name}` — project summary by URL identifier. */
  async getProjectByUrlIdentifier(
    provider: string,
    org: string,
    name: string,
    options: RequestOptions = {}
  ): Promise<ProjectDetails> {
    return this.json<ProjectDetails>(
      "GET",
      fillPath("/projects/{provider}/{org}/{name}", { provider, org, name }),
      {},
      options
    );
  }

  /** `POST /queryjobs` — run a CodeQL query on one or more projects. */
  async createQueryJob(
    params: {
      language: string;
      query: string;
      projectId?: readonly number[];
      projectsList?: string;
    },
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.json<Operation>(
      "POST",
      "/queryjobs",
      {
        language: params.language,
        "project-id": params.projectId,
        "projects-list": params.projectsList,
      },
      options,
      { content: params.query, contentType: "text/plain" }
    );
  }

  /** `GET /queryjobs/{queryjob-id}` — status of a query job. */
  async getQueryJob(queryjobId: string, options: RequestOptions = {}): Promise<QueryJob> {
    return this.json<QueryJob>(
      "GET",
      fillPath("/queryjobs/{queryjob-id}", { "queryjob-id": queryjobId }),
      {},
      options
    );
  }

  /** `GET /queryjobs/{queryjob-id}/results` — summary of results for the projects in a job. */
  async getQueryJobResultsOverview(
    queryjobId: string,
    params: { start?: string; limit?: number; filter?: string } = {},
    options: RequestOptions = {}
  ): Promise<QueryJobResultsOverview> {
    return this.json<QueryJobResultsOverview>(
      "GET",
      fillPath("/queryjobs/{queryjob-id}/results", { "queryjob-id": queryjobId }),
      { start: params.start, limit: params.limit, filter: params.filter },
      options
    );
  }

  /** `GET /queryjobs/{queryjob-id}/results/{project-id}` — results for a specific project. */
  async getQueryJobResultsForProject(
    queryjobId: string,
    projectId: string,
    params: { start?: number; limit?: number; nofilter?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<QueryJobProjectResults> {
    const path = fillPath("/queryjobs/{queryjob-id}/results/{project-id}", {
      "queryjob-id": queryjobId,
      "project-id": projectId,
    });
    return this.json<QueryJobProjectResults>(
      "GET",
      path,
      { start: params.start, limit: params.limit, nofilter: params.nofilter },
      options
    );
  }

  /** `DELETE /snapshots/uploads/{session-id}` — abort a database upload. */
  async abortUpload(sessionId: string, options: RequestOptions = {}): Promise<Operation> {
    return this.json<Operation>(
      "DELETE",
      fillPath("/snapshots/uploads/{session-id}", { "session-id": sessionId }),
      {},
      options
    );
  }

  /** `POST /snapshots/uploads/{session-id}` — complete an upload session. */
  async completeUpload(sessionId: string, options: RequestOptions = {}): Promise<Operation> {
    return this.json<Operation>(
      "POST",
      fillPath("/snapshots/uploads/{session-id}", { "session-id": sessionId }),
      {},
      options
    );
  }

  /** `PUT /snapshots/uploads/{session-id}` — upload one database part. */
  async uploadPart(
    sessionId: string,
    part: BodyContent,
    contentType = "application/octet-stream",
    options: RequestOptions = {}
  ): Promise<void> {
    await this.raw(
      "PUT",
      fillPath("/snapshots/uploads/{session-id}", { "session-id": sessionId }),
      {},
      options,
      { payload: { content: part, contentType } }
    );
  }

  /** `GET /snapshots/{project-id}/{language}` — download a snapshot (redirect target). */
  async getSnapshot(projectId: number, language: string, options: RequestOptions = {}): Promise<string> {
    const response = await this.raw(
      "GET",
      fillPath("/snapshots/{project-id}/{language}", { "project-id": projectId, language }),
      {},
      options,
      { redirect: "manual" }
    );
    return response.headers.get("location") ?? "";
  }

  /** `POST /snapshots/{project-id}/{language}` — start an upload session. */
  async initSnapshotUpload(
    projectId: number,
    language: string,
    params: { commit: string; date?: string },
    options: RequestOptions = {}
  ): Promise<UploadSession> {
    return this.json<UploadSession>(
      "POST",
      fillPath("/snapshots/{project-id}/{language}", { "project-id": projectId, language }),
      { commit: params.commit, date: params.date },
      options
    );
  }

  /** `GET /system/health` — application health. */
  async getHealth(options: RequestOptions = {}): Promise<Health> {
    return this.json<Health>("GET", "/system/health", {}, options);
  }

  /** `GET /system/metrics` — identifiers and descriptions of the usage metrics. */
  async getMetrics(options: RequestOptions = {}): Promise<MetricsList> {
    return this.json<MetricsList>("GET", "/system/metrics", {}, options);
  }

  /** `GET /system/metrics/{metric-id}` — values of a metric. */
  async getMetric(metricId: string, options: RequestOptions = {}): Promise<Metric> {
    return this.json<Metric>("GET", fillPath("/system/metrics/{metric-id}", { "metric-id": metricId }), {}, options);
  }

  private async json<T>(
    method: string,
    path: string,
    query: QueryParams,
    options: RequestOptions,
    payload?: RequestPayload
  ): Promise<T> {
    const response = await this.raw(method, path, query, options, { payload });
    return this.decode<T>(response);
  }

  private async text(
    method: string,
    path: string,
    query: QueryParams,
    options: RequestOptions,
    payload?: RequestPayload
  ): Promise<string> {
    const response = await this.raw(method, path, query, options, { payload });
    return response.text();
  }

  private async request(
    method: string,
    path: string,
    query: QueryParams,
    options: RequestOptions,
    extras: RequestExtras
  ): Promise<unknown> {
    const response = await this.raw(method, path, query, options, extras);
    return this.decode<unknown>(response);
  }

  private async decode<T>(response: Response): Promise<T> {
    const text = await response.text();
    if (text.length === 0) {
      return undefined as T;
    }
    const contentType = response.headers.get("content-type") ?? "";
    if (contentType.includes("json")) {
      try {
        return JSON.parse(text) as T;
      } catch {
        throw new ApiError("Malformed JSON response", response.status, text);
      }
    }
    return text as T;
  }

  private async raw(
    method: string,
    path: string,
    query: QueryParams,
    options: RequestOptions,
    extras: RequestExtras = {}
  ): Promise<Response> {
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
        if (this.token !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.token}`));
        }
        headers.set("Accept", extras.accept ?? "application/json");
        if (extras.payload !== undefined) {
          headers.set("Content-Type", extras.payload.contentType);
        }
        const init: RequestInit = {
          method,
          headers,
          signal: controller.signal,
          body: extras.payload?.content,
          redirect: extras.redirect,
        };
        const response = await this.fetchFn(url, init);
        if (response.status < 400) {
          return response;
        }
        const body = await response.text();
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, body);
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

/** Convenience factory mirroring `new LgtmClient(options)`. */
export function createClient(options: ClientOptions = {}): LgtmClient {
  return new LgtmClient(options);
}
