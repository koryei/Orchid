/**
 * Zero-dependency TypeScript SDK for the Azure Scheduler API
 * (`apisguru-apis-azure.com-scheduler-2016-03-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every caller-controlled value (path parameter, header, query value, JSON
 * body) passes through the fail-closed guards of `./security` first.
 */
import {
  assertSafeHeaderName,
  assertSafePathSegment,
  assertSafePayload,
  assertSafeQuery,
  redactSecrets,
  safeMerge,
  sanitizeHeaderValue,
} from "./security";
import type {
  ClientOptions,
  EndpointSpec,
  FetchLike,
  JobCollectionDefinition,
  JobCollectionListResult,
  JobDefinition,
  JobHistoryListResult,
  JobListResult,
  ListJobHistoryParams,
  ListJobsParams,
  QueryValue,
  RequestOptions,
} from "./types";

export * from "./types";

/** 100% of the operations defined in the Scheduler OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Scheduler/jobCollections",
    operationId: "JobCollections_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections",
    operationId: "JobCollections_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}",
    operationId: "JobCollections_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}",
    operationId: "JobCollections_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}",
    operationId: "JobCollections_Patch",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}",
    operationId: "JobCollections_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/disable",
    operationId: "JobCollections_Disable",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/enable",
    operationId: "JobCollections_Enable",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs",
    operationId: "Jobs_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs/{jobName}",
    operationId: "Jobs_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs/{jobName}",
    operationId: "Jobs_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs/{jobName}",
    operationId: "Jobs_Patch",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs/{jobName}",
    operationId: "Jobs_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs/{jobName}/history",
    operationId: "Jobs_ListJobHistory",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs/{jobName}/run",
    operationId: "Jobs_Run",
  },
];

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2016-03-01";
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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Substitutes every `{param}` of a path template with a validated value. */
function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(assertSafePathSegment(value));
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
 * Typed client for the Azure Scheduler management API.
 *
 * @example
 * const client = new SchedulerClient({ token: process.env.AZURE_TOKEN });
 * const collections = await client.listJobCollectionsBySubscription("sub-id");
 */
export class SchedulerClient {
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
    this.headers = Object.freeze(sanitizeHeaders(options.headers ?? {}));
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const root = new URL(base);
    if (root.protocol !== "https:" && root.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${root.protocol}`);
    }
    if (root.username.length > 0 || root.password.length > 0) {
      throw new Error("Credentials in base URL rejected");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.includes("\\") || /(?:^|\/)\.\.(?:\/|$)/.test(relative)) {
      throw new Error("Path traversal segment rejected");
    }
    const url = new URL(`${base}${relative}`);
    if (url.origin !== root.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const flat: Record<string, string> = {};
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        flat[key] = String(value);
      }
    }
    assertSafeQuery(flat);
    for (const [key, value] of Object.entries(flat)) {
      url.searchParams.set(key, value);
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Scheduler/jobCollections` - gets all job collections under a subscription. */
  async listJobCollectionsBySubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<JobCollectionListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Scheduler/jobCollections", {
      subscriptionId,
    });
    return this.send<JobCollectionListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections` - gets all job collections under a resource group. */
  async listJobCollectionsByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<JobCollectionListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections",
      { subscriptionId, resourceGroupName }
    );
    return this.send<JobCollectionListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}` - deletes a job collection. */
  async deleteJobCollection(
    subscriptionId: string,
    resourceGroupName: string,
    jobCollectionName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}",
      { subscriptionId, resourceGroupName, jobCollectionName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}` - gets a job collection. */
  async getJobCollection(
    subscriptionId: string,
    resourceGroupName: string,
    jobCollectionName: string,
    options: RequestOptions = {}
  ): Promise<JobCollectionDefinition> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}",
      { subscriptionId, resourceGroupName, jobCollectionName }
    );
    return this.send<JobCollectionDefinition>("GET", path, { signal: options.signal });
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}` - patches an existing job collection. */
  async patchJobCollection(
    subscriptionId: string,
    resourceGroupName: string,
    jobCollectionName: string,
    body: JobCollectionDefinition,
    options: RequestOptions = {}
  ): Promise<JobCollectionDefinition> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}",
      { subscriptionId, resourceGroupName, jobCollectionName }
    );
    return this.send<JobCollectionDefinition>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}` - provisions or updates a job collection. */
  async createOrUpdateJobCollection(
    subscriptionId: string,
    resourceGroupName: string,
    jobCollectionName: string,
    body: JobCollectionDefinition,
    options: RequestOptions = {}
  ): Promise<JobCollectionDefinition> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}",
      { subscriptionId, resourceGroupName, jobCollectionName }
    );
    return this.send<JobCollectionDefinition>("PUT", path, { body, signal: options.signal });
  }

  /** `POST .../jobCollections/{jobCollectionName}/disable` - disables all jobs in a job collection. */
  async disableJobCollection(
    subscriptionId: string,
    resourceGroupName: string,
    jobCollectionName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/disable",
      { subscriptionId, resourceGroupName, jobCollectionName }
    );
    await this.sendRaw("POST", path, { signal: options.signal });
  }

  /** `POST .../jobCollections/{jobCollectionName}/enable` - enables all jobs in a job collection. */
  async enableJobCollection(
    subscriptionId: string,
    resourceGroupName: string,
    jobCollectionName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/enable",
      { subscriptionId, resourceGroupName, jobCollectionName }
    );
    await this.sendRaw("POST", path, { signal: options.signal });
  }

  /** `GET .../jobCollections/{jobCollectionName}/jobs` - lists all jobs under a job collection. */
  async listJobs(
    subscriptionId: string,
    resourceGroupName: string,
    jobCollectionName: string,
    params: ListJobsParams = {},
    options: RequestOptions = {}
  ): Promise<JobListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs",
      { subscriptionId, resourceGroupName, jobCollectionName }
    );
    return this.send<JobListResult>("GET", path, {
      query: { "$top": params.top, "$skip": params.skip, "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `DELETE .../jobCollections/{jobCollectionName}/jobs/{jobName}` - deletes a job. */
  async deleteJob(
    subscriptionId: string,
    resourceGroupName: string,
    jobCollectionName: string,
    jobName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs/{jobName}",
      { subscriptionId, resourceGroupName, jobCollectionName, jobName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../jobCollections/{jobCollectionName}/jobs/{jobName}` - gets a job. */
  async getJob(
    subscriptionId: string,
    resourceGroupName: string,
    jobCollectionName: string,
    jobName: string,
    options: RequestOptions = {}
  ): Promise<JobDefinition> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs/{jobName}",
      { subscriptionId, resourceGroupName, jobCollectionName, jobName }
    );
    return this.send<JobDefinition>("GET", path, { signal: options.signal });
  }

  /** `PATCH .../jobCollections/{jobCollectionName}/jobs/{jobName}` - patches an existing job. */
  async patchJob(
    subscriptionId: string,
    resourceGroupName: string,
    jobCollectionName: string,
    jobName: string,
    body: JobDefinition,
    options: RequestOptions = {}
  ): Promise<JobDefinition> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs/{jobName}",
      { subscriptionId, resourceGroupName, jobCollectionName, jobName }
    );
    return this.send<JobDefinition>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT .../jobCollections/{jobCollectionName}/jobs/{jobName}` - provisions or updates a job. */
  async createOrUpdateJob(
    subscriptionId: string,
    resourceGroupName: string,
    jobCollectionName: string,
    jobName: string,
    body: JobDefinition,
    options: RequestOptions = {}
  ): Promise<JobDefinition> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs/{jobName}",
      { subscriptionId, resourceGroupName, jobCollectionName, jobName }
    );
    return this.send<JobDefinition>("PUT", path, { body, signal: options.signal });
  }

  /** `GET .../jobs/{jobName}/history` - lists job history. */
  async listJobHistory(
    subscriptionId: string,
    resourceGroupName: string,
    jobCollectionName: string,
    jobName: string,
    params: ListJobHistoryParams = {},
    options: RequestOptions = {}
  ): Promise<JobHistoryListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs/{jobName}/history",
      { subscriptionId, resourceGroupName, jobCollectionName, jobName }
    );
    return this.send<JobHistoryListResult>("GET", path, {
      query: { "$top": params.top, "$skip": params.skip, "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `POST .../jobs/{jobName}/run` - runs a job. */
  async runJob(
    subscriptionId: string,
    resourceGroupName: string,
    jobCollectionName: string,
    jobName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs/{jobName}/run",
      { subscriptionId, resourceGroupName, jobCollectionName, jobName }
    );
    await this.sendRaw("POST", path, { signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    if (options.body !== undefined) {
      assertSafePayload(options.body);
    }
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

/** Validates every caller-supplied header name and value up front. */
function sanitizeHeaders(headers: Readonly<Record<string, string>>): Record<string, string> {
  const merged = safeMerge({}, headers);
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(merged)) {
    out[assertSafeHeaderName(key)] = sanitizeHeaderValue(value);
  }
  return out;
}

/** Convenience factory mirroring `new SchedulerClient(options)`. */
export function createClient(options: ClientOptions = {}): SchedulerClient {
  return new SchedulerClient(options);
}
