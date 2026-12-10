/**
 * Zero-dependency TypeScript SDK for the Contact Center AI Insights API
 * (`apisguru-apis-googleapis.com-contactcenterinsights-v1-openapi`).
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
  { method: "GET", path: "/v1/{issueModel}:calculateIssueModelStats", operationId: "contactcenterinsights.projects.locations.issueModels.calculateIssueModelStats" },
  { method: "GET", path: "/v1/{location}/conversations:calculateStats", operationId: "contactcenterinsights.projects.locations.conversations.calculateStats" },
  { method: "DELETE", path: "/v1/{name}", operationId: "contactcenterinsights.projects.locations.views.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "contactcenterinsights.projects.locations.views.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "contactcenterinsights.projects.locations.views.patch" },
  { method: "GET", path: "/v1/{name}/operations", operationId: "contactcenterinsights.projects.locations.operations.list" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "contactcenterinsights.projects.locations.operations.cancel" },
  { method: "POST", path: "/v1/{name}:deploy", operationId: "contactcenterinsights.projects.locations.issueModels.deploy" },
  { method: "POST", path: "/v1/{name}:export", operationId: "contactcenterinsights.projects.locations.issueModels.export" },
  { method: "POST", path: "/v1/{name}:undeploy", operationId: "contactcenterinsights.projects.locations.issueModels.undeploy" },
  { method: "GET", path: "/v1/{parent}/analyses", operationId: "contactcenterinsights.projects.locations.conversations.analyses.list" },
  { method: "POST", path: "/v1/{parent}/analyses", operationId: "contactcenterinsights.projects.locations.conversations.analyses.create" },
  { method: "GET", path: "/v1/{parent}/conversations", operationId: "contactcenterinsights.projects.locations.conversations.list" },
  { method: "POST", path: "/v1/{parent}/conversations", operationId: "contactcenterinsights.projects.locations.conversations.create" },
  { method: "POST", path: "/v1/{parent}/conversations:bulkAnalyze", operationId: "contactcenterinsights.projects.locations.conversations.bulkAnalyze" },
  { method: "POST", path: "/v1/{parent}/conversations:bulkDelete", operationId: "contactcenterinsights.projects.locations.conversations.bulkDelete" },
  { method: "POST", path: "/v1/{parent}/conversations:ingest", operationId: "contactcenterinsights.projects.locations.conversations.ingest" },
  { method: "POST", path: "/v1/{parent}/conversations:upload", operationId: "contactcenterinsights.projects.locations.conversations.upload" },
  { method: "POST", path: "/v1/{parent}/insightsdata:export", operationId: "contactcenterinsights.projects.locations.insightsdata.export" },
  { method: "GET", path: "/v1/{parent}/issueModels", operationId: "contactcenterinsights.projects.locations.issueModels.list" },
  { method: "POST", path: "/v1/{parent}/issueModels", operationId: "contactcenterinsights.projects.locations.issueModels.create" },
  { method: "POST", path: "/v1/{parent}/issueModels:import", operationId: "contactcenterinsights.projects.locations.issueModels.import" },
  { method: "GET", path: "/v1/{parent}/issues", operationId: "contactcenterinsights.projects.locations.issueModels.issues.list" },
  { method: "GET", path: "/v1/{parent}/phraseMatchers", operationId: "contactcenterinsights.projects.locations.phraseMatchers.list" },
  { method: "POST", path: "/v1/{parent}/phraseMatchers", operationId: "contactcenterinsights.projects.locations.phraseMatchers.create" },
  { method: "GET", path: "/v1/{parent}/views", operationId: "contactcenterinsights.projects.locations.views.list" },
  { method: "POST", path: "/v1/{parent}/views", operationId: "contactcenterinsights.projects.locations.views.create" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON object body accepted by mutating operations. */
export type JsonBody = Record<string, unknown>;

/** Path parameters substituted into an OpenAPI path template. */
export type PathParams = Record<string, string>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional OAuth 2.0 bearer token. */
  accessToken?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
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

/** Arguments shared by every generated SDK method. */
export interface CallArgs {
  /** Query-string parameters, `undefined`/empty values are dropped. */
  query?: Record<string, QueryValue>;
  /** JSON request body for POST/PATCH operations. */
  body?: JsonBody;
  /** Per-call options. */
  options?: RequestOptions;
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

const DEFAULT_BASE_URL = "https://contactcenterinsights.googleapis.com";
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

function encodeResourceName(value: string): string {
  return value
    .split("/")
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error("Path traversal segment rejected");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

/** Fill `{placeholder}` segments of an OpenAPI path template. */
export function expandPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (match, key: string) => {
    const value = params[key];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing path parameter: ${key} (${match})`);
    }
    return encodeResourceName(value);
  });
}

/**
 * Typed client for the Contact Center AI Insights API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const views = await client.projectsLocationsViewsList({ parent: "projects/p/locations/l" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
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
    if (this.apiKey !== undefined && this.apiKey !== "") {
      url.searchParams.set("key", this.apiKey);
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Escape hatch for any operation by OpenAPI path template and verb. */
  async call(
    method: string,
    template: string,
    pathParams: PathParams = {},
    args: CallArgs = {}
  ): Promise<unknown> {
    return this.request<unknown>(method, expandPath(template, pathParams), args.query ?? {}, args.body, args.options ?? {});
  }

  /** `GET /v1/{issueModel}:calculateIssueModelStats` */
  async projectsLocationsIssueModelsCalculateIssueModelStats(
    path: { issueModel: string },
    args: CallArgs = {}
  ): Promise<unknown> {
    return this.call("GET", "/v1/{issueModel}:calculateIssueModelStats", path, args);
  }

  /** `GET /v1/{location}/conversations:calculateStats` */
  async projectsLocationsConversationsCalculateStats(
    path: { location: string },
    args: CallArgs = {}
  ): Promise<unknown> {
    return this.call("GET", "/v1/{location}/conversations:calculateStats", path, args);
  }

  /** `DELETE /v1/{name}` */
  async projectsLocationsViewsDelete(path: { name: string }, args: CallArgs = {}): Promise<unknown> {
    return this.call("DELETE", "/v1/{name}", path, args);
  }

  /** `GET /v1/{name}` */
  async projectsLocationsViewsGet(path: { name: string }, args: CallArgs = {}): Promise<unknown> {
    return this.call("GET", "/v1/{name}", path, args);
  }

  /** `PATCH /v1/{name}` */
  async projectsLocationsViewsPatch(path: { name: string }, args: CallArgs = {}): Promise<unknown> {
    return this.call("PATCH", "/v1/{name}", path, args);
  }

  /** `GET /v1/{name}/operations` */
  async projectsLocationsOperationsList(path: { name: string }, args: CallArgs = {}): Promise<unknown> {
    return this.call("GET", "/v1/{name}/operations", path, args);
  }

  /** `POST /v1/{name}:cancel` */
  async projectsLocationsOperationsCancel(path: { name: string }, args: CallArgs = {}): Promise<unknown> {
    return this.call("POST", "/v1/{name}:cancel", path, args);
  }

  /** `POST /v1/{name}:deploy` */
  async projectsLocationsIssueModelsDeploy(path: { name: string }, args: CallArgs = {}): Promise<unknown> {
    return this.call("POST", "/v1/{name}:deploy", path, args);
  }

  /** `POST /v1/{name}:export` */
  async projectsLocationsIssueModelsExport(path: { name: string }, args: CallArgs = {}): Promise<unknown> {
    return this.call("POST", "/v1/{name}:export", path, args);
  }

  /** `POST /v1/{name}:undeploy` */
  async projectsLocationsIssueModelsUndeploy(path: { name: string }, args: CallArgs = {}): Promise<unknown> {
    return this.call("POST", "/v1/{name}:undeploy", path, args);
  }

  /** `GET /v1/{parent}/analyses` */
  async projectsLocationsConversationsAnalysesList(path: { parent: string }, args: CallArgs = {}): Promise<unknown> {
    return this.call("GET", "/v1/{parent}/analyses", path, args);
  }

  /** `POST /v1/{parent}/analyses` */
  async projectsLocationsConversationsAnalysesCreate(path: { parent: string }, args: CallArgs = {}): Promise<unknown> {
    return this.call("POST", "/v1/{parent}/analyses", path, args);
  }

  /** `GET /v1/{parent}/conversations` */
  async projectsLocationsConversationsList(path: { parent: string }, args: CallArgs = {}): Promise<unknown> {
    return this.call("GET", "/v1/{parent}/conversations", path, args);
  }

  /** `POST /v1/{parent}/conversations` */
  async projectsLocationsConversationsCreate(path: { parent: string }, args: CallArgs = {}): Promise<unknown> {
    return this.call("POST", "/v1/{parent}/conversations", path, args);
  }

  /** `POST /v1/{parent}/conversations:bulkAnalyze` */
  async projectsLocationsConversationsBulkAnalyze(path: { parent: string }, args: CallArgs = {}): Promise<unknown> {
    return this.call("POST", "/v1/{parent}/conversations:bulkAnalyze", path, args);
  }

  /** `POST /v1/{parent}/conversations:bulkDelete` */
  async projectsLocationsConversationsBulkDelete(path: { parent: string }, args: CallArgs = {}): Promise<unknown> {
    return this.call("POST", "/v1/{parent}/conversations:bulkDelete", path, args);
  }

  /** `POST /v1/{parent}/conversations:ingest` */
  async projectsLocationsConversationsIngest(path: { parent: string }, args: CallArgs = {}): Promise<unknown> {
    return this.call("POST", "/v1/{parent}/conversations:ingest", path, args);
  }

  /** `POST /v1/{parent}/conversations:upload` */
  async projectsLocationsConversationsUpload(path: { parent: string }, args: CallArgs = {}): Promise<unknown> {
    return this.call("POST", "/v1/{parent}/conversations:upload", path, args);
  }

  /** `POST /v1/{parent}/insightsdata:export` */
  async projectsLocationsInsightsdataExport(path: { parent: string }, args: CallArgs = {}): Promise<unknown> {
    return this.call("POST", "/v1/{parent}/insightsdata:export", path, args);
  }

  /** `GET /v1/{parent}/issueModels` */
  async projectsLocationsIssueModelsList(path: { parent: string }, args: CallArgs = {}): Promise<unknown> {
    return this.call("GET", "/v1/{parent}/issueModels", path, args);
  }

  /** `POST /v1/{parent}/issueModels` */
  async projectsLocationsIssueModelsCreate(path: { parent: string }, args: CallArgs = {}): Promise<unknown> {
    return this.call("POST", "/v1/{parent}/issueModels", path, args);
  }

  /** `POST /v1/{parent}/issueModels:import` */
  async projectsLocationsIssueModelsImport(path: { parent: string }, args: CallArgs = {}): Promise<unknown> {
    return this.call("POST", "/v1/{parent}/issueModels:import", path, args);
  }

  /** `GET /v1/{parent}/issues` */
  async projectsLocationsIssueModelsIssuesList(path: { parent: string }, args: CallArgs = {}): Promise<unknown> {
    return this.call("GET", "/v1/{parent}/issues", path, args);
  }

  /** `GET /v1/{parent}/phraseMatchers` */
  async projectsLocationsPhraseMatchersList(path: { parent: string }, args: CallArgs = {}): Promise<unknown> {
    return this.call("GET", "/v1/{parent}/phraseMatchers", path, args);
  }

  /** `POST /v1/{parent}/phraseMatchers` */
  async projectsLocationsPhraseMatchersCreate(path: { parent: string }, args: CallArgs = {}): Promise<unknown> {
    return this.call("POST", "/v1/{parent}/phraseMatchers", path, args);
  }

  /** `GET /v1/{parent}/views` */
  async projectsLocationsViewsList(path: { parent: string }, args: CallArgs = {}): Promise<unknown> {
    return this.call("GET", "/v1/{parent}/views", path, args);
  }

  /** `POST /v1/{parent}/views` */
  async projectsLocationsViewsCreate(path: { parent: string }, args: CallArgs = {}): Promise<unknown> {
    return this.call("POST", "/v1/{parent}/views", path, args);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: JsonBody | undefined,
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
        if (this.accessToken !== undefined && this.accessToken !== "") {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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
