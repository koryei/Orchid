/**
 * Zero-dependency TypeScript SDK for the AWS Cloud Control API (2021-09-30).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a JSON POST to the service root whose
 * `X-Amz-Target` header selects the operation, matching the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-cloudcontrol-2021-09-30-openapi.json`.
 */
import { appendQuery, resolveSameOrigin } from "./url";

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

/** Configuration for {@link CloudControlClient}. */
export interface CloudControlClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class CloudControlApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly errorCode: string | undefined;

  constructor(message: string, status: number, body: unknown, errorCode?: string) {
    super(message);
    this.name = "CloudControlApiError";
    this.status = status;
    this.body = body;
    this.errorCode = errorCode;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const SERVICE_NAME = "cloudcontrolapi";
export const DEFAULT_BASE_URL = `https://${SERVICE_NAME}.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Resource type name such as `AWS::S3::Bucket`. */
export type TypeName = string;
/** Private resource type version identifier. */
export type TypeVersionId = string;
/** IAM role ARN assumed for the resource operation. */
export type RoleArn = string;
/** Idempotency token for a resource operation. */
export type ClientToken = string;
/** Primary or secondary resource identifier. */
export type Identifier = string;
/** Opaque token tracking one resource operation request. */
export type RequestToken = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Pagination limit between 1 and 100. */
export type MaxResults = number;
/** JSON encoded resource properties. */
export type Properties = string;
/** RFC 6902 JSON patch document. */
export type PatchDocument = string;
/** ISO-8601 timestamp string. */
export type Timestamp = string;

/** Resource operation kind. */
export type Operation = "CREATE" | "DELETE" | "UPDATE";

/** Status of a resource operation request. */
export type OperationStatus =
  | "PENDING"
  | "IN_PROGRESS"
  | "SUCCESS"
  | "FAILED"
  | "CANCEL_IN_PROGRESS"
  | "CANCEL_COMPLETE";

/** Error code reported by a failed resource operation. */
export type HandlerErrorCode =
  | "NotUpdatable"
  | "InvalidRequest"
  | "AccessDenied"
  | "InvalidCredentials"
  | "AlreadyExists"
  | "NotFound"
  | "ResourceConflict"
  | "Throttling"
  | "ServiceLimitExceeded"
  | "NotStabilized"
  | "GeneralServiceException"
  | "ServiceInternalError"
  | "ServiceTimeout"
  | "NetworkFailure"
  | "InternalFailure";

/** Current status of a resource operation request. */
export interface ProgressEvent {
  TypeName?: TypeName;
  Identifier?: Identifier;
  RequestToken?: RequestToken;
  Operation?: Operation;
  OperationStatus?: OperationStatus;
  EventTime?: Timestamp;
  ResourceModel?: Properties;
  StatusMessage?: string;
  ErrorCode?: HandlerErrorCode;
  RetryAfter?: Timestamp;
}

/** Information about a provisioned resource. */
export interface ResourceDescription {
  Identifier?: Identifier;
  Properties?: Properties;
}

/** Filter criteria applied when listing resource operation requests. */
export interface ResourceRequestStatusFilter {
  Operations?: Operation[];
  OperationStatuses?: OperationStatus[];
}

export interface CancelResourceRequestInput extends JsonObject {
  RequestToken: RequestToken;
}

export interface CancelResourceRequestOutput extends JsonObject {
  ProgressEvent?: ProgressEvent;
}

export interface CreateResourceInput extends JsonObject {
  TypeName: TypeName;
  DesiredState: Properties;
  TypeVersionId?: TypeVersionId;
  RoleArn?: RoleArn;
  ClientToken?: ClientToken;
}

export interface CreateResourceOutput extends JsonObject {
  ProgressEvent?: ProgressEvent;
}

export interface DeleteResourceInput extends JsonObject {
  TypeName: TypeName;
  Identifier: Identifier;
  TypeVersionId?: TypeVersionId;
  RoleArn?: RoleArn;
  ClientToken?: ClientToken;
}

export interface DeleteResourceOutput extends JsonObject {
  ProgressEvent?: ProgressEvent;
}

export interface GetResourceInput extends JsonObject {
  TypeName: TypeName;
  Identifier: Identifier;
  TypeVersionId?: TypeVersionId;
  RoleArn?: RoleArn;
}

export interface GetResourceOutput extends JsonObject {
  TypeName?: TypeName;
  ResourceDescription?: ResourceDescription;
}

export interface GetResourceRequestStatusInput extends JsonObject {
  RequestToken: RequestToken;
}

export interface GetResourceRequestStatusOutput extends JsonObject {
  ProgressEvent?: ProgressEvent;
}

export interface ListResourceRequestsInput extends JsonObject {
  MaxResults?: MaxResults;
  NextToken?: NextToken;
  ResourceRequestStatusFilter?: ResourceRequestStatusFilter;
}

export interface ListResourceRequestsOutput extends JsonObject {
  ResourceRequestStatusSummaries?: ProgressEvent[];
  NextToken?: NextToken;
}

export interface ListResourcesInput extends JsonObject {
  TypeName: TypeName;
  TypeVersionId?: TypeVersionId;
  RoleArn?: RoleArn;
  NextToken?: NextToken;
  MaxResults?: MaxResults;
  ResourceModel?: Properties;
}

export interface ListResourcesOutput extends JsonObject {
  TypeName?: TypeName;
  ResourceDescriptions?: ResourceDescription[];
  NextToken?: NextToken;
}

export interface UpdateResourceInput extends JsonObject {
  TypeName: TypeName;
  Identifier: Identifier;
  PatchDocument: PatchDocument;
  TypeVersionId?: TypeVersionId;
  RoleArn?: RoleArn;
  ClientToken?: ClientToken;
}

export interface UpdateResourceOutput extends JsonObject {
  ProgressEvent?: ProgressEvent;
}

/** Every (method, path) pair exposed by this SDK, taken from the OpenAPI document. */
export const SDK_ENDPOINTS = [
  {
    method: "POST",
    path: "/#X-Amz-Target=CloudApiService.CancelResourceRequest",
    operationId: "CancelResourceRequest",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=CloudApiService.CreateResource",
    operationId: "CreateResource",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=CloudApiService.DeleteResource",
    operationId: "DeleteResource",
  },
  { method: "POST", path: "/#X-Amz-Target=CloudApiService.GetResource", operationId: "GetResource" },
  {
    method: "POST",
    path: "/#X-Amz-Target=CloudApiService.GetResourceRequestStatus",
    operationId: "GetResourceRequestStatus",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=CloudApiService.ListResourceRequests",
    operationId: "ListResourceRequests",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=CloudApiService.ListResources",
    operationId: "ListResources",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=CloudApiService.UpdateResource",
    operationId: "UpdateResource",
  },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/**
 * Splits an OpenAPI pseudo-path such as
 * `/#X-Amz-Target=CloudApiService.GetResource` into the HTTP request path and
 * the `X-Amz-Target` header value that actually selects the operation.
 */
export function splitTargetPath(path: string): { pathname: string; target: string } {
  const marker = "#X-Amz-Target=";
  const at = path.indexOf(marker);
  const pathname = at < 0 ? path : path.slice(0, at);
  const target = at < 0 ? "" : path.slice(at + marker.length);
  return { pathname: pathname.length === 0 ? "/" : pathname, target };
}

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

function errorCodeOf(body: unknown): string | undefined {
  if (body !== null && typeof body === "object" && "__type" in body) {
    const raw = (body as JsonObject)["__type"];
    if (typeof raw === "string") {
      return raw.includes("#") ? raw.slice(raw.indexOf("#") + 1) : raw;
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
 * Client for the AWS Cloud Control API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class CloudControlClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: CloudControlClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://${SERVICE_NAME}.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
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

  /** The service origin and region this client is bound to. */
  get endpoint(): string {
    return this.baseUrl;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, splitTargetPath(path).pathname);
  }

  private async request<T>(
    operationId: string,
    path: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    const { pathname, target } = splitTargetPath(path);
    const url = resolveSameOrigin(this.baseUrl, pathname);
    const payload = JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (target.length > 0) {
          headers.set("X-Amz-Target", target);
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        const code = errorCodeOf(parsed);
        throw new CloudControlApiError(
          `HTTP ${response.status} for ${operationId}${code === undefined ? "" : ` (${code})`}`,
          response.status,
          parsed,
          code
        );
      } catch (error) {
        lastError = error;
        if (error instanceof CloudControlApiError) {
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

  /** Cancels the specified resource operation request. */
  cancelResourceRequest(
    body: CancelResourceRequestInput,
    options?: RequestOptions
  ): Promise<CancelResourceRequestOutput> {
    return this.request<CancelResourceRequestOutput>(
      "CancelResourceRequest",
      "/#X-Amz-Target=CloudApiService.CancelResourceRequest",
      body,
      options
    );
  }

  /** Creates the specified resource. */
  createResource(
    body: CreateResourceInput,
    options?: RequestOptions
  ): Promise<CreateResourceOutput> {
    return this.request<CreateResourceOutput>(
      "CreateResource",
      "/#X-Amz-Target=CloudApiService.CreateResource",
      body,
      options
    );
  }

  /** Deletes the specified resource. */
  deleteResource(
    body: DeleteResourceInput,
    options?: RequestOptions
  ): Promise<DeleteResourceOutput> {
    return this.request<DeleteResourceOutput>(
      "DeleteResource",
      "/#X-Amz-Target=CloudApiService.DeleteResource",
      body,
      options
    );
  }

  /** Returns information about the current state of the specified resource. */
  getResource(body: GetResourceInput, options?: RequestOptions): Promise<GetResourceOutput> {
    return this.request<GetResourceOutput>(
      "GetResource",
      "/#X-Amz-Target=CloudApiService.GetResource",
      body,
      options
    );
  }

  /** Returns the current status of a resource operation request. */
  getResourceRequestStatus(
    body: GetResourceRequestStatusInput,
    options?: RequestOptions
  ): Promise<GetResourceRequestStatusOutput> {
    return this.request<GetResourceRequestStatusOutput>(
      "GetResourceRequestStatus",
      "/#X-Amz-Target=CloudApiService.GetResourceRequestStatus",
      body,
      options
    );
  }

  /** Returns existing resource operation requests. */
  listResourceRequests(
    body: ListResourceRequestsInput = {},
    options?: RequestOptions
  ): Promise<ListResourceRequestsOutput> {
    const path = appendQuery("/#X-Amz-Target=CloudApiService.ListResourceRequests", {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<ListResourceRequestsOutput>(
      "ListResourceRequests",
      path,
      body,
      options
    );
  }

  /** Returns information about the specified resources. */
  listResources(
    body: ListResourcesInput,
    options?: RequestOptions
  ): Promise<ListResourcesOutput> {
    const path = appendQuery("/#X-Amz-Target=CloudApiService.ListResources", {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<ListResourcesOutput>("ListResources", path, body, options);
  }

  /** Updates the specified property values in the resource. */
  updateResource(
    body: UpdateResourceInput,
    options?: RequestOptions
  ): Promise<UpdateResourceOutput> {
    return this.request<UpdateResourceOutput>(
      "UpdateResource",
      "/#X-Amz-Target=CloudApiService.UpdateResource",
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: CloudControlClientConfig = {}): CloudControlClient {
  return new CloudControlClient(config);
}
