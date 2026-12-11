/**
 * Zero-dependency TypeScript SDK for AWS Migration Hub Strategy Recommendations
 * (2020-02-19).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation mirrors the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-migrationhubstrategy-2020-02-19-openapi.json`.
 *
 * The whole surface is table driven: one compact row per OpenAPI operation and
 * one generic request function, which keeps the minified bundle tiny.
 *
 * Every untrusted input (path parameter, query value, JSON body, header name or
 * value, OAuth token) is validated before it reaches the wire, so SSRF,
 * traversal, prototype pollution, CRLF injection and token leakage are refused
 * at the boundary.
 */
import { assertSafeToken, redact, sanitizeHeaders, sanitizeRecord } from "./guard";
import { appendQuery, fillPath, resolveSameOrigin } from "./url";
import type {
  GetApplicationComponentDetailsResponse,
  GetApplicationComponentStrategiesResponse,
  GetAssessmentResponse,
  GetImportFileTaskResponse,
  GetLatestAssessmentIdResponse,
  GetPortfolioPreferencesResponse,
  GetPortfolioSummaryResponse,
  GetRecommendationReportDetailsResponse,
  GetServerDetailsResponse,
  GetServerStrategiesResponse,
  JsonObject,
  ListApplicationComponentsRequest,
  ListApplicationComponentsResponse,
  ListCollectorsResponse,
  ListImportFileTaskResponse,
  ListServersRequest,
  ListServersResponse,
  MigrationHubStrategyClientConfig,
  PaginationQuery,
  PutPortfolioPreferencesRequest,
  RequestOptions,
  StartAssessmentRequest,
  StartAssessmentResponse,
  StartImportFileTaskRequest,
  StartImportFileTaskResponse,
  StartRecommendationReportGenerationRequest,
  StartRecommendationReportGenerationResponse,
  StopAssessmentRequest,
  UpdateApplicationComponentConfigRequest,
  UpdateServerConfigRequest,
} from "./types";

/** Error thrown for every non-2xx response. Never carries a credential. */
export class MigrationHubStrategyApiError extends Error {
  readonly status: number;
  readonly code: string | undefined;
  readonly body: unknown;

  constructor(message: string, status: number, code: string | undefined, body: unknown) {
    super(message);
    this.name = "MigrationHubStrategyApiError";
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://migrationhub-strategy.${DEFAULT_REGION}.amazonaws.com`;

/* ------------------------------------------------------------------ *
 * Endpoint catalogue (one compact row per OpenAPI operation)
 * ------------------------------------------------------------------ */

/** Method, path template and operation id of one OpenAPI operation. */
export interface EndpointDefinition {
  readonly operationId: string;
  readonly method: "GET" | "POST";
  readonly path: string;
}

/** Operation ids supported by this SDK. */
export type OperationId = string;

const ROWS: readonly string[] = [
  "GET /get-applicationcomponent-details/{applicationComponentId} GetApplicationComponentDetails",
  "GET /get-applicationcomponent-strategies/{applicationComponentId} GetApplicationComponentStrategies",
  "GET /get-assessment/{id} GetAssessment",
  "GET /get-import-file-task/{id} GetImportFileTask",
  "GET /get-latest-assessment-id GetLatestAssessmentId",
  "GET /get-portfolio-preferences GetPortfolioPreferences",
  "GET /get-portfolio-summary GetPortfolioSummary",
  "GET /get-recommendation-report-details/{id} GetRecommendationReportDetails",
  "GET /get-server-details/{serverId} GetServerDetails",
  "GET /get-server-strategies/{serverId} GetServerStrategies",
  "POST /list-applicationcomponents ListApplicationComponents",
  "GET /list-collectors ListCollectors",
  "GET /list-import-file-task ListImportFileTask",
  "POST /list-servers ListServers",
  "POST /put-portfolio-preferences PutPortfolioPreferences",
  "POST /start-assessment StartAssessment",
  "POST /start-import-file-task StartImportFileTask",
  "POST /start-recommendation-report-generation StartRecommendationReportGeneration",
  "POST /stop-assessment StopAssessment",
  "POST /update-applicationcomponent-config/ UpdateApplicationComponentConfig",
  "POST /update-server-config/ UpdateServerConfig",
];

const ENDPOINTS: readonly EndpointDefinition[] = ROWS.map((row) => {
  const [method = "GET", path = "", operationId = ""] = row.split(" ");
  return { method: method === "POST" ? "POST" : "GET", path, operationId };
});

const BY_ID: Readonly<Record<string, EndpointDefinition>> = Object.fromEntries(
  ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

/**
 * Canonical operation id to OpenAPI path map. Path templates keep their
 * `{param}` placeholders exactly as written in the specification.
 */
export const OPERATION_PATHS: Readonly<Record<string, string>> = Object.freeze(
  Object.fromEntries(ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint.path]))
);

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: Array<{ method: string; path: string; operationId: string }> =
  ENDPOINTS.map((endpoint) => ({
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
  }));

/* ------------------------------------------------------------------ *
 * Transport helpers
 * ------------------------------------------------------------------ */

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const QUERY_KEYS = ["maxResults", "nextToken"] as const;

type QueryValues = Record<string, string | number | boolean | undefined>;

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function errorCode(body: unknown): string | undefined {
  if (body !== null && typeof body === "object" && !Array.isArray(body)) {
    const record = body as Record<string, unknown>;
    const raw = record.__type ?? record.code ?? record.Code;
    if (typeof raw === "string") {
      const hash = raw.indexOf("#");
      return hash < 0 ? raw : raw.slice(hash + 1);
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

/* ------------------------------------------------------------------ *
 * Client
 * ------------------------------------------------------------------ */

/**
 * Client for AWS Migration Hub Strategy Recommendations.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place and every operation is dispatched from the endpoint table, so the
 * public surface stays complete while the bundle stays tiny.
 */
export class MigrationHubStrategyClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: MigrationHubStrategyClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://migrationhub-strategy.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...sanitizeHeaders(config.headers ?? {}),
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

  /** Dispatches one table row with path, query and body parameters. */
  invoke(
    endpoint: EndpointDefinition,
    input: JsonObject,
    query: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    const path = fillPath(endpoint.path, input as QueryValues);
    if (endpoint.method === "POST") {
      return this.request(
        endpoint.operationId,
        endpoint.method,
        appendQuery(path, query as QueryValues),
        input,
        options
      );
    }
    const params: JsonObject = {};
    for (const key of QUERY_KEYS) {
      if (input[key] !== undefined) {
        params[key] = input[key];
      }
    }
    return this.request(
      endpoint.operationId,
      endpoint.method,
      appendQuery(path, params as QueryValues),
      undefined,
      options
    );
  }

  private async request<T = JsonObject>(
    operationId: string,
    method: string,
    path: string,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    let payload: string | undefined;
    if (body !== undefined) {
      payload = JSON.stringify(sanitizeRecord(body));
    }
    const extraHeaders = sanitizeHeaders(options?.headers ?? {});
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return (parsed === undefined ? {} : parsed) as T;
        }
        const code = errorCode(parsed);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        const message = redact(
          `HTTP ${response.status} for ${operationId}${code === undefined ? "" : ` (${code})`}`,
          headerSecrets(headers)
        );
        throw new MigrationHubStrategyApiError(message, response.status, code, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof MigrationHubStrategyApiError) {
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
}

/** Credential-bearing header values, used to scrub error messages. */
function headerSecrets(headers: Headers): string[] {
  const secrets: string[] = [];
  for (const [name, value] of headers.entries()) {
    const lower = name.toLowerCase();
    if (lower === "authorization" || lower === "x-api-key" || lower.includes("token")) {
      const trimmed = value.trim();
      const last = trimmed.split(" ").pop() ?? trimmed;
      secrets.push(trimmed, last);
    }
  }
  return secrets;
}

/* ------------------------------------------------------------------ *
 * Typed method surface (declarations only: erased from the bundle)
 * ------------------------------------------------------------------ */

export interface MigrationHubStrategyClient {
  getApplicationComponentDetails(
    params: { applicationComponentId: string },
    options?: RequestOptions
  ): Promise<GetApplicationComponentDetailsResponse>;
  getApplicationComponentStrategies(
    params: { applicationComponentId: string },
    options?: RequestOptions
  ): Promise<GetApplicationComponentStrategiesResponse>;
  getAssessment(params: { id: string }, options?: RequestOptions): Promise<GetAssessmentResponse>;
  getImportFileTask(
    params: { id: string },
    options?: RequestOptions
  ): Promise<GetImportFileTaskResponse>;
  getLatestAssessmentId(options?: RequestOptions): Promise<GetLatestAssessmentIdResponse>;
  getPortfolioPreferences(options?: RequestOptions): Promise<GetPortfolioPreferencesResponse>;
  getPortfolioSummary(options?: RequestOptions): Promise<GetPortfolioSummaryResponse>;
  getRecommendationReportDetails(
    params: { id: string },
    options?: RequestOptions
  ): Promise<GetRecommendationReportDetailsResponse>;
  getServerDetails(
    params: { serverId: string } & PaginationQuery,
    options?: RequestOptions
  ): Promise<GetServerDetailsResponse>;
  getServerStrategies(
    params: { serverId: string },
    options?: RequestOptions
  ): Promise<GetServerStrategiesResponse>;
  listApplicationComponents(
    body: ListApplicationComponentsRequest,
    query?: PaginationQuery,
    options?: RequestOptions
  ): Promise<ListApplicationComponentsResponse>;
  listCollectors(
    query?: PaginationQuery,
    options?: RequestOptions
  ): Promise<ListCollectorsResponse>;
  listImportFileTask(
    query?: PaginationQuery,
    options?: RequestOptions
  ): Promise<ListImportFileTaskResponse>;
  listServers(
    body: ListServersRequest,
    query?: PaginationQuery,
    options?: RequestOptions
  ): Promise<ListServersResponse>;
  putPortfolioPreferences(
    body: PutPortfolioPreferencesRequest,
    options?: RequestOptions
  ): Promise<JsonObject>;
  startAssessment(
    body: StartAssessmentRequest,
    options?: RequestOptions
  ): Promise<StartAssessmentResponse>;
  startImportFileTask(
    body: StartImportFileTaskRequest,
    options?: RequestOptions
  ): Promise<StartImportFileTaskResponse>;
  startRecommendationReportGeneration(
    body: StartRecommendationReportGenerationRequest,
    options?: RequestOptions
  ): Promise<StartRecommendationReportGenerationResponse>;
  stopAssessment(body: StopAssessmentRequest, options?: RequestOptions): Promise<JsonObject>;
  updateApplicationComponentConfig(
    body: UpdateApplicationComponentConfigRequest,
    options?: RequestOptions
  ): Promise<JsonObject>;
  updateServerConfig(body: UpdateServerConfigRequest, options?: RequestOptions): Promise<JsonObject>;
}

/** Operations that accept `maxResults` / `nextToken` query parameters. */
const QUERY_OPS = new Set([
  "GetServerDetails",
  "ListCollectors",
  "ListImportFileTask",
  "ListApplicationComponents",
  "ListServers",
]);

type Dispatch = (this: MigrationHubStrategyClient, ...args: unknown[]) => Promise<JsonObject>;

function dispatch(
  client: MigrationHubStrategyClient,
  endpoint: EndpointDefinition,
  args: unknown[]
): Promise<JsonObject> {
  const hasQuery = QUERY_OPS.has(endpoint.operationId);
  let input: JsonObject = {};
  let query: JsonObject = {};
  let options: RequestOptions | undefined;
  if (endpoint.method === "POST") {
    input = (args[0] ?? {}) as JsonObject;
    if (hasQuery) {
      query = (args[1] ?? {}) as JsonObject;
      options = args[2] as RequestOptions | undefined;
    } else {
      options = args[1] as RequestOptions | undefined;
    }
  } else if (endpoint.path.includes("{") || hasQuery) {
    input = (args[0] ?? {}) as JsonObject;
    options = args[1] as RequestOptions | undefined;
  } else {
    options = args[0] as RequestOptions | undefined;
  }
  return client.invoke(endpoint, input, query, options);
}

const prototype = MigrationHubStrategyClient.prototype as unknown as Record<string, Dispatch>;

for (const endpoint of ENDPOINTS) {
  const name = endpoint.operationId.charAt(0).toLowerCase() + endpoint.operationId.slice(1);
  prototype[name] = function (this: MigrationHubStrategyClient, ...args: unknown[]): Promise<JsonObject> {
    return dispatch(this, endpoint, args);
  };
}

/** Creates a client with the given configuration. */
export function createClient(
  config: MigrationHubStrategyClientConfig = {}
): MigrationHubStrategyClient {
  return new MigrationHubStrategyClient(config);
}

export { BY_ID as OPERATIONS };

export type * from "./types";

export { withSingleFlightToken } from "./oauth";

export type { TokenFetchOptions, TokenProvider } from "./oauth";
