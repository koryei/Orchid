/**
 * Zero-dependency TypeScript SDK for AWS CodeBuild (2016-10-06).
 *
 * Every operation is an AWS JSON 1.1 POST whose path selects the operation
 * (`/#X-Amz-Target=CodeBuild_20161006.<OperationId>`). Transport concerns and
 * the CodeBuild type surface are shared with every generated SDK through
 * `@factory/core`, so this package only declares its operation table.
 */
import {
  appendPaging,
  backoffDelay,
  isRetryableStatus,
  parseJsonOrText,
  sleep,
  type JsonObject,
} from "@factory/core";
import type * as Model from "@factory/core";
import {
  assertOperationId,
  assertSafeHeaders,
  redactErrorBody,
  sanitizeBaseUrl,
  sanitizeRegion,
  secretFragments,
} from "./guard";
import { resolveSameOrigin } from "./url";
import { ABORT_MESSAGE, isAborted } from "./abort";
import { OPERATION_IDS, OPERATION_ROWS } from "./endpoints";
import { pagingKeys } from "./endpoints/types";

export type { JsonObject };

export { OPERATION_IDS, OPERATION_ROWS };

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

/** Configuration for {@link CodeBuildClient}. */
export interface CodeBuildClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class CodeBuildApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly operationId: string;

  constructor(operationId: string, status: number, body: unknown) {
    super(`HTTP ${status} for ${assertOperationId(operationId)}`);
    this.name = "CodeBuildApiError";
    this.status = status;
    this.body = body;
    this.operationId = operationId;
  }
}

/** Error thrown when a request exceeded its configured timeout. */
export class CodeBuildTimeoutError extends Error {
  readonly operationId: string;
  readonly timeoutMs: number;

  constructor(operationId: string, timeoutMs: number) {
    super(`Request timed out after ${timeoutMs}ms for ${operationId}`);
    this.name = "CodeBuildTimeoutError";
    this.operationId = operationId;
    this.timeoutMs = timeoutMs;
  }
}

/** Error thrown when the caller's abort signal cancelled the request. */
export class CodeBuildAbortError extends Error {
  constructor() {
    super(ABORT_MESSAGE);
    this.name = "CodeBuildAbortError";
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://codebuild.${DEFAULT_REGION}.amazonaws.com`;
/** Value prefix of the `X-Amz-Target` header for this service. */
export const TARGET_PREFIX = "CodeBuild_20161006.";

/** Canonical request path for a CodeBuild operation. */
export function targetPath(operationId: string): string {
  return `/#X-Amz-Target=${TARGET_PREFIX}${assertOperationId(operationId)}`;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: targetPath(operationId),
  operationId,
}));

const FLAGS_BY_OPERATION: ReadonlyMap<string, number> = new Map(
  OPERATION_ROWS.map((row) => [row[0], row[2]])
);

/** Request path of an operation, carrying pagination parameters in the query. */
export function requestPath(operationId: string, body: JsonObject): string {
  const path = targetPath(operationId);
  const keys = pagingKeys(FLAGS_BY_OPERATION.get(operationId) ?? 0);
  return keys.length === 0 ? path : appendPaging(path, body, keys);
}

/**
 * Client for the AWS CodeBuild API.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in {@link CodeBuildClient.send}; every operation is described
 * by one row of {@link OPERATION_ROWS}.
 */
export class CodeBuildClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: CodeBuildClientConfig = {}) {
    const region = sanitizeRegion(config.region ?? DEFAULT_REGION);
    this.baseUrl = sanitizeBaseUrl(
      config.baseUrl ?? `https://codebuild.${region}.amazonaws.com`
    );
    assertSafeHeaders(config.headers ?? {});
    this.defaultHeaders = {
      "Content-Type": "application/x-amz-json-1.1",
      Accept: "application/json",
      ...config.headers,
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

  /**
   * Invokes one CodeBuild operation by its OpenAPI operation id.
   *
   * Retries 429/5xx responses (honouring `Retry-After`) up to `maxRetries`
   * times and throws {@link CodeBuildApiError} for every other failure.
   */
  call<T = JsonObject>(
    operationId: string,
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<T> {
    let path: string;
    try {
      path = requestPath(operationId, body);
    } catch (error) {
      return Promise.reject(error);
    }
    return this.send<T>(operationId, path, body, options);
  }

  /** Starts running a build. */
  startBuild(
    body: Model.StartBuildRequest,
    options?: RequestOptions
  ): Promise<Model.StartBuildResponse> {
    return this.call<Model.StartBuildResponse>("StartBuild", body, options);
  }

  /** Starts a batch build for a project. */
  startBuildBatch(
    body: Model.StartBuildBatchRequest,
    options?: RequestOptions
  ): Promise<Model.StartBuildBatchResponse> {
    return this.call<Model.StartBuildBatchResponse>("StartBuildBatch", body, options);
  }

  /** Gets a list of build IDs, each representing a single build. */
  listBuilds(
    body: Model.ListBuildsRequest = {},
    options?: RequestOptions
  ): Promise<Model.ListBuildsResponse> {
    return this.call<Model.ListBuildsResponse>("ListBuilds", body, options);
  }

  /** Gets a list of build project names. */
  listProjects(
    body: Model.ListProjectsRequest = {},
    options?: RequestOptions
  ): Promise<Model.ListProjectsResponse> {
    return this.call<Model.ListProjectsResponse>("ListProjects", body, options);
  }

  /** Retrieves one or more code coverage reports. */
  describeCodeCoverages(
    body: Model.DescribeCodeCoveragesRequest,
    options?: RequestOptions
  ): Promise<Model.DescribeCodeCoveragesResponse> {
    return this.call<Model.DescribeCodeCoveragesResponse>("DescribeCodeCoverages", body, options);
  }

  /** Deletes a build project; its builds are not deleted. */
  deleteProject(
    body: Model.DeleteProjectRequest,
    options?: RequestOptions
  ): Promise<Model.DeleteProjectResponse> {
    return this.call<Model.DeleteProjectResponse>("DeleteProject", body, options);
  }

  /** Gets information about one or more builds. */
  batchGetBuilds(
    body: Model.BatchGetBuildsRequest,
    options?: RequestOptions
  ): Promise<Model.BatchGetBuildsResponse> {
    return this.call<Model.BatchGetBuildsResponse>("BatchGetBuilds", body, options);
  }

  /** Attempts to stop running a build. */
  stopBuild(
    body: Model.StopBuildRequest,
    options?: RequestOptions
  ): Promise<Model.StopBuildResponse> {
    return this.call<Model.StopBuildResponse>("StopBuild", body, options);
  }

  /** Stops CodeBuild from rebuilding a project's source on repository changes. */
  deleteWebhook(
    body: Model.DeleteWebhookRequest,
    options?: RequestOptions
  ): Promise<Model.DeleteWebhookResponse> {
    return this.call<Model.DeleteWebhookResponse>("DeleteWebhook", body, options);
  }

  /** Restarts a build. */
  retryBuild(
    body: Model.RetryBuildRequest = {},
    options?: RequestOptions
  ): Promise<Model.RetryBuildResponse> {
    return this.call<Model.RetryBuildResponse>("RetryBuild", body, options);
  }

  /**
   * Runs one request with timeout, abort forwarding and retry.
   *
   * A timeout or a caller abort is never retried: retrying a request the
   * caller cancelled would ignore their signal, and retrying a hang would
   * multiply the wait by `maxRetries + 1`.
   */
  private async send<T>(
    operationId: string,
    path: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    assertOperationId(operationId);
    assertSafeHeaders(options?.headers ?? {});
    const url = this.buildUrl(path);
    const payload = JSON.stringify(body);
    const external = options?.signal ?? this.signal;

    for (let attempt = 0; ; attempt += 1) {
      if (isAborted(external)) {
        throw new CodeBuildAbortError();
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${TARGET_PREFIX}${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseJsonOrText(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (isRetryableStatus(response.status) && attempt < this.maxRetries) {
          await sleep(backoffDelay(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new CodeBuildApiError(
          operationId,
          response.status,
          redactErrorBody(parsed, secretFragments(headers))
        );
      } catch (error) {
        if (error instanceof CodeBuildApiError) {
          throw error;
        }
        if (timedOut) {
          throw new CodeBuildTimeoutError(operationId, this.timeoutMs);
        }
        if (isAborted(external)) {
          throw new CodeBuildAbortError();
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(backoffDelay(attempt, 50, null));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: CodeBuildClientConfig = {}): CodeBuildClient {
  return new CodeBuildClient(config);
}
