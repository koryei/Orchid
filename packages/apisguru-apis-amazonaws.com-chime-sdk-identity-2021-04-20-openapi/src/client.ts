/**
 * Zero-dependency TypeScript SDK for the Amazon Chime SDK Identity API
 * (`apisguru-apis-amazonaws.com-chime-sdk-identity-2021-04-20-openapi`).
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
  { method: "POST", path: "/app-instances", operationId: "CreateAppInstance" },
  { method: "GET", path: "/app-instances", operationId: "ListAppInstances" },
  { method: "POST", path: "/app-instances/{appInstanceArn}/admins", operationId: "CreateAppInstanceAdmin" },
  { method: "GET", path: "/app-instances/{appInstanceArn}/admins", operationId: "ListAppInstanceAdmins" },
  { method: "POST", path: "/app-instance-bots", operationId: "CreateAppInstanceBot" },
  { method: "POST", path: "/app-instance-users", operationId: "CreateAppInstanceUser" },
  { method: "DELETE", path: "/app-instances/{appInstanceArn}", operationId: "DeleteAppInstance" },
  { method: "GET", path: "/app-instances/{appInstanceArn}", operationId: "DescribeAppInstance" },
  { method: "PUT", path: "/app-instances/{appInstanceArn}", operationId: "UpdateAppInstance" },
  {
    method: "DELETE",
    path: "/app-instances/{appInstanceArn}/admins/{appInstanceAdminArn}",
    operationId: "DeleteAppInstanceAdmin",
  },
  {
    method: "GET",
    path: "/app-instances/{appInstanceArn}/admins/{appInstanceAdminArn}",
    operationId: "DescribeAppInstanceAdmin",
  },
  { method: "DELETE", path: "/app-instance-bots/{appInstanceBotArn}", operationId: "DeleteAppInstanceBot" },
  { method: "GET", path: "/app-instance-bots/{appInstanceBotArn}", operationId: "DescribeAppInstanceBot" },
  { method: "PUT", path: "/app-instance-bots/{appInstanceBotArn}", operationId: "UpdateAppInstanceBot" },
  { method: "DELETE", path: "/app-instance-users/{appInstanceUserArn}", operationId: "DeleteAppInstanceUser" },
  { method: "GET", path: "/app-instance-users/{appInstanceUserArn}", operationId: "DescribeAppInstanceUser" },
  { method: "PUT", path: "/app-instance-users/{appInstanceUserArn}", operationId: "UpdateAppInstanceUser" },
  {
    method: "DELETE",
    path: "/app-instance-users/{appInstanceUserArn}/endpoints/{endpointId}",
    operationId: "DeregisterAppInstanceUserEndpoint",
  },
  {
    method: "GET",
    path: "/app-instance-users/{appInstanceUserArn}/endpoints/{endpointId}",
    operationId: "DescribeAppInstanceUserEndpoint",
  },
  {
    method: "PUT",
    path: "/app-instance-users/{appInstanceUserArn}/endpoints/{endpointId}",
    operationId: "UpdateAppInstanceUserEndpoint",
  },
  {
    method: "GET",
    path: "/app-instances/{appInstanceArn}/retention-settings",
    operationId: "GetAppInstanceRetentionSettings",
  },
  {
    method: "PUT",
    path: "/app-instances/{appInstanceArn}/retention-settings",
    operationId: "PutAppInstanceRetentionSettings",
  },
  { method: "GET", path: "/app-instance-bots#app-instance-arn", operationId: "ListAppInstanceBots" },
  {
    method: "GET",
    path: "/app-instance-users/{appInstanceUserArn}/endpoints",
    operationId: "ListAppInstanceUserEndpoints",
  },
  {
    method: "POST",
    path: "/app-instance-users/{appInstanceUserArn}/endpoints",
    operationId: "RegisterAppInstanceUserEndpoint",
  },
  { method: "GET", path: "/app-instance-users#app-instance-arn", operationId: "ListAppInstanceUsers" },
  { method: "GET", path: "/tags#arn", operationId: "ListTagsForResource" },
  {
    method: "PUT",
    path: "/app-instance-users/{appInstanceUserArn}/expiration-settings",
    operationId: "PutAppInstanceUserExpirationSettings",
  },
  { method: "POST", path: "/tags#operation=tag-resource", operationId: "TagResource" },
  { method: "POST", path: "/tags#operation=untag-resource", operationId: "UntagResource" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A tag object containing a key-value pair. */
export interface Tag {
  readonly Key: string;
  readonly Value: string;
}

/** The details of a user or bot. */
export interface Identity {
  readonly Arn?: string;
  readonly Name?: string;
}

/** Specifies the type of message that triggers a bot. */
export interface InvokedBy {
  readonly StandardMessages: "AUTO" | "ALL" | "MENTIONS" | "NONE";
  readonly TargetedMessages: "ALL" | "NONE";
}

/** The configuration for an Amazon Lex V2 bot. */
export interface LexConfiguration {
  readonly RespondsTo?: "STANDARD_MESSAGES";
  readonly InvokedBy?: InvokedBy;
  readonly LexBotAliasArn: string;
  readonly LocaleId: string;
  readonly WelcomeIntent?: string;
}

/** A structure that contains configuration data. */
export interface Configuration {
  readonly Lex: LexConfiguration;
}

/** The details of an `AppInstance`. */
export interface AppInstance {
  readonly AppInstanceArn?: string;
  readonly Name?: string;
  readonly CreatedTimestamp?: string;
  readonly LastUpdatedTimestamp?: string;
  readonly Metadata?: string;
}

/** The name and ARN of the admin for the `AppInstance`. */
export interface AppInstanceAdmin {
  readonly Admin?: Identity;
  readonly AppInstanceArn?: string;
  readonly CreatedTimestamp?: string;
}

/** Summary of the details of an `AppInstanceAdmin`. */
export interface AppInstanceAdminSummary {
  readonly Admin?: Identity;
}

/** An Amazon Lex V2 chat bot created under an `AppInstance`. */
export interface AppInstanceBot {
  readonly AppInstanceBotArn?: string;
  readonly Name?: string;
  readonly Configuration?: Configuration;
  readonly CreatedTimestamp?: string;
  readonly LastUpdatedTimestamp?: string;
  readonly Metadata?: string;
}

/** High-level information about an `AppInstanceBot`. */
export interface AppInstanceBotSummary {
  readonly AppInstanceBotArn?: string;
  readonly Name?: string;
  readonly Metadata?: string;
}

/** Summary of the data for an `AppInstance`. */
export interface AppInstanceSummary {
  readonly AppInstanceArn?: string;
  readonly Name?: string;
  readonly Metadata?: string;
}

/** The details of the retention settings for a channel. */
export interface ChannelRetentionSettings {
  readonly RetentionDays?: number;
}

/** The details of the data-retention settings for an `AppInstance`. */
export interface AppInstanceRetentionSettings {
  readonly ChannelRetentionSettings?: ChannelRetentionSettings;
}

/** Determines the interval after which an `AppInstanceUser` is automatically deleted. */
export interface ExpirationSettings {
  readonly ExpirationDays: number;
  readonly ExpirationCriterion: "CREATED_TIMESTAMP";
}

/** The details of an `AppInstanceUser`. */
export interface AppInstanceUser {
  readonly AppInstanceUserArn?: string;
  readonly Name?: string;
  readonly Metadata?: string;
  readonly CreatedTimestamp?: string;
  readonly LastUpdatedTimestamp?: string;
  readonly ExpirationSettings?: ExpirationSettings;
}

/** Summary of the details of an `AppInstanceUser`. */
export interface AppInstanceUserSummary {
  readonly AppInstanceUserArn?: string;
  readonly Name?: string;
  readonly Metadata?: string;
}

/** The attributes of an `Endpoint`. */
export interface EndpointAttributes {
  readonly DeviceToken: string;
  readonly VoipDeviceToken?: string;
}

/** The state of an `AppInstanceUserEndpoint`. */
export interface EndpointState {
  readonly Status: "ACTIVE" | "INACTIVE";
  readonly StatusReason?: "INVALID_DEVICE_TOKEN" | "INVALID_PINPOINT_ARN";
}

/** Supported `AppInstanceUserEndpoint` types. */
export type AppInstanceUserEndpointType = "APNS" | "APNS_SANDBOX" | "GCM";

/** Controls whether an endpoint is opted in to receive messages. */
export type AllowMessages = "ALL" | "NONE";

/** An endpoint that receives messages for a user. */
export interface AppInstanceUserEndpoint {
  readonly AppInstanceUserArn?: string;
  readonly EndpointId?: string;
  readonly Name?: string;
  readonly Type?: AppInstanceUserEndpointType;
  readonly ResourceArn?: string;
  readonly EndpointAttributes?: EndpointAttributes;
  readonly CreatedTimestamp?: string;
  readonly LastUpdatedTimestamp?: string;
  readonly AllowMessages?: AllowMessages;
  readonly EndpointState?: EndpointState;
}

/** Summary of the details of an `AppInstanceUserEndpoint`. */
export interface AppInstanceUserEndpointSummary {
  readonly AppInstanceUserArn?: string;
  readonly EndpointId?: string;
  readonly Name?: string;
  readonly Type?: AppInstanceUserEndpointType;
  readonly AllowMessages?: AllowMessages;
  readonly EndpointState?: EndpointState;
}

/** Query parameters shared by every paginated operation. */
export interface PaginationQuery {
  readonly maxResults?: number;
  readonly nextToken?: string;
  readonly MaxResults?: string;
  readonly NextToken?: string;
}

/** `CreateAppInstance` request body. */
export interface CreateAppInstanceRequest {
  readonly Name: string;
  readonly Metadata?: string;
  readonly ClientRequestToken: string;
  readonly Tags?: readonly Tag[];
}

/** `CreateAppInstance` response. */
export interface CreateAppInstanceResponse {
  readonly AppInstanceArn?: string;
}

/** `CreateAppInstanceAdmin` request body. */
export interface CreateAppInstanceAdminRequest {
  readonly AppInstanceAdminArn: string;
}

/** `CreateAppInstanceAdmin` response. */
export interface CreateAppInstanceAdminResponse {
  readonly AppInstanceAdmin?: Identity;
  readonly AppInstanceArn?: string;
}

/** `CreateAppInstanceBot` request body. */
export interface CreateAppInstanceBotRequest {
  readonly AppInstanceArn: string;
  readonly Name?: string;
  readonly Metadata?: string;
  readonly ClientRequestToken: string;
  readonly Tags?: readonly Tag[];
  readonly Configuration: Configuration;
}

/** `CreateAppInstanceBot` response. */
export interface CreateAppInstanceBotResponse {
  readonly AppInstanceBotArn?: string;
}

/** `CreateAppInstanceUser` request body. */
export interface CreateAppInstanceUserRequest {
  readonly AppInstanceArn: string;
  readonly AppInstanceUserId: string;
  readonly Name: string;
  readonly Metadata?: string;
  readonly ClientRequestToken: string;
  readonly Tags?: readonly Tag[];
  readonly ExpirationSettings?: ExpirationSettings;
}

/** `CreateAppInstanceUser` response. */
export interface CreateAppInstanceUserResponse {
  readonly AppInstanceUserArn?: string;
}

/** `UpdateAppInstance` request body. */
export interface UpdateAppInstanceRequest {
  readonly Name: string;
  readonly Metadata: string;
}

/** `UpdateAppInstance` response. */
export interface UpdateAppInstanceResponse {
  readonly AppInstanceArn?: string;
}

/** `UpdateAppInstanceBot` request body. */
export interface UpdateAppInstanceBotRequest {
  readonly Name: string;
  readonly Metadata: string;
  readonly Configuration?: Configuration;
}

/** `UpdateAppInstanceBot` response. */
export interface UpdateAppInstanceBotResponse {
  readonly AppInstanceBotArn?: string;
}

/** `UpdateAppInstanceUser` request body. */
export interface UpdateAppInstanceUserRequest {
  readonly Name: string;
  readonly Metadata: string;
}

/** `UpdateAppInstanceUser` response. */
export interface UpdateAppInstanceUserResponse {
  readonly AppInstanceUserArn?: string;
}

/** `UpdateAppInstanceUserEndpoint` request body. */
export interface UpdateAppInstanceUserEndpointRequest {
  readonly Name?: string;
  readonly AllowMessages?: AllowMessages;
}

/** `UpdateAppInstanceUserEndpoint` response. */
export interface UpdateAppInstanceUserEndpointResponse {
  readonly AppInstanceUserArn?: string;
  readonly EndpointId?: string;
}

/** `PutAppInstanceRetentionSettings` request body. */
export interface PutAppInstanceRetentionSettingsRequest {
  readonly AppInstanceRetentionSettings: AppInstanceRetentionSettings;
}

/** `GetAppInstanceRetentionSettings` / `PutAppInstanceRetentionSettings` response. */
export interface AppInstanceRetentionSettingsResponse {
  readonly AppInstanceRetentionSettings?: AppInstanceRetentionSettings;
  readonly InitiateDeletionTimestamp?: string;
}

/** `PutAppInstanceUserExpirationSettings` request body. */
export interface PutAppInstanceUserExpirationSettingsRequest {
  readonly ExpirationSettings?: ExpirationSettings;
}

/** `PutAppInstanceUserExpirationSettings` response. */
export interface PutAppInstanceUserExpirationSettingsResponse {
  readonly AppInstanceUserArn?: string;
  readonly ExpirationSettings?: ExpirationSettings;
}

/** `RegisterAppInstanceUserEndpoint` request body. */
export interface RegisterAppInstanceUserEndpointRequest {
  readonly Name?: string;
  readonly Type: AppInstanceUserEndpointType;
  readonly ResourceArn: string;
  readonly EndpointAttributes: EndpointAttributes;
  readonly ClientRequestToken: string;
  readonly AllowMessages?: AllowMessages;
}

/** `RegisterAppInstanceUserEndpoint` response. */
export interface RegisterAppInstanceUserEndpointResponse {
  readonly AppInstanceUserArn?: string;
  readonly EndpointId?: string;
}

/** `TagResource` request body. */
export interface TagResourceRequest {
  readonly ResourceARN: string;
  readonly Tags: readonly Tag[];
}

/** `UntagResource` request body. */
export interface UntagResourceRequest {
  readonly ResourceARN: string;
  readonly TagKeys: readonly string[];
}

/** `DescribeAppInstance` response. */
export interface DescribeAppInstanceResponse {
  readonly AppInstance?: AppInstance;
}

/** `DescribeAppInstanceAdmin` response. */
export interface DescribeAppInstanceAdminResponse {
  readonly AppInstanceAdmin?: AppInstanceAdmin;
}

/** `DescribeAppInstanceBot` response. */
export interface DescribeAppInstanceBotResponse {
  readonly AppInstanceBot?: AppInstanceBot;
}

/** `DescribeAppInstanceUser` response. */
export interface DescribeAppInstanceUserResponse {
  readonly AppInstanceUser?: AppInstanceUser;
}

/** `DescribeAppInstanceUserEndpoint` response. */
export interface DescribeAppInstanceUserEndpointResponse {
  readonly AppInstanceUserEndpoint?: AppInstanceUserEndpoint;
}

/** `ListAppInstances` response. */
export interface ListAppInstancesResponse {
  readonly AppInstances?: readonly AppInstanceSummary[];
  readonly NextToken?: string;
}

/** `ListAppInstanceAdmins` response. */
export interface ListAppInstanceAdminsResponse {
  readonly AppInstanceArn?: string;
  readonly AppInstanceAdmins?: readonly AppInstanceAdminSummary[];
  readonly NextToken?: string;
}

/** `ListAppInstanceBots` response. */
export interface ListAppInstanceBotsResponse {
  readonly AppInstanceArn?: string;
  readonly AppInstanceBots?: readonly AppInstanceBotSummary[];
  readonly NextToken?: string;
}

/** `ListAppInstanceUserEndpoints` response. */
export interface ListAppInstanceUserEndpointsResponse {
  readonly AppInstanceUserEndpoints?: readonly AppInstanceUserEndpointSummary[];
  readonly NextToken?: string;
}

/** `ListAppInstanceUsers` response. */
export interface ListAppInstanceUsersResponse {
  readonly AppInstanceArn?: string;
  readonly AppInstanceUsers?: readonly AppInstanceUserSummary[];
  readonly NextToken?: string;
}

/** `ListTagsForResource` response. */
export interface ListTagsForResourceResponse {
  readonly Tags?: readonly Tag[];
}

/** Constructor options for {@link ChimeIdentityClient}. */
export interface ClientOptions {
  /** API root, defaults to the regional Chime SDK Identity endpoint. */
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
  return `https://identity-chime.${region}.amazonaws.com`;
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
 * Typed client for the Amazon Chime SDK Identity API.
 *
 * @example
 * const client = new ChimeIdentityClient({ region: "eu-west-1" });
 * const { AppInstanceArn } = await client.createAppInstance({
 *   Name: "my-app-instance",
 *   ClientRequestToken: "token-1",
 * });
 */
export class ChimeIdentityClient {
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

  /** Render a path template such as `/app-instances/{appInstanceArn}`. */
  static buildPath(template: string, params: Readonly<Record<string, string>>): string {
    return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = params[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
  }

  /** `POST /app-instances` - create an `AppInstance`. */
  async createAppInstance(
    input: CreateAppInstanceRequest,
    options: RequestOptions = {}
  ): Promise<CreateAppInstanceResponse> {
    const raw = await this.call("POST", "/app-instances", { body: input, ...options });
    return asResponse<CreateAppInstanceResponse>(raw);
  }

  /** `GET /app-instances` - list every `AppInstance` in the account. */
  async listAppInstances(
    input: PaginationQuery = {},
    options: RequestOptions = {}
  ): Promise<ListAppInstancesResponse> {
    const raw = await this.call("GET", "/app-instances", {
      query: paginationQuery(input),
      ...options,
    });
    return asResponse<ListAppInstancesResponse>(raw);
  }

  /** `POST /app-instances/{appInstanceArn}/admins` - promote a user or bot to admin. */
  async createAppInstanceAdmin(
    input: CreateAppInstanceAdminRequest & { readonly appInstanceArn: string },
    options: RequestOptions = {}
  ): Promise<CreateAppInstanceAdminResponse> {
    const raw = await this.call("POST", "/app-instances/{appInstanceArn}/admins", {
      pathParams: { appInstanceArn: input.appInstanceArn },
      body: { AppInstanceAdminArn: input.AppInstanceAdminArn },
      ...options,
    });
    return asResponse<CreateAppInstanceAdminResponse>(raw);
  }

  /** `GET /app-instances/{appInstanceArn}/admins` - list the administrators. */
  async listAppInstanceAdmins(
    input: { readonly appInstanceArn: string } & PaginationQuery,
    options: RequestOptions = {}
  ): Promise<ListAppInstanceAdminsResponse> {
    const raw = await this.call("GET", "/app-instances/{appInstanceArn}/admins", {
      pathParams: { appInstanceArn: input.appInstanceArn },
      query: paginationQuery(input),
      ...options,
    });
    return asResponse<ListAppInstanceAdminsResponse>(raw);
  }

  /** `POST /app-instance-bots` - create an `AppInstanceBot`. */
  async createAppInstanceBot(
    input: CreateAppInstanceBotRequest,
    options: RequestOptions = {}
  ): Promise<CreateAppInstanceBotResponse> {
    const raw = await this.call("POST", "/app-instance-bots", { body: input, ...options });
    return asResponse<CreateAppInstanceBotResponse>(raw);
  }

  /** `POST /app-instance-users` - create an `AppInstanceUser`. */
  async createAppInstanceUser(
    input: CreateAppInstanceUserRequest,
    options: RequestOptions = {}
  ): Promise<CreateAppInstanceUserResponse> {
    const raw = await this.call("POST", "/app-instance-users", { body: input, ...options });
    return asResponse<CreateAppInstanceUserResponse>(raw);
  }

  /** `DELETE /app-instances/{appInstanceArn}` - delete an `AppInstance`. */
  async deleteAppInstance(
    input: { readonly appInstanceArn: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call("DELETE", "/app-instances/{appInstanceArn}", {
      pathParams: { appInstanceArn: input.appInstanceArn },
      ...options,
    });
  }

  /** `GET /app-instances/{appInstanceArn}` - describe an `AppInstance`. */
  async describeAppInstance(
    input: { readonly appInstanceArn: string },
    options: RequestOptions = {}
  ): Promise<DescribeAppInstanceResponse> {
    const raw = await this.call("GET", "/app-instances/{appInstanceArn}", {
      pathParams: { appInstanceArn: input.appInstanceArn },
      ...options,
    });
    return asResponse<DescribeAppInstanceResponse>(raw);
  }

  /** `PUT /app-instances/{appInstanceArn}` - update `AppInstance` metadata. */
  async updateAppInstance(
    input: UpdateAppInstanceRequest & { readonly appInstanceArn: string },
    options: RequestOptions = {}
  ): Promise<UpdateAppInstanceResponse> {
    const raw = await this.call("PUT", "/app-instances/{appInstanceArn}", {
      pathParams: { appInstanceArn: input.appInstanceArn },
      body: { Name: input.Name, Metadata: input.Metadata },
      ...options,
    });
    return asResponse<UpdateAppInstanceResponse>(raw);
  }

  /** `DELETE /app-instances/{appInstanceArn}/admins/{appInstanceAdminArn}` - demote an admin. */
  async deleteAppInstanceAdmin(
    input: { readonly appInstanceArn: string; readonly appInstanceAdminArn: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call("DELETE", "/app-instances/{appInstanceArn}/admins/{appInstanceAdminArn}", {
      pathParams: {
        appInstanceArn: input.appInstanceArn,
        appInstanceAdminArn: input.appInstanceAdminArn,
      },
      ...options,
    });
  }

  /** `GET /app-instances/{appInstanceArn}/admins/{appInstanceAdminArn}` - describe an admin. */
  async describeAppInstanceAdmin(
    input: { readonly appInstanceArn: string; readonly appInstanceAdminArn: string },
    options: RequestOptions = {}
  ): Promise<DescribeAppInstanceAdminResponse> {
    const raw = await this.call(
      "GET",
      "/app-instances/{appInstanceArn}/admins/{appInstanceAdminArn}",
      {
        pathParams: {
          appInstanceArn: input.appInstanceArn,
          appInstanceAdminArn: input.appInstanceAdminArn,
        },
        ...options,
      }
    );
    return asResponse<DescribeAppInstanceAdminResponse>(raw);
  }

  /** `DELETE /app-instance-bots/{appInstanceBotArn}` - delete an `AppInstanceBot`. */
  async deleteAppInstanceBot(
    input: { readonly appInstanceBotArn: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call("DELETE", "/app-instance-bots/{appInstanceBotArn}", {
      pathParams: { appInstanceBotArn: input.appInstanceBotArn },
      ...options,
    });
  }

  /** `GET /app-instance-bots/{appInstanceBotArn}` - describe an `AppInstanceBot`. */
  async describeAppInstanceBot(
    input: { readonly appInstanceBotArn: string },
    options: RequestOptions = {}
  ): Promise<DescribeAppInstanceBotResponse> {
    const raw = await this.call("GET", "/app-instance-bots/{appInstanceBotArn}", {
      pathParams: { appInstanceBotArn: input.appInstanceBotArn },
      ...options,
    });
    return asResponse<DescribeAppInstanceBotResponse>(raw);
  }

  /** `PUT /app-instance-bots/{appInstanceBotArn}` - update an `AppInstanceBot`. */
  async updateAppInstanceBot(
    input: UpdateAppInstanceBotRequest & { readonly appInstanceBotArn: string },
    options: RequestOptions = {}
  ): Promise<UpdateAppInstanceBotResponse> {
    const raw = await this.call("PUT", "/app-instance-bots/{appInstanceBotArn}", {
      pathParams: { appInstanceBotArn: input.appInstanceBotArn },
      body: {
        Name: input.Name,
        Metadata: input.Metadata,
        ...(input.Configuration === undefined ? {} : { Configuration: input.Configuration }),
      },
      ...options,
    });
    return asResponse<UpdateAppInstanceBotResponse>(raw);
  }

  /** `DELETE /app-instance-users/{appInstanceUserArn}` - delete an `AppInstanceUser`. */
  async deleteAppInstanceUser(
    input: { readonly appInstanceUserArn: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call("DELETE", "/app-instance-users/{appInstanceUserArn}", {
      pathParams: { appInstanceUserArn: input.appInstanceUserArn },
      ...options,
    });
  }

  /** `GET /app-instance-users/{appInstanceUserArn}` - describe an `AppInstanceUser`. */
  async describeAppInstanceUser(
    input: { readonly appInstanceUserArn: string },
    options: RequestOptions = {}
  ): Promise<DescribeAppInstanceUserResponse> {
    const raw = await this.call("GET", "/app-instance-users/{appInstanceUserArn}", {
      pathParams: { appInstanceUserArn: input.appInstanceUserArn },
      ...options,
    });
    return asResponse<DescribeAppInstanceUserResponse>(raw);
  }

  /** `PUT /app-instance-users/{appInstanceUserArn}` - update an `AppInstanceUser`. */
  async updateAppInstanceUser(
    input: UpdateAppInstanceUserRequest & { readonly appInstanceUserArn: string },
    options: RequestOptions = {}
  ): Promise<UpdateAppInstanceUserResponse> {
    const raw = await this.call("PUT", "/app-instance-users/{appInstanceUserArn}", {
      pathParams: { appInstanceUserArn: input.appInstanceUserArn },
      body: { Name: input.Name, Metadata: input.Metadata },
      ...options,
    });
    return asResponse<UpdateAppInstanceUserResponse>(raw);
  }

  /** `DELETE /app-instance-users/{appInstanceUserArn}/endpoints/{endpointId}` - deregister an endpoint. */
  async deregisterAppInstanceUserEndpoint(
    input: { readonly appInstanceUserArn: string; readonly endpointId: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call("DELETE", "/app-instance-users/{appInstanceUserArn}/endpoints/{endpointId}", {
      pathParams: { appInstanceUserArn: input.appInstanceUserArn, endpointId: input.endpointId },
      ...options,
    });
  }

  /** `GET /app-instance-users/{appInstanceUserArn}/endpoints/{endpointId}` - describe an endpoint. */
  async describeAppInstanceUserEndpoint(
    input: { readonly appInstanceUserArn: string; readonly endpointId: string },
    options: RequestOptions = {}
  ): Promise<DescribeAppInstanceUserEndpointResponse> {
    const raw = await this.call(
      "GET",
      "/app-instance-users/{appInstanceUserArn}/endpoints/{endpointId}",
      {
        pathParams: { appInstanceUserArn: input.appInstanceUserArn, endpointId: input.endpointId },
        ...options,
      }
    );
    return asResponse<DescribeAppInstanceUserEndpointResponse>(raw);
  }

  /** `PUT /app-instance-users/{appInstanceUserArn}/endpoints/{endpointId}` - update an endpoint. */
  async updateAppInstanceUserEndpoint(
    input: UpdateAppInstanceUserEndpointRequest & {
      readonly appInstanceUserArn: string;
      readonly endpointId: string;
    },
    options: RequestOptions = {}
  ): Promise<UpdateAppInstanceUserEndpointResponse> {
    const raw = await this.call(
      "PUT",
      "/app-instance-users/{appInstanceUserArn}/endpoints/{endpointId}",
      {
        pathParams: { appInstanceUserArn: input.appInstanceUserArn, endpointId: input.endpointId },
        body: {
          ...(input.Name === undefined ? {} : { Name: input.Name }),
          ...(input.AllowMessages === undefined ? {} : { AllowMessages: input.AllowMessages }),
        },
        ...options,
      }
    );
    return asResponse<UpdateAppInstanceUserEndpointResponse>(raw);
  }

  /** `GET /app-instances/{appInstanceArn}/retention-settings` - get retention settings. */
  async getAppInstanceRetentionSettings(
    input: { readonly appInstanceArn: string },
    options: RequestOptions = {}
  ): Promise<AppInstanceRetentionSettingsResponse> {
    const raw = await this.call("GET", "/app-instances/{appInstanceArn}/retention-settings", {
      pathParams: { appInstanceArn: input.appInstanceArn },
      ...options,
    });
    return asResponse<AppInstanceRetentionSettingsResponse>(raw);
  }

  /** `PUT /app-instances/{appInstanceArn}/retention-settings` - set retention settings. */
  async putAppInstanceRetentionSettings(
    input: PutAppInstanceRetentionSettingsRequest & { readonly appInstanceArn: string },
    options: RequestOptions = {}
  ): Promise<AppInstanceRetentionSettingsResponse> {
    const raw = await this.call("PUT", "/app-instances/{appInstanceArn}/retention-settings", {
      pathParams: { appInstanceArn: input.appInstanceArn },
      body: { AppInstanceRetentionSettings: input.AppInstanceRetentionSettings },
      ...options,
    });
    return asResponse<AppInstanceRetentionSettingsResponse>(raw);
  }

  /** `GET /app-instance-bots#app-instance-arn` - list bots of an `AppInstance`. */
  async listAppInstanceBots(
    input: { readonly appInstanceArn: string } & PaginationQuery,
    options: RequestOptions = {}
  ): Promise<ListAppInstanceBotsResponse> {
    const raw = await this.call("GET", "/app-instance-bots", {
      query: { "app-instance-arn": input.appInstanceArn, ...paginationQuery(input) },
      ...options,
    });
    return asResponse<ListAppInstanceBotsResponse>(raw);
  }

  /** `GET /app-instance-users/{appInstanceUserArn}/endpoints` - list endpoints of a user. */
  async listAppInstanceUserEndpoints(
    input: { readonly appInstanceUserArn: string } & PaginationQuery,
    options: RequestOptions = {}
  ): Promise<ListAppInstanceUserEndpointsResponse> {
    const raw = await this.call("GET", "/app-instance-users/{appInstanceUserArn}/endpoints", {
      pathParams: { appInstanceUserArn: input.appInstanceUserArn },
      query: paginationQuery(input),
      ...options,
    });
    return asResponse<ListAppInstanceUserEndpointsResponse>(raw);
  }

  /** `POST /app-instance-users/{appInstanceUserArn}/endpoints` - register an endpoint. */
  async registerAppInstanceUserEndpoint(
    input: RegisterAppInstanceUserEndpointRequest & { readonly appInstanceUserArn: string },
    options: RequestOptions = {}
  ): Promise<RegisterAppInstanceUserEndpointResponse> {
    const raw = await this.call("POST", "/app-instance-users/{appInstanceUserArn}/endpoints", {
      pathParams: { appInstanceUserArn: input.appInstanceUserArn },
      body: {
        ...(input.Name === undefined ? {} : { Name: input.Name }),
        Type: input.Type,
        ResourceArn: input.ResourceArn,
        EndpointAttributes: input.EndpointAttributes,
        ClientRequestToken: input.ClientRequestToken,
        ...(input.AllowMessages === undefined ? {} : { AllowMessages: input.AllowMessages }),
      },
      ...options,
    });
    return asResponse<RegisterAppInstanceUserEndpointResponse>(raw);
  }

  /** `GET /app-instance-users#app-instance-arn` - list users of an `AppInstance`. */
  async listAppInstanceUsers(
    input: { readonly appInstanceArn: string } & PaginationQuery,
    options: RequestOptions = {}
  ): Promise<ListAppInstanceUsersResponse> {
    const raw = await this.call("GET", "/app-instance-users", {
      query: { "app-instance-arn": input.appInstanceArn, ...paginationQuery(input) },
      ...options,
    });
    return asResponse<ListAppInstanceUsersResponse>(raw);
  }

  /** `GET /tags#arn` - list tags of a resource. */
  async listTagsForResource(
    input: { readonly arn: string },
    options: RequestOptions = {}
  ): Promise<ListTagsForResourceResponse> {
    const raw = await this.call("GET", "/tags", { query: { arn: input.arn }, ...options });
    return asResponse<ListTagsForResourceResponse>(raw);
  }

  /** `PUT /app-instance-users/{appInstanceUserArn}/expiration-settings` - set user expiration. */
  async putAppInstanceUserExpirationSettings(
    input: PutAppInstanceUserExpirationSettingsRequest & {
      readonly appInstanceUserArn: string;
    },
    options: RequestOptions = {}
  ): Promise<PutAppInstanceUserExpirationSettingsResponse> {
    const raw = await this.call(
      "PUT",
      "/app-instance-users/{appInstanceUserArn}/expiration-settings",
      {
        pathParams: { appInstanceUserArn: input.appInstanceUserArn },
        body: {
          ...(input.ExpirationSettings === undefined
            ? {}
            : { ExpirationSettings: input.ExpirationSettings }),
        },
        ...options,
      }
    );
    return asResponse<PutAppInstanceUserExpirationSettingsResponse>(raw);
  }

  /** `POST /tags#operation=tag-resource` - tag a resource. */
  async tagResource(input: TagResourceRequest, options: RequestOptions = {}): Promise<void> {
    await this.call("POST", "/tags", {
      query: { operation: "tag-resource" },
      body: { ResourceARN: input.ResourceARN, Tags: input.Tags },
      ...options,
    });
  }

  /** `POST /tags#operation=untag-resource` - untag a resource. */
  async untagResource(input: UntagResourceRequest, options: RequestOptions = {}): Promise<void> {
    await this.call("POST", "/tags", {
      query: { operation: "untag-resource" },
      body: { ResourceARN: input.ResourceARN, TagKeys: input.TagKeys },
      ...options,
    });
  }

  private async call(method: string, template: string, args: CallArgs = {}): Promise<unknown> {
    const path = ChimeIdentityClient.buildPath(template, args.pathParams ?? {});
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

function paginationQuery(input: PaginationQuery): Record<string, QueryValue> {
  return {
    "max-results": input.maxResults,
    "next-token": input.nextToken,
    MaxResults: input.MaxResults,
    NextToken: input.NextToken,
  };
}

/** Convenience factory mirroring `new ChimeIdentityClient(options)`. */
export function createClient(options: ClientOptions = {}): ChimeIdentityClient {
  return new ChimeIdentityClient(options);
}
