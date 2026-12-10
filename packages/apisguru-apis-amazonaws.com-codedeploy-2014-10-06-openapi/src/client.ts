/**
 * Zero-dependency TypeScript SDK for AWS CodeDeploy (2014-10-06).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. CodeDeploy speaks the AWS JSON 1.1 protocol: a JSON body is
 * POSTed to `/` with an `X-Amz-Target` header naming the operation.
 */
import { appendQuery } from "./query";
import { resolveSameOrigin } from "./url";
import {
  CONTENT_TYPE,
  OPERATIONS,
  operationPath,
  operationTarget,
  type OperationId,
  type OperationSpec,
} from "./operations";

/** Loosely typed JSON object used for free-form request and response bodies. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call options. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link CodeDeployClient}. */
export interface CodeDeployClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  signal?: AbortSignal;
}

/** Error raised for every non-2xx CodeDeploy response. */
export class CodeDeployApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;
  readonly operationId: string;

  constructor(
    message: string,
    status: number,
    body: unknown,
    code: string | undefined,
    operationId: string
  ) {
    super(message);
    this.name = "CodeDeployApiError";
    this.status = status;
    this.body = body;
    this.code = code;
    this.operationId = operationId;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://codedeploy.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS: readonly OperationId[] = OPERATIONS.map((op) => op.operationId);

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATIONS.map((op: OperationSpec) => ({
  method: "POST",
  path: operationPath(op.operationId),
  operationId: op.operationId,
}));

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
  if (body !== null && typeof body === "object") {
    const record = body as Record<string, unknown>;
    for (const key of ["__type", "code", "Code", "name"]) {
      const raw = record[key];
      if (typeof raw === "string" && raw.length > 0) {
        const at = raw.indexOf("#");
        return at < 0 ? raw : raw.slice(at + 1);
      }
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

/** Client for AWS CodeDeploy. */
export class CodeDeployClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: CodeDeployClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://codedeploy.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": CONTENT_TYPE,
      Accept: CONTENT_TYPE,
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;
    this.signal = config.signal;
  }

  /** Resolves an endpoint path against the configured base URL. */
  buildUrl(path: string, query?: Record<string, string | number | boolean | undefined>): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  /** Invokes any CodeDeploy operation by its OpenAPI operation identifier. */
  async invoke<T = JsonObject>(
    operationId: OperationId,
    body: JsonObject = {},
    options: RequestOptions = {},
    query: Record<string, string | number | boolean | undefined> = {}
  ): Promise<T> {
    const url = this.buildUrl(operationPath(operationId), query);
    const payload = JSON.stringify(body);
    const external = options.signal ?? this.signal;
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
        headers.set("X-Amz-Target", operationTarget(operationId));
        for (const [key, value] of Object.entries(options.headers ?? {})) {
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
          return parsed as T;
        }
        if (
          external?.aborted !== true &&
          RETRYABLE_STATUS.has(response.status) &&
          attempt < this.maxRetries
        ) {
          await sleep(backoffMs(attempt, this.baseDelayMs, response.headers.get("Retry-After")));
          continue;
        }
        throw new CodeDeployApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed),
          operationId
        );
      } catch (error) {
        lastError = error;
        if (error instanceof CodeDeployApiError || external?.aborted === true) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, this.baseDelayMs, null));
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

  addTagsToOnPremisesInstances(
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("AddTagsToOnPremisesInstances", input, options);
  }

  batchGetApplicationRevisions(
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("BatchGetApplicationRevisions", input, options);
  }

  batchGetApplications(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("BatchGetApplications", input, options);
  }

  batchGetDeploymentGroups(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("BatchGetDeploymentGroups", input, options);
  }

  batchGetDeploymentInstances(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("BatchGetDeploymentInstances", input, options);
  }

  batchGetDeploymentTargets(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("BatchGetDeploymentTargets", input, options);
  }

  batchGetDeployments(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("BatchGetDeployments", input, options);
  }

  batchGetOnPremisesInstances(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("BatchGetOnPremisesInstances", input, options);
  }

  continueDeployment(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("ContinueDeployment", input, options);
  }

  createApplication(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("CreateApplication", input, options);
  }

  createDeployment(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("CreateDeployment", input, options);
  }

  createDeploymentConfig(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("CreateDeploymentConfig", input, options);
  }

  createDeploymentGroup(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("CreateDeploymentGroup", input, options);
  }

  deleteApplication(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DeleteApplication", input, options);
  }

  deleteDeploymentConfig(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DeleteDeploymentConfig", input, options);
  }

  deleteDeploymentGroup(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DeleteDeploymentGroup", input, options);
  }

  deleteGitHubAccountToken(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DeleteGitHubAccountToken", input, options);
  }

  deleteResourcesByExternalId(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DeleteResourcesByExternalId", input, options);
  }

  deregisterOnPremisesInstance(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DeregisterOnPremisesInstance", input, options);
  }

  getApplication(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("GetApplication", input, options);
  }

  getApplicationRevision(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("GetApplicationRevision", input, options);
  }

  getDeployment(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("GetDeployment", input, options);
  }

  getDeploymentConfig(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("GetDeploymentConfig", input, options);
  }

  getDeploymentGroup(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("GetDeploymentGroup", input, options);
  }

  getDeploymentInstance(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("GetDeploymentInstance", input, options);
  }

  getDeploymentTarget(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("GetDeploymentTarget", input, options);
  }

  getOnPremisesInstance(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("GetOnPremisesInstance", input, options);
  }

  listApplicationRevisions(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("ListApplicationRevisions", input, options, {
      nextToken: typeof input.nextToken === "string" ? input.nextToken : undefined,
    });
  }

  listApplications(input: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("ListApplications", input, options, {
      nextToken: typeof input.nextToken === "string" ? input.nextToken : undefined,
    });
  }

  listDeploymentConfigs(input: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("ListDeploymentConfigs", input, options, {
      nextToken: typeof input.nextToken === "string" ? input.nextToken : undefined,
    });
  }

  listDeploymentGroups(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("ListDeploymentGroups", input, options, {
      nextToken: typeof input.nextToken === "string" ? input.nextToken : undefined,
    });
  }

  listDeploymentInstances(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("ListDeploymentInstances", input, options, {
      nextToken: typeof input.nextToken === "string" ? input.nextToken : undefined,
    });
  }

  listDeploymentTargets(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("ListDeploymentTargets", input, options);
  }

  listDeployments(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("ListDeployments", input, options, {
      nextToken: typeof input.nextToken === "string" ? input.nextToken : undefined,
    });
  }

  listGitHubAccountTokenNames(
    input: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("ListGitHubAccountTokenNames", input, options);
  }

  listOnPremisesInstances(
    input: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("ListOnPremisesInstances", input, options);
  }

  listTagsForResource(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("ListTagsForResource", input, options);
  }

  putLifecycleEventHookExecutionStatus(
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("PutLifecycleEventHookExecutionStatus", input, options);
  }

  registerApplicationRevision(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("RegisterApplicationRevision", input, options);
  }

  registerOnPremisesInstance(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("RegisterOnPremisesInstance", input, options);
  }

  removeTagsFromOnPremisesInstances(
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("RemoveTagsFromOnPremisesInstances", input, options);
  }

  skipWaitTimeForInstanceTermination(
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("SkipWaitTimeForInstanceTermination", input, options);
  }

  stopDeployment(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("StopDeployment", input, options);
  }

  tagResource(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("TagResource", input, options);
  }

  untagResource(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("UntagResource", input, options);
  }

  updateApplication(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("UpdateApplication", input, options);
  }

  updateDeploymentGroup(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("UpdateDeploymentGroup", input, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: CodeDeployClientConfig = {}): CodeDeployClient {
  return new CodeDeployClient(config);
}
