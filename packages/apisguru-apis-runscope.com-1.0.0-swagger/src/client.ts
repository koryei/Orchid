/**
 * Zero-dependency TypeScript SDK for the Runscope API
 * (`apisguru-apis-runscope.com-1.0.0-swagger`).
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
  { method: "GET", path: "/account", operationId: "getAccount" },
  { method: "GET", path: "/buckets", operationId: "listBuckets" },
  { method: "POST", path: "/buckets", operationId: "createBucket" },
  { method: "DELETE", path: "/buckets/{bucketKey}", operationId: "deleteBucket" },
  { method: "GET", path: "/buckets/{bucketKey}", operationId: "getBucket" },
  { method: "GET", path: "/buckets/{bucketKey}/environments", operationId: "listSharedEnvironments" },
  { method: "POST", path: "/buckets/{bucketKey}/environments", operationId: "createSharedEnvironment" },
  {
    method: "PUT",
    path: "/buckets/{bucketKey}/environments/{environmentId}",
    operationId: "updateSharedEnvironment",
  },
  { method: "GET", path: "/buckets/{bucketKey}/errors", operationId: "listBucketErrors" },
  { method: "DELETE", path: "/buckets/{bucketKey}/messages", operationId: "clearBucketMessages" },
  { method: "GET", path: "/buckets/{bucketKey}/messages", operationId: "listBucketMessages" },
  { method: "POST", path: "/buckets/{bucketKey}/messages", operationId: "createMessage" },
  { method: "GET", path: "/buckets/{bucketKey}/messages/{messageId}", operationId: "getMessage" },
  { method: "GET", path: "/buckets/{bucketKey}/tests", operationId: "listTests" },
  { method: "POST", path: "/buckets/{bucketKey}/tests", operationId: "createTest" },
  { method: "DELETE", path: "/buckets/{bucketKey}/tests/{testId}", operationId: "deleteTest" },
  { method: "GET", path: "/buckets/{bucketKey}/tests/{testId}", operationId: "getTest" },
  { method: "PUT", path: "/buckets/{bucketKey}/tests/{testId}", operationId: "updateTest" },
  {
    method: "GET",
    path: "/buckets/{bucketKey}/tests/{testId}/environments",
    operationId: "listTestEnvironments",
  },
  {
    method: "POST",
    path: "/buckets/{bucketKey}/tests/{testId}/environments",
    operationId: "createTestEnvironment",
  },
  {
    method: "PUT",
    path: "/buckets/{bucketKey}/tests/{testId}/environments/{environmentId}",
    operationId: "updateTestEnvironment",
  },
  { method: "GET", path: "/buckets/{bucketKey}/tests/{testId}/metrics", operationId: "getTestMetrics" },
  { method: "GET", path: "/buckets/{bucketKey}/tests/{testId}/steps", operationId: "listTestSteps" },
  { method: "POST", path: "/buckets/{bucketKey}/tests/{testId}/steps", operationId: "createTestStep" },
  {
    method: "DELETE",
    path: "/buckets/{bucketKey}/tests/{testId}/steps/{stepId}",
    operationId: "deleteTestStep",
  },
  {
    method: "PUT",
    path: "/buckets/{bucketKey}/tests/{testId}/steps/{stepId}",
    operationId: "updateTestStep",
  },
  { method: "GET", path: "/teams/{teamId}/agents", operationId: "listTeamAgents" },
  { method: "GET", path: "/teams/{teamId}/integrations", operationId: "listTeamIntegrations" },
  { method: "GET", path: "/teams/{teamId}/people", operationId: "listTeamPeople" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON object handed back by the Runscope API. */
export type JsonObject = Record<string, unknown>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth bearer token sent as `Authorization: Bearer <token>`. */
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

/** Parameters accepted by {@link OrchidClient.listBucketMessages} and friends. */
export interface MessageListParams {
  /** Maximum number of messages to return. Default 50, max 1000. */
  count?: number;
  /** Only return messages after the given Unix timestamp. */
  since?: number;
  /** Only return messages before the given Unix timestamp. */
  before?: number;
}

/** Path parameters shared by every bucket-scoped operation. */
export interface BucketPathParams {
  bucketKey: string;
}

/** Path parameters shared by every test-scoped operation. */
export interface TestPathParams extends BucketPathParams {
  testId: string;
}

/** Path parameters shared by every test-step operation. */
export interface TestStepPathParams extends TestPathParams {
  stepId: string;
}

/** Path parameters shared by every test-environment operation. */
export interface TestEnvironmentPathParams extends TestPathParams {
  environmentId: string;
}

/** Path parameters shared by every team-scoped operation. */
export interface TeamPathParams {
  teamId: string;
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

const DEFAULT_BASE_URL = "https://api.runscope.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, params: object): string {
  const values = new Map(Object.entries(params));
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = values.get(name);
    if (typeof value !== "string") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeSegment(value);
  });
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
 * Typed client for the Runscope API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.RUNSCOPE_TOKEN });
 * const buckets = await client.listBuckets();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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

  /** `GET /account` — information about the authorized account. */
  async getAccount<T = JsonObject>(options: RequestOptions = {}): Promise<T> {
    return this.request<T>("GET", "/account", undefined, undefined, options);
  }

  /** `GET /buckets` — list the buckets of the authenticated account. */
  async listBuckets<T = JsonObject>(options: RequestOptions = {}): Promise<T> {
    return this.request<T>("GET", "/buckets", undefined, undefined, options);
  }

  /** `POST /buckets` — create a new bucket. */
  async createBucket<T = JsonObject>(body: JsonObject, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("POST", "/buckets", undefined, body, options);
  }

  /** `GET /buckets/{bucketKey}` — a single bucket resource. */
  async getBucket<T = JsonObject>(
    params: BucketPathParams,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>("GET", "/buckets/{bucketKey}", params, undefined, options);
  }

  /** `DELETE /buckets/{bucketKey}` — delete a single bucket resource. */
  async deleteBucket(params: BucketPathParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/buckets/{bucketKey}", params, undefined, options);
  }

  /** `GET /buckets/{bucketKey}/environments` — shared environments of a bucket. */
  async listSharedEnvironments<T = JsonObject>(
    params: BucketPathParams,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>("GET", "/buckets/{bucketKey}/environments", params, undefined, options);
  }

  /** `POST /buckets/{bucketKey}/environments` — create a shared environment. */
  async createSharedEnvironment<T = JsonObject>(
    params: BucketPathParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>("POST", "/buckets/{bucketKey}/environments", params, body, options);
  }

  /** `PUT /buckets/{bucketKey}/environments/{environmentId}` — update a shared environment. */
  async updateSharedEnvironment<T = JsonObject>(
    params: BucketPathParams & { environmentId: string },
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "PUT",
      "/buckets/{bucketKey}/environments/{environmentId}",
      params,
      body,
      options
    );
  }

  /** `GET /buckets/{bucketKey}/errors` — error messages captured in a bucket. */
  async listBucketErrors<T = JsonObject>(
    params: BucketPathParams & MessageListParams,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "GET",
      "/buckets/{bucketKey}/errors",
      { bucketKey: params.bucketKey },
      undefined,
      options,
      { count: params.count, since: params.since, before: params.before }
    );
  }

  /** `GET /buckets/{bucketKey}/messages` — messages captured in a bucket. */
  async listBucketMessages<T = JsonObject>(
    params: BucketPathParams & MessageListParams,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "GET",
      "/buckets/{bucketKey}/messages",
      { bucketKey: params.bucketKey },
      undefined,
      options,
      { count: params.count, since: params.since, before: params.before }
    );
  }

  /** `DELETE /buckets/{bucketKey}/messages` — clear a bucket. */
  async clearBucketMessages(
    params: BucketPathParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", "/buckets/{bucketKey}/messages", params, undefined, options);
  }

  /** `POST /buckets/{bucketKey}/messages` — create a message. */
  async createMessage<T = JsonObject>(
    params: BucketPathParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>("POST", "/buckets/{bucketKey}/messages", params, body, options);
  }

  /** `GET /buckets/{bucketKey}/messages/{messageId}` — details of a single message. */
  async getMessage<T = JsonObject>(
    params: BucketPathParams & { messageId: string },
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "GET",
      "/buckets/{bucketKey}/messages/{messageId}",
      params,
      undefined,
      options
    );
  }

  /** `GET /buckets/{bucketKey}/tests` — tests of a bucket. */
  async listTests<T = JsonObject>(
    params: BucketPathParams,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>("GET", "/buckets/{bucketKey}/tests", params, undefined, options);
  }

  /** `POST /buckets/{bucketKey}/tests` — create a test. */
  async createTest<T = JsonObject>(
    params: BucketPathParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>("POST", "/buckets/{bucketKey}/tests", params, body, options);
  }

  /** `GET /buckets/{bucketKey}/tests/{testId}` — details of a test. */
  async getTest<T = JsonObject>(params: TestPathParams, options: RequestOptions = {}): Promise<T> {
    return this.request<T>(
      "GET",
      "/buckets/{bucketKey}/tests/{testId}",
      params,
      undefined,
      options
    );
  }

  /** `PUT /buckets/{bucketKey}/tests/{testId}` — modify a test. */
  async updateTest<T = JsonObject>(
    params: TestPathParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "PUT",
      "/buckets/{bucketKey}/tests/{testId}",
      params,
      body,
      options
    );
  }

  /** `DELETE /buckets/{bucketKey}/tests/{testId}` — delete a test. */
  async deleteTest(params: TestPathParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/buckets/{bucketKey}/tests/{testId}",
      params,
      undefined,
      options
    );
  }

  /** `GET /buckets/{bucketKey}/tests/{testId}/environments` — environments of a test. */
  async listTestEnvironments<T = JsonObject>(
    params: TestPathParams,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "GET",
      "/buckets/{bucketKey}/tests/{testId}/environments",
      params,
      undefined,
      options
    );
  }

  /** `POST /buckets/{bucketKey}/tests/{testId}/environments` — create a test environment. */
  async createTestEnvironment<T = JsonObject>(
    params: TestPathParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "POST",
      "/buckets/{bucketKey}/tests/{testId}/environments",
      params,
      body,
      options
    );
  }

  /** `PUT /buckets/{bucketKey}/tests/{testId}/environments/{environmentId}`. */
  async updateTestEnvironment<T = JsonObject>(
    params: TestEnvironmentPathParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "PUT",
      "/buckets/{bucketKey}/tests/{testId}/environments/{environmentId}",
      params,
      body,
      options
    );
  }

  /** `GET /buckets/{bucketKey}/tests/{testId}/metrics` — test metrics. */
  async getTestMetrics<T = JsonObject>(
    params: TestPathParams,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "GET",
      "/buckets/{bucketKey}/tests/{testId}/metrics",
      params,
      undefined,
      options
    );
  }

  /** `GET /buckets/{bucketKey}/tests/{testId}/steps` — test steps of a test. */
  async listTestSteps<T = JsonObject>(
    params: TestPathParams,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "GET",
      "/buckets/{bucketKey}/tests/{testId}/steps",
      params,
      undefined,
      options
    );
  }

  /** `POST /buckets/{bucketKey}/tests/{testId}/steps` — add a test step. */
  async createTestStep<T = JsonObject>(
    params: TestPathParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "POST",
      "/buckets/{bucketKey}/tests/{testId}/steps",
      params,
      body,
      options
    );
  }

  /** `PUT /buckets/{bucketKey}/tests/{testId}/steps/{stepId}` — update a test step. */
  async updateTestStep<T = JsonObject>(
    params: TestStepPathParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "PUT",
      "/buckets/{bucketKey}/tests/{testId}/steps/{stepId}",
      params,
      body,
      options
    );
  }

  /** `DELETE /buckets/{bucketKey}/tests/{testId}/steps/{stepId}` — delete a test step. */
  async deleteTestStep(params: TestStepPathParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/buckets/{bucketKey}/tests/{testId}/steps/{stepId}",
      params,
      undefined,
      options
    );
  }

  /** `GET /teams/{teamId}/agents` — currently connected team agents. */
  async listTeamAgents<T = JsonObject>(
    params: TeamPathParams,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>("GET", "/teams/{teamId}/agents", params, undefined, options);
  }

  /** `GET /teams/{teamId}/integrations` — integrations configured for a team. */
  async listTeamIntegrations<T = JsonObject>(
    params: TeamPathParams,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>("GET", "/teams/{teamId}/integrations", params, undefined, options);
  }

  /** `GET /teams/{teamId}/people` — people and integrations of a team. */
  async listTeamPeople<T = JsonObject>(
    params: TeamPathParams,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>("GET", "/teams/{teamId}/people", params, undefined, options);
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: object | undefined,
    body: JsonObject | undefined,
    options: RequestOptions,
    query?: Record<string, QueryValue>
  ): Promise<T> {
    const path = pathParams ? fillPath(pathTemplate, pathParams) : pathTemplate;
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
