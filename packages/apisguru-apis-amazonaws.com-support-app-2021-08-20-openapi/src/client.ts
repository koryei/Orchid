/**
 * Zero-dependency TypeScript SDK for the AWS Support App API (2021-08-20).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a JSON POST whose path selects the
 * operation, matching the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-support-app-2021-08-20-openapi.json`.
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

/** Configuration for {@link SupportAppClient}. */
export interface SupportAppClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class SupportAppApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "SupportAppApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://supportapp.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** The channel ID in Slack, identifying a channel within a workspace. */
export type ChannelId = string;
/** The team ID in Slack, uniquely identifying a workspace such as `T012ABCDEFG`. */
export type TeamId = string;
/** The name of a Slack channel. */
export type ChannelName = string;
/** The name of a Slack workspace. */
export type TeamName = string;
/** An ARN of an IAM role used to perform operations on Amazon Web Services. */
export type RoleArn = string;
/** An alias or short name for an Amazon Web Services account. */
export type AwsAccountAlias = string;
/** Opaque pagination token. */
export type PaginationToken = string;
/** The case severity level used for notifications. */
export type NotificationSeverityLevel = "none" | "all" | "high";
/** Whether the account is a management or member account in an organization. */
export type AccountType = "management" | "member";

/** A Slack channel configuration attached to an account. */
export interface SlackChannelConfiguration {
  channelId: ChannelId;
  teamId: TeamId;
  channelName?: ChannelName;
  channelRoleArn?: RoleArn;
  notifyOnAddCorrespondenceToCase?: boolean;
  notifyOnCaseSeverity?: NotificationSeverityLevel;
  notifyOnCreateOrReopenCase?: boolean;
  notifyOnResolveCase?: boolean;
}

/** A Slack workspace configuration attached to an account. */
export interface SlackWorkspaceConfiguration {
  teamId: TeamId;
  allowOrganizationMemberAccount?: boolean;
  teamName?: TeamName;
}

export interface CreateSlackChannelConfigurationRequest extends JsonObject {
  channelId: ChannelId;
  channelRoleArn: RoleArn;
  notifyOnCaseSeverity: NotificationSeverityLevel;
  teamId: TeamId;
  channelName?: ChannelName;
  notifyOnAddCorrespondenceToCase?: boolean;
  notifyOnCreateOrReopenCase?: boolean;
  notifyOnResolveCase?: boolean;
}

export type CreateSlackChannelConfigurationResult = JsonObject;

export interface DeleteAccountAliasRequest extends JsonObject {}

export type DeleteAccountAliasResult = JsonObject;

export interface DeleteSlackChannelConfigurationRequest extends JsonObject {
  channelId: ChannelId;
  teamId: TeamId;
}

export type DeleteSlackChannelConfigurationResult = JsonObject;

export interface DeleteSlackWorkspaceConfigurationRequest extends JsonObject {
  teamId: TeamId;
}

export type DeleteSlackWorkspaceConfigurationResult = JsonObject;

export interface GetAccountAliasRequest extends JsonObject {}

export interface GetAccountAliasResult extends JsonObject {
  accountAlias?: AwsAccountAlias;
}

export interface ListSlackChannelConfigurationsRequest extends JsonObject {
  nextToken?: PaginationToken;
}

export interface ListSlackChannelConfigurationsResult extends JsonObject {
  slackChannelConfigurations: SlackChannelConfiguration[];
  nextToken?: PaginationToken;
}

export interface ListSlackWorkspaceConfigurationsRequest extends JsonObject {
  nextToken?: PaginationToken;
}

export interface ListSlackWorkspaceConfigurationsResult extends JsonObject {
  slackWorkspaceConfigurations?: SlackWorkspaceConfiguration[];
  nextToken?: PaginationToken;
}

export interface PutAccountAliasRequest extends JsonObject {
  accountAlias: AwsAccountAlias;
}

export type PutAccountAliasResult = JsonObject;

export interface RegisterSlackWorkspaceForOrganizationRequest extends JsonObject {
  teamId: TeamId;
}

export interface RegisterSlackWorkspaceForOrganizationResult extends JsonObject {
  accountType?: AccountType;
  teamId?: TeamId;
  teamName?: TeamName;
}

export interface UpdateSlackChannelConfigurationRequest extends JsonObject {
  channelId: ChannelId;
  teamId: TeamId;
  channelName?: ChannelName;
  channelRoleArn?: RoleArn;
  notifyOnAddCorrespondenceToCase?: boolean;
  notifyOnCaseSeverity?: NotificationSeverityLevel;
  notifyOnCreateOrReopenCase?: boolean;
  notifyOnResolveCase?: boolean;
}

export interface UpdateSlackChannelConfigurationResult extends JsonObject {
  channelId?: ChannelId;
  channelName?: ChannelName;
  channelRoleArn?: RoleArn;
  notifyOnAddCorrespondenceToCase?: boolean;
  notifyOnCaseSeverity?: NotificationSeverityLevel;
  notifyOnCreateOrReopenCase?: boolean;
  notifyOnResolveCase?: boolean;
  teamId?: TeamId;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  {
    method: "POST",
    path: "/control/create-slack-channel-configuration",
    operationId: "CreateSlackChannelConfiguration",
  },
  {
    method: "POST",
    path: "/control/delete-account-alias",
    operationId: "DeleteAccountAlias",
  },
  {
    method: "POST",
    path: "/control/delete-slack-channel-configuration",
    operationId: "DeleteSlackChannelConfiguration",
  },
  {
    method: "POST",
    path: "/control/delete-slack-workspace-configuration",
    operationId: "DeleteSlackWorkspaceConfiguration",
  },
  { method: "POST", path: "/control/get-account-alias", operationId: "GetAccountAlias" },
  {
    method: "POST",
    path: "/control/list-slack-channel-configurations",
    operationId: "ListSlackChannelConfigurations",
  },
  {
    method: "POST",
    path: "/control/list-slack-workspace-configurations",
    operationId: "ListSlackWorkspaceConfigurations",
  },
  { method: "POST", path: "/control/put-account-alias", operationId: "PutAccountAlias" },
  {
    method: "POST",
    path: "/control/register-slack-workspace-for-organization",
    operationId: "RegisterSlackWorkspaceForOrganization",
  },
  {
    method: "POST",
    path: "/control/update-slack-channel-configuration",
    operationId: "UpdateSlackChannelConfiguration",
  },
] as const;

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
 * Client for the AWS Support App API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class SupportAppClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: SupportAppClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://supportapp.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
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

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async request<T>(
    operationId: string,
    path: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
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
        headers.set("X-Amz-Target", `SupportApp.${operationId}`);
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
        throw new SupportAppApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof SupportAppApiError) {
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

  /** Creates a Slack channel configuration for an Amazon Web Services account. */
  createSlackChannelConfiguration(
    body: CreateSlackChannelConfigurationRequest,
    options?: RequestOptions
  ): Promise<CreateSlackChannelConfigurationResult> {
    return this.request<CreateSlackChannelConfigurationResult>(
      "CreateSlackChannelConfiguration",
      "/control/create-slack-channel-configuration",
      body,
      options
    );
  }

  /** Deletes an alias for an Amazon Web Services account ID. */
  deleteAccountAlias(
    body: DeleteAccountAliasRequest = {},
    options?: RequestOptions
  ): Promise<DeleteAccountAliasResult> {
    return this.request<DeleteAccountAliasResult>(
      "DeleteAccountAlias",
      "/control/delete-account-alias",
      body,
      options
    );
  }

  /** Deletes a Slack channel configuration from an Amazon Web Services account. */
  deleteSlackChannelConfiguration(
    body: DeleteSlackChannelConfigurationRequest,
    options?: RequestOptions
  ): Promise<DeleteSlackChannelConfigurationResult> {
    return this.request<DeleteSlackChannelConfigurationResult>(
      "DeleteSlackChannelConfiguration",
      "/control/delete-slack-channel-configuration",
      body,
      options
    );
  }

  /** Deletes a Slack workspace configuration from an Amazon Web Services account. */
  deleteSlackWorkspaceConfiguration(
    body: DeleteSlackWorkspaceConfigurationRequest,
    options?: RequestOptions
  ): Promise<DeleteSlackWorkspaceConfigurationResult> {
    return this.request<DeleteSlackWorkspaceConfigurationResult>(
      "DeleteSlackWorkspaceConfiguration",
      "/control/delete-slack-workspace-configuration",
      body,
      options
    );
  }

  /** Retrieves the alias for an Amazon Web Services account ID. */
  getAccountAlias(
    body: GetAccountAliasRequest = {},
    options?: RequestOptions
  ): Promise<GetAccountAliasResult> {
    return this.request<GetAccountAliasResult>(
      "GetAccountAlias",
      "/control/get-account-alias",
      body,
      options
    );
  }

  /** Lists the Slack channel configurations for an Amazon Web Services account. */
  listSlackChannelConfigurations(
    body: ListSlackChannelConfigurationsRequest = {},
    options?: RequestOptions
  ): Promise<ListSlackChannelConfigurationsResult> {
    const path = appendQuery("/control/list-slack-channel-configurations", {
      nextToken: body.nextToken,
    });
    return this.request<ListSlackChannelConfigurationsResult>(
      "ListSlackChannelConfigurations",
      path,
      body,
      options
    );
  }

  /** Lists the Slack workspace configurations for an Amazon Web Services account. */
  listSlackWorkspaceConfigurations(
    body: ListSlackWorkspaceConfigurationsRequest = {},
    options?: RequestOptions
  ): Promise<ListSlackWorkspaceConfigurationsResult> {
    const path = appendQuery("/control/list-slack-workspace-configurations", {
      nextToken: body.nextToken,
    });
    return this.request<ListSlackWorkspaceConfigurationsResult>(
      "ListSlackWorkspaceConfigurations",
      path,
      body,
      options
    );
  }

  /** Creates or updates an alias for an Amazon Web Services account ID. */
  putAccountAlias(
    body: PutAccountAliasRequest,
    options?: RequestOptions
  ): Promise<PutAccountAliasResult> {
    return this.request<PutAccountAliasResult>(
      "PutAccountAlias",
      "/control/put-account-alias",
      body,
      options
    );
  }

  /** Registers a Slack workspace for an Amazon Web Services account. */
  registerSlackWorkspaceForOrganization(
    body: RegisterSlackWorkspaceForOrganizationRequest,
    options?: RequestOptions
  ): Promise<RegisterSlackWorkspaceForOrganizationResult> {
    return this.request<RegisterSlackWorkspaceForOrganizationResult>(
      "RegisterSlackWorkspaceForOrganization",
      "/control/register-slack-workspace-for-organization",
      body,
      options
    );
  }

  /** Updates the configuration for a Slack channel, such as case update notifications. */
  updateSlackChannelConfiguration(
    body: UpdateSlackChannelConfigurationRequest,
    options?: RequestOptions
  ): Promise<UpdateSlackChannelConfigurationResult> {
    return this.request<UpdateSlackChannelConfigurationResult>(
      "UpdateSlackChannelConfiguration",
      "/control/update-slack-channel-configuration",
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: SupportAppClientConfig = {}): SupportAppClient {
  return new SupportAppClient(config);
}
