/**
 * Zero-dependency TypeScript SDK for the Azure Update Management
 * software update configuration runs API
 * (`apisguru-apis-azure.com-automation-softwareupdateconfigurationrun-2017-05-15-preview-swagg`).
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/softwareUpdateConfigurationRuns",
    operationId: "SoftwareUpdateConfigurationRuns_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/softwareUpdateConfigurationRuns/{softwareUpdateConfigurationRunId}",
    operationId: "SoftwareUpdateConfigurationRuns_GetById",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Task properties of a software update configuration run. */
export interface SoftwareUpdateConfigurationRunTaskProperties {
  readonly jobId?: string;
  readonly source?: string;
  readonly status?: string;
}

/** Pre/post task pair attached to a run. */
export interface SoftwareUpdateConfigurationRunTasks {
  readonly postTask?: SoftwareUpdateConfigurationRunTaskProperties;
  readonly preTask?: SoftwareUpdateConfigurationRunTaskProperties;
}

/** Navigation model of the configuration that triggered a run. */
export interface UpdateConfigurationNavigation {
  readonly name?: string;
}

/** Properties of a software update configuration run. */
export interface SoftwareUpdateConfigurationRunProperties {
  readonly computerCount?: number;
  readonly configuredDuration?: string;
  readonly createdBy?: string;
  readonly creationTime?: string;
  readonly endTime?: string | null;
  readonly failedCount?: number;
  readonly lastModifiedBy?: string;
  readonly lastModifiedTime?: string;
  readonly osType?: string;
  readonly softwareUpdateConfiguration?: UpdateConfigurationNavigation;
  readonly startTime?: string;
  readonly status?: string;
  readonly tasks?: SoftwareUpdateConfigurationRunTasks;
}

/** A single software update configuration run resource. */
export interface SoftwareUpdateConfigurationRun {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: SoftwareUpdateConfigurationRunProperties;
}

/** Result of listing all software update configuration runs. */
export interface SoftwareUpdateConfigurationRunListResult {
  readonly nextLink?: string;
  readonly value?: readonly SoftwareUpdateConfigurationRun[];
}

/** Error payload returned by Azure for a failed operation. */
export interface AutomationErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Path parameters shared by every operation of this API. */
export interface AccountScope {
  subscriptionId: string;
  resourceGroupName: string;
  automationAccountName: string;
}

/** Parameters accepted by {@link OrchidClient.listRuns}. */
export interface ListRunsParams extends AccountScope {
  filter?: string;
  skip?: string;
  top?: string;
  clientRequestId?: string;
  apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.getRunById}. */
export interface GetRunByIdParams extends AccountScope {
  softwareUpdateConfigurationRunId: string;
  clientRequestId?: string;
  apiVersion?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value. */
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
const DEFAULT_API_VERSION = "2017-05-15-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

/** Percent-encode one path segment, rejecting traversal sequences. */
function segment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (value.includes("/") || value.includes("\\") || value.includes("..")) {
    throw new Error(`Invalid path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

function runCollectionPath(scope: AccountScope): string {
  return `/subscriptions/${segment(scope.subscriptionId)}/resourceGroups/${segment(
    scope.resourceGroupName
  )}/providers/Microsoft.Automation/automationAccounts/${segment(
    scope.automationAccountName
  )}/softwareUpdateConfigurationRuns`;
}

/**
 * Typed client for the Azure Update Management run API.
 *
 * @example
 * const client = new OrchidClient();
 * const runs = await client.listRuns({
 *   subscriptionId: "51766542-3ed7-4a72-a187-0c8ab644ddab",
 *   resourceGroupName: "mygroup",
 *   automationAccountName: "myaccount",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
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
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * `GET .../softwareUpdateConfigurationRuns` (SoftwareUpdateConfigurationRuns_List)
   * — return the list of software update configuration runs.
   */
  async listRuns(
    params: ListRunsParams,
    options: RequestOptions = {}
  ): Promise<SoftwareUpdateConfigurationRunListResult> {
    return this.request<SoftwareUpdateConfigurationRunListResult>(
      "GET",
      runCollectionPath(params),
      {
        "api-version": params.apiVersion ?? this.apiVersion,
        $filter: params.filter,
        $skip: params.skip,
        $top: params.top,
      },
      params.clientRequestId,
      options
    );
  }

  /**
   * `GET .../softwareUpdateConfigurationRuns/{softwareUpdateConfigurationRunId}`
   * (SoftwareUpdateConfigurationRuns_GetById) — get a single run by id.
   */
  async getRunById(
    params: GetRunByIdParams,
    options: RequestOptions = {}
  ): Promise<SoftwareUpdateConfigurationRun> {
    const path = `${runCollectionPath(params)}/${segment(params.softwareUpdateConfigurationRunId)}`;
    return this.request<SoftwareUpdateConfigurationRun>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.clientRequestId,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    clientRequestId: string | undefined,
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
        if (clientRequestId !== undefined) {
          headers.set("clientRequestId", sanitizeHeaderValue(clientRequestId));
        }
        headers.set("Accept", "application/json");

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
