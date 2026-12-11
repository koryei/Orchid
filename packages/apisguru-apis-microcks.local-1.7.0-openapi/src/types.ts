/**
 * Type surface of the Microcks SDK.
 *
 * Everything here is erased at build time, so splitting it out of the client
 * costs nothing in the bundle and keeps the runtime code focused.
 */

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

/** Constructor options for `OrchidClient`. */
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
