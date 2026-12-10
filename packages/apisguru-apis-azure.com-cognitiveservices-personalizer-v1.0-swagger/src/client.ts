/**
 * Zero-dependency TypeScript SDK for the Azure Personalizer v1.0 data plane
 * (`apisguru-apis-azure.com-cognitiveservices-personalizer-v1.0-swagger`).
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
  { method: "DELETE", path: "/configurations/policy", operationId: "Policy_Reset" },
  { method: "GET", path: "/configurations/policy", operationId: "Policy_Get" },
  { method: "PUT", path: "/configurations/policy", operationId: "Policy_Update" },
  { method: "GET", path: "/configurations/service", operationId: "ServiceConfiguration_Get" },
  { method: "PUT", path: "/configurations/service", operationId: "ServiceConfiguration_Update" },
  { method: "GET", path: "/evaluations", operationId: "Evaluations_List" },
  { method: "POST", path: "/evaluations", operationId: "Evaluations_Create" },
  { method: "DELETE", path: "/evaluations/{evaluationId}", operationId: "Evaluations_Delete" },
  { method: "GET", path: "/evaluations/{evaluationId}", operationId: "Evaluations_Get" },
  { method: "POST", path: "/events/{eventId}/activate", operationId: "Events_Activate" },
  { method: "POST", path: "/events/{eventId}/reward", operationId: "Events_Reward" },
  { method: "DELETE", path: "/logs", operationId: "Log_Delete" },
  { method: "GET", path: "/logs/properties", operationId: "Log_GetProperties" },
  { method: "DELETE", path: "/model", operationId: "Model_Reset" },
  { method: "GET", path: "/model", operationId: "Model_Get" },
  { method: "GET", path: "/model/properties", operationId: "Model_GetProperties" },
  { method: "POST", path: "/rank", operationId: "Rank" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** A JSON value. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Learning settings specifying how to train the model. */
export interface PolicyContract {
  readonly name: string;
  readonly arguments: string;
}

/** The configuration of the service. */
export interface ServiceConfiguration {
  readonly rewardWaitTime: string;
  readonly defaultReward: number;
  readonly rewardAggregation: string;
  readonly explorationPercentage: number;
  readonly modelExportFrequency: string;
  readonly logRetentionDays: number;
  readonly logMirrorEnabled?: boolean;
  readonly logMirrorSasUri?: string;
}

/** Aggregated metrics of one policy over a time window. */
export interface PolicyResultSummary {
  readonly aggregateTimeWindow?: string;
  readonly confidenceInterval?: number;
  readonly ipsEstimatorDenominator?: number;
  readonly ipsEstimatorNumerator?: number;
  readonly nonZeroProbability?: number;
  readonly snipsEstimatorDenominator?: number;
  readonly sumOfSquares?: number;
  readonly timeStamp?: string;
}

/** Counterfactual result of a single policy inside an evaluation. */
export interface PolicyResult {
  readonly arguments?: string;
  readonly name?: string;
  readonly summary?: readonly PolicyResultSummary[];
  readonly totalSummary?: PolicyResultSummary;
}

/** A counterfactual evaluation job. */
export interface Evaluation {
  readonly id?: string;
  readonly jobId?: string;
  readonly name?: string;
  readonly status?: "completed" | "pending" | "failed" | "notSubmitted";
  readonly startTime?: string;
  readonly endTime?: string;
  readonly featureImportance?: readonly (readonly string[])[];
  readonly policyResults?: readonly PolicyResult[];
}

/** A counterfactual evaluation to submit. */
export interface EvaluationContract {
  readonly name: string;
  readonly startTime: string;
  readonly endTime: string;
  readonly policies: readonly PolicyContract[];
  readonly enableOfflineExperimentation?: boolean;
}

/** Date range covered by the reinforcement-learning logs. */
export interface DateRange {
  readonly from?: string;
  readonly to?: string;
}

/** Properties of the generated logs. */
export interface LogsProperties {
  readonly dateRange?: DateRange;
}

/** Properties of the exported model file. */
export interface ModelProperties {
  readonly creationTime?: string;
  readonly lastModifiedTime?: string;
}

/** An action with its associated features used for ranking. */
export interface RankableAction {
  readonly id: string;
  readonly features: readonly Record<string, unknown>[];
}

/** Request a set of actions to be ranked by the Personalizer service. */
export interface RankRequest {
  readonly actions: readonly RankableAction[];
  readonly contextFeatures?: readonly Record<string, unknown>[];
  readonly deferActivation?: boolean;
  readonly eventId?: string;
  readonly excludedActions?: readonly string[];
}

/** A ranked action with its resulting probability. */
export interface RankedAction {
  readonly id?: string;
  readonly probability?: number;
}

/** Result of a Rank request. */
export interface RankResponse {
  readonly eventId?: string;
  readonly ranking?: readonly RankedAction[];
  readonly rewardActionId?: string;
}

/** Reward given to a rank response. */
export interface RewardRequest {
  readonly value: number;
}

/** More specific information about a parent error. */
export interface InternalError {
  readonly code?: string;
  readonly innererror?: InternalError;
}

/** The error object returned by the service. */
export interface PersonalizerError {
  readonly code: string;
  readonly message: string;
  readonly target?: string;
  readonly details?: readonly PersonalizerError[];
  readonly innerError?: InternalError;
}

/** Envelope wrapping a {@link PersonalizerError}. */
export interface ErrorResponse {
  readonly error: PersonalizerError;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `Ocp-Apim-Subscription-Key` sent with every request. */
  subscriptionKey?: string;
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

/** Per-call options shared by every operation. */
export interface RequestOptions {
  /** Aborts the in-flight request. */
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

const DEFAULT_BASE_URL = "https://azure.local/personalizer/v1.0";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function decode<T>(text: string): T {
  if (text.length === 0) {
    return undefined as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

/**
 * Typed client for the Azure Personalizer v1.0 service.
 *
 * @example
 * const client = new OrchidClient({ subscriptionKey });
 * const ranked = await client.rank({ actions: [{ id: "a1", features: [] }] });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionKey = options.subscriptionKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.includes("..")) {
      throw new Error("Path traversal blocked");
    }
    if (relative.startsWith("//") || /^[a-z][a-z0-9+.-]*:/i.test(relative.slice(1))) {
      throw new Error("Absolute URLs are not allowed");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const baseUrl = new URL(base);
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (!url.pathname.startsWith(baseUrl.pathname)) {
      throw new Error("URL path escaped the API root");
    }
    return url;
  }

  /** `GET /configurations/policy` — gets the current learning settings. */
  async getPolicy(options: RequestOptions = {}): Promise<PolicyContract> {
    return this.json<PolicyContract>("GET", "/configurations/policy", undefined, options.signal);
  }

  /** `DELETE /configurations/policy` — resets the learning settings to default. */
  async resetPolicy(options: RequestOptions = {}): Promise<PolicyContract> {
    return this.json<PolicyContract>(
      "DELETE",
      "/configurations/policy",
      undefined,
      options.signal
    );
  }

  /** `PUT /configurations/policy` — updates the learning settings. */
  async updatePolicy(
    policy: PolicyContract,
    options: RequestOptions = {}
  ): Promise<PolicyContract> {
    return this.json<PolicyContract>("PUT", "/configurations/policy", policy, options.signal);
  }

  /** `GET /configurations/service` — gets the service configuration. */
  async getServiceConfiguration(options: RequestOptions = {}): Promise<ServiceConfiguration> {
    return this.json<ServiceConfiguration>(
      "GET",
      "/configurations/service",
      undefined,
      options.signal
    );
  }

  /** `PUT /configurations/service` — updates the service configuration. */
  async updateServiceConfiguration(
    configuration: ServiceConfiguration,
    options: RequestOptions = {}
  ): Promise<ServiceConfiguration> {
    return this.json<ServiceConfiguration>(
      "PUT",
      "/configurations/service",
      configuration,
      options.signal
    );
  }

  /** `GET /evaluations` — lists every submitted evaluation. */
  async listEvaluations(options: RequestOptions = {}): Promise<readonly Evaluation[]> {
    return this.json<readonly Evaluation[]>("GET", "/evaluations", undefined, options.signal);
  }

  /** `POST /evaluations` — submits a new evaluation job. */
  async createEvaluation(
    evaluation: EvaluationContract,
    options: RequestOptions = {}
  ): Promise<Evaluation> {
    return this.json<Evaluation>("POST", "/evaluations", evaluation, options.signal);
  }

  /** `GET /evaluations/{evaluationId}` — gets one evaluation. */
  async getEvaluation(
    evaluationId: string,
    options: RequestOptions = {}
  ): Promise<Evaluation> {
    return this.json<Evaluation>(
      "GET",
      `/evaluations/${encodeSegment(evaluationId, "evaluationId")}`,
      undefined,
      options.signal
    );
  }

  /** `DELETE /evaluations/{evaluationId}` — deletes one evaluation. */
  async deleteEvaluation(evaluationId: string, options: RequestOptions = {}): Promise<void> {
    await this.send(
      "DELETE",
      `/evaluations/${encodeSegment(evaluationId, "evaluationId")}`,
      undefined,
      options.signal
    );
  }

  /** `POST /events/{eventId}/activate` — marks an event as displayed. */
  async activateEvent(eventId: string, options: RequestOptions = {}): Promise<void> {
    await this.send(
      "POST",
      `/events/${encodeSegment(eventId, "eventId")}/activate`,
      undefined,
      options.signal
    );
  }

  /** `POST /events/{eventId}/reward` — reports the reward of an event. */
  async rewardEvent(
    eventId: string,
    reward: RewardRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send(
      "POST",
      `/events/${encodeSegment(eventId, "eventId")}/reward`,
      reward,
      options.signal
    );
  }

  /** `DELETE /logs` — deletes all generated logs. */
  async deleteLogs(options: RequestOptions = {}): Promise<void> {
    await this.send("DELETE", "/logs", undefined, options.signal);
  }

  /** `GET /logs/properties` — gets properties of the generated logs. */
  async getLogProperties(options: RequestOptions = {}): Promise<LogsProperties> {
    return this.json<LogsProperties>("GET", "/logs/properties", undefined, options.signal);
  }

  /** `GET /model` — downloads the generated model file. */
  async getModel(options: RequestOptions = {}): Promise<ArrayBuffer> {
    const response = await this.send("GET", "/model", undefined, options.signal);
    return response.arrayBuffer();
  }

  /** `DELETE /model` — resets the generated model file. */
  async resetModel(options: RequestOptions = {}): Promise<void> {
    await this.send("DELETE", "/model", undefined, options.signal);
  }

  /** `GET /model/properties` — gets properties of the model file. */
  async getModelProperties(options: RequestOptions = {}): Promise<ModelProperties> {
    return this.json<ModelProperties>("GET", "/model/properties", undefined, options.signal);
  }

  /** `POST /rank` — ranks the given actions for the current context. */
  async rank(request: RankRequest, options: RequestOptions = {}): Promise<RankResponse> {
    return this.json<RankResponse>("POST", "/rank", request, options.signal);
  }

  private async json<T>(
    method: string,
    path: string,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<T> {
    const response = await this.send(method, path, body, signal);
    return decode<T>(await response.text());
  }

  private async send(
    method: string,
    path: string,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<Response> {
    const url = this.buildUrl(path);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.subscriptionKey !== undefined) {
          headers.set("Ocp-Apim-Subscription-Key", sanitizeHeaderValue(this.subscriptionKey));
        }
        headers.set("Accept", "application/json, application/octet-stream");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        let parsed: unknown = text;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text) as unknown;
          } catch {
            parsed = text;
          }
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
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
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
