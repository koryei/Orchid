/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const I = "/app-instances";
const U = "/app-instance-users";
const B = "/app-instance-bots";
const A = "{appInstanceArn}";
const UA = "{appInstanceUserArn}";
const BA = "{appInstanceBotArn}";
const E = "{endpointId}";

/** Compact `[method, path, operationId]` route table backing {@link SDK_ENDPOINTS}. */
const ROUTES: readonly (readonly [string, string, string])[] = [
  ["POST", I, "CreateAppInstance"],
  ["GET", I, "ListAppInstances"],
  ["POST", `${I}/${A}/admins`, "CreateAppInstanceAdmin"],
  ["GET", `${I}/${A}/admins`, "ListAppInstanceAdmins"],
  ["POST", B, "CreateAppInstanceBot"],
  ["POST", U, "CreateAppInstanceUser"],
  ["DELETE", `${I}/${A}`, "DeleteAppInstance"],
  ["GET", `${I}/${A}`, "DescribeAppInstance"],
  ["PUT", `${I}/${A}`, "UpdateAppInstance"],
  ["DELETE", `${I}/${A}/admins/{appInstanceAdminArn}`, "DeleteAppInstanceAdmin"],
  ["GET", `${I}/${A}/admins/{appInstanceAdminArn}`, "DescribeAppInstanceAdmin"],
  ["DELETE", `${B}/${BA}`, "DeleteAppInstanceBot"],
  ["GET", `${B}/${BA}`, "DescribeAppInstanceBot"],
  ["PUT", `${B}/${BA}`, "UpdateAppInstanceBot"],
  ["DELETE", `${U}/${UA}`, "DeleteAppInstanceUser"],
  ["GET", `${U}/${UA}`, "DescribeAppInstanceUser"],
  ["PUT", `${U}/${UA}`, "UpdateAppInstanceUser"],
  ["DELETE", `${U}/${UA}/endpoints/${E}`, "DeregisterAppInstanceUserEndpoint"],
  ["GET", `${U}/${UA}/endpoints/${E}`, "DescribeAppInstanceUserEndpoint"],
  ["PUT", `${U}/${UA}/endpoints/${E}`, "UpdateAppInstanceUserEndpoint"],
  ["GET", `${I}/${A}/retention-settings`, "GetAppInstanceRetentionSettings"],
  ["PUT", `${I}/${A}/retention-settings`, "PutAppInstanceRetentionSettings"],
  ["GET", `${B}#app-instance-arn`, "ListAppInstanceBots"],
  ["GET", `${U}/${UA}/endpoints`, "ListAppInstanceUserEndpoints"],
  ["POST", `${U}/${UA}/endpoints`, "RegisterAppInstanceUserEndpoint"],
  ["GET", `${U}#app-instance-arn`, "ListAppInstanceUsers"],
  ["GET", "/tags#arn", "ListTagsForResource"],
  ["PUT", `${U}/${UA}/expiration-settings`, "PutAppInstanceUserExpirationSettings"],
  ["POST", "/tags#operation=tag-resource", "TagResource"],
  ["POST", "/tags#operation=untag-resource", "UntagResource"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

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

const RETRY = [429, 500, 502, 503, 504];

const UNSAFE_SEGMENT = /[%\\?#\u0000-\u001f\u007f]/;
const DOT_SEGMENT = /^\.+$/;

/** Fill `{placeholder}` slots of a path template with encoded, validated values. */
function bp(template: string, values: readonly (string | undefined)[]): string {
  let n = 0;
  return template.replace(/\{([^}]+)\}/g, (_m: string, k: string) => {
    const v = values[n++];
    if (v === undefined || v === "") {
      throw new Error(`Missing path parameter: ${k}`);
    }
    if (UNSAFE_SEGMENT.test(v) || DOT_SEGMENT.test(v)) {
      throw new Error(`Invalid path parameter: ${k}`);
    }
    return encodeURIComponent(v);
  });
}

function read(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function page(q: PaginationQuery): Record<string, QueryValue> {
  return {
    "max-results": q.maxResults,
    "next-token": q.nextToken,
    MaxResults: q.MaxResults,
    NextToken: q.NextToken,
  };
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Own, safe keys of a record, rejecting prototype-pollution probes. */
function safeEntries(record: Readonly<Record<string, QueryValue>> | undefined): [string, QueryValue][] {
  const out: [string, QueryValue][] = [];
  for (const k of Object.keys(record ?? {})) {
    if (!Object.prototype.hasOwnProperty.call(record, k)) {
      continue;
    }
    if (k === "__proto__" || k === "constructor" || k === "prototype") {
      throw new Error("Blocked unsafe parameter name");
    }
    out.push([k, (record as Record<string, QueryValue>)[k]]);
  }
  return out;
}

/** Internal request arguments (`p` path params, `q` query, `b` body). */
interface CallArgs {
  readonly p?: readonly (string | undefined)[];
  readonly q?: Readonly<Record<string, QueryValue>>;
  readonly b?: unknown;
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
    this.region = options.region ?? "us-east-1";
    this.baseUrl = options.baseUrl ?? `https://identity-chime.${this.region}.amazonaws.com`;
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
    if (path.includes("\\") || /[\u0000-\u001f\u007f]/.test(path)) {
      throw new Error("Invalid path");
    }
    const base = this.baseUrl.replace(/\/$/, "");
    const origin = new URL(base);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const raw = path.split("#")[0] ?? path;
    const url = new URL(`${base}${raw.startsWith("/") ? raw : `/${raw}`}`);
    if (url.origin !== origin.origin) {
      throw new Error("SSRF blocked");
    }
    for (const [k, v] of safeEntries(query)) {
      if (v !== undefined && v !== null && v !== "") {
        url.searchParams.set(k, String(v));
      }
    }
    return url;
  }

  /** Render a path template such as `/app-instances/{appInstanceArn}`. */
  static buildPath(template: string, params: Readonly<Record<string, string>>): string {
    return template.replace(/\{([^}]+)\}/g, (_m: string, k: string) => {
      const v = Object.prototype.hasOwnProperty.call(params, k) ? params[k] : undefined;
      if (v === undefined || v === "") {
        throw new Error(`Missing path parameter: ${k}`);
      }
      if (UNSAFE_SEGMENT.test(v) || DOT_SEGMENT.test(v)) {
        throw new Error(`Invalid path parameter: ${k}`);
      }
      return encodeURIComponent(v);
    });
  }

  /** `POST /app-instances` - create an `AppInstance`. */
  createAppInstance(i: CreateAppInstanceRequest, o?: RequestOptions): Promise<CreateAppInstanceResponse> {
    return this.x("POST", I, { b: i, ...o });
  }

  /** `GET /app-instances` - list every `AppInstance` in the account. */
  listAppInstances(i: PaginationQuery = {}, o?: RequestOptions): Promise<ListAppInstancesResponse> {
    return this.x("GET", I, { q: page(i), ...o });
  }

  /** `POST /app-instances/{appInstanceArn}/admins` - promote a user or bot to admin. */
  createAppInstanceAdmin(
    i: CreateAppInstanceAdminRequest & { readonly appInstanceArn: string },
    o?: RequestOptions
  ): Promise<CreateAppInstanceAdminResponse> {
    const { appInstanceArn: a, ...b } = i;
    return this.x("POST", `${I}/${A}/admins`, { p: [a], b, ...o });
  }

  /** `GET /app-instances/{appInstanceArn}/admins` - list the administrators. */
  listAppInstanceAdmins(
    i: { readonly appInstanceArn: string } & PaginationQuery,
    o?: RequestOptions
  ): Promise<ListAppInstanceAdminsResponse> {
    return this.x("GET", `${I}/${A}/admins`, { p: [i.appInstanceArn], q: page(i), ...o });
  }

  /** `POST /app-instance-bots` - create an `AppInstanceBot`. */
  createAppInstanceBot(i: CreateAppInstanceBotRequest, o?: RequestOptions): Promise<CreateAppInstanceBotResponse> {
    return this.x("POST", B, { b: i, ...o });
  }

  /** `POST /app-instance-users` - create an `AppInstanceUser`. */
  createAppInstanceUser(i: CreateAppInstanceUserRequest, o?: RequestOptions): Promise<CreateAppInstanceUserResponse> {
    return this.x("POST", U, { b: i, ...o });
  }

  /** `DELETE /app-instances/{appInstanceArn}` - delete an `AppInstance`. */
  async deleteAppInstance(i: { readonly appInstanceArn: string }, o?: RequestOptions): Promise<void> {
    await this.x("DELETE", `${I}/${A}`, { p: [i.appInstanceArn], ...o });
  }

  /** `GET /app-instances/{appInstanceArn}` - describe an `AppInstance`. */
  describeAppInstance(
    i: { readonly appInstanceArn: string },
    o?: RequestOptions
  ): Promise<DescribeAppInstanceResponse> {
    return this.x("GET", `${I}/${A}`, { p: [i.appInstanceArn], ...o });
  }

  /** `PUT /app-instances/{appInstanceArn}` - update `AppInstance` metadata. */
  updateAppInstance(
    i: UpdateAppInstanceRequest & { readonly appInstanceArn: string },
    o?: RequestOptions
  ): Promise<UpdateAppInstanceResponse> {
    return this.x("PUT", `${I}/${A}`, { p: [i.appInstanceArn], b: { Name: i.Name, Metadata: i.Metadata }, ...o });
  }

  /** `DELETE /app-instances/{appInstanceArn}/admins/{appInstanceAdminArn}` - demote an admin. */
  async deleteAppInstanceAdmin(
    i: { readonly appInstanceArn: string; readonly appInstanceAdminArn: string },
    o?: RequestOptions
  ): Promise<void> {
    await this.x("DELETE", `${I}/${A}/admins/{appInstanceAdminArn}`, {
      p: [i.appInstanceArn, i.appInstanceAdminArn],
      ...o,
    });
  }

  /** `GET /app-instances/{appInstanceArn}/admins/{appInstanceAdminArn}` - describe an admin. */
  describeAppInstanceAdmin(
    i: { readonly appInstanceArn: string; readonly appInstanceAdminArn: string },
    o?: RequestOptions
  ): Promise<DescribeAppInstanceAdminResponse> {
    return this.x("GET", `${I}/${A}/admins/{appInstanceAdminArn}`, {
      p: [i.appInstanceArn, i.appInstanceAdminArn],
      ...o,
    });
  }

  /** `DELETE /app-instance-bots/{appInstanceBotArn}` - delete an `AppInstanceBot`. */
  async deleteAppInstanceBot(i: { readonly appInstanceBotArn: string }, o?: RequestOptions): Promise<void> {
    await this.x("DELETE", `${B}/${BA}`, { p: [i.appInstanceBotArn], ...o });
  }

  /** `GET /app-instance-bots/{appInstanceBotArn}` - describe an `AppInstanceBot`. */
  describeAppInstanceBot(
    i: { readonly appInstanceBotArn: string },
    o?: RequestOptions
  ): Promise<DescribeAppInstanceBotResponse> {
    return this.x("GET", `${B}/${BA}`, { p: [i.appInstanceBotArn], ...o });
  }

  /** `PUT /app-instance-bots/{appInstanceBotArn}` - update an `AppInstanceBot`. */
  updateAppInstanceBot(
    i: UpdateAppInstanceBotRequest & { readonly appInstanceBotArn: string },
    o?: RequestOptions
  ): Promise<UpdateAppInstanceBotResponse> {
    return this.x("PUT", `${B}/${BA}`, {
      p: [i.appInstanceBotArn],
      b: { Name: i.Name, Metadata: i.Metadata, Configuration: i.Configuration },
      ...o,
    });
  }

  /** `DELETE /app-instance-users/{appInstanceUserArn}` - delete an `AppInstanceUser`. */
  async deleteAppInstanceUser(i: { readonly appInstanceUserArn: string }, o?: RequestOptions): Promise<void> {
    await this.x("DELETE", `${U}/${UA}`, { p: [i.appInstanceUserArn], ...o });
  }

  /** `GET /app-instance-users/{appInstanceUserArn}` - describe an `AppInstanceUser`. */
  describeAppInstanceUser(
    i: { readonly appInstanceUserArn: string },
    o?: RequestOptions
  ): Promise<DescribeAppInstanceUserResponse> {
    return this.x("GET", `${U}/${UA}`, { p: [i.appInstanceUserArn], ...o });
  }

  /** `PUT /app-instance-users/{appInstanceUserArn}` - update an `AppInstanceUser`. */
  updateAppInstanceUser(
    i: UpdateAppInstanceUserRequest & { readonly appInstanceUserArn: string },
    o?: RequestOptions
  ): Promise<UpdateAppInstanceUserResponse> {
    return this.x("PUT", `${U}/${UA}`, {
      p: [i.appInstanceUserArn],
      b: { Name: i.Name, Metadata: i.Metadata },
      ...o,
    });
  }

  /** `DELETE /app-instance-users/{appInstanceUserArn}/endpoints/{endpointId}` - deregister an endpoint. */
  async deregisterAppInstanceUserEndpoint(
    i: { readonly appInstanceUserArn: string; readonly endpointId: string },
    o?: RequestOptions
  ): Promise<void> {
    await this.x("DELETE", `${U}/${UA}/endpoints/${E}`, { p: [i.appInstanceUserArn, i.endpointId], ...o });
  }

  /** `GET /app-instance-users/{appInstanceUserArn}/endpoints/{endpointId}` - describe an endpoint. */
  describeAppInstanceUserEndpoint(
    i: { readonly appInstanceUserArn: string; readonly endpointId: string },
    o?: RequestOptions
  ): Promise<DescribeAppInstanceUserEndpointResponse> {
    return this.x("GET", `${U}/${UA}/endpoints/${E}`, { p: [i.appInstanceUserArn, i.endpointId], ...o });
  }

  /** `PUT /app-instance-users/{appInstanceUserArn}/endpoints/{endpointId}` - update an endpoint. */
  updateAppInstanceUserEndpoint(
    i: UpdateAppInstanceUserEndpointRequest & {
      readonly appInstanceUserArn: string;
      readonly endpointId: string;
    },
    o?: RequestOptions
  ): Promise<UpdateAppInstanceUserEndpointResponse> {
    return this.x("PUT", `${U}/${UA}/endpoints/${E}`, {
      p: [i.appInstanceUserArn, i.endpointId],
      b: { Name: i.Name, AllowMessages: i.AllowMessages },
      ...o,
    });
  }

  /** `GET /app-instances/{appInstanceArn}/retention-settings` - get retention settings. */
  getAppInstanceRetentionSettings(
    i: { readonly appInstanceArn: string },
    o?: RequestOptions
  ): Promise<AppInstanceRetentionSettingsResponse> {
    return this.x("GET", `${I}/${A}/retention-settings`, { p: [i.appInstanceArn], ...o });
  }

  /** `PUT /app-instances/{appInstanceArn}/retention-settings` - set retention settings. */
  putAppInstanceRetentionSettings(
    i: PutAppInstanceRetentionSettingsRequest & { readonly appInstanceArn: string },
    o?: RequestOptions
  ): Promise<AppInstanceRetentionSettingsResponse> {
    return this.x("PUT", `${I}/${A}/retention-settings`, {
      p: [i.appInstanceArn],
      b: { AppInstanceRetentionSettings: i.AppInstanceRetentionSettings },
      ...o,
    });
  }

  /** `GET /app-instance-bots#app-instance-arn` - list bots of an `AppInstance`. */
  listAppInstanceBots(
    i: { readonly appInstanceArn: string } & PaginationQuery,
    o?: RequestOptions
  ): Promise<ListAppInstanceBotsResponse> {
    return this.x("GET", B, { q: { "app-instance-arn": i.appInstanceArn, ...page(i) }, ...o });
  }

  /** `GET /app-instance-users/{appInstanceUserArn}/endpoints` - list endpoints of a user. */
  listAppInstanceUserEndpoints(
    i: { readonly appInstanceUserArn: string } & PaginationQuery,
    o?: RequestOptions
  ): Promise<ListAppInstanceUserEndpointsResponse> {
    return this.x("GET", `${U}/${UA}/endpoints`, { p: [i.appInstanceUserArn], q: page(i), ...o });
  }

  /** `POST /app-instance-users/{appInstanceUserArn}/endpoints` - register an endpoint. */
  registerAppInstanceUserEndpoint(
    i: RegisterAppInstanceUserEndpointRequest & { readonly appInstanceUserArn: string },
    o?: RequestOptions
  ): Promise<RegisterAppInstanceUserEndpointResponse> {
    const { appInstanceUserArn: a, ...b } = i;
    return this.x("POST", `${U}/${UA}/endpoints`, { p: [a], b, ...o });
  }

  /** `GET /app-instance-users#app-instance-arn` - list users of an `AppInstance`. */
  listAppInstanceUsers(
    i: { readonly appInstanceArn: string } & PaginationQuery,
    o?: RequestOptions
  ): Promise<ListAppInstanceUsersResponse> {
    return this.x("GET", U, { q: { "app-instance-arn": i.appInstanceArn, ...page(i) }, ...o });
  }

  /** `GET /tags#arn` - list tags of a resource. */
  listTagsForResource(i: { readonly arn: string }, o?: RequestOptions): Promise<ListTagsForResourceResponse> {
    return this.x("GET", "/tags", { q: { arn: i.arn }, ...o });
  }

  /** `PUT /app-instance-users/{appInstanceUserArn}/expiration-settings` - set user expiration. */
  putAppInstanceUserExpirationSettings(
    i: PutAppInstanceUserExpirationSettingsRequest & { readonly appInstanceUserArn: string },
    o?: RequestOptions
  ): Promise<PutAppInstanceUserExpirationSettingsResponse> {
    return this.x("PUT", `${U}/${UA}/expiration-settings`, {
      p: [i.appInstanceUserArn],
      b: { ExpirationSettings: i.ExpirationSettings },
      ...o,
    });
  }

  /** `POST /tags#operation=tag-resource` - tag a resource. */
  async tagResource(i: TagResourceRequest, o?: RequestOptions): Promise<void> {
    await this.x("POST", "/tags", { q: { operation: "tag-resource" }, b: i, ...o });
  }

  /** `POST /tags#operation=untag-resource` - untag a resource. */
  async untagResource(i: UntagResourceRequest, o?: RequestOptions): Promise<void> {
    await this.x("POST", "/tags", { q: { operation: "untag-resource" }, b: i, ...o });
  }

  private async x<T>(method: string, template: string, a: CallArgs = {}): Promise<T> {
    const path = bp(template, a.p ?? []);
    const url = this.buildUrl(path, a.q);
    const payload = a.b === undefined ? undefined : JSON.stringify(a.b);
    const caller = a.signal;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (caller?.aborted) {
        throw caller.reason instanceof Error ? caller.reason : new Error("aborted");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      caller?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        const merged: Record<string, string> = {};
        for (const source of [this.headers, a.headers ?? {}]) {
          for (const k of Object.keys(source)) {
            if (!Object.prototype.hasOwnProperty.call(source, k)) {
              continue;
            }
            if (k === "__proto__" || k === "constructor" || k === "prototype") {
              throw new Error("Blocked unsafe header name");
            }
            if (/[\r\n\u0000]/.test(k)) {
              throw new Error("Invalid CRLF sequence in header name");
            }
            merged[k] = source[k] as string;
          }
        }
        for (const [k, v] of Object.entries(merged)) {
          if (/[\r\n\u0000]/.test(v)) {
            throw new Error("Invalid CRLF sequence in header value");
          }
          headers.set(k, v);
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
        const parsed = read(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRY.includes(response.status) && attempt < this.maxRetries) {
          const after = Number(response.headers.get("Retry-After") ?? "0");
          await wait(after > 0 ? Math.min(after * 1000, 2_000) : this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new ApiError(`${response.status} ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (caller?.aborted) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await wait(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        caller?.removeEventListener("abort", forward);
      }
    }

    throw new Error(`${method} ${path}`);
  }
}

/** Convenience factory mirroring `new ChimeIdentityClient(options)`. */
export function createClient(options: ClientOptions = {}): ChimeIdentityClient {
  return new ChimeIdentityClient(options);
}
