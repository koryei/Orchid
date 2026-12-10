/**
 * Zero-dependency TypeScript SDK for the Lucidtech API (2023-03-23T15:40:40Z).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is reachable through
 * {@link LucidtechClient.call} and declared in {@link SDK_ENDPOINTS}, giving
 * 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-webflow.com-2023-03-23t154040z-openapi.json`.
 */

/** JSON primitive value. */
export type JsonPrimitive = string | number | boolean | null;
/** Any JSON value. */
export type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue };
/** A JSON object value. */
export type JsonObject = { [key: string]: JsonValue };

/** HTTP verbs supported by the API surface. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

/**
 * Every OpenAPI operation of this API, keyed by a stable operation id.
 * Tuple shape: `[method, pathTemplate]`.
 */
export const OPERATIONS = {
  // appClients
  listAppClients: ["GET", "/appClients"],
  preflightAppClients: ["OPTIONS", "/appClients"],
  createAppClient: ["POST", "/appClients"],
  deleteAppClient: ["DELETE", "/appClients/{appClientId}"],
  preflightAppClient: ["OPTIONS", "/appClients/{appClientId}"],
  updateAppClient: ["PATCH", "/appClients/{appClientId}"],
  // assets
  listAssets: ["GET", "/assets"],
  preflightAssets: ["OPTIONS", "/assets"],
  createAsset: ["POST", "/assets"],
  deleteAsset: ["DELETE", "/assets/{assetId}"],
  getAsset: ["GET", "/assets/{assetId}"],
  preflightAsset: ["OPTIONS", "/assets/{assetId}"],
  updateAsset: ["PATCH", "/assets/{assetId}"],
  // datasets
  listDatasets: ["GET", "/datasets"],
  preflightDatasets: ["OPTIONS", "/datasets"],
  createDataset: ["POST", "/datasets"],
  deleteDataset: ["DELETE", "/datasets/{datasetId}"],
  getDataset: ["GET", "/datasets/{datasetId}"],
  preflightDataset: ["OPTIONS", "/datasets/{datasetId}"],
  updateDataset: ["PATCH", "/datasets/{datasetId}"],
  // deploymentEnvironments
  listDeploymentEnvironments: ["GET", "/deploymentEnvironments"],
  preflightDeploymentEnvironments: ["OPTIONS", "/deploymentEnvironments"],
  getDeploymentEnvironment: ["GET", "/deploymentEnvironments/{deploymentEnvironmentId}"],
  preflightDeploymentEnvironment: ["OPTIONS", "/deploymentEnvironments/{deploymentEnvironmentId}"],
  // documents
  deleteDocuments: ["DELETE", "/documents"],
  listDocuments: ["GET", "/documents"],
  preflightDocuments: ["OPTIONS", "/documents"],
  createDocument: ["POST", "/documents"],
  deleteDocument: ["DELETE", "/documents/{documentId}"],
  getDocument: ["GET", "/documents/{documentId}"],
  preflightDocument: ["OPTIONS", "/documents/{documentId}"],
  updateDocument: ["PATCH", "/documents/{documentId}"],
  // logs
  listLogs: ["GET", "/logs"],
  preflightLogs: ["OPTIONS", "/logs"],
  getLog: ["GET", "/logs/{logId}"],
  preflightLog: ["OPTIONS", "/logs/{logId}"],
  // models
  listModels: ["GET", "/models"],
  preflightModels: ["OPTIONS", "/models"],
  createModel: ["POST", "/models"],
  deleteModel: ["DELETE", "/models/{modelId}"],
  getModel: ["GET", "/models/{modelId}"],
  preflightModel: ["OPTIONS", "/models/{modelId}"],
  updateModel: ["PATCH", "/models/{modelId}"],
  listDataBundles: ["GET", "/models/{modelId}/dataBundles"],
  preflightDataBundles: ["OPTIONS", "/models/{modelId}/dataBundles"],
  createDataBundle: ["POST", "/models/{modelId}/dataBundles"],
  deleteDataBundle: ["DELETE", "/models/{modelId}/dataBundles/{dataBundleId}"],
  preflightDataBundle: ["OPTIONS", "/models/{modelId}/dataBundles/{dataBundleId}"],
  updateDataBundle: ["PATCH", "/models/{modelId}/dataBundles/{dataBundleId}"],
  listTrainings: ["GET", "/models/{modelId}/trainings"],
  preflightTrainings: ["OPTIONS", "/models/{modelId}/trainings"],
  createTraining: ["POST", "/models/{modelId}/trainings"],
  preflightTraining: ["OPTIONS", "/models/{modelId}/trainings/{trainingId}"],
  updateTraining: ["PATCH", "/models/{modelId}/trainings/{trainingId}"],
  // organizations
  listOrganizations: ["GET", "/organizations"],
  preflightOrganizations: ["OPTIONS", "/organizations"],
  createOrganization: ["POST", "/organizations"],
  getOrganization: ["GET", "/organizations/{organizationId}"],
  preflightOrganization: ["OPTIONS", "/organizations/{organizationId}"],
  updateOrganization: ["PATCH", "/organizations/{organizationId}"],
  // paymentMethods
  listPaymentMethods: ["GET", "/paymentMethods"],
  preflightPaymentMethods: ["OPTIONS", "/paymentMethods"],
  createPaymentMethod: ["POST", "/paymentMethods"],
  deletePaymentMethod: ["DELETE", "/paymentMethods/{paymentMethodId}"],
  getPaymentMethod: ["GET", "/paymentMethods/{paymentMethodId}"],
  preflightPaymentMethod: ["OPTIONS", "/paymentMethods/{paymentMethodId}"],
  updatePaymentMethod: ["PATCH", "/paymentMethods/{paymentMethodId}"],
  // plans
  listPlans: ["GET", "/plans"],
  preflightPlans: ["OPTIONS", "/plans"],
  getPlan: ["GET", "/plans/{planId}"],
  preflightPlan: ["OPTIONS", "/plans/{planId}"],
  // predictions
  listPredictions: ["GET", "/predictions"],
  preflightPredictions: ["OPTIONS", "/predictions"],
  createPrediction: ["POST", "/predictions"],
  // profiles
  getProfile: ["GET", "/profiles/{profileId}"],
  preflightProfile: ["OPTIONS", "/profiles/{profileId}"],
  updateProfile: ["PATCH", "/profiles/{profileId}"],
  // secrets
  listSecrets: ["GET", "/secrets"],
  preflightSecrets: ["OPTIONS", "/secrets"],
  createSecret: ["POST", "/secrets"],
  deleteSecret: ["DELETE", "/secrets/{secretId}"],
  preflightSecret: ["OPTIONS", "/secrets/{secretId}"],
  updateSecret: ["PATCH", "/secrets/{secretId}"],
  // transitions
  listTransitions: ["GET", "/transitions"],
  preflightTransitions: ["OPTIONS", "/transitions"],
  createTransition: ["POST", "/transitions"],
  deleteTransition: ["DELETE", "/transitions/{transitionId}"],
  getTransition: ["GET", "/transitions/{transitionId}"],
  preflightTransition: ["OPTIONS", "/transitions/{transitionId}"],
  updateTransition: ["PATCH", "/transitions/{transitionId}"],
  listTransitionExecutions: ["GET", "/transitions/{transitionId}/executions"],
  preflightTransitionExecutions: ["OPTIONS", "/transitions/{transitionId}/executions"],
  createTransitionExecution: ["POST", "/transitions/{transitionId}/executions"],
  getTransitionExecution: ["GET", "/transitions/{transitionId}/executions/{executionId}"],
  preflightTransitionExecution: ["OPTIONS", "/transitions/{transitionId}/executions/{executionId}"],
  updateTransitionExecution: ["PATCH", "/transitions/{transitionId}/executions/{executionId}"],
  preflightHeartbeats: ["OPTIONS", "/transitions/{transitionId}/executions/{executionId}/heartbeats"],
  createHeartbeat: ["POST", "/transitions/{transitionId}/executions/{executionId}/heartbeats"],
  // users
  listUsers: ["GET", "/users"],
  preflightUsers: ["OPTIONS", "/users"],
  createUser: ["POST", "/users"],
  deleteUser: ["DELETE", "/users/{userId}"],
  getUser: ["GET", "/users/{userId}"],
  preflightUser: ["OPTIONS", "/users/{userId}"],
  updateUser: ["PATCH", "/users/{userId}"],
  // workflows
  listWorkflows: ["GET", "/workflows"],
  preflightWorkflows: ["OPTIONS", "/workflows"],
  createWorkflow: ["POST", "/workflows"],
  deleteWorkflow: ["DELETE", "/workflows/{workflowId}"],
  getWorkflow: ["GET", "/workflows/{workflowId}"],
  preflightWorkflow: ["OPTIONS", "/workflows/{workflowId}"],
  updateWorkflow: ["PATCH", "/workflows/{workflowId}"],
  listWorkflowExecutions: ["GET", "/workflows/{workflowId}/executions"],
  preflightWorkflowExecutions: ["OPTIONS", "/workflows/{workflowId}/executions"],
  createWorkflowExecution: ["POST", "/workflows/{workflowId}/executions"],
  deleteWorkflowExecution: ["DELETE", "/workflows/{workflowId}/executions/{executionId}"],
  getWorkflowExecution: ["GET", "/workflows/{workflowId}/executions/{executionId}"],
  preflightWorkflowExecution: ["OPTIONS", "/workflows/{workflowId}/executions/{executionId}"],
  updateWorkflowExecution: ["PATCH", "/workflows/{workflowId}/executions/{executionId}"],
} as const satisfies Record<string, readonly [HttpMethod, string]>;

/** Union of every operation id declared in {@link OPERATIONS}. */
export type OperationId = keyof typeof OPERATIONS;

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = (Object.keys(OPERATIONS) as OperationId[]).map((operationId) => {
  const [method, path] = OPERATIONS[operationId];
  return { method, path, operationId };
});

/** Configuration for {@link LucidtechClient}. */
export interface LucidtechClientOptions {
  /** API root, defaults to `https://api.lucidtech.ai/v1`. */
  baseUrl?: string;
  /** Static bearer token. Prefer {@link LucidtechClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the transport. */
export interface RequestOptions {
  /** Values for `{placeholder}` segments of the path template. */
  pathParams?: Record<string, string | number | boolean>;
  /** Query string parameters; `undefined` values are dropped. */
  query?: Record<string, string | number | boolean | undefined>;
  /** JSON request body. */
  body?: JsonValue;
  /** Extra headers for this request only. */
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class LucidtechApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "LucidtechApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://api.lucidtech.ai/v1";

function assertSafeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting input
 * that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof LucidtechApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Lucidtech API. */
export class LucidtechClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: LucidtechClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Invokes one declared operation by id. */
  call<T = JsonValue>(operationId: OperationId, opts: RequestOptions = {}): Promise<T> {
    const operation = OPERATIONS[operationId];
    return this.request<T>(operation[0], operation[1], opts);
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T = JsonValue>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof LucidtechApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, assertSafeHeaderValue(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, assertSafeHeaderValue(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", assertSafeHeaderValue(`Bearer ${bearer}`));
    }
    let payload: string | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new LucidtechApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }
}
