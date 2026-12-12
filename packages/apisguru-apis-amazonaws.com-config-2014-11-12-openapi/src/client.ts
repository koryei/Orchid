/**
 * Zero-dependency TypeScript SDK for AWS Config (2014-11-12).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Requests follow the AWS JSON 1.1 protocol: every operation
 * is a POST to the service root with an `X-Amz-Target` header naming the
 * operation and a JSON body.
 */
import { resolveSameOrigin } from "./http";
import { assertHeader, assertSafePayload, redactSecrets } from "./guard";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link ConfigClient}. */
export interface ConfigClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class ConfigApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(redactSecrets(message));
    this.name = "ConfigApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://config.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_TARGET_PREFIX = "StarlingDoveService";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Identifier of a resource tracked by AWS Config. */
export interface ResourceKey {
  resourceType?: string;
  resourceId?: string;
}

/** Key-value metadata attached to an AWS Config resource. */
export interface Tag {
  Key?: string;
  Value?: string;
}

/** Identifier of a resource inside a configuration aggregator. */
export interface AggregateResourceIdentifier {
  SourceAccountId?: string;
  SourceRegion?: string;
  ResourceId?: string;
  ResourceType?: string;
  ResourceName?: string;
}

/** Request payload of an AWS Config operation. */
export interface ConfigRequest extends JsonObject {}

/** Response payload of an AWS Config operation. */
export interface ConfigResponse extends JsonObject {}

/** Result of an operation whose OpenAPI response carries no body. */
export type EmptyResult = JsonObject;

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "BatchGetAggregateResourceConfig",
  "BatchGetResourceConfig",
  "DeleteAggregationAuthorization",
  "DeleteConfigRule",
  "DeleteConfigurationAggregator",
  "DeleteConfigurationRecorder",
  "DeleteConformancePack",
  "DeleteDeliveryChannel",
  "DeleteEvaluationResults",
  "DeleteOrganizationConfigRule",
  "DeleteOrganizationConformancePack",
  "DeletePendingAggregationRequest",
  "DeleteRemediationConfiguration",
  "DeleteRemediationExceptions",
  "DeleteResourceConfig",
  "DeleteRetentionConfiguration",
  "DeleteStoredQuery",
  "DeliverConfigSnapshot",
  "DescribeAggregateComplianceByConfigRules",
  "DescribeAggregateComplianceByConformancePacks",
  "DescribeAggregationAuthorizations",
  "DescribeComplianceByConfigRule",
  "DescribeComplianceByResource",
  "DescribeConfigRuleEvaluationStatus",
  "DescribeConfigRules",
  "DescribeConfigurationAggregatorSourcesStatus",
  "DescribeConfigurationAggregators",
  "DescribeConfigurationRecorderStatus",
  "DescribeConfigurationRecorders",
  "DescribeConformancePackCompliance",
  "DescribeConformancePackStatus",
  "DescribeConformancePacks",
  "DescribeDeliveryChannelStatus",
  "DescribeDeliveryChannels",
  "DescribeOrganizationConfigRuleStatuses",
  "DescribeOrganizationConfigRules",
  "DescribeOrganizationConformancePackStatuses",
  "DescribeOrganizationConformancePacks",
  "DescribePendingAggregationRequests",
  "DescribeRemediationConfigurations",
  "DescribeRemediationExceptions",
  "DescribeRemediationExecutionStatus",
  "DescribeRetentionConfigurations",
  "GetAggregateComplianceDetailsByConfigRule",
  "GetAggregateConfigRuleComplianceSummary",
  "GetAggregateConformancePackComplianceSummary",
  "GetAggregateDiscoveredResourceCounts",
  "GetAggregateResourceConfig",
  "GetComplianceDetailsByConfigRule",
  "GetComplianceDetailsByResource",
  "GetComplianceSummaryByConfigRule",
  "GetComplianceSummaryByResourceType",
  "GetConformancePackComplianceDetails",
  "GetConformancePackComplianceSummary",
  "GetCustomRulePolicy",
  "GetDiscoveredResourceCounts",
  "GetOrganizationConfigRuleDetailedStatus",
  "GetOrganizationConformancePackDetailedStatus",
  "GetOrganizationCustomRulePolicy",
  "GetResourceConfigHistory",
  "GetResourceEvaluationSummary",
  "GetStoredQuery",
  "ListAggregateDiscoveredResources",
  "ListConformancePackComplianceScores",
  "ListDiscoveredResources",
  "ListResourceEvaluations",
  "ListStoredQueries",
  "ListTagsForResource",
  "PutAggregationAuthorization",
  "PutConfigRule",
  "PutConfigurationAggregator",
  "PutConfigurationRecorder",
  "PutConformancePack",
  "PutDeliveryChannel",
  "PutEvaluations",
  "PutExternalEvaluation",
  "PutOrganizationConfigRule",
  "PutOrganizationConformancePack",
  "PutRemediationConfigurations",
  "PutRemediationExceptions",
  "PutResourceConfig",
  "PutRetentionConfiguration",
  "PutStoredQuery",
  "SelectAggregateResourceConfig",
  "SelectResourceConfig",
  "StartConfigRulesEvaluation",
  "StartConfigurationRecorder",
  "StartRemediationExecution",
  "StartResourceEvaluation",
  "StopConfigurationRecorder",
  "TagResource",
  "UntagResource",
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Path selector of one operation. */
export function operationPath(operationId: string): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: operationPath(operationId),
  operationId,
}));

/** Query parameters declared by the OpenAPI document for a given operation. */
const QUERY_PARAMS: Readonly<Record<string, readonly string[]>> = {
  DescribeAggregateComplianceByConfigRules: ["Limit", "NextToken"],
  DescribeAggregateComplianceByConformancePacks: ["Limit", "NextToken"],
  DescribeAggregationAuthorizations: ["Limit", "NextToken"],
  DescribeComplianceByConfigRule: ["NextToken"],
  DescribeComplianceByResource: ["Limit", "NextToken"],
  DescribeConfigRuleEvaluationStatus: ["Limit", "NextToken"],
  DescribeConfigRules: ["NextToken"],
  DescribeConfigurationAggregatorSourcesStatus: ["Limit", "NextToken"],
  DescribeConfigurationAggregators: ["Limit", "NextToken"],
  DescribeConformancePackCompliance: ["Limit", "NextToken"],
  DescribeConformancePackStatus: ["Limit", "NextToken"],
  DescribeConformancePacks: ["Limit", "NextToken"],
  DescribeOrganizationConfigRuleStatuses: ["Limit", "NextToken"],
  DescribeOrganizationConfigRules: ["Limit", "NextToken"],
  DescribeOrganizationConformancePackStatuses: ["Limit", "NextToken"],
  DescribeOrganizationConformancePacks: ["Limit", "NextToken"],
  DescribePendingAggregationRequests: ["Limit", "NextToken"],
  DescribeRemediationExceptions: ["Limit", "NextToken"],
  DescribeRemediationExecutionStatus: ["Limit", "NextToken"],
  DescribeRetentionConfigurations: ["NextToken"],
  GetAggregateComplianceDetailsByConfigRule: ["Limit", "NextToken"],
  GetAggregateConfigRuleComplianceSummary: ["Limit", "NextToken"],
  GetAggregateConformancePackComplianceSummary: ["Limit", "NextToken"],
  GetAggregateDiscoveredResourceCounts: ["Limit", "NextToken"],
  GetComplianceDetailsByConfigRule: ["Limit", "NextToken"],
  GetComplianceDetailsByResource: ["NextToken"],
  GetConformancePackComplianceDetails: ["Limit", "NextToken"],
  GetConformancePackComplianceSummary: ["Limit", "NextToken"],
  GetDiscoveredResourceCounts: ["limit", "nextToken"],
  GetOrganizationConfigRuleDetailedStatus: ["Limit", "NextToken"],
  GetOrganizationConformancePackDetailedStatus: ["Limit", "NextToken"],
  GetResourceConfigHistory: ["limit", "nextToken"],
  ListAggregateDiscoveredResources: ["Limit", "NextToken"],
  ListConformancePackComplianceScores: ["Limit", "NextToken"],
  ListDiscoveredResources: ["limit", "nextToken"],
  ListResourceEvaluations: ["Limit", "NextToken"],
  ListStoredQueries: ["MaxResults", "NextToken"],
  ListTagsForResource: ["Limit", "NextToken"],
  SelectAggregateResourceConfig: ["Limit", "NextToken"],
  SelectResourceConfig: ["Limit", "NextToken"],
};

/**
 * Appends query parameters before the `#fragment` of `path` so pagination
 * parameters stay on the wire without disturbing the operation selector.
 * `undefined` and empty values are dropped, and every value is percent-encoded
 * by `URLSearchParams`, so a CR/LF in a token can never become a header or a
 * second request line.
 */
export function appendQuery(
  path: string,
  params: Record<string, string | number | undefined>
): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    entries.push([key, String(value)]);
  }
  if (entries.length === 0) {
    return path;
  }
  const qs = new URLSearchParams(entries).toString();
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
}

function queryFromBody(operationId: string, body: JsonObject | undefined): Record<string, string> {
  const names = QUERY_PARAMS[operationId];
  const out: Record<string, string> = {};
  if (names === undefined || body === undefined) {
    return out;
  }
  for (const name of names) {
    const value = Object.prototype.hasOwnProperty.call(body, name) ? body[name] : undefined;
    if (typeof value === "string" || typeof value === "number") {
      out[name] = String(value);
    }
  }
  return out;
}

function parseBody(text: string): unknown {
  if (text.trim().length === 0) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function errorCode(body: unknown): string | undefined {
  if (body !== null && typeof body === "object" && "__type" in body) {
    const raw = (body as Record<string, unknown>)["__type"];
    if (typeof raw === "string") {
      const at = raw.indexOf("#");
      return at < 0 ? raw : raw.slice(at + 1);
    }
  }
  return undefined;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Copies a header bag after refusing any name or value that could inject a header. */
function safeHeaders(source: Record<string, string> | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(source ?? {})) {
    assertHeader(name, value);
    out[name] = value;
  }
  return out;
}

/**
 * Client for AWS Config.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class ConfigClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ConfigClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://config.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/x-amz-json-1.1",
      Accept: "application/json",
      ...safeHeaders(config.headers),
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Path of one operation, including its `X-Amz-Target` selector. */
  operationPath(operationId: OperationId): string {
    return operationPath(operationId);
  }

  /**
   * Performs one AWS JSON 1.1 operation with retries, timeout and abort support.
   *
   * The payload is validated before it is serialised and every header is
   * validated before it is sent, so a hostile body or header is refused without
   * ever reaching the network.
   */
  async invoke(
    operationId: OperationId,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<ConfigResponse> {
    assertSafePayload(body);
    const extraHeaders = safeHeaders(options?.headers);
    const path = appendQuery(operationPath(operationId), queryFromBody(operationId, body));
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        if (external.aborted) {
          controller.abort();
        }
        external.addEventListener("abort", onAbort);
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${SERVICE_TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as ConfigResponse;
        }
        if (
          external?.aborted !== true &&
          RETRYABLE_STATUS.has(response.status) &&
          attempt < this.maxRetries
        ) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new ConfigApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof ConfigApiError || external?.aborted === true) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  batchGetAggregateResourceConfig(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("BatchGetAggregateResourceConfig", body, options);
  }
  batchGetResourceConfig(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("BatchGetResourceConfig", body, options);
  }
  deleteAggregationAuthorization(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DeleteAggregationAuthorization", body, options);
  }
  deleteConfigRule(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DeleteConfigRule", body, options);
  }
  deleteConfigurationAggregator(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DeleteConfigurationAggregator", body, options);
  }
  deleteConfigurationRecorder(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DeleteConfigurationRecorder", body, options);
  }
  deleteConformancePack(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DeleteConformancePack", body, options);
  }
  deleteDeliveryChannel(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DeleteDeliveryChannel", body, options);
  }
  deleteEvaluationResults(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DeleteEvaluationResults", body, options);
  }
  deleteOrganizationConfigRule(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DeleteOrganizationConfigRule", body, options);
  }
  deleteOrganizationConformancePack(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DeleteOrganizationConformancePack", body, options);
  }
  deletePendingAggregationRequest(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DeletePendingAggregationRequest", body, options);
  }
  deleteRemediationConfiguration(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DeleteRemediationConfiguration", body, options);
  }
  deleteRemediationExceptions(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DeleteRemediationExceptions", body, options);
  }
  deleteResourceConfig(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DeleteResourceConfig", body, options);
  }
  deleteRetentionConfiguration(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DeleteRetentionConfiguration", body, options);
  }
  deleteStoredQuery(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DeleteStoredQuery", body, options);
  }
  deliverConfigSnapshot(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DeliverConfigSnapshot", body, options);
  }
  describeAggregateComplianceByConfigRules(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DescribeAggregateComplianceByConfigRules", body, options);
  }
  describeAggregateComplianceByConformancePacks(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DescribeAggregateComplianceByConformancePacks", body, options);
  }
  describeAggregationAuthorizations(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DescribeAggregationAuthorizations", body, options);
  }
  describeComplianceByConfigRule(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DescribeComplianceByConfigRule", body, options);
  }
  describeComplianceByResource(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DescribeComplianceByResource", body, options);
  }
  describeConfigRuleEvaluationStatus(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DescribeConfigRuleEvaluationStatus", body, options);
  }
  describeConfigRules(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DescribeConfigRules", body, options);
  }
  describeConfigurationAggregatorSourcesStatus(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DescribeConfigurationAggregatorSourcesStatus", body, options);
  }
  describeConfigurationAggregators(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DescribeConfigurationAggregators", body, options);
  }
  describeConfigurationRecorderStatus(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DescribeConfigurationRecorderStatus", body, options);
  }
  describeConfigurationRecorders(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DescribeConfigurationRecorders", body, options);
  }
  describeConformancePackCompliance(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DescribeConformancePackCompliance", body, options);
  }
  describeConformancePackStatus(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DescribeConformancePackStatus", body, options);
  }
  describeConformancePacks(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DescribeConformancePacks", body, options);
  }
  describeDeliveryChannelStatus(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DescribeDeliveryChannelStatus", body, options);
  }
  describeDeliveryChannels(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DescribeDeliveryChannels", body, options);
  }
  describeOrganizationConfigRuleStatuses(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DescribeOrganizationConfigRuleStatuses", body, options);
  }
  describeOrganizationConfigRules(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DescribeOrganizationConfigRules", body, options);
  }
  describeOrganizationConformancePackStatuses(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DescribeOrganizationConformancePackStatuses", body, options);
  }
  describeOrganizationConformancePacks(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DescribeOrganizationConformancePacks", body, options);
  }
  describePendingAggregationRequests(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DescribePendingAggregationRequests", body, options);
  }
  describeRemediationConfigurations(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DescribeRemediationConfigurations", body, options);
  }
  describeRemediationExceptions(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DescribeRemediationExceptions", body, options);
  }
  describeRemediationExecutionStatus(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DescribeRemediationExecutionStatus", body, options);
  }
  describeRetentionConfigurations(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("DescribeRetentionConfigurations", body, options);
  }
  getAggregateComplianceDetailsByConfigRule(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("GetAggregateComplianceDetailsByConfigRule", body, options);
  }
  getAggregateConfigRuleComplianceSummary(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("GetAggregateConfigRuleComplianceSummary", body, options);
  }
  getAggregateConformancePackComplianceSummary(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("GetAggregateConformancePackComplianceSummary", body, options);
  }
  getAggregateDiscoveredResourceCounts(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("GetAggregateDiscoveredResourceCounts", body, options);
  }
  getAggregateResourceConfig(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("GetAggregateResourceConfig", body, options);
  }
  getComplianceDetailsByConfigRule(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("GetComplianceDetailsByConfigRule", body, options);
  }
  getComplianceDetailsByResource(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("GetComplianceDetailsByResource", body, options);
  }
  getComplianceSummaryByConfigRule(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("GetComplianceSummaryByConfigRule", body, options);
  }
  getComplianceSummaryByResourceType(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("GetComplianceSummaryByResourceType", body, options);
  }
  getConformancePackComplianceDetails(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("GetConformancePackComplianceDetails", body, options);
  }
  getConformancePackComplianceSummary(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("GetConformancePackComplianceSummary", body, options);
  }
  getCustomRulePolicy(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("GetCustomRulePolicy", body, options);
  }
  getDiscoveredResourceCounts(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("GetDiscoveredResourceCounts", body, options);
  }
  getOrganizationConfigRuleDetailedStatus(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("GetOrganizationConfigRuleDetailedStatus", body, options);
  }
  getOrganizationConformancePackDetailedStatus(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("GetOrganizationConformancePackDetailedStatus", body, options);
  }
  getOrganizationCustomRulePolicy(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("GetOrganizationCustomRulePolicy", body, options);
  }
  getResourceConfigHistory(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("GetResourceConfigHistory", body, options);
  }
  getResourceEvaluationSummary(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("GetResourceEvaluationSummary", body, options);
  }
  getStoredQuery(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("GetStoredQuery", body, options);
  }
  listAggregateDiscoveredResources(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("ListAggregateDiscoveredResources", body, options);
  }
  listConformancePackComplianceScores(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("ListConformancePackComplianceScores", body, options);
  }
  listDiscoveredResources(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("ListDiscoveredResources", body, options);
  }
  listResourceEvaluations(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("ListResourceEvaluations", body, options);
  }
  listStoredQueries(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("ListStoredQueries", body, options);
  }
  listTagsForResource(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("ListTagsForResource", body, options);
  }
  putAggregationAuthorization(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("PutAggregationAuthorization", body, options);
  }
  putConfigRule(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("PutConfigRule", body, options);
  }
  putConfigurationAggregator(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("PutConfigurationAggregator", body, options);
  }
  putConfigurationRecorder(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("PutConfigurationRecorder", body, options);
  }
  putConformancePack(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("PutConformancePack", body, options);
  }
  putDeliveryChannel(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("PutDeliveryChannel", body, options);
  }
  putEvaluations(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("PutEvaluations", body, options);
  }
  putExternalEvaluation(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("PutExternalEvaluation", body, options);
  }
  putOrganizationConfigRule(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("PutOrganizationConfigRule", body, options);
  }
  putOrganizationConformancePack(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("PutOrganizationConformancePack", body, options);
  }
  putRemediationConfigurations(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("PutRemediationConfigurations", body, options);
  }
  putRemediationExceptions(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("PutRemediationExceptions", body, options);
  }
  putResourceConfig(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("PutResourceConfig", body, options);
  }
  putRetentionConfiguration(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("PutRetentionConfiguration", body, options);
  }
  putStoredQuery(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("PutStoredQuery", body, options);
  }
  selectAggregateResourceConfig(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("SelectAggregateResourceConfig", body, options);
  }
  selectResourceConfig(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("SelectResourceConfig", body, options);
  }
  startConfigRulesEvaluation(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("StartConfigRulesEvaluation", body, options);
  }
  startConfigurationRecorder(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("StartConfigurationRecorder", body, options);
  }
  startRemediationExecution(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("StartRemediationExecution", body, options);
  }
  startResourceEvaluation(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("StartResourceEvaluation", body, options);
  }
  stopConfigurationRecorder(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("StopConfigurationRecorder", body, options);
  }
  tagResource(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("TagResource", body, options);
  }
  untagResource(body: ConfigRequest = {}, options?: RequestOptions): Promise<ConfigResponse> {
    return this.invoke("UntagResource", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: ConfigClientConfig = {}): ConfigClient {
  return new ConfigClient(config);
}
