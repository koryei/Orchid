/**
 * Zero-dependency TypeScript SDK for the Microcks API v1.7
 * (`apisguru-apis-microcks.local-1.7.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `FormData` and `AbortController`.
 *
 * Hardened against SSRF/origin override, path traversal, prototype pollution,
 * CRLF header injection, oversized/deeply nested payloads and token leakage.
 */
import { ROUTES } from "./routes";
import {
  ApiError,
  DEFAULT_BASE_URL,
  RETRYABLE_STATUS,
  SingleFlightTokenSource,
  TimeoutError,
  UNSAFE_KEYS,
  fillPath,
  parseResponse,
  parseRetryAfter,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  serializeBody,
  sleep,
  toFormData,
  type RequestConfig,
} from "./http";
import type {
  ClientOptions,
  Counter,
  CounterMap,
  DailyInvocationStatistic,
  FeaturesConfig,
  FetchLike,
  ImportJob,
  KeycloakConfig,
  LabelsMap,
  Metadata,
  OperationOverrideDTO,
  PageParams,
  QueryValue,
  RequestOptions,
  RequestResponsePair,
  Resource,
  Secret,
  Service,
  ServicePage,
  ServiceResponse,
  TestCaseResult,
  TestCaseReturnDTO,
  TestConformanceMetric,
  TestRequest,
  TestResult,
  TestResultSummary,
  UnidirectionalEvent,
  WeightedMetricValue,
} from "./types";

export { ApiError, TimeoutError };
export type * from "./types";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document (44 operations). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

const EMPTY: RequestConfig = {};

/**
 * Typed client for the Microcks API.
 *
 * Every method dispatches through one route table, so each endpoint literal
 * lives in a single place and one shared request pipeline serves all 44
 * operations.
 *
 * @example
 * const client = new OrchidClient();
 * const services = await client.getServices({ page: 0, size: 20 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxRetryDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly tokenSource: SingleFlightTokenSource | null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxRetryDelayMs = options.maxRetryDelayMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.tokenSource = options.auth ? new SingleFlightTokenSource(options.auth) : null;
  }

  /** Number of OAuth token refreshes started by this client (single-flight diagnostics). */
  get tokenRefreshCount(): number {
    return this.tokenSource?.refreshCount ?? 0;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams?: Record<string, string | number>,
    query?: Record<string, QueryValue>
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = fillPath(path, pathParams);
    const url = new URL(`${base}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username.length > 0 || url.password.length > 0) {
      throw new Error("URL credentials are not allowed");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null) {
        continue;
      }
      if (UNSAFE_KEYS.has(key)) {
        throw new Error("Unsafe query parameter rejected");
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
        continue;
      }
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** `POST /artifact/upload` — upload an artifact to be imported by Microcks. */
  uploadArtifact(
    file: Blob,
    mainArtifact: boolean,
    fileName = "artifact.json",
    options?: RequestOptions
  ): Promise<string> {
    return this.send<string>(0, {
      query: { mainArtifact },
      formData: toFormData(file, fileName),
      options,
    });
  }

  /** `GET /export` — export a repository snapshot with the requested services. */
  exportSnapshot(serviceIds: readonly string[], options?: RequestOptions): Promise<string> {
    return this.send<string>(1, { query: { serviceIds: [...serviceIds] }, options });
  }

  /** `GET /features/config` — optional features configuration. */
  getFeaturesConfiguration(options?: RequestOptions): Promise<FeaturesConfig> {
    return this.send<FeaturesConfig>(2, { options });
  }

  /** `POST /import` — import a repository snapshot previously exported. */
  importSnapshot(file: Blob, fileName = "snapshot.json", options?: RequestOptions): Promise<void> {
    return this.send<void>(3, { formData: toFormData(file, fileName), options });
  }

  /** `GET /jobs` — retrieve a page of ImportJobs. */
  getImportJobs(
    params: PageParams & { name?: string } = {},
    options?: RequestOptions
  ): Promise<ImportJob[]> {
    return this.send<ImportJob[]>(4, {
      query: { page: params.page, size: params.size, name: params.name },
      options,
    });
  }

  /** `POST /jobs` — create a new ImportJob. */
  createImportJob(job: ImportJob, options?: RequestOptions): Promise<ImportJob> {
    return this.send<ImportJob>(5, { body: job, options });
  }

  /** `GET /jobs/count` — number of ImportJobs in the datastore. */
  getImportJobCounter(options?: RequestOptions): Promise<Counter> {
    return this.send<Counter>(6, { options });
  }

  /** `DELETE /jobs/{id}` — delete an ImportJob. */
  deleteImportJob(id: string, options?: RequestOptions): Promise<unknown> {
    return this.send<unknown>(7, { pathParams: { id }, options });
  }

  /** `GET /jobs/{id}` — retrieve an ImportJob by identifier. */
  getImportJob(id: string, options?: RequestOptions): Promise<ImportJob> {
    return this.send<ImportJob>(8, { pathParams: { id }, options });
  }

  /** `POST /jobs/{id}` — update an ImportJob. */
  updateImportJob(id: string, job: ImportJob, options?: RequestOptions): Promise<ImportJob> {
    return this.send<ImportJob>(9, { pathParams: { id }, body: job, options });
  }

  /** `PUT /jobs/{id}/activate` — make an ImportJob active. */
  activateImportJob(id: string, options?: RequestOptions): Promise<ImportJob> {
    return this.send<ImportJob>(10, { pathParams: { id }, options });
  }

  /** `PUT /jobs/{id}/start` — force an ImportJob to import immediately. */
  startImportJob(id: string, options?: RequestOptions): Promise<ImportJob> {
    return this.send<ImportJob>(11, { pathParams: { id }, options });
  }

  /** `PUT /jobs/{id}/stop` — deactivate an ImportJob. */
  stopImportJob(id: string, options?: RequestOptions): Promise<ImportJob> {
    return this.send<ImportJob>(12, { pathParams: { id }, options });
  }

  /** `GET /keycloak/config` — authentication configuration. */
  getKeycloakConfig(options?: RequestOptions): Promise<KeycloakConfig> {
    return this.send<KeycloakConfig>(13, { options });
  }

  /** `GET /metrics/conformance/aggregate` — aggregated conformance metrics. */
  getConformanceMetricsAggregation(options?: RequestOptions): Promise<WeightedMetricValue[]> {
    return this.send<WeightedMetricValue[]>(14, { options });
  }

  /** `GET /metrics/conformance/service/{serviceId}` — conformance metric of a Service. */
  getServiceTestConformanceMetric(
    serviceId: string,
    options?: RequestOptions
  ): Promise<TestConformanceMetric> {
    return this.send<TestConformanceMetric>(15, { pathParams: { serviceId }, options });
  }

  /** `GET /metrics/invocations/global` — aggregated invocation statistics for a day. */
  getAggregatedInvocationsStats(
    day?: string,
    options?: RequestOptions
  ): Promise<DailyInvocationStatistic> {
    return this.send<DailyInvocationStatistic>(16, { query: { day }, options });
  }

  /** `GET /metrics/invocations/global/latest` — invocation counters for latest days. */
  getLatestAggregatedInvocationsStats(limit?: number, options?: RequestOptions): Promise<CounterMap> {
    return this.send<CounterMap>(17, { query: { limit }, options });
  }

  /** `GET /metrics/invocations/top` — top invocation statistics for a day. */
  getTopInvocationsStatsByDay(
    params: { day?: string; limit?: number } = {},
    options?: RequestOptions
  ): Promise<DailyInvocationStatistic[]> {
    return this.send<DailyInvocationStatistic[]>(18, {
      query: { day: params.day, limit: params.limit },
      options,
    });
  }

  /** `GET /metrics/invocations/{serviceName}/{serviceVersion}` — statistics for one Service. */
  getInvocationStatsByService(
    serviceName: string,
    serviceVersion: string,
    day?: string,
    options?: RequestOptions
  ): Promise<DailyInvocationStatistic> {
    return this.send<DailyInvocationStatistic>(19, {
      pathParams: { serviceName, serviceVersion },
      query: { day },
      options,
    });
  }

  /** `GET /metrics/tests/latest` — latest tests results summaries. */
  getLatestTestResults(limit?: number, options?: RequestOptions): Promise<TestResultSummary[]> {
    return this.send<TestResultSummary[]>(20, { query: { limit }, options });
  }

  /** `GET /resources/service/{serviceId}` — resources attached to a Service or API. */
  getResourcesByService(serviceId: string, options?: RequestOptions): Promise<Resource[]> {
    return this.send<Resource[]>(21, { pathParams: { serviceId }, options });
  }

  /** `GET /resources/{name}` — retrieve a resource by its business name. */
  getResource(name: string, options?: RequestOptions): Promise<Resource> {
    return this.send<Resource>(22, { pathParams: { name }, options });
  }

  /** `GET /secrets` — retrieve a page of Secrets. */
  getSecrets(params: PageParams = {}, options?: RequestOptions): Promise<Secret[]> {
    return this.send<Secret[]>(23, { query: { page: params.page, size: params.size }, options });
  }

  /** `POST /secrets` — create a new Secret. */
  createSecret(secret: Secret, options?: RequestOptions): Promise<Secret> {
    return this.send<Secret>(24, { body: secret, options });
  }

  /** `GET /secrets/count` — number of Secrets in the datastore. */
  getSecretsCounter(options?: RequestOptions): Promise<Counter> {
    return this.send<Counter>(25, { options });
  }

  /** `DELETE /secrets/{id}` — delete a Secret. */
  deleteSecret(id: string, options?: RequestOptions): Promise<void> {
    return this.send<void>(26, { pathParams: { id }, options });
  }

  /** `GET /secrets/{id}` — retrieve a Secret. */
  getSecret(id: string, options?: RequestOptions): Promise<Secret> {
    return this.send<Secret>(27, { pathParams: { id }, options });
  }

  /** `PUT /secrets/{id}` — update a Secret. */
  updateSecret(id: string, secret?: Secret, options?: RequestOptions): Promise<void> {
    return this.send<void>(28, { pathParams: { id }, body: secret, options });
  }

  /** `GET /services` — retrieve a page of Services and APIs. */
  getServices(params: PageParams = {}, options?: RequestOptions): Promise<ServicePage> {
    return this.send<ServicePage>(29, { query: { page: params.page, size: params.size }, options });
  }

  /** `GET /services/count` — number of Services in the datastore. */
  getServicesCounter(options?: RequestOptions): Promise<Counter> {
    return this.send<Counter>(30, { options });
  }

  /** `GET /services/labels` — already used labels for Services. */
  getServicesLabels(options?: RequestOptions): Promise<LabelsMap> {
    return this.send<LabelsMap>(31, { options });
  }

  /** `GET /services/search` — search Services matching a criterion map. */
  searchServices(queryMap: Record<string, string>, options?: RequestOptions): Promise<Service[]> {
    return this.send<Service[]>(32, { query: { ...queryMap }, options });
  }

  /** `DELETE /services/{id}` — delete a Service. */
  deleteService(id: string, options?: RequestOptions): Promise<void> {
    return this.send<void>(33, { pathParams: { id }, options });
  }

  /** `GET /services/{id}` — get a Service, optionally with messages details. */
  getService(id: string, messages?: boolean, options?: RequestOptions): Promise<ServiceResponse> {
    return this.send<ServiceResponse>(34, { pathParams: { id }, query: { messages }, options });
  }

  /** `PUT /services/{id}/metadata` — update the metadata of a Service. */
  updateServiceMetadata(id: string, metadata: Metadata, options?: RequestOptions): Promise<void> {
    return this.send<void>(35, { pathParams: { id }, body: metadata, options });
  }

  /** `PUT /services/{id}/operation` — override the properties of one operation. */
  overrideServiceOperation(
    id: string,
    operationName: string,
    override: OperationOverrideDTO,
    options?: RequestOptions
  ): Promise<void> {
    return this.send<void>(36, {
      pathParams: { id },
      query: { operationName },
      body: override,
      options,
    });
  }

  /** `POST /tests` — create and launch a new test. */
  createTest(request: TestRequest, options?: RequestOptions): Promise<TestResult> {
    return this.send<TestResult>(37, { body: request, options });
  }

  /** `GET /tests/service/{serviceId}` — test results of a Service. */
  getTestResultsByService(serviceId: string, options?: RequestOptions): Promise<TestResult[]> {
    return this.send<TestResult[]>(38, { pathParams: { serviceId }, options });
  }

  /** `GET /tests/service/{serviceId}/count` — number of test results for a Service. */
  getTestResultsByServiceCounter(serviceId: string, options?: RequestOptions): Promise<Counter> {
    return this.send<Counter>(39, { pathParams: { serviceId }, options });
  }

  /** `GET /tests/{id}` — retrieve a TestResult. */
  getTestResult(id: string, options?: RequestOptions): Promise<TestResult> {
    return this.send<TestResult>(40, { pathParams: { id }, options });
  }

  /** `GET /tests/{id}/events/{testCaseId}` — event messages of a TestCase. */
  getEventsByTestCase(
    id: string,
    testCaseId: string,
    options?: RequestOptions
  ): Promise<UnidirectionalEvent[]> {
    return this.send<UnidirectionalEvent[]>(41, { pathParams: { id, testCaseId }, options });
  }

  /** `GET /tests/{id}/messages/{testCaseId}` — request/response messages of a TestCase. */
  getMessagesByTestCase(
    id: string,
    testCaseId: string,
    options?: RequestOptions
  ): Promise<RequestResponsePair[]> {
    return this.send<RequestResponsePair[]>(42, { pathParams: { id, testCaseId }, options });
  }

  /** `POST /tests/{id}/testCaseResult` — report a TestCaseResult. */
  reportTestCaseResult(
    id: string,
    result: TestCaseReturnDTO,
    options?: RequestOptions
  ): Promise<TestCaseResult> {
    return this.send<TestCaseResult>(43, { pathParams: { id }, body: result, options });
  }

  private async send<T>(routeId: number, cfg: RequestConfig = EMPTY): Promise<T> {
    const route = ROUTES[routeId];
    const method = route ? route[0] : "GET";
    const path = route ? route[1] : "";
    const url = this.buildUrl(path, cfg.pathParams, cfg.query);
    const label = `${method} ${path}`;
    const signal = cfg.options?.signal;
    const retries = this.maxRetries;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= retries; attempt += 1) {
      if (signal?.aborted) {
        throw new Error(`Request aborted: ${label}`);
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers: Record<string, string> = { Accept: "application/json" };
        for (const [key, value] of Object.entries(this.headers)) {
          headers[sanitizeHeaderName(key)] = sanitizeHeaderValue(value);
        }
        const tokenSource = this.tokenSource;
        if (tokenSource) {
          const token = await tokenSource.resolve();
          headers[tokenSource.headerName] = sanitizeHeaderValue(`${tokenSource.prefix}${token}`);
        }

        let payload: BodyInit | undefined = cfg.formData;
        if (payload === undefined && cfg.body !== undefined) {
          payload = serializeBody(cfg.body);
          headers["Content-Type"] = "application/json";
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = await parseResponse(response);

        if (response.ok) {
          return parsed as T;
        }
        if (!RETRYABLE_STATUS.has(response.status) || attempt === retries) {
          throw new ApiError(`HTTP ${response.status} for ${label}`, response.status, parsed);
        }
        const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
        const exponential = this.baseDelayMs * 2 ** attempt;
        const delay =
          retryAfter > 0
            ? Math.min(Math.max(retryAfter, exponential), this.maxRetryDelayMs)
            : Math.min(exponential, this.maxRetryDelayMs);
        await sleep(delay);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = timedOut ? new TimeoutError(this.timeoutMs) : error;
        if (signal?.aborted) {
          throw new Error(`Request aborted: ${label}`);
        }
        if (attempt === retries) {
          throw lastError;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw lastError;
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
