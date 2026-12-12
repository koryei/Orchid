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

/** Constructor options for the Chime SDK Identity client. */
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

/** Typed surface of the table-generated SDK methods. */
export interface ChimeMethods {
  createAppInstance(i: CreateAppInstanceRequest, o?: RequestOptions): Promise<CreateAppInstanceResponse>;
  listAppInstances(i?: PaginationQuery, o?: RequestOptions): Promise<ListAppInstancesResponse>;
  createAppInstanceAdmin(
    i: CreateAppInstanceAdminRequest & { readonly appInstanceArn: string },
    o?: RequestOptions
  ): Promise<CreateAppInstanceAdminResponse>;
  listAppInstanceAdmins(
    i: { readonly appInstanceArn: string } & PaginationQuery,
    o?: RequestOptions
  ): Promise<ListAppInstanceAdminsResponse>;
  createAppInstanceBot(i: CreateAppInstanceBotRequest, o?: RequestOptions): Promise<CreateAppInstanceBotResponse>;
  createAppInstanceUser(i: CreateAppInstanceUserRequest, o?: RequestOptions): Promise<CreateAppInstanceUserResponse>;
  deleteAppInstance(i: { readonly appInstanceArn: string }, o?: RequestOptions): Promise<void>;
  describeAppInstance(
    i: { readonly appInstanceArn: string },
    o?: RequestOptions
  ): Promise<DescribeAppInstanceResponse>;
  updateAppInstance(
    i: UpdateAppInstanceRequest & { readonly appInstanceArn: string },
    o?: RequestOptions
  ): Promise<UpdateAppInstanceResponse>;
  deleteAppInstanceAdmin(
    i: { readonly appInstanceArn: string; readonly appInstanceAdminArn: string },
    o?: RequestOptions
  ): Promise<void>;
  describeAppInstanceAdmin(
    i: { readonly appInstanceArn: string; readonly appInstanceAdminArn: string },
    o?: RequestOptions
  ): Promise<DescribeAppInstanceAdminResponse>;
  deleteAppInstanceBot(i: { readonly appInstanceBotArn: string }, o?: RequestOptions): Promise<void>;
  describeAppInstanceBot(
    i: { readonly appInstanceBotArn: string },
    o?: RequestOptions
  ): Promise<DescribeAppInstanceBotResponse>;
  updateAppInstanceBot(
    i: UpdateAppInstanceBotRequest & { readonly appInstanceBotArn: string },
    o?: RequestOptions
  ): Promise<UpdateAppInstanceBotResponse>;
  deleteAppInstanceUser(i: { readonly appInstanceUserArn: string }, o?: RequestOptions): Promise<void>;
  describeAppInstanceUser(
    i: { readonly appInstanceUserArn: string },
    o?: RequestOptions
  ): Promise<DescribeAppInstanceUserResponse>;
  updateAppInstanceUser(
    i: UpdateAppInstanceUserRequest & { readonly appInstanceUserArn: string },
    o?: RequestOptions
  ): Promise<UpdateAppInstanceUserResponse>;
  deregisterAppInstanceUserEndpoint(
    i: { readonly appInstanceUserArn: string; readonly endpointId: string },
    o?: RequestOptions
  ): Promise<void>;
  describeAppInstanceUserEndpoint(
    i: { readonly appInstanceUserArn: string; readonly endpointId: string },
    o?: RequestOptions
  ): Promise<DescribeAppInstanceUserEndpointResponse>;
  updateAppInstanceUserEndpoint(
    i: UpdateAppInstanceUserEndpointRequest & {
      readonly appInstanceUserArn: string;
      readonly endpointId: string;
    },
    o?: RequestOptions
  ): Promise<UpdateAppInstanceUserEndpointResponse>;
  getAppInstanceRetentionSettings(
    i: { readonly appInstanceArn: string },
    o?: RequestOptions
  ): Promise<AppInstanceRetentionSettingsResponse>;
  putAppInstanceRetentionSettings(
    i: PutAppInstanceRetentionSettingsRequest & { readonly appInstanceArn: string },
    o?: RequestOptions
  ): Promise<AppInstanceRetentionSettingsResponse>;
  listAppInstanceBots(
    i: { readonly appInstanceArn: string } & PaginationQuery,
    o?: RequestOptions
  ): Promise<ListAppInstanceBotsResponse>;
  listAppInstanceUserEndpoints(
    i: { readonly appInstanceUserArn: string } & PaginationQuery,
    o?: RequestOptions
  ): Promise<ListAppInstanceUserEndpointsResponse>;
  registerAppInstanceUserEndpoint(
    i: RegisterAppInstanceUserEndpointRequest & { readonly appInstanceUserArn: string },
    o?: RequestOptions
  ): Promise<RegisterAppInstanceUserEndpointResponse>;
  listAppInstanceUsers(
    i: { readonly appInstanceArn: string } & PaginationQuery,
    o?: RequestOptions
  ): Promise<ListAppInstanceUsersResponse>;
  listTagsForResource(i: { readonly arn: string }, o?: RequestOptions): Promise<ListTagsForResourceResponse>;
  putAppInstanceUserExpirationSettings(
    i: PutAppInstanceUserExpirationSettingsRequest & { readonly appInstanceUserArn: string },
    o?: RequestOptions
  ): Promise<PutAppInstanceUserExpirationSettingsResponse>;
  tagResource(i: TagResourceRequest, o?: RequestOptions): Promise<void>;
  untagResource(i: UntagResourceRequest, o?: RequestOptions): Promise<void>;
}
