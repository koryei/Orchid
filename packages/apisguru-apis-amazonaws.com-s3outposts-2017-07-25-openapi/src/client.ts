/**
 * Zero-dependency TypeScript SDK for Amazon S3 on Outposts (2017-07-25).
 *
 * Built on Web Standards only: `fetch`, `URL`, `URLSearchParams`, `Headers`
 * and `AbortController`. AWS Signature V4 headers are supplied by the caller
 * through the `Authorization` header.
 */

/** Loose JSON object shape used for free-form AWS payloads. */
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

/** Configuration for {@link S3OutpostsClient}. */
export interface S3OutpostsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Query parameters accepted by the paginated list operations. */
export interface PageParams {
  nextToken?: string;
  maxResults?: number;
  MaxResults?: string;
  NextToken?: string;
}

/** Body of the CreateEndpoint operation. */
export interface CreateEndpointRequest extends JsonObject {
  OutpostId: string;
  SubnetId: string;
  SecurityGroupId: string;
  AccessType?: "Private" | "CustomerOwnedIp";
  CustomerOwnedIpv4Pool?: string;
}

/** Path parameters of the DeleteEndpoint operation. */
export interface DeleteEndpointParams {
  endpointId: string;
  outpostId: string;
}

/** Path parameters of the ListSharedEndpoints operation. */
export interface ListSharedEndpointsParams extends PageParams {
  outpostId: string;
}

/** The container for a network interface. */
export interface NetworkInterface extends JsonObject {
  NetworkInterfaceId?: string;
}

/** Failure details of a create or delete endpoint operation. */
export interface FailedReason extends JsonObject {
  ErrorCode?: string;
  Message?: string;
}

/** An S3 on Outposts endpoint. */
export interface Endpoint extends JsonObject {
  EndpointArn?: string;
  OutpostsId?: string;
  CidrBlock?: string;
  Status?: "Pending" | "Available" | "Deleting" | "Create_Failed" | "Delete_Failed";
  CreationTime?: string;
  NetworkInterfaces?: NetworkInterface[];
  VpcId?: string;
  SubnetId?: string;
  SecurityGroupId?: string;
  AccessType?: "Private" | "CustomerOwnedIp";
  CustomerOwnedIpv4Pool?: string;
  FailedReason?: FailedReason;
}

/** An Outpost that has S3 capacity. */
export interface Outpost extends JsonObject {
  OutpostArn?: string;
  OutpostId?: string;
  OwnerId?: string;
  CapacityInBytes?: number;
}

/** Result of the CreateEndpoint operation. */
export interface CreateEndpointResult extends JsonObject {
  EndpointArn?: string;
}

/** Result of the ListEndpoints operation. */
export interface ListEndpointsResult extends JsonObject {
  Endpoints?: Endpoint[];
  NextToken?: string;
}

/** Result of the ListOutpostsWithS3 operation. */
export interface ListOutpostsWithS3Result extends JsonObject {
  Outposts?: Outpost[];
  NextToken?: string;
}

/** Result of the ListSharedEndpoints operation. */
export interface ListSharedEndpointsResult extends JsonObject {
  Endpoints?: Endpoint[];
  NextToken?: string;
}

/** Error thrown for every non-2xx response. */
export class S3OutpostsApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "S3OutpostsApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";

/** Base URL used when no region or base URL is configured. */
export const DEFAULT_BASE_URL = `https://s3-outposts.${DEFAULT_REGION}.amazonaws.com`;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/S3Outposts/CreateEndpoint", operationId: "CreateEndpoint" },
  {
    method: "DELETE",
    path: "/S3Outposts/DeleteEndpoint#endpointId&outpostId",
    operationId: "DeleteEndpoint",
  },
  { method: "GET", path: "/S3Outposts/ListEndpoints", operationId: "ListEndpoints" },
  { method: "GET", path: "/S3Outposts/ListOutpostsWithS3", operationId: "ListOutpostsWithS3" },
  {
    method: "GET",
    path: "/S3Outposts/ListSharedEndpoints#outpostId",
    operationId: "ListSharedEndpoints",
  },
] as const satisfies readonly EndpointSpec[];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

const TEMPLATE_PARAM = /\{([A-Za-z0-9_]+)\}/g;

/**
 * Substitutes `{name}` placeholders in a path template with URL-encoded values.
 *
 * @throws Error when a placeholder has no matching value.
 */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(TEMPLATE_PARAM, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Appends query parameters before the `#fragment` of `path`. Empty and
 * undefined values are dropped; array values are repeated once per item.
 */
export function appendQuery(path: string, params: object): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params as Record<string, unknown>)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value as unknown[]) {
        entries.push([key, String(item)]);
      }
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

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin (SSRF guard).
 * The `#fragment` of OpenAPI paths is documentation only and is never sent.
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
  url.hash = "";
  return url.toString();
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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for Amazon S3 on Outposts.
 *
 * Transport concerns (timeouts, abort signals, retry with exponential backoff)
 * live in one place so every endpoint method stays a thin typed wrapper.
 */
export class S3OutpostsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: S3OutpostsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://s3-outposts.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** The origin every request is locked to. */
  get origin(): string {
    return new URL(this.baseUrl).origin;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async request<T>(
    method: string,
    path: string,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      if (external?.aborted === true) {
        controller.abort();
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchImpl(url, init);
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new S3OutpostsApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof S3OutpostsApiError) {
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

  private send<T>(
    method: string,
    template: string,
    body: JsonObject | undefined,
    query: object = {},
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>(method, appendQuery(template, query), body, options);
  }

  /** Creates an endpoint and associates it with the specified Outpost. */
  createEndpoint(
    body: CreateEndpointRequest,
    options?: RequestOptions
  ): Promise<CreateEndpointResult> {
    return this.send("POST", "/S3Outposts/CreateEndpoint", body, {}, options);
  }

  /** Deletes an endpoint. */
  deleteEndpoint(
    params: DeleteEndpointParams,
    options?: RequestOptions
  ): Promise<JsonObject | undefined> {
    return this.send(
      "DELETE",
      "/S3Outposts/DeleteEndpoint#endpointId&outpostId",
      undefined,
      { endpointId: params.endpointId, outpostId: params.outpostId },
      options
    );
  }

  /** Lists endpoints associated with the specified Outpost. */
  listEndpoints(params: PageParams = {}, options?: RequestOptions): Promise<ListEndpointsResult> {
    return this.send("GET", "/S3Outposts/ListEndpoints", undefined, params, options);
  }

  /** Lists the Outposts with S3 on Outposts capacity for the account. */
  listOutpostsWithS3(
    params: PageParams = {},
    options?: RequestOptions
  ): Promise<ListOutpostsWithS3Result> {
    return this.send("GET", "/S3Outposts/ListOutpostsWithS3", undefined, params, options);
  }

  /** Lists endpoints shared with the account through Resource Access Manager. */
  listSharedEndpoints(
    params: ListSharedEndpointsParams,
    options?: RequestOptions
  ): Promise<ListSharedEndpointsResult> {
    const { outpostId, ...page } = params;
    return this.send(
      "GET",
      "/S3Outposts/ListSharedEndpoints#outpostId",
      undefined,
      { ...page, outpostId },
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: S3OutpostsClientConfig = {}): S3OutpostsClient {
  return new S3OutpostsClient(config);
}
