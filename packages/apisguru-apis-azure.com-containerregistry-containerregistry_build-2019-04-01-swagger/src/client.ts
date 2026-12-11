/**
 * Zero-dependency TypeScript SDK for the Azure Container Registry Build API
 * (`apisguru-apis-azure.com-containerregistry-containerregistry_build-2019-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is one row of the {@link ROUTES} table, so the whole surface
 * is served by a single generic request function.
 */

import {
  assertSafePayload,
  redactSecrets,
  safeHeaderValue,
  safePathSegment,
  safeRecord,
} from "./security";
import type {
  ClientOptions,
  EndpointSpec,
  FetchLike,
  QueryValue,
  RegistryScope,
  RequestOptions,
  Run,
  RunGetLogResult,
  RunListResult,
  RunRequest,
  RunScope,
  RunUpdateParameters,
  RunsListParams,
  SourceUploadDefinition,
  Task,
  TaskListResult,
  TaskScope,
  TaskUpdateParameters,
} from "./types";

export * from "./types";

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-04-01";

/** ARM path prefix shared by every operation of this API. */
const ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.ContainerRegistry/registries/{registryName}";

/** `[method, path suffix relative to ROOT, operationId]` for the whole API. */
const ROUTES = [
  ["POST", "/listBuildSourceUploadUrl", "Registries_GetBuildSourceUploadUrl"],
  ["GET", "/runs", "Runs_List"],
  ["GET", "/runs/{runId}", "Runs_Get"],
  ["PATCH", "/runs/{runId}", "Runs_Update"],
  ["POST", "/runs/{runId}/cancel", "Runs_Cancel"],
  ["POST", "/runs/{runId}/listLogSasUrl", "Runs_GetLogSasUrl"],
  ["POST", "/scheduleRun", "Registries_ScheduleRun"],
  ["GET", "/tasks", "Tasks_List"],
  ["DELETE", "/tasks/{taskName}", "Tasks_Delete"],
  ["GET", "/tasks/{taskName}", "Tasks_Get"],
  ["PATCH", "/tasks/{taskName}", "Tasks_Update"],
  ["PUT", "/tasks/{taskName}", "Tasks_Create"],
  ["POST", "/tasks/{taskName}/listDetails", "Tasks_GetDetails"],
] as const;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, suffix, operationId]) => ({
  method,
  path: ROOT + suffix,
  operationId,
}));

const RETRYABLE = new Set([429, 502, 503, 504]);
const PATH_PARAM = /\{(\w+)\}/g;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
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

function segment(value: unknown, label: string): string {
  if (typeof value !== "string") {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return safePathSegment(value, label);
}

function retryDelay(response: Response, base: number, attempt: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 2_000);
  }
  return base * (attempt + 1);
}

/** Typed client for the Azure Container Registry Build API. */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly version: string;
  private readonly token: string | undefined;
  private readonly headers: Record<string, string>;
  private readonly timeout: number;
  private readonly retries: number;
  private readonly backoff: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.version = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.accessToken;
    this.headers = safeRecord(options.headers ?? {});
    this.timeout = options.timeoutMs ?? 15_000;
    this.retries = options.maxRetries ?? 2;
    this.backoff = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    if (!/^https?:\/\//i.test(base)) {
      throw new Error(`Unsupported protocol: ${base.slice(0, base.indexOf(":") + 1)}`);
    }
    const url = new URL(base + (path.startsWith("/") ? path : `/${path}`));
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST .../listBuildSourceUploadUrl` — get the upload location for the source. */
  registriesGetBuildSourceUploadUrl(
    params: RegistryScope,
    options?: RequestOptions
  ): Promise<SourceUploadDefinition> {
    return this.call("POST", "/listBuildSourceUploadUrl", params, undefined, undefined, options);
  }

  /** `GET .../runs` — gets all the runs for a registry. */
  runsList(params: RunsListParams, options?: RequestOptions): Promise<RunListResult> {
    return this.call("GET", "/runs", params, undefined, { $filter: params.filter, $top: params.top }, options);
  }

  /** `GET .../runs/{runId}` — gets the detailed information for a given run. */
  runsGet(params: RunScope, options?: RequestOptions): Promise<Run> {
    return this.call("GET", "/runs/{runId}", params, undefined, undefined, options);
  }

  /** `PATCH .../runs/{runId}` — patch the run properties. */
  runsUpdate(params: RunScope, body: RunUpdateParameters, options?: RequestOptions): Promise<Run> {
    return this.call("PATCH", "/runs/{runId}", params, body, undefined, options);
  }

  /** `POST .../runs/{runId}/cancel` — cancel an existing run. */
  async runsCancel(params: RunScope, options?: RequestOptions): Promise<void> {
    await this.call("POST", "/runs/{runId}/cancel", params, undefined, undefined, options);
  }

  /** `POST .../runs/{runId}/listLogSasUrl` — gets a link to download the run logs. */
  runsGetLogSasUrl(params: RunScope, options?: RequestOptions): Promise<RunGetLogResult> {
    return this.call("POST", "/runs/{runId}/listLogSasUrl", params, undefined, undefined, options);
  }

  /** `POST .../scheduleRun` — schedules a new run and adds it to the run queue. */
  registriesScheduleRun(params: RegistryScope, body: RunRequest, options?: RequestOptions): Promise<Run> {
    return this.call("POST", "/scheduleRun", params, body, undefined, options);
  }

  /** `GET .../tasks` — lists all the tasks for a specified container registry. */
  tasksList(params: RegistryScope, options?: RequestOptions): Promise<TaskListResult> {
    return this.call("GET", "/tasks", params, undefined, undefined, options);
  }

  /** `DELETE .../tasks/{taskName}` — deletes a specified task. */
  async tasksDelete(params: TaskScope, options?: RequestOptions): Promise<void> {
    await this.call("DELETE", "/tasks/{taskName}", params, undefined, undefined, options);
  }

  /** `GET .../tasks/{taskName}` — get the properties of a specified task. */
  tasksGet(params: TaskScope, options?: RequestOptions): Promise<Task> {
    return this.call("GET", "/tasks/{taskName}", params, undefined, undefined, options);
  }

  /** `PATCH .../tasks/{taskName}` — updates a task with the specified parameters. */
  tasksUpdate(params: TaskScope, body: TaskUpdateParameters, options?: RequestOptions): Promise<Task> {
    return this.call("PATCH", "/tasks/{taskName}", params, body, undefined, options);
  }

  /** `PUT .../tasks/{taskName}` — creates a task for a container registry. */
  tasksCreate(params: TaskScope, body: Task, options?: RequestOptions): Promise<Task> {
    return this.call("PUT", "/tasks/{taskName}", params, body, undefined, options);
  }

  /** `POST .../tasks/{taskName}/listDetails` — returns a task with all secrets. */
  tasksGetDetails(params: TaskScope, options?: RequestOptions): Promise<Task> {
    return this.call("POST", "/tasks/{taskName}/listDetails", params, undefined, undefined, options);
  }

  /** Resolve one route row, then send it with retries, timeouts and guards. */
  private async call<T>(
    method: string,
    suffix: string,
    params: object,
    body: unknown,
    extra: Record<string, QueryValue> | undefined,
    options: RequestOptions = {}
  ): Promise<T> {
    const values = params as Record<string, unknown>;
    const path = (ROOT + suffix).replace(PATH_PARAM, (_match: string, key: string) =>
      segment(values[key], key)
    );
    const version = typeof values.apiVersion === "string" ? values.apiVersion : this.version;
    const url = this.buildUrl(path, { "api-version": version, ...extra });

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeout);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(safeHeaderValue(key, "header name"), safeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${safeHeaderValue(this.token, "access token")}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          assertSafePayload(body);
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.retries) {
          await sleep(retryDelay(response, this.backoff, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.retries) {
          throw error;
        }
        await sleep(this.backoff * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
