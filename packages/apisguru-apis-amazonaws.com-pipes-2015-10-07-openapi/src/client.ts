/**
 * Zero-dependency TypeScript SDK for Amazon EventBridge Pipes (2015-10-07).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Requests are signed by the caller (AWS Signature v4), so the
 * client stays transport-focused: it resolves same-origin URLs, serializes path
 * and query parameters, retries throttling/server errors with backoff and honours
 * caller supplied abort signals and timeouts.
 */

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

/** Configuration for {@link PipesClient}. */
export interface PipesClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Options for one raw {@link PipesClient.request} call. */
export interface RequestConfig {
  pathParams?: Record<string, string | number>;
  query?: Record<string, unknown>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response and every transport failure. */
export class PipesApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "PipesApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://pipes.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_NAME = "pipes";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the configured origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/**
 * Fills `{placeholder}` segments of a path template. A trailing `#fragment`
 * (used by the OpenAPI document to disambiguate equivalent paths) is dropped
 * because fragments are never sent to the server.
 */
export function fillPathTemplate(
  template: string,
  params: Record<string, string | number> = {}
): string {
  const hashAt = template.indexOf("#");
  const pathOnly = hashAt < 0 ? template : template.slice(0, hashAt);
  return pathOnly.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(String(value));
  });
}

/** Serializes a query object, repeating keys for array values. */
export function buildQueryString(query?: Record<string, unknown>): string {
  if (query === undefined) {
    return "";
  }
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, String(item));
      }
    } else {
      search.append(key, String(value));
    }
  }
  const serialized = search.toString();
  return serialized.length > 0 ? `?${serialized}` : "";
}

/** State a pipe is currently in. */
export type PipeState =
  | "RUNNING"
  | "STOPPED"
  | "CREATING"
  | "UPDATING"
  | "DELETING"
  | "STARTING"
  | "STOPPING"
  | "CREATE_FAILED"
  | "UPDATE_FAILED"
  | "START_FAILED"
  | "STOP_FAILED";

/** State a pipe was requested to be in. */
export type RequestedPipeState = "RUNNING" | "STOPPED";

/** Common fields returned by the pipe lifecycle operations. */
export interface PipeSummary extends JsonObject {
  Arn?: string;
  Name?: string;
  CreationTime?: string;
  LastModifiedTime?: string;
  CurrentState?: PipeState;
  DesiredState?: RequestedPipeState;
}

/** Response of CreatePipe. */
export type CreatePipeResponse = PipeSummary;

/** Response of DeletePipe. */
export type DeletePipeResponse = PipeSummary;

/** Response of UpdatePipe. */
export type UpdatePipeResponse = PipeSummary;

/** Response of StartPipe. */
export type StartPipeResponse = PipeSummary;

/** Response of StopPipe. */
export type StopPipeResponse = PipeSummary;

/** Response of DescribePipe. */
export interface DescribePipeResponse extends PipeSummary {
  Description?: string;
  Enrichment?: string;
  EnrichmentParameters?: JsonObject;
  RoleArn?: string;
  Source?: string;
  SourceParameters?: JsonObject;
  StateReason?: string;
  Tags?: Record<string, string>;
  Target?: string;
  TargetParameters?: JsonObject;
}

/** One pipe in a ListPipes page. */
export interface Pipe extends JsonObject {
  Arn?: string;
  Name?: string;
  CreationTime?: string;
  LastModifiedTime?: string;
  CurrentState?: PipeState;
  DesiredState?: RequestedPipeState;
  Enrichment?: string;
  Source?: string;
  StateReason?: string;
  Target?: string;
}

/** Response of ListPipes. */
export interface ListPipesResponse extends JsonObject {
  Pipes?: Pipe[];
  NextToken?: string;
}

/** Query of ListPipes. */
export interface ListPipesQuery {
  CurrentState?: PipeState;
  DesiredState?: RequestedPipeState;
  Limit?: number;
  NamePrefix?: string;
  NextToken?: string;
  SourcePrefix?: string;
  TargetPrefix?: string;
}

/** Response of ListTagsForResource. */
export interface ListTagsForResourceResponse extends JsonObject {
  tags?: Record<string, string>;
}

/** Response of TagResource. */
export type TagResourceResponse = JsonObject;

/** Response of UntagResource. */
export type UntagResourceResponse = JsonObject;

/** Request body of CreatePipe. */
export interface CreatePipeRequest extends JsonObject {
  RoleArn: string;
  Source: string;
  Target: string;
  Description?: string;
  DesiredState?: RequestedPipeState;
  Enrichment?: string;
  EnrichmentParameters?: JsonObject;
  SourceParameters?: JsonObject;
  TargetParameters?: JsonObject;
  Tags?: Record<string, string>;
}

/** Request body of UpdatePipe. */
export interface UpdatePipeRequest extends JsonObject {
  RoleArn: string;
  Description?: string;
  DesiredState?: RequestedPipeState;
  Enrichment?: string;
  EnrichmentParameters?: JsonObject;
  SourceParameters?: JsonObject;
  Target?: string;
  TargetParameters?: JsonObject;
}

/** Every (method, path) pair exposed by this SDK, in specification order. */
export const SDK_ENDPOINTS: EndpointSpec[] = [
  { method: "POST", path: "/v1/pipes/{Name}", operationId: "CreatePipe" },
  { method: "DELETE", path: "/v1/pipes/{Name}", operationId: "DeletePipe" },
  { method: "GET", path: "/v1/pipes/{Name}", operationId: "DescribePipe" },
  { method: "PUT", path: "/v1/pipes/{Name}", operationId: "UpdatePipe" },
  { method: "GET", path: "/v1/pipes", operationId: "ListPipes" },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "POST", path: "/v1/pipes/{Name}/start", operationId: "StartPipe" },
  { method: "POST", path: "/v1/pipes/{Name}/stop", operationId: "StopPipe" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
];

/** Operation identifiers defined by the OpenAPI document. */
export type OperationId =
  | "CreatePipe"
  | "DeletePipe"
  | "DescribePipe"
  | "UpdatePipe"
  | "ListPipes"
  | "ListTagsForResource"
  | "TagResource"
  | "StartPipe"
  | "StopPipe"
  | "UntagResource";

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

/**
 * Client for Amazon EventBridge Pipes.
 *
 * Transport concerns (timeout, abort signal, retry with backoff) live in
 * {@link PipesClient.request} so every endpoint method stays a thin, typed
 * wrapper.
 */
export class PipesClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: PipesClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://pipes.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Base URL this client sends requests to. */
  get endpoint(): string {
    return this.baseUrl;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Executes one request, retrying throttling and server errors with backoff. */
  async request<T>(method: string, pathTemplate: string, init: RequestConfig = {}): Promise<T> {
    const filled = fillPathTemplate(pathTemplate, init.pathParams);
    const url = this.buildUrl(`${filled}${buildQueryString(init.query)}`);
    const payload = init.body === undefined ? undefined : JSON.stringify(init.body);
    const external = init.signal ?? this.signal;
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
        for (const [key, value] of Object.entries(init.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: method.toUpperCase(),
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
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new PipesApiError(
          `HTTP ${response.status} for ${method.toUpperCase()} ${pathTemplate}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof PipesApiError || external?.aborted === true) {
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

  /** Creates a pipe connecting an event source to a target. */
  createPipe(
    name: string,
    body: CreatePipeRequest,
    options?: RequestOptions
  ): Promise<CreatePipeResponse> {
    return this.request<CreatePipeResponse>("POST", "/v1/pipes/{Name}", {
      pathParams: { Name: name },
      body,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Deletes an existing pipe. */
  deletePipe(name: string, options?: RequestOptions): Promise<DeletePipeResponse> {
    return this.request<DeletePipeResponse>("DELETE", "/v1/pipes/{Name}", {
      pathParams: { Name: name },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Describes an existing pipe. */
  describePipe(name: string, options?: RequestOptions): Promise<DescribePipeResponse> {
    return this.request<DescribePipeResponse>("GET", "/v1/pipes/{Name}", {
      pathParams: { Name: name },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Updates an existing pipe; only supplied fields change. */
  updatePipe(
    name: string,
    body: UpdatePipeRequest,
    options?: RequestOptions
  ): Promise<UpdatePipeResponse> {
    return this.request<UpdatePipeResponse>("PUT", "/v1/pipes/{Name}", {
      pathParams: { Name: name },
      body,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Lists the pipes associated with this account. */
  listPipes(query: ListPipesQuery = {}, options?: RequestOptions): Promise<ListPipesResponse> {
    return this.request<ListPipesResponse>("GET", "/v1/pipes", {
      query: { ...query },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Displays the tags associated with a pipe. */
  listTagsForResource(
    resourceArn: string,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.request<ListTagsForResourceResponse>("GET", "/tags/{resourceArn}", {
      pathParams: { resourceArn },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Assigns one or more tags to a pipe. */
  tagResource(
    resourceArn: string,
    tags: Record<string, string>,
    options?: RequestOptions
  ): Promise<TagResourceResponse> {
    return this.request<TagResourceResponse>("POST", "/tags/{resourceArn}", {
      pathParams: { resourceArn },
      body: { tags },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Starts an existing pipe. */
  startPipe(name: string, options?: RequestOptions): Promise<StartPipeResponse> {
    return this.request<StartPipeResponse>("POST", "/v1/pipes/{Name}/start", {
      pathParams: { Name: name },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Stops an existing pipe. */
  stopPipe(name: string, options?: RequestOptions): Promise<StopPipeResponse> {
    return this.request<StopPipeResponse>("POST", "/v1/pipes/{Name}/stop", {
      pathParams: { Name: name },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Removes one or more tags from a pipe. */
  untagResource(
    resourceArn: string,
    tagKeys: string[],
    options?: RequestOptions
  ): Promise<UntagResourceResponse> {
    return this.request<UntagResourceResponse>("DELETE", "/tags/{resourceArn}#tagKeys", {
      pathParams: { resourceArn },
      query: { tagKeys },
      headers: options?.headers,
      signal: options?.signal,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: PipesClientConfig = {}): PipesClient {
  return new PipesClient(config);
}
