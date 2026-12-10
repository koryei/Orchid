/**
 * Zero-dependency TypeScript SDK for the Amazon IVS Chat control-plane API
 * (`apisguru-apis-amazonaws.com-ivschat-2020-07-14-openapi`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/CreateChatToken", operationId: "CreateChatToken" },
  { method: "POST", path: "/CreateLoggingConfiguration", operationId: "CreateLoggingConfiguration" },
  { method: "POST", path: "/CreateRoom", operationId: "CreateRoom" },
  { method: "POST", path: "/DeleteLoggingConfiguration", operationId: "DeleteLoggingConfiguration" },
  { method: "POST", path: "/DeleteMessage", operationId: "DeleteMessage" },
  { method: "POST", path: "/DeleteRoom", operationId: "DeleteRoom" },
  { method: "POST", path: "/DisconnectUser", operationId: "DisconnectUser" },
  { method: "POST", path: "/GetLoggingConfiguration", operationId: "GetLoggingConfiguration" },
  { method: "POST", path: "/GetRoom", operationId: "GetRoom" },
  { method: "POST", path: "/ListLoggingConfigurations", operationId: "ListLoggingConfigurations" },
  { method: "POST", path: "/ListRooms", operationId: "ListRooms" },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
  { method: "POST", path: "/SendEvent", operationId: "SendEvent" },
  { method: "POST", path: "/UpdateLoggingConfiguration", operationId: "UpdateLoggingConfiguration" },
  { method: "POST", path: "/UpdateRoom", operationId: "UpdateRoom" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Timestamp rendered as an ISO 8601 string. */
export type Time = string;

/** Capability granted to a chat token. */
export type ChatTokenCapability = "SEND_MESSAGE" | "DISCONNECT_USER" | "DELETE_MESSAGE";

/** Fallback behaviour of the message review handler. */
export type FallbackResult = "ALLOW" | "DENY";

/** Map of tag keys to tag values. */
export interface Tags {
  readonly [key: string]: string;
}

/** Destination configuration for chat logs. */
export interface DestinationConfiguration {
  readonly cloudWatchLogs?: { readonly logGroupName: string };
  readonly firehose?: { readonly deliveryStreamName: string };
  readonly s3?: { readonly bucketName: string };
}

/** Configuration information for optional message review. */
export interface MessageReviewHandler {
  readonly fallbackResult?: FallbackResult;
  readonly uri?: string;
}

/** `CreateChatToken` request body. */
export interface CreateChatTokenRequest {
  readonly roomIdentifier: string;
  readonly userId: string;
  readonly attributes?: Readonly<Record<string, string>>;
  readonly capabilities?: readonly ChatTokenCapability[];
  readonly sessionDurationInMinutes?: number;
}

/** `CreateChatToken` response. */
export interface CreateChatTokenResponse {
  readonly token?: string;
  readonly sessionExpirationTime?: Time;
  readonly tokenExpirationTime?: Time;
}

/** `CreateLoggingConfiguration` request body. */
export interface CreateLoggingConfigurationRequest {
  readonly destinationConfiguration: DestinationConfiguration;
  readonly name?: string;
  readonly tags?: Tags;
}

/** `CreateLoggingConfiguration` response. */
export interface CreateLoggingConfigurationResponse {
  readonly arn?: string;
  readonly id?: string;
  readonly name?: string;
  readonly createTime?: Time;
  readonly updateTime?: Time;
  readonly destinationConfiguration?: DestinationConfiguration;
  readonly state?: string;
  readonly tags?: Tags;
}

/** `CreateRoom` request body. */
export interface CreateRoomRequest {
  readonly name?: string;
  readonly maximumMessageLength?: number;
  readonly maximumMessageRatePerSecond?: number;
  readonly messageReviewHandler?: MessageReviewHandler;
  readonly tags?: Tags;
  readonly loggingConfigurationIdentifiers?: readonly string[];
}

/** `CreateRoom` response. */
export interface CreateRoomResponse {
  readonly arn?: string;
  readonly id?: string;
  readonly name?: string;
  readonly createTime?: Time;
  readonly updateTime?: Time;
  readonly maximumMessageLength?: number;
  readonly maximumMessageRatePerSecond?: number;
  readonly messageReviewHandler?: MessageReviewHandler;
  readonly tags?: Tags;
  readonly loggingConfigurationIdentifiers?: readonly string[];
}

/** `DeleteLoggingConfiguration` request body. */
export interface DeleteLoggingConfigurationRequest {
  readonly identifier: string;
}

/** `DeleteMessage` request body. */
export interface DeleteMessageRequest {
  readonly id: string;
  readonly roomIdentifier: string;
  readonly reason?: string;
}

/** `DeleteMessage` response. */
export interface DeleteMessageResponse {
  readonly id?: string;
}

/** `DeleteRoom` request body. */
export interface DeleteRoomRequest {
  readonly identifier: string;
}

/** `DisconnectUser` request body. */
export interface DisconnectUserRequest {
  readonly roomIdentifier: string;
  readonly userId: string;
  readonly reason?: string;
}

/** `DisconnectUser` response (empty envelope). */
export interface DisconnectUserResponse {
  readonly [key: string]: never;
}

/** `GetLoggingConfiguration` request body. */
export interface GetLoggingConfigurationRequest {
  readonly identifier: string;
}

/** `GetLoggingConfiguration` response. */
export interface GetLoggingConfigurationResponse {
  readonly arn?: string;
  readonly id?: string;
  readonly name?: string;
  readonly createTime?: Time;
  readonly updateTime?: Time;
  readonly destinationConfiguration?: DestinationConfiguration;
  readonly state?: string;
  readonly tags?: Tags;
}

/** `GetRoom` request body. */
export interface GetRoomRequest {
  readonly identifier: string;
}

/** `GetRoom` response. */
export interface GetRoomResponse {
  readonly arn?: string;
  readonly id?: string;
  readonly name?: string;
  readonly createTime?: Time;
  readonly updateTime?: Time;
  readonly maximumMessageLength?: number;
  readonly maximumMessageRatePerSecond?: number;
  readonly messageReviewHandler?: MessageReviewHandler;
  readonly tags?: Tags;
  readonly loggingConfigurationIdentifiers?: readonly string[];
}

/** `ListLoggingConfigurations` request body. */
export interface ListLoggingConfigurationsRequest {
  readonly maxResults?: number;
  readonly nextToken?: string;
}

/** Summary information about a logging configuration. */
export interface LoggingConfigurationSummary {
  readonly arn?: string;
  readonly id?: string;
  readonly name?: string;
  readonly createTime?: Time;
  readonly updateTime?: Time;
  readonly destinationConfiguration?: DestinationConfiguration;
  readonly state?: string;
  readonly tags?: Tags;
}

/** `ListLoggingConfigurations` response. */
export interface ListLoggingConfigurationsResponse {
  readonly loggingConfigurations: readonly LoggingConfigurationSummary[];
  readonly nextToken?: string;
}

/** `ListRooms` request body. */
export interface ListRoomsRequest {
  readonly maxResults?: number;
  readonly nextToken?: string;
  readonly name?: string;
  readonly loggingConfigurationIdentifier?: string;
  readonly messageReviewHandlerUri?: string;
}

/** Summary information about a room. */
export interface RoomSummary {
  readonly arn?: string;
  readonly id?: string;
  readonly name?: string;
  readonly createTime?: Time;
  readonly updateTime?: Time;
  readonly messageReviewHandler?: MessageReviewHandler;
  readonly tags?: Tags;
  readonly loggingConfigurationIdentifiers?: readonly string[];
}

/** `ListRooms` response. */
export interface ListRoomsResponse {
  readonly rooms: readonly RoomSummary[];
  readonly nextToken?: string;
}

/** `ListTagsForResource` response. */
export interface ListTagsForResourceResponse {
  readonly tags: Tags;
}

/** `TagResource` request arguments. */
export interface TagResourceRequest {
  readonly resourceArn: string;
  readonly tags: Tags;
}

/** `UntagResource` request arguments. */
export interface UntagResourceRequest {
  readonly resourceArn: string;
  readonly tagKeys: readonly string[];
}

/** `SendEvent` request body. */
export interface SendEventRequest {
  readonly roomIdentifier: string;
  readonly eventName: string;
  readonly attributes?: Readonly<Record<string, string>>;
}

/** `SendEvent` response. */
export interface SendEventResponse {
  readonly id?: string;
}

/** `UpdateLoggingConfiguration` request body. */
export interface UpdateLoggingConfigurationRequest {
  readonly identifier: string;
  readonly name?: string;
  readonly destinationConfiguration?: DestinationConfiguration;
}

/** `UpdateLoggingConfiguration` response. */
export interface UpdateLoggingConfigurationResponse {
  readonly arn?: string;
  readonly id?: string;
  readonly name?: string;
  readonly createTime?: Time;
  readonly updateTime?: Time;
  readonly destinationConfiguration?: DestinationConfiguration;
  readonly state?: string;
  readonly tags?: Tags;
}

/** `UpdateRoom` request body. */
export interface UpdateRoomRequest {
  readonly identifier: string;
  readonly name?: string;
  readonly maximumMessageLength?: number;
  readonly maximumMessageRatePerSecond?: number;
  readonly messageReviewHandler?: MessageReviewHandler;
  readonly loggingConfigurationIdentifiers?: readonly string[];
}

/** `UpdateRoom` response. */
export interface UpdateRoomResponse {
  readonly arn?: string;
  readonly id?: string;
  readonly name?: string;
  readonly createTime?: Time;
  readonly updateTime?: Time;
  readonly maximumMessageLength?: number;
  readonly maximumMessageRatePerSecond?: number;
  readonly messageReviewHandler?: MessageReviewHandler;
  readonly tags?: Tags;
  readonly loggingConfigurationIdentifiers?: readonly string[];
}

/** Constructor options for {@link IvschatClient}. */
export interface ClientOptions {
  /** API root, defaults to the regional Amazon IVS Chat endpoint. */
  readonly baseUrl?: string;
  /** AWS region used to derive the default base URL (default `us-east-1`). */
  readonly region?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly headers?: Readonly<Record<string, string>>;
}

/** Error thrown for non-2xx responses. */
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

const DEFAULT_REGION = "us-east-1";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

function defaultBaseUrl(region: string): string {
  return `https://ivschat.${region}.amazonaws.com`;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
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

/** Narrow a decoded response body to the shape declared for an operation. */
function asResponse<T>(raw: unknown): T {
  const value: unknown = raw === undefined || raw === null ? {} : raw;
  return value as T;
}

/** Arguments for the internal request helper. */
interface CallArgs {
  readonly pathParams?: Readonly<Record<string, string>>;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: unknown;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
}

/**
 * Typed client for the Amazon IVS Chat control-plane API.
 *
 * @example
 * const client = new IvschatClient({ region: "eu-west-1" });
 * const { token } = await client.createChatToken({
 *   roomIdentifier: "arn:aws:ivschat:eu-west-1:123456789012:room/abc",
 *   userId: "user-1",
 * });
 */
export class IvschatClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.region = options.region ?? DEFAULT_REGION;
    this.baseUrl = options.baseUrl ?? defaultBaseUrl(this.region);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * OpenAPI paths may carry a `#parameter` URI-template marker; it is dropped
   * from the request target because the parameter travels in the query string.
   */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const rawPath = path.split("#")[0] ?? path;
    const relative = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;
    const url = new URL(`${base}${relative}`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Render a path template such as `/tags/{resourceArn}`. */
  static buildPath(template: string, params: Readonly<Record<string, string>>): string {
    return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = params[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
  }

  /** `POST /CreateChatToken` - create an encrypted chat token. */
  async createChatToken(
    input: CreateChatTokenRequest,
    options: RequestOptions = {}
  ): Promise<CreateChatTokenResponse> {
    const raw = await this.call("POST", "/CreateChatToken", { body: input, ...options });
    return asResponse<CreateChatTokenResponse>(raw);
  }

  /** `POST /CreateLoggingConfiguration` - create a logging configuration. */
  async createLoggingConfiguration(
    input: CreateLoggingConfigurationRequest,
    options: RequestOptions = {}
  ): Promise<CreateLoggingConfigurationResponse> {
    const raw = await this.call("POST", "/CreateLoggingConfiguration", { body: input, ...options });
    return asResponse<CreateLoggingConfigurationResponse>(raw);
  }

  /** `POST /CreateRoom` - create a room. */
  async createRoom(
    input: CreateRoomRequest = {},
    options: RequestOptions = {}
  ): Promise<CreateRoomResponse> {
    const raw = await this.call("POST", "/CreateRoom", { body: input, ...options });
    return asResponse<CreateRoomResponse>(raw);
  }

  /** `POST /DeleteLoggingConfiguration` - delete a logging configuration. */
  async deleteLoggingConfiguration(
    input: DeleteLoggingConfigurationRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call("POST", "/DeleteLoggingConfiguration", { body: input, ...options });
  }

  /** `POST /DeleteMessage` - send a delete-message event to a room. */
  async deleteMessage(
    input: DeleteMessageRequest,
    options: RequestOptions = {}
  ): Promise<DeleteMessageResponse> {
    const raw = await this.call("POST", "/DeleteMessage", { body: input, ...options });
    return asResponse<DeleteMessageResponse>(raw);
  }

  /** `POST /DeleteRoom` - delete a room. */
  async deleteRoom(input: DeleteRoomRequest, options: RequestOptions = {}): Promise<void> {
    await this.call("POST", "/DeleteRoom", { body: input, ...options });
  }

  /** `POST /DisconnectUser` - disconnect every connection of a user. */
  async disconnectUser(
    input: DisconnectUserRequest,
    options: RequestOptions = {}
  ): Promise<DisconnectUserResponse> {
    const raw = await this.call("POST", "/DisconnectUser", { body: input, ...options });
    return asResponse<DisconnectUserResponse>(raw);
  }

  /** `POST /GetLoggingConfiguration` - get a logging configuration. */
  async getLoggingConfiguration(
    input: GetLoggingConfigurationRequest,
    options: RequestOptions = {}
  ): Promise<GetLoggingConfigurationResponse> {
    const raw = await this.call("POST", "/GetLoggingConfiguration", { body: input, ...options });
    return asResponse<GetLoggingConfigurationResponse>(raw);
  }

  /** `POST /GetRoom` - get a room. */
  async getRoom(input: GetRoomRequest, options: RequestOptions = {}): Promise<GetRoomResponse> {
    const raw = await this.call("POST", "/GetRoom", { body: input, ...options });
    return asResponse<GetRoomResponse>(raw);
  }

  /** `POST /ListLoggingConfigurations` - list logging configurations. */
  async listLoggingConfigurations(
    input: ListLoggingConfigurationsRequest = {},
    options: RequestOptions = {}
  ): Promise<ListLoggingConfigurationsResponse> {
    const raw = await this.call("POST", "/ListLoggingConfigurations", {
      query: { maxResults: input.maxResults, nextToken: input.nextToken },
      body: {
        ...(input.maxResults === undefined ? {} : { maxResults: input.maxResults }),
        ...(input.nextToken === undefined ? {} : { nextToken: input.nextToken }),
      },
      ...options,
    });
    return asResponse<ListLoggingConfigurationsResponse>(raw);
  }

  /** `POST /ListRooms` - list rooms. */
  async listRooms(
    input: ListRoomsRequest = {},
    options: RequestOptions = {}
  ): Promise<ListRoomsResponse> {
    const raw = await this.call("POST", "/ListRooms", {
      query: { maxResults: input.maxResults, nextToken: input.nextToken },
      body: {
        ...(input.name === undefined ? {} : { name: input.name }),
        ...(input.maxResults === undefined ? {} : { maxResults: input.maxResults }),
        ...(input.nextToken === undefined ? {} : { nextToken: input.nextToken }),
        ...(input.loggingConfigurationIdentifier === undefined
          ? {}
          : { loggingConfigurationIdentifier: input.loggingConfigurationIdentifier }),
        ...(input.messageReviewHandlerUri === undefined
          ? {}
          : { messageReviewHandlerUri: input.messageReviewHandlerUri }),
      },
      ...options,
    });
    return asResponse<ListRoomsResponse>(raw);
  }

  /** `GET /tags/{resourceArn}` - list the tags of a resource. */
  async listTagsForResource(
    input: { readonly resourceArn: string },
    options: RequestOptions = {}
  ): Promise<ListTagsForResourceResponse> {
    const raw = await this.call("GET", "/tags/{resourceArn}", {
      pathParams: { resourceArn: input.resourceArn },
      ...options,
    });
    return asResponse<ListTagsForResourceResponse>(raw);
  }

  /** `POST /tags/{resourceArn}` - add or update tags on a resource. */
  async tagResource(input: TagResourceRequest, options: RequestOptions = {}): Promise<void> {
    await this.call("POST", "/tags/{resourceArn}", {
      pathParams: { resourceArn: input.resourceArn },
      body: { tags: input.tags },
      ...options,
    });
  }

  /** `DELETE /tags/{resourceArn}#tagKeys` - remove tags from a resource. */
  async untagResource(input: UntagResourceRequest, options: RequestOptions = {}): Promise<void> {
    await this.call("DELETE", "/tags/{resourceArn}#tagKeys", {
      pathParams: { resourceArn: input.resourceArn },
      query: { tagKeys: input.tagKeys.join(",") },
      ...options,
    });
  }

  /** `POST /SendEvent` - send an event to a room. */
  async sendEvent(
    input: SendEventRequest,
    options: RequestOptions = {}
  ): Promise<SendEventResponse> {
    const raw = await this.call("POST", "/SendEvent", { body: input, ...options });
    return asResponse<SendEventResponse>(raw);
  }

  /** `POST /UpdateLoggingConfiguration` - update a logging configuration. */
  async updateLoggingConfiguration(
    input: UpdateLoggingConfigurationRequest,
    options: RequestOptions = {}
  ): Promise<UpdateLoggingConfigurationResponse> {
    const raw = await this.call("POST", "/UpdateLoggingConfiguration", { body: input, ...options });
    return asResponse<UpdateLoggingConfigurationResponse>(raw);
  }

  /** `POST /UpdateRoom` - update a room configuration. */
  async updateRoom(
    input: UpdateRoomRequest,
    options: RequestOptions = {}
  ): Promise<UpdateRoomResponse> {
    const raw = await this.call("POST", "/UpdateRoom", { body: input, ...options });
    return asResponse<UpdateRoomResponse>(raw);
  }

  private async call(method: string, template: string, args: CallArgs = {}): Promise<unknown> {
    const path = IvschatClient.buildPath(template, args.pathParams ?? {});
    const url = this.buildUrl(path, args.query);
    const payload = args.body === undefined ? undefined : JSON.stringify(args.body);
    const extraHeaders = args.headers ?? {};
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      args.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...extraHeaders })) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text);

        if (response.ok) {
          return parsed;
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
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        args.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new IvschatClient(options)`. */
export function createClient(options: ClientOptions = {}): IvschatClient {
  return new IvschatClient(options);
}
