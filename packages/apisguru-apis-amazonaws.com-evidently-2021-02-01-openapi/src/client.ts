/**
 * Zero-dependency TypeScript SDK for Amazon CloudWatch Evidently
 * (`apisguru-apis-amazonaws.com-evidently-2021-02-01-openapi`).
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
  { method: "POST", path: "/projects/{project}/evaluations", operationId: "BatchEvaluateFeature" },
  { method: "POST", path: "/projects/{project}/experiments", operationId: "CreateExperiment" },
  { method: "GET", path: "/projects/{project}/experiments", operationId: "ListExperiments" },
  { method: "POST", path: "/projects/{project}/features", operationId: "CreateFeature" },
  { method: "GET", path: "/projects/{project}/features", operationId: "ListFeatures" },
  { method: "POST", path: "/projects/{project}/launches", operationId: "CreateLaunch" },
  { method: "GET", path: "/projects/{project}/launches", operationId: "ListLaunches" },
  { method: "POST", path: "/projects", operationId: "CreateProject" },
  { method: "GET", path: "/projects", operationId: "ListProjects" },
  { method: "POST", path: "/segments", operationId: "CreateSegment" },
  { method: "GET", path: "/segments", operationId: "ListSegments" },
  { method: "DELETE", path: "/projects/{project}/experiments/{experiment}", operationId: "DeleteExperiment" },
  { method: "GET", path: "/projects/{project}/experiments/{experiment}", operationId: "GetExperiment" },
  { method: "PATCH", path: "/projects/{project}/experiments/{experiment}", operationId: "UpdateExperiment" },
  { method: "DELETE", path: "/projects/{project}/features/{feature}", operationId: "DeleteFeature" },
  { method: "GET", path: "/projects/{project}/features/{feature}", operationId: "GetFeature" },
  { method: "PATCH", path: "/projects/{project}/features/{feature}", operationId: "UpdateFeature" },
  { method: "DELETE", path: "/projects/{project}/launches/{launch}", operationId: "DeleteLaunch" },
  { method: "GET", path: "/projects/{project}/launches/{launch}", operationId: "GetLaunch" },
  { method: "PATCH", path: "/projects/{project}/launches/{launch}", operationId: "UpdateLaunch" },
  { method: "DELETE", path: "/projects/{project}", operationId: "DeleteProject" },
  { method: "GET", path: "/projects/{project}", operationId: "GetProject" },
  { method: "PATCH", path: "/projects/{project}", operationId: "UpdateProject" },
  { method: "DELETE", path: "/segments/{segment}", operationId: "DeleteSegment" },
  { method: "GET", path: "/segments/{segment}", operationId: "GetSegment" },
  { method: "POST", path: "/projects/{project}/evaluations/{feature}", operationId: "EvaluateFeature" },
  {
    method: "POST",
    path: "/projects/{project}/experiments/{experiment}/results",
    operationId: "GetExperimentResults",
  },
  { method: "GET", path: "/segments/{segment}/references#type", operationId: "ListSegmentReferences" },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "POST", path: "/events/projects/{project}", operationId: "PutProjectEvents" },
  { method: "POST", path: "/projects/{project}/experiments/{experiment}/start", operationId: "StartExperiment" },
  { method: "POST", path: "/projects/{project}/launches/{launch}/start", operationId: "StartLaunch" },
  { method: "POST", path: "/projects/{project}/experiments/{experiment}/cancel", operationId: "StopExperiment" },
  { method: "POST", path: "/projects/{project}/launches/{launch}/cancel", operationId: "StopLaunch" },
  { method: "POST", path: "/test-segment-pattern", operationId: "TestSegmentPattern" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
  { method: "PATCH", path: "/projects/{project}/data-delivery", operationId: "UpdateProjectDataDelivery" },
];

/** A decoded JSON response body. */
export type JsonResponse = Record<string, unknown>;

/** A JSON request body. */
export type JsonBody = Record<string, unknown>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined | readonly (string | number)[];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link EvidentlyClient}. */
export interface ClientOptions {
  /** API root; overrides {@link ClientOptions.region} when provided. */
  baseUrl?: string;
  /** AWS region used to build the default endpoint (default `us-east-1`). */
  region?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Value for the `Authorization` header (for example a SigV4 signature). */
  authorization?: string;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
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

const DEFAULT_REGION = "us-east-1";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

function endpointForRegion(region: string): string {
  return `https://${region === "cn-north-1" || region === "cn-northwest-1" ? "evidently" : "evidently"}.${region}.amazonaws.com`;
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

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return {};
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
 * Typed client for Amazon CloudWatch Evidently.
 *
 * @example
 * const client = new EvidentlyClient({ region: "eu-west-1", authorization: sigv4 });
 * const projects = await client.listProjects();
 */
export class EvidentlyClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly authorization: string | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? endpointForRegion(options.region ?? DEFAULT_REGION);
    this.headers = options.headers ?? {};
    this.authorization = options.authorization;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    path: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const hashIndex = path.indexOf("#");
    const template = hashIndex >= 0 ? path.slice(0, hashIndex) : path;
    const filled = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${filled.startsWith("/") ? filled : `/${filled}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (typeof value === "object") {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /projects/{project}/evaluations` */
  batchEvaluateFeature(project: string, body: JsonBody, options?: RequestOptions): Promise<JsonResponse> {
    return this.invoke("POST", "/projects/{project}/evaluations", { project }, undefined, body, options);
  }

  /** `POST /projects/{project}/experiments` */
  createExperiment(project: string, body: JsonBody, options?: RequestOptions): Promise<JsonResponse> {
    return this.invoke("POST", "/projects/{project}/experiments", { project }, undefined, body, options);
  }

  /** `GET /projects/{project}/experiments` */
  listExperiments(
    project: string,
    query: Record<string, QueryValue> = {},
    options?: RequestOptions
  ): Promise<JsonResponse> {
    return this.invoke("GET", "/projects/{project}/experiments", { project }, query, undefined, options);
  }

  /** `POST /projects/{project}/features` */
  createFeature(project: string, body: JsonBody, options?: RequestOptions): Promise<JsonResponse> {
    return this.invoke("POST", "/projects/{project}/features", { project }, undefined, body, options);
  }

  /** `GET /projects/{project}/features` */
  listFeatures(
    project: string,
    query: Record<string, QueryValue> = {},
    options?: RequestOptions
  ): Promise<JsonResponse> {
    return this.invoke("GET", "/projects/{project}/features", { project }, query, undefined, options);
  }

  /** `POST /projects/{project}/launches` */
  createLaunch(project: string, body: JsonBody, options?: RequestOptions): Promise<JsonResponse> {
    return this.invoke("POST", "/projects/{project}/launches", { project }, undefined, body, options);
  }

  /** `GET /projects/{project}/launches` */
  listLaunches(
    project: string,
    query: Record<string, QueryValue> = {},
    options?: RequestOptions
  ): Promise<JsonResponse> {
    return this.invoke("GET", "/projects/{project}/launches", { project }, query, undefined, options);
  }

  /** `POST /projects` */
  createProject(body: JsonBody, options?: RequestOptions): Promise<JsonResponse> {
    return this.invoke("POST", "/projects", {}, undefined, body, options);
  }

  /** `GET /projects` */
  listProjects(query: Record<string, QueryValue> = {}, options?: RequestOptions): Promise<JsonResponse> {
    return this.invoke("GET", "/projects", {}, query, undefined, options);
  }

  /** `POST /segments` */
  createSegment(body: JsonBody, options?: RequestOptions): Promise<JsonResponse> {
    return this.invoke("POST", "/segments", {}, undefined, body, options);
  }

  /** `GET /segments` */
  listSegments(query: Record<string, QueryValue> = {}, options?: RequestOptions): Promise<JsonResponse> {
    return this.invoke("GET", "/segments", {}, query, undefined, options);
  }

  /** `DELETE /projects/{project}/experiments/{experiment}` */
  deleteExperiment(project: string, experiment: string, options?: RequestOptions): Promise<JsonResponse> {
    return this.invoke(
      "DELETE",
      "/projects/{project}/experiments/{experiment}",
      { project, experiment },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /projects/{project}/experiments/{experiment}` */
  getExperiment(project: string, experiment: string, options?: RequestOptions): Promise<JsonResponse> {
    return this.invoke(
      "GET",
      "/projects/{project}/experiments/{experiment}",
      { project, experiment },
      undefined,
      undefined,
      options
    );
  }

  /** `PATCH /projects/{project}/experiments/{experiment}` */
  updateExperiment(
    project: string,
    experiment: string,
    body: JsonBody,
    options?: RequestOptions
  ): Promise<JsonResponse> {
    return this.invoke(
      "PATCH",
      "/projects/{project}/experiments/{experiment}",
      { project, experiment },
      undefined,
      body,
      options
    );
  }

  /** `DELETE /projects/{project}/features/{feature}` */
  deleteFeature(project: string, feature: string, options?: RequestOptions): Promise<JsonResponse> {
    return this.invoke(
      "DELETE",
      "/projects/{project}/features/{feature}",
      { project, feature },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /projects/{project}/features/{feature}` */
  getFeature(project: string, feature: string, options?: RequestOptions): Promise<JsonResponse> {
    return this.invoke(
      "GET",
      "/projects/{project}/features/{feature}",
      { project, feature },
      undefined,
      undefined,
      options
    );
  }

  /** `PATCH /projects/{project}/features/{feature}` */
  updateFeature(
    project: string,
    feature: string,
    body: JsonBody,
    options?: RequestOptions
  ): Promise<JsonResponse> {
    return this.invoke(
      "PATCH",
      "/projects/{project}/features/{feature}",
      { project, feature },
      undefined,
      body,
      options
    );
  }

  /** `DELETE /projects/{project}/launches/{launch}` */
  deleteLaunch(project: string, launch: string, options?: RequestOptions): Promise<JsonResponse> {
    return this.invoke(
      "DELETE",
      "/projects/{project}/launches/{launch}",
      { project, launch },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /projects/{project}/launches/{launch}` */
  getLaunch(project: string, launch: string, options?: RequestOptions): Promise<JsonResponse> {
    return this.invoke(
      "GET",
      "/projects/{project}/launches/{launch}",
      { project, launch },
      undefined,
      undefined,
      options
    );
  }

  /** `PATCH /projects/{project}/launches/{launch}` */
  updateLaunch(
    project: string,
    launch: string,
    body: JsonBody,
    options?: RequestOptions
  ): Promise<JsonResponse> {
    return this.invoke(
      "PATCH",
      "/projects/{project}/launches/{launch}",
      { project, launch },
      undefined,
      body,
      options
    );
  }

  /** `DELETE /projects/{project}` */
  deleteProject(project: string, options?: RequestOptions): Promise<JsonResponse> {
    return this.invoke("DELETE", "/projects/{project}", { project }, undefined, undefined, options);
  }

  /** `GET /projects/{project}` */
  getProject(project: string, options?: RequestOptions): Promise<JsonResponse> {
    return this.invoke("GET", "/projects/{project}", { project }, undefined, undefined, options);
  }

  /** `PATCH /projects/{project}` */
  updateProject(project: string, body: JsonBody, options?: RequestOptions): Promise<JsonResponse> {
    return this.invoke("PATCH", "/projects/{project}", { project }, undefined, body, options);
  }

  /** `DELETE /segments/{segment}` */
  deleteSegment(segment: string, options?: RequestOptions): Promise<JsonResponse> {
    return this.invoke("DELETE", "/segments/{segment}", { segment }, undefined, undefined, options);
  }

  /** `GET /segments/{segment}` */
  getSegment(segment: string, options?: RequestOptions): Promise<JsonResponse> {
    return this.invoke("GET", "/segments/{segment}", { segment }, undefined, undefined, options);
  }

  /** `POST /projects/{project}/evaluations/{feature}` */
  evaluateFeature(
    project: string,
    feature: string,
    body: JsonBody,
    options?: RequestOptions
  ): Promise<JsonResponse> {
    return this.invoke(
      "POST",
      "/projects/{project}/evaluations/{feature}",
      { project, feature },
      undefined,
      body,
      options
    );
  }

  /** `POST /projects/{project}/experiments/{experiment}/results` */
  getExperimentResults(
    project: string,
    experiment: string,
    body: JsonBody,
    options?: RequestOptions
  ): Promise<JsonResponse> {
    return this.invoke(
      "POST",
      "/projects/{project}/experiments/{experiment}/results",
      { project, experiment },
      undefined,
      body,
      options
    );
  }

  /** `GET /segments/{segment}/references#type` */
  listSegmentReferences(
    segment: string,
    type: "EXPERIMENT" | "LAUNCH",
    query: Record<string, QueryValue> = {},
    options?: RequestOptions
  ): Promise<JsonResponse> {
    return this.invoke(
      "GET",
      "/segments/{segment}/references#type",
      { segment },
      { ...query, type },
      undefined,
      options
    );
  }

  /** `GET /tags/{resourceArn}` */
  listTagsForResource(resourceArn: string, options?: RequestOptions): Promise<JsonResponse> {
    return this.invoke("GET", "/tags/{resourceArn}", { resourceArn }, undefined, undefined, options);
  }

  /** `POST /tags/{resourceArn}` */
  tagResource(resourceArn: string, body: JsonBody, options?: RequestOptions): Promise<JsonResponse> {
    return this.invoke("POST", "/tags/{resourceArn}", { resourceArn }, undefined, body, options);
  }

  /** `POST /events/projects/{project}` */
  putProjectEvents(project: string, body: JsonBody, options?: RequestOptions): Promise<JsonResponse> {
    return this.invoke("POST", "/events/projects/{project}", { project }, undefined, body, options);
  }

  /** `POST /projects/{project}/experiments/{experiment}/start` */
  startExperiment(
    project: string,
    experiment: string,
    body: JsonBody,
    options?: RequestOptions
  ): Promise<JsonResponse> {
    return this.invoke(
      "POST",
      "/projects/{project}/experiments/{experiment}/start",
      { project, experiment },
      undefined,
      body,
      options
    );
  }

  /** `POST /projects/{project}/launches/{launch}/start` */
  startLaunch(project: string, launch: string, options?: RequestOptions): Promise<JsonResponse> {
    return this.invoke(
      "POST",
      "/projects/{project}/launches/{launch}/start",
      { project, launch },
      undefined,
      undefined,
      options
    );
  }

  /** `POST /projects/{project}/experiments/{experiment}/cancel` */
  stopExperiment(
    project: string,
    experiment: string,
    body: JsonBody = {},
    options?: RequestOptions
  ): Promise<JsonResponse> {
    return this.invoke(
      "POST",
      "/projects/{project}/experiments/{experiment}/cancel",
      { project, experiment },
      undefined,
      body,
      options
    );
  }

  /** `POST /projects/{project}/launches/{launch}/cancel` */
  stopLaunch(
    project: string,
    launch: string,
    body: JsonBody = {},
    options?: RequestOptions
  ): Promise<JsonResponse> {
    return this.invoke(
      "POST",
      "/projects/{project}/launches/{launch}/cancel",
      { project, launch },
      undefined,
      body,
      options
    );
  }

  /** `POST /test-segment-pattern` */
  testSegmentPattern(body: JsonBody, options?: RequestOptions): Promise<JsonResponse> {
    return this.invoke("POST", "/test-segment-pattern", {}, undefined, body, options);
  }

  /** `DELETE /tags/{resourceArn}#tagKeys` */
  untagResource(
    resourceArn: string,
    tagKeys: readonly string[],
    options?: RequestOptions
  ): Promise<JsonResponse> {
    return this.invoke("DELETE", "/tags/{resourceArn}#tagKeys", { resourceArn }, { tagKeys }, undefined, options);
  }

  /** `PATCH /projects/{project}/data-delivery` */
  updateProjectDataDelivery(
    project: string,
    body: JsonBody,
    options?: RequestOptions
  ): Promise<JsonResponse> {
    return this.invoke("PATCH", "/projects/{project}/data-delivery", { project }, undefined, body, options);
  }

  private async invoke(
    method: string,
    path: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue> | undefined,
    body: JsonBody | undefined,
    options: RequestOptions | undefined
  ): Promise<JsonResponse> {
    const url = this.buildUrl(path, pathParams, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options?.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.authorization !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(this.authorization));
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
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
          return parsed as JsonResponse;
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
        options?.signal?.removeEventListener("abort", forwardAbort);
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

/** Convenience factory mirroring `new EvidentlyClient(options)`. */
export function createClient(options: ClientOptions = {}): EvidentlyClient {
  return new EvidentlyClient(options);
}
