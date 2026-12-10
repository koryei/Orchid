/**
 * Zero-dependency TypeScript SDK for AWS IoT Fleet Hub (2020-11-03).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a thin typed wrapper over one shared
 * transport that resolves the OpenAPI path template, path parameters, query
 * parameters and optional JSON body described by
 * `specs/valid/apisguru-apis-amazonaws.com-iotfleethub-2020-11-03-openapi.json`.
 */
import { appendQuery, fillPath, resolveSameOrigin, splitTemplate, type QueryParams } from "./url";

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

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link FleetHubClient}. */
export interface FleetHubClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class FleetHubApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "FleetHubApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://api.fleethub.iot.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Unique Id of a web application, a UUID. */
export type Id = string;
/** ARN identifying a resource. */
export type Arn = string;
/** Name of a web application. */
export type Name = string;
/** Optional description of a web application. */
export type Description = string;
/** URL of a web application. */
export type Url = string;
/** Lifecycle state of a web application. */
export type ApplicationState = "CREATING" | "DELETING" | "ACTIVE" | "CREATE_FAILED" | "DELETE_FAILED";
/** Unix epoch timestamp in seconds. */
export type Timestamp = number;
/** Value of one tag. */
export type TagValue = string;
/** Key of one tag. */
export type TagKey = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Idempotency token supplied by the caller. */
export type ClientRequestToken = string;
/** Id of the single sign-on client used by the web application. */
export type SsoClientId = string;
/** Human readable failure message. */
export type ErrorMessage = string;

/** A set of key/value pairs used to manage a resource. */
export type TagMap = Record<string, TagValue>;

/** Summary of one web application. */
export interface ApplicationSummary {
  applicationId: Id;
  applicationName: Name;
  applicationDescription?: Description;
  applicationUrl: Url;
  applicationCreationDate?: Timestamp;
  applicationLastUpdateDate?: Timestamp;
  applicationState?: ApplicationState;
}

/** Response of the CreateApplication operation. */
export interface CreateApplicationResponse {
  applicationId: Id;
  applicationArn: Arn;
}

/** Input for the CreateApplication operation. */
export interface CreateApplicationRequest {
  applicationName: Name;
  applicationDescription?: Description;
  clientToken?: ClientRequestToken;
  roleArn: Arn;
  tags?: TagMap;
}

/** Response of the ListApplications operation. */
export interface ListApplicationsResponse {
  applicationSummaries?: ApplicationSummary[];
  nextToken?: NextToken;
}

/** Input for the ListApplications operation. */
export interface ListApplicationsRequest {
  nextToken?: NextToken;
}

/** Response of the DeleteApplication operation. */
export interface DeleteApplicationResponse {
  [key: string]: unknown;
}

/** Input for the DeleteApplication operation. */
export interface DeleteApplicationRequest {
  applicationId: Id;
  clientToken?: ClientRequestToken;
}

/** Response of the DescribeApplication operation. */
export interface DescribeApplicationResponse {
  applicationId: Id;
  applicationArn: Arn;
  applicationName: Name;
  applicationDescription?: Description;
  applicationUrl: Url;
  applicationState: ApplicationState;
  applicationCreationDate: Timestamp;
  applicationLastUpdateDate: Timestamp;
  roleArn: Arn;
  ssoClientId?: SsoClientId;
  errorMessage?: ErrorMessage;
  tags?: TagMap;
}

/** Input for the DescribeApplication operation. */
export interface DescribeApplicationRequest {
  applicationId: Id;
}

/** Response of the UpdateApplication operation. */
export interface UpdateApplicationResponse {
  [key: string]: unknown;
}

/** Input for the UpdateApplication operation. */
export interface UpdateApplicationRequest {
  applicationId: Id;
  applicationName?: Name;
  applicationDescription?: Description;
  clientToken?: ClientRequestToken;
}

/** Response of the ListTagsForResource operation. */
export interface ListTagsForResourceResponse {
  tags?: TagMap;
}

/** Response of the TagResource operation. */
export interface TagResourceResponse {
  [key: string]: unknown;
}

/** Response of the UntagResource operation. */
export interface UntagResourceResponse {
  [key: string]: unknown;
}

/** Input for the TagResource operation. */
export interface TagResourceRequest {
  resourceArn: Arn;
  tags: TagMap;
}

/** Input for the UntagResource operation. */
export interface UntagResourceRequest {
  resourceArn: Arn;
  tagKeys: TagKey[];
}

interface CallOptions {
  pathParams?: Record<string, string | number | boolean | undefined>;
  query?: QueryParams;
  body?: JsonObject;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/applications", operationId: "CreateApplication" },
  { method: "GET", path: "/applications", operationId: "ListApplications" },
  { method: "DELETE", path: "/applications/{applicationId}", operationId: "DeleteApplication" },
  { method: "GET", path: "/applications/{applicationId}", operationId: "DescribeApplication" },
  { method: "PATCH", path: "/applications/{applicationId}", operationId: "UpdateApplication" },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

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
 * Client for the AWS IoT Fleet Hub API.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place so each endpoint method stays a thin, typed
 * wrapper.
 */
export class FleetHubClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: FleetHubClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://api.fleethub.iot.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  private async request<T>(
    method: string,
    operationId: string,
    template: string,
    options: CallOptions = {}
  ): Promise<T> {
    const parts = splitTemplate(template);
    const query: QueryParams = { ...options.query };
    for (const key of parts.fragmentKeys) {
      const value = query[key];
      if (value === undefined || value === null) {
        throw new Error(`Missing required query parameter: ${key}`);
      }
    }
    const url = this.buildUrl(fillPath(parts.path, options.pathParams ?? {}), query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          if (/[\r\n]/.test(value)) {
            throw new Error(`Invalid CRLF sequence in header ${key}`);
          }
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new FleetHubApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof FleetHubApiError) {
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

  /** Creates a Fleet Hub web application. */
  createApplication(
    input: CreateApplicationRequest,
    options?: RequestOptions
  ): Promise<CreateApplicationResponse> {
    return this.request<CreateApplicationResponse>("POST", "CreateApplication", "/applications", {
      body: { ...input },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Lists the Fleet Hub web applications for the current account. */
  listApplications(
    input: ListApplicationsRequest = {},
    options?: RequestOptions
  ): Promise<ListApplicationsResponse> {
    return this.request<ListApplicationsResponse>("GET", "ListApplications", "/applications", {
      query: { nextToken: input.nextToken },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Deletes a Fleet Hub web application. */
  deleteApplication(
    input: DeleteApplicationRequest,
    options?: RequestOptions
  ): Promise<DeleteApplicationResponse> {
    return this.request<DeleteApplicationResponse>(
      "DELETE",
      "DeleteApplication",
      "/applications/{applicationId}",
      {
        pathParams: { applicationId: input.applicationId },
        query: { clientToken: input.clientToken },
        headers: options?.headers,
        signal: options?.signal,
      }
    );
  }

  /** Gets information about a Fleet Hub web application. */
  describeApplication(
    input: DescribeApplicationRequest,
    options?: RequestOptions
  ): Promise<DescribeApplicationResponse> {
    return this.request<DescribeApplicationResponse>(
      "GET",
      "DescribeApplication",
      "/applications/{applicationId}",
      {
        pathParams: { applicationId: input.applicationId },
        headers: options?.headers,
        signal: options?.signal,
      }
    );
  }

  /** Updates information about a Fleet Hub web application. */
  updateApplication(
    input: UpdateApplicationRequest,
    options?: RequestOptions
  ): Promise<UpdateApplicationResponse> {
    const { applicationId, ...body } = input;
    return this.request<UpdateApplicationResponse>(
      "PATCH",
      "UpdateApplication",
      "/applications/{applicationId}",
      {
        pathParams: { applicationId },
        body: { ...body },
        headers: options?.headers,
        signal: options?.signal,
      }
    );
  }

  /** Lists the tags for the specified resource. */
  listTagsForResource(
    input: { resourceArn: Arn },
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.request<ListTagsForResourceResponse>(
      "GET",
      "ListTagsForResource",
      "/tags/{resourceArn}",
      {
        pathParams: { resourceArn: input.resourceArn },
        headers: options?.headers,
        signal: options?.signal,
      }
    );
  }

  /** Adds to or modifies the tags of the specified resource. */
  tagResource(input: TagResourceRequest, options?: RequestOptions): Promise<TagResourceResponse> {
    return this.request<TagResourceResponse>("POST", "TagResource", "/tags/{resourceArn}", {
      pathParams: { resourceArn: input.resourceArn },
      body: { tags: input.tags },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Removes the specified tags from the resource. */
  untagResource(input: UntagResourceRequest, options?: RequestOptions): Promise<UntagResourceResponse> {
    return this.request<UntagResourceResponse>("DELETE", "UntagResource", "/tags/{resourceArn}#tagKeys", {
      pathParams: { resourceArn: input.resourceArn },
      query: { tagKeys: input.tagKeys },
      headers: options?.headers,
      signal: options?.signal,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: FleetHubClientConfig = {}): FleetHubClient {
  return new FleetHubClient(config);
}
