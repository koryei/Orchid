/**
 * Zero-dependency TypeScript SDK for the Microcks API v1.7
 * (`apisguru-apis-microcks.local-1.7.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `FormData` and `AbortController`.
 *
 * Hardened against SSRF/origin override, path traversal, prototype pollution,
 * CRLF header injection, oversized/deeply nested payloads and token leakage.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document (44 operations). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/artifact/upload", operationId: "uploadArtifact" },
  { method: "GET", path: "/export", operationId: "exportSnapshot" },
  { method: "GET", path: "/features/config", operationId: "GetFeaturesConfiguration" },
  { method: "POST", path: "/import", operationId: "importSnapshot" },
  { method: "GET", path: "/jobs", operationId: "GetImportJobs" },
  { method: "POST", path: "/jobs", operationId: "CreateImportJob" },
  { method: "GET", path: "/jobs/count", operationId: "GetImportJobCounter" },
  { method: "DELETE", path: "/jobs/{id}", operationId: "DeleteImportJob" },
  { method: "GET", path: "/jobs/{id}", operationId: "GetImportJob" },
  { method: "POST", path: "/jobs/{id}", operationId: "UpdateImportJob" },
  { method: "PUT", path: "/jobs/{id}/activate", operationId: "ActivateImportJob" },
  { method: "PUT", path: "/jobs/{id}/start", operationId: "StartImportJob" },
  { method: "PUT", path: "/jobs/{id}/stop", operationId: "StopImportJob" },
  { method: "GET", path: "/keycloak/config", operationId: "GetKeycloakConfig" },
  { method: "GET", path: "/metrics/conformance/aggregate", operationId: "GetConformanceMetricsAggregation" },
  {
    method: "GET",
    path: "/metrics/conformance/service/{serviceId}",
    operationId: "GetServiceTestConformanceMetric",
  },
  { method: "GET", path: "/metrics/invocations/global", operationId: "GetAggregatedInvocationsStats" },
  {
    method: "GET",
    path: "/metrics/invocations/global/latest",
    operationId: "GetLatestAggregatedInvocationsStats",
  },
  { method: "GET", path: "/metrics/invocations/top", operationId: "GetTopIvnocationsStatsByDay" },
  {
    method: "GET",
    path: "/metrics/invocations/{serviceName}/{serviceVersion}",
    operationId: "GetInvocationStatsByService",
  },
  { method: "GET", path: "/metrics/tests/latest", operationId: "GetLatestTestResults" },
  { method: "GET", path: "/resources/service/{serviceId}", operationId: "GetResourcesByService" },
  { method: "GET", path: "/resources/{name}", operationId: "GetResource" },
  { method: "GET", path: "/secrets", operationId: "GetSecrets" },
  { method: "POST", path: "/secrets", operationId: "CreateSecret" },
  { method: "GET", path: "/secrets/count", operationId: "GetSecretsCounter" },
  { method: "DELETE", path: "/secrets/{id}", operationId: "DeleteSecret" },
  { method: "GET", path: "/secrets/{id}", operationId: "GetSecret" },
  { method: "PUT", path: "/secrets/{id}", operationId: "UpdateSecret" },
  { method: "GET", path: "/services", operationId: "GetServices" },
  { method: "GET", path: "/services/count", operationId: "GetServicesCounter" },
  { method: "GET", path: "/services/labels", operationId: "GetServicesLabels" },
  { method: "GET", path: "/services/search", operationId: "SearchServices" },
  { method: "DELETE", path: "/services/{id}", operationId: "DeleteService" },
  { method: "GET", path: "/services/{id}", operationId: "GetService" },
  { method: "PUT", path: "/services/{id}/metadata", operationId: "UpdateServiceMetadata" },
  { method: "PUT", path: "/services/{id}/operation", operationId: "OverrideServiceOperation" },
  { method: "POST", path: "/tests", operationId: "CreateTest" },
  { method: "GET", path: "/tests/service/{serviceId}", operationId: "GetTestResultsByService" },
  { method: "GET", path: "/tests/service/{serviceId}/count", operationId: "GetTestResultsByServiceCounter" },
  { method: "GET", path: "/tests/{id}", operationId: "GetTestResult" },
  { method: "GET", path: "/tests/{id}/events/{testCaseId}", operationId: "GetEventsByTestCase" },
  { method: "GET", path: "/tests/{id}/messages/{testCaseId}", operationId: "GetMessagesByTestCase" },
  { method: "POST", path: "/tests/{id}/testCaseResult", operationId: "ReportTestCaseResult" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (
  input: string | URL | globalThis.Request,
  init?: RequestInit
) => Promise<globalThis.Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined | (string | number)[];

/** Metadata attached to every Microcks entity. */
export interface Metadata {
  annotations?: Record<string, string>;
  createdOn: number;
  lastUpdate: number;
  labels?: Record<string, string>;
}

/** Protocol binding details for asynchronous operations. */
export interface Binding {
  type: "KAFKA" | "MQTT" | "WS" | "AMQP" | "NATS" | "GOOGLEPUBSUB";
  destinationName: string;
  destinationType?: string;
  keyType?: string;
  method?: string;
  persistent?: boolean;
  qoS?: string;
}

/** Constraint that may apply to an incoming mock parameter. */
export interface ParameterConstraint {
  name: string;
  in?: "path" | "query" | "header";
  mustMatchRegexp?: string;
  recopy?: boolean;
  required?: boolean;
}

/** One operation of a Service or API. */
export interface Operation {
  name: string;
  method: string;
  bindings?: Record<string, Binding>;
  defaultDelay?: number;
  dispatcher?: string;
  dispatcherRules?: string;
  inputName?: string;
  outputName?: string;
  parameterContraints?: ParameterConstraint[];
  resourcePaths?: string[];
}

/** A Service or API registered in the Microcks repository. */
export interface Service {
  id?: string;
  metadata?: Metadata;
  name: string;
  operations?: Operation[];
  type: "REST" | "SOAP_HTTP" | "GENERIC_REST" | "GENERIC_EVENT" | "EVENT" | "GRPC" | "GRAPHQL";
  version: string;
  xmlNS?: string;
}

/** Aggregate bean grouping a Service and its messages pairs. */
export interface ServiceView {
  service: Service;
  messagesMap: Record<string, unknown[]>;
}

/** Payload of `GET /services/{id}` (a Service or a ServiceView). */
export type ServiceResponse = Service | ServiceView;

/** Payload of `GET /services` (a single Service or a paged wrapper). */
export type ServicePage = Service | { content?: Service[] };

/** Lightweight reference to an existing Service. */
export interface ServiceRef {
  serviceId: string;
  name: string;
  version: string;
}

/** Lightweight reference to an existing Secret. */
export interface SecretRef {
  secretId: string;
  name: string;
}

/** A Secret grouping access information for a restricted resource. */
export interface Secret {
  name: string;
  description: string;
  id?: string;
  username?: string;
  password?: string;
  token?: string;
  tokenHeader?: string;
  caCertPem?: string;
}

/** An ImportJob polling a repository artifact for mocks and tests. */
export interface ImportJob {
  name: string;
  repositoryUrl: string;
  active?: boolean;
  createdDate?: string;
  etag?: string;
  frequency?: string;
  id?: string;
  lastImportDate?: string;
  lastImportError?: string;
  mainArtifact?: boolean;
  metadata?: Metadata;
  repositoryDisableSSLValidation?: boolean;
  secretRef?: SecretRef;
  serviceRefs?: ServiceRef[];
}

/** A simple counter payload. */
export interface Counter {
  counter?: number;
}

/** Generic map of counters. */
export interface CounterMap {
  [key: string]: number;
}

/** Map of already used label keys to their values. */
export interface LabelsMap {
  [key: string]: string[];
}

/** Resource attached to a Service or API. */
export interface Resource {
  id: string;
  name: string;
  content: string;
  type:
    | "WSDL"
    | "XSD"
    | "JSON_SCHEMA"
    | "OPEN_API_SPEC"
    | "OPEN_API_SCHEMA"
    | "ASYNC_API_SPEC"
    | "ASYNC_API_SCHEMA"
    | "AVRO_SCHEMA"
    | "PROTOBUF_SCHEMA"
    | "PROTOBUF_DESCRIPTION"
    | "GRAPHQL_SCHEMA";
  serviceId: string;
  path?: string;
  sourceArtifact?: string;
}

/** Daily statistic of service mock invocations. */
export interface DailyInvocationStatistic {
  id: string;
  day: string;
  serviceName: string;
  serviceVersion: string;
  dailyCount: number;
  hourlyCount?: Record<string, number>;
  minuteCount?: Record<string, number>;
}

/** Weighted metric value used by conformance aggregation. */
export interface WeightedMetricValue {
  name: string;
  weight: number;
  value: number;
}

/** Evolution trend qualifier. */
export type Trend = "DOWN" | "LOW_DOWN" | "STABLE" | "LOW_UP" | "UP";

/** Test conformance metrics of a Service. */
export interface TestConformanceMetric {
  id: string;
  serviceId: string;
  currentScore: number;
  maxPossibleScore: number;
  aggregationLabelValue?: string;
  lastUpdateDay?: string;
  latestScores?: Record<string, number>;
  latestTrend?: Trend;
}

/** Summary of a test result. */
export interface TestResultSummary {
  id: string;
  testDate: number;
  serviceId: string;
  success: boolean;
}

/** Type of test strategy used by a runner. */
export type TestRunnerType =
  | "HTTP"
  | "SOAP_HTTP"
  | "SOAP_UI"
  | "POSTMAN"
  | "OPEN_API_SCHEMA"
  | "ASYNC_API_SCHEMA"
  | "GRPC_PROTOBUF"
  | "GRAPHQL_SCHEMA";

/** Additional headers for Service/API operations. */
export type OperationHeaders = Record<string, { name: string; values: string }[]>;

/** Request body for launching a new test. */
export interface TestRequest {
  serviceId: string;
  testEndpoint: string;
  runnerType: TestRunnerType;
  timeout: number;
  filteredOperations?: string[];
  operationHeaders?: OperationHeaders;
  secretName?: string;
}

/** Result of a test case. */
export interface TestCaseResult {
  success: boolean;
  elapsedTime: number;
  operationName: string;
  testStepResults?: TestStepResult[];
}

/** Result of one test step. */
export interface TestStepResult {
  success: boolean;
  elapsedTime?: number;
  eventMessageName?: string;
  message?: string;
  requestName?: string;
}

/** Result of a Service or API test run. */
export interface TestResult {
  id: string;
  version: number;
  testNumber: number;
  testDate: number;
  testedEndpoint: string;
  serviceId: string;
  success: boolean;
  inProgress: boolean;
  runnerType: TestRunnerType;
  elapsedTime?: number;
  operationHeaders?: OperationHeaders;
  secretRef?: SecretRef;
  testCaseResults?: TestCaseResult[];
  timeout?: number;
}

/** Wrapper for reporting a TestCaseResult. */
export interface TestCaseReturnDTO {
  operationName: string;
}

/** Asynchronous event message. */
export interface EventMessage {
  id: string;
  mediaType: string;
  content?: string;
  headers?: { name: string; values: string[] }[];
  name?: string;
  operationId?: string;
  testCaseId?: string;
}

/** Unidirectional exchange represented as an event message. */
export interface UnidirectionalEvent {
  type: "unidirEvent";
  eventMessage: EventMessage;
}

/** Request part of a request/response exchange. */
export interface ExchangeRequest {
  name: string;
  operationId: string;
  content?: string;
  headers?: { name: string; values: string[] }[];
  id?: string;
  testCaseId?: string;
}

/** Response part of a request/response exchange. */
export interface ExchangeResponse {
  operationId: string;
  name: string;
  content?: string;
  headers?: { name: string; values: string[] }[];
  id?: string;
  testCaseId?: string;
}

/** Request associated with its response. */
export interface RequestResponsePair {
  type: "reqRespPair";
  request: ExchangeRequest;
  response: ExchangeResponse;
}

/** Mutable operation properties accepted by the override endpoint. */
export interface OperationOverrideDTO {
  defaultDelay?: number;
  dispatcher?: string;
  dispatcherRules?: string;
  parameterConstraints?: ParameterConstraint[];
}

/** Keycloak / SSO configuration. */
export interface KeycloakConfig {
  realm: string;
  "auth-server-url": string;
  "public-client": string;
  "ssl-required": "none" | "external";
  resource: string;
  enabled: boolean;
}

/** Optional features configuration. */
export interface FeaturesConfig {
  [key: string]: unknown;
}

/** Provider of an OAuth-style access token shared by every request. */
export interface TokenProvider {
  /** Resolve a token. Concurrent callers share one in-flight refresh. */
  getToken(): Promise<string>;
  /** Header receiving the token (default `Authorization`). */
  headerName?: string;
  /** Prefix prepended to the token (default `Bearer `). */
  prefix?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the Microcks `/api` root. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound for a `Retry-After` driven delay in milliseconds (default 2000). */
  maxRetryDelayMs?: number;
  /** Optional token provider enabling single-flight OAuth refresh. */
  auth?: TokenProvider;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Paging parameters shared by the list endpoints. */
export interface PageParams {
  page?: number;
  size?: number;
}

/** Internal request description shared by every SDK method. */
interface RequestConfig {
  method: string;
  path: string;
  pathParams?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  headers?: Record<string, string>;
  body?: unknown;
  formData?: FormData;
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

/** Error thrown when a single attempt exceeds `timeoutMs`. */
export class TimeoutError extends Error {
  readonly timeoutMs: number;

  constructor(timeoutMs: number) {
    super(`Request timed out after ${timeoutMs}ms`);
    this.name = "TimeoutError";
    this.timeoutMs = timeoutMs;
  }
}

const DEFAULT_BASE_URL = "http://microcks.local/api";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Maximum depth accepted while walking request payloads (prototype/DoS guard). */
const MAX_PAYLOAD_DEPTH = 100;
/** Maximum number of nodes accepted while walking request payloads (DoS guard). */
const MAX_PAYLOAD_NODES = 200_000;

const HEADER_NAME_PATTERN = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Reject header values containing CR/LF or NUL so no header injection is possible.
 * The offending value is never echoed back, preventing secret leakage.
 */
function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\0]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject malformed header names (request smuggling / header injection). */
function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME_PATTERN.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/**
 * Walk a payload iteratively (no recursion, so deep nesting cannot overflow the
 * stack) and reject prototype-pollution keys or oversized/deeply nested input.
 */
function assertSafePayload(value: unknown): void {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_PAYLOAD_NODES) {
      throw new Error("Payload too large");
    }
    if (current.depth > MAX_PAYLOAD_DEPTH) {
      throw new Error("Payload nested too deeply");
    }
    const node = current.node;
    if (node === null || typeof node !== "object") {
      continue;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push({ node: item, depth: current.depth + 1 });
      }
      continue;
    }
    if (node instanceof Blob || node instanceof FormData || node instanceof Date) {
      continue;
    }
    for (const key of Object.keys(node)) {
      if (UNSAFE_KEYS.has(key)) {
        throw new Error("Unsafe object key rejected");
      }
      stack.push({ node: (node as Record<string, unknown>)[key], depth: current.depth + 1 });
    }
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Encode a single path parameter so it can never become a dot segment.
 *
 * `encodeURIComponent` keeps `..` intact, and the URL parser would then pop the
 * preceding segment; encoding bare dot segments keeps every value in one segment.
 */
function encodePathSegment(value: string | number): string {
  const encoded = encodeURIComponent(String(value));
  if (encoded === ".") {
    return "%2E";
  }
  if (encoded === "..") {
    return "%2E%2E";
  }
  return encoded;
}

function fillPath(template: string, params: Record<string, string | number> | undefined): string {
  if (!params) {
    return template;
  }
  return template.replace(/\{([^}]+)\}/g, (match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      return match;
    }
    return encodePathSegment(value);
  });
}

async function parseResponse(response: globalThis.Response): Promise<unknown> {
  const text = await response.text();
  if (text.length === 0) {
    return undefined;
  }
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("json")) {
    try {
      return JSON.parse(text);
    } catch {
      if (response.ok) {
        throw new ApiError("Malformed JSON response", response.status, text);
      }
      return text;
    }
  }
  return text;
}

function serializeBody(body: unknown): { payload: string; contentType: string } {
  assertSafePayload(body);
  if (typeof body === "string") {
    return { payload: body, contentType: "application/json" };
  }
  return { payload: JSON.stringify(body), contentType: "application/json" };
}

function toFormData(file: Blob, fileName: string): FormData {
  const form = new FormData();
  form.append("file", file, fileName);
  return form;
}

/** Parse a `Retry-After` header (delta-seconds or HTTP-date) into milliseconds. */
function parseRetryAfter(value: string | null): number {
  if (value === null || value.trim().length === 0) {
    return 0;
  }
  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) {
    return Number(trimmed) * 1000;
  }
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) {
    return 0;
  }
  return Math.max(0, date - Date.now());
}

/**
 * Single-flight wrapper around a token provider.
 *
 * Concurrent callers share one in-flight refresh, so a burst of requests never
 * triggers a refresh stampede, and a failed refresh is not cached.
 */
class SingleFlightTokenSource {
  private readonly provider: TokenProvider;
  private inflight: Promise<string> | null = null;
  private refreshes = 0;

  constructor(provider: TokenProvider) {
    this.provider = provider;
  }

  get headerName(): string {
    return sanitizeHeaderName(this.provider.headerName ?? "Authorization");
  }

  get prefix(): string {
    return this.provider.prefix ?? "Bearer ";
  }

  get refreshCount(): number {
    return this.refreshes;
  }

  resolve(): Promise<string> {
    if (this.inflight === null) {
      this.refreshes += 1;
      this.inflight = this.provider.getToken().then(
        (token) => {
          this.inflight = null;
          return token;
        },
        (error: unknown) => {
          this.inflight = null;
          throw error;
        }
      );
    }
    return this.inflight;
  }
}

/**
 * Typed client for the Microcks API.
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
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const baseUrl = new URL(base);
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username.length > 0 || url.password.length > 0) {
      throw new Error("URL credentials are not allowed");
    }
    const basePath = baseUrl.pathname.endsWith("/") ? baseUrl.pathname : `${baseUrl.pathname}/`;
    const resolvedPath = url.pathname.endsWith("/") ? url.pathname : `${url.pathname}/`;
    if (!resolvedPath.startsWith(basePath)) {
      throw new Error("Path traversal blocked");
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
  async uploadArtifact(
    file: Blob,
    mainArtifact: boolean,
    fileName = "artifact.json",
    options: RequestOptions = {}
  ): Promise<string> {
    return this.send<string>({
      method: "POST",
      path: "/artifact/upload",
      query: { mainArtifact },
      formData: toFormData(file, fileName),
      options,
    });
  }

  /** `GET /export` — export a repository snapshot with the requested services. */
  async exportSnapshot(serviceIds: readonly string[], options: RequestOptions = {}): Promise<string> {
    return this.send<string>({
      method: "GET",
      path: "/export",
      query: { serviceIds: [...serviceIds] },
      options,
    });
  }

  /** `GET /features/config` — optional features configuration. */
  async getFeaturesConfiguration(options: RequestOptions = {}): Promise<FeaturesConfig> {
    return this.send<FeaturesConfig>({ method: "GET", path: "/features/config", options });
  }

  /** `POST /import` — import a repository snapshot previously exported. */
  async importSnapshot(file: Blob, fileName = "snapshot.json", options: RequestOptions = {}): Promise<void> {
    return this.send<void>({
      method: "POST",
      path: "/import",
      formData: toFormData(file, fileName),
      options,
    });
  }

  /** `GET /jobs` — retrieve a page of ImportJobs. */
  async getImportJobs(params: PageParams & { name?: string } = {}, options: RequestOptions = {}): Promise<ImportJob[]> {
    return this.send<ImportJob[]>({
      method: "GET",
      path: "/jobs",
      query: { page: params.page, size: params.size, name: params.name },
      options,
    });
  }

  /** `POST /jobs` — create a new ImportJob. */
  async createImportJob(job: ImportJob, options: RequestOptions = {}): Promise<ImportJob> {
    return this.send<ImportJob>({ method: "POST", path: "/jobs", body: job, options });
  }

  /** `GET /jobs/count` — number of ImportJobs in the datastore. */
  async getImportJobCounter(options: RequestOptions = {}): Promise<Counter> {
    return this.send<Counter>({ method: "GET", path: "/jobs/count", options });
  }

  /** `DELETE /jobs/{id}` — delete an ImportJob. */
  async deleteImportJob(id: string, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>({ method: "DELETE", path: "/jobs/{id}", pathParams: { id }, options });
  }

  /** `GET /jobs/{id}` — retrieve an ImportJob by identifier. */
  async getImportJob(id: string, options: RequestOptions = {}): Promise<ImportJob> {
    return this.send<ImportJob>({ method: "GET", path: "/jobs/{id}", pathParams: { id }, options });
  }

  /** `POST /jobs/{id}` — update an ImportJob. */
  async updateImportJob(id: string, job: ImportJob, options: RequestOptions = {}): Promise<ImportJob> {
    return this.send<ImportJob>({ method: "POST", path: "/jobs/{id}", pathParams: { id }, body: job, options });
  }

  /** `PUT /jobs/{id}/activate` — make an ImportJob active. */
  async activateImportJob(id: string, options: RequestOptions = {}): Promise<ImportJob> {
    return this.send<ImportJob>({
      method: "PUT",
      path: "/jobs/{id}/activate",
      pathParams: { id },
      options,
    });
  }

  /** `PUT /jobs/{id}/start` — force an ImportJob to import immediately. */
  async startImportJob(id: string, options: RequestOptions = {}): Promise<ImportJob> {
    return this.send<ImportJob>({ method: "PUT", path: "/jobs/{id}/start", pathParams: { id }, options });
  }

  /** `PUT /jobs/{id}/stop` — deactivate an ImportJob. */
  async stopImportJob(id: string, options: RequestOptions = {}): Promise<ImportJob> {
    return this.send<ImportJob>({ method: "PUT", path: "/jobs/{id}/stop", pathParams: { id }, options });
  }

  /** `GET /keycloak/config` — authentication configuration. */
  async getKeycloakConfig(options: RequestOptions = {}): Promise<KeycloakConfig> {
    return this.send<KeycloakConfig>({ method: "GET", path: "/keycloak/config", options });
  }

  /** `GET /metrics/conformance/aggregate` — aggregated conformance metrics. */
  async getConformanceMetricsAggregation(options: RequestOptions = {}): Promise<WeightedMetricValue[]> {
    return this.send<WeightedMetricValue[]>({
      method: "GET",
      path: "/metrics/conformance/aggregate",
      options,
    });
  }

  /** `GET /metrics/conformance/service/{serviceId}` — conformance metric of a Service. */
  async getServiceTestConformanceMetric(
    serviceId: string,
    options: RequestOptions = {}
  ): Promise<TestConformanceMetric> {
    return this.send<TestConformanceMetric>({
      method: "GET",
      path: "/metrics/conformance/service/{serviceId}",
      pathParams: { serviceId },
      options,
    });
  }

  /** `GET /metrics/invocations/global` — aggregated invocation statistics for a day. */
  async getAggregatedInvocationsStats(
    day?: string,
    options: RequestOptions = {}
  ): Promise<DailyInvocationStatistic> {
    return this.send<DailyInvocationStatistic>({
      method: "GET",
      path: "/metrics/invocations/global",
      query: { day },
      options,
    });
  }

  /** `GET /metrics/invocations/global/latest` — invocation counters for latest days. */
  async getLatestAggregatedInvocationsStats(limit?: number, options: RequestOptions = {}): Promise<CounterMap> {
    return this.send<CounterMap>({
      method: "GET",
      path: "/metrics/invocations/global/latest",
      query: { limit },
      options,
    });
  }

  /** `GET /metrics/invocations/top` — top invocation statistics for a day. */
  async getTopInvocationsStatsByDay(
    params: { day?: string; limit?: number } = {},
    options: RequestOptions = {}
  ): Promise<DailyInvocationStatistic[]> {
    return this.send<DailyInvocationStatistic[]>({
      method: "GET",
      path: "/metrics/invocations/top",
      query: { day: params.day, limit: params.limit },
      options,
    });
  }

  /** `GET /metrics/invocations/{serviceName}/{serviceVersion}` — statistics for one Service. */
  async getInvocationStatsByService(
    serviceName: string,
    serviceVersion: string,
    day?: string,
    options: RequestOptions = {}
  ): Promise<DailyInvocationStatistic> {
    return this.send<DailyInvocationStatistic>({
      method: "GET",
      path: "/metrics/invocations/{serviceName}/{serviceVersion}",
      pathParams: { serviceName, serviceVersion },
      query: { day },
      options,
    });
  }

  /** `GET /metrics/tests/latest` — latest tests results summaries. */
  async getLatestTestResults(limit?: number, options: RequestOptions = {}): Promise<TestResultSummary[]> {
    return this.send<TestResultSummary[]>({
      method: "GET",
      path: "/metrics/tests/latest",
      query: { limit },
      options,
    });
  }

  /** `GET /resources/service/{serviceId}` — resources attached to a Service or API. */
  async getResourcesByService(serviceId: string, options: RequestOptions = {}): Promise<Resource[]> {
    return this.send<Resource[]>({
      method: "GET",
      path: "/resources/service/{serviceId}",
      pathParams: { serviceId },
      options,
    });
  }

  /** `GET /resources/{name}` — retrieve a resource by its business name. */
  async getResource(name: string, options: RequestOptions = {}): Promise<Resource> {
    return this.send<Resource>({
      method: "GET",
      path: "/resources/{name}",
      pathParams: { name },
      options,
    });
  }

  /** `GET /secrets` — retrieve a page of Secrets. */
  async getSecrets(params: PageParams = {}, options: RequestOptions = {}): Promise<Secret[]> {
    return this.send<Secret[]>({
      method: "GET",
      path: "/secrets",
      query: { page: params.page, size: params.size },
      options,
    });
  }

  /** `POST /secrets` — create a new Secret. */
  async createSecret(secret: Secret, options: RequestOptions = {}): Promise<Secret> {
    return this.send<Secret>({ method: "POST", path: "/secrets", body: secret, options });
  }

  /** `GET /secrets/count` — number of Secrets in the datastore. */
  async getSecretsCounter(options: RequestOptions = {}): Promise<Counter> {
    return this.send<Counter>({ method: "GET", path: "/secrets/count", options });
  }

  /** `DELETE /secrets/{id}` — delete a Secret. */
  async deleteSecret(id: string, options: RequestOptions = {}): Promise<void> {
    return this.send<void>({ method: "DELETE", path: "/secrets/{id}", pathParams: { id }, options });
  }

  /** `GET /secrets/{id}` — retrieve a Secret. */
  async getSecret(id: string, options: RequestOptions = {}): Promise<Secret> {
    return this.send<Secret>({ method: "GET", path: "/secrets/{id}", pathParams: { id }, options });
  }

  /** `PUT /secrets/{id}` — update a Secret. */
  async updateSecret(id: string, secret?: Secret, options: RequestOptions = {}): Promise<void> {
    return this.send<void>({
      method: "PUT",
      path: "/secrets/{id}",
      pathParams: { id },
      body: secret,
      options,
    });
  }

  /** `GET /services` — retrieve a page of Services and APIs. */
  async getServices(params: PageParams = {}, options: RequestOptions = {}): Promise<ServicePage> {
    return this.send<ServicePage>({
      method: "GET",
      path: "/services",
      query: { page: params.page, size: params.size },
      options,
    });
  }

  /** `GET /services/count` — number of Services in the datastore. */
  async getServicesCounter(options: RequestOptions = {}): Promise<Counter> {
    return this.send<Counter>({ method: "GET", path: "/services/count", options });
  }

  /** `GET /services/labels` — already used labels for Services. */
  async getServicesLabels(options: RequestOptions = {}): Promise<LabelsMap> {
    return this.send<LabelsMap>({ method: "GET", path: "/services/labels", options });
  }

  /** `GET /services/search` — search Services matching a criterion map. */
  async searchServices(queryMap: Record<string, string>, options: RequestOptions = {}): Promise<Service[]> {
    return this.send<Service[]>({
      method: "GET",
      path: "/services/search",
      query: { ...queryMap },
      options,
    });
  }

  /** `DELETE /services/{id}` — delete a Service. */
  async deleteService(id: string, options: RequestOptions = {}): Promise<void> {
    return this.send<void>({ method: "DELETE", path: "/services/{id}", pathParams: { id }, options });
  }

  /** `GET /services/{id}` — get a Service, optionally with messages details. */
  async getService(id: string, messages?: boolean, options: RequestOptions = {}): Promise<ServiceResponse> {
    return this.send<ServiceResponse>({
      method: "GET",
      path: "/services/{id}",
      pathParams: { id },
      query: { messages },
      options,
    });
  }

  /** `PUT /services/{id}/metadata` — update the metadata of a Service. */
  async updateServiceMetadata(id: string, metadata: Metadata, options: RequestOptions = {}): Promise<void> {
    return this.send<void>({
      method: "PUT",
      path: "/services/{id}/metadata",
      pathParams: { id },
      body: metadata,
      options,
    });
  }

  /** `PUT /services/{id}/operation` — override the properties of one operation. */
  async overrideServiceOperation(
    id: string,
    operationName: string,
    override: OperationOverrideDTO,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>({
      method: "PUT",
      path: "/services/{id}/operation",
      pathParams: { id },
      query: { operationName },
      body: override,
      options,
    });
  }

  /** `POST /tests` — create and launch a new test. */
  async createTest(request: TestRequest, options: RequestOptions = {}): Promise<TestResult> {
    return this.send<TestResult>({ method: "POST", path: "/tests", body: request, options });
  }

  /** `GET /tests/service/{serviceId}` — test results of a Service. */
  async getTestResultsByService(serviceId: string, options: RequestOptions = {}): Promise<TestResult[]> {
    return this.send<TestResult[]>({
      method: "GET",
      path: "/tests/service/{serviceId}",
      pathParams: { serviceId },
      options,
    });
  }

  /** `GET /tests/service/{serviceId}/count` — number of test results for a Service. */
  async getTestResultsByServiceCounter(serviceId: string, options: RequestOptions = {}): Promise<Counter> {
    return this.send<Counter>({
      method: "GET",
      path: "/tests/service/{serviceId}/count",
      pathParams: { serviceId },
      options,
    });
  }

  /** `GET /tests/{id}` — retrieve a TestResult. */
  async getTestResult(id: string, options: RequestOptions = {}): Promise<TestResult> {
    return this.send<TestResult>({ method: "GET", path: "/tests/{id}", pathParams: { id }, options });
  }

  /** `GET /tests/{id}/events/{testCaseId}` — event messages of a TestCase. */
  async getEventsByTestCase(
    id: string,
    testCaseId: string,
    options: RequestOptions = {}
  ): Promise<UnidirectionalEvent[]> {
    return this.send<UnidirectionalEvent[]>({
      method: "GET",
      path: "/tests/{id}/events/{testCaseId}",
      pathParams: { id, testCaseId },
      options,
    });
  }

  /** `GET /tests/{id}/messages/{testCaseId}` — request/response messages of a TestCase. */
  async getMessagesByTestCase(
    id: string,
    testCaseId: string,
    options: RequestOptions = {}
  ): Promise<RequestResponsePair[]> {
    return this.send<RequestResponsePair[]>({
      method: "GET",
      path: "/tests/{id}/messages/{testCaseId}",
      pathParams: { id, testCaseId },
      options,
    });
  }

  /** `POST /tests/{id}/testCaseResult` — report a TestCaseResult. */
  async reportTestCaseResult(
    id: string,
    result: TestCaseReturnDTO,
    options: RequestOptions = {}
  ): Promise<TestCaseResult> {
    return this.send<TestCaseResult>({
      method: "POST",
      path: "/tests/{id}/testCaseResult",
      pathParams: { id },
      body: result,
      options,
    });
  }

  private async send<T>(cfg: RequestConfig): Promise<T> {
    const url = this.buildUrl(cfg.path, cfg.pathParams, cfg.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (cfg.options?.signal?.aborted) {
        throw new Error(`Request aborted: ${cfg.method} ${cfg.path}`);
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      cfg.options?.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(cfg.headers ?? {})) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.tokenSource) {
          const token = await this.tokenSource.resolve();
          headers.set(
            this.tokenSource.headerName,
            sanitizeHeaderValue(`${this.tokenSource.prefix}${token}`)
          );
        }

        let payload: BodyInit | undefined;
        if (cfg.formData !== undefined) {
          payload = cfg.formData;
        } else if (cfg.body !== undefined) {
          const serialized = serializeBody(cfg.body);
          payload = serialized.payload;
          headers.set("Content-Type", serialized.contentType);
        }

        const response = await this.fetchFn(url, {
          method: cfg.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = await parseResponse(response);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${cfg.method} ${cfg.path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (timedOut) {
          lastError = new TimeoutError(this.timeoutMs);
        }
        if (cfg.options?.signal?.aborted) {
          throw new Error(`Request aborted: ${cfg.method} ${cfg.path}`);
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw lastError;
      } finally {
        clearTimeout(timer);
        cfg.options?.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${cfg.method} ${cfg.path}`);
  }

  private retryDelay(response: globalThis.Response, attempt: number): number {
    const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
    const exponential = this.baseDelayMs * 2 ** attempt;
    if (retryAfter > 0) {
      return Math.min(Math.max(retryAfter, exponential), this.maxRetryDelayMs);
    }
    return Math.min(exponential, this.maxRetryDelayMs);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
