/**
 * Zero-dependency TypeScript SDK for Amazon Cognito Identity Provider
 * (API version 2016-04-18).
 *
 * Only Web Standards are used at runtime: fetch, URL, URLSearchParams, Headers
 * and AbortController. Every operation follows the AWS JSON 1.1 protocol: a
 * POST to the service root carrying an `X-Amz-Target` header that selects the
 * operation, plus a JSON request body.
 */
import { appendQuery } from "./query";

/** Loose JSON object shape used for request and response payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** One entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-request overrides accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration of {@link CognitoIdpClient}. */
export interface CognitoIdpClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error raised for every non-2xx response. */
export class CognitoIdpApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "CognitoIdpApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

/** Region used when none is configured. */
export const DEFAULT_REGION = "us-east-1";
/** Default service endpoint. */
export const DEFAULT_BASE_URL = `https://cognito-idp.${DEFAULT_REGION}.amazonaws.com`;
/** Prefix of the `X-Amz-Target` header values of this service. */
export const SERVICE_TARGET_PREFIX = "AWSCognitoIdentityProviderService";
/** Content type of AWS JSON 1.1 payloads. */
export const JSON_CONTENT_TYPE = "application/x-amz-json-1.1";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "AddCustomAttributes",
  "AdminAddUserToGroup",
  "AdminConfirmSignUp",
  "AdminCreateUser",
  "AdminDeleteUser",
  "AdminDeleteUserAttributes",
  "AdminDisableProviderForUser",
  "AdminDisableUser",
  "AdminEnableUser",
  "AdminForgetDevice",
  "AdminGetDevice",
  "AdminGetUser",
  "AdminInitiateAuth",
  "AdminLinkProviderForUser",
  "AdminListDevices",
  "AdminListGroupsForUser",
  "AdminListUserAuthEvents",
  "AdminRemoveUserFromGroup",
  "AdminResetUserPassword",
  "AdminRespondToAuthChallenge",
  "AdminSetUserMFAPreference",
  "AdminSetUserPassword",
  "AdminSetUserSettings",
  "AdminUpdateAuthEventFeedback",
  "AdminUpdateDeviceStatus",
  "AdminUpdateUserAttributes",
  "AdminUserGlobalSignOut",
  "AssociateSoftwareToken",
  "ChangePassword",
  "ConfirmDevice",
  "ConfirmForgotPassword",
  "ConfirmSignUp",
  "CreateGroup",
  "CreateIdentityProvider",
  "CreateResourceServer",
  "CreateUserImportJob",
  "CreateUserPool",
  "CreateUserPoolClient",
  "CreateUserPoolDomain",
  "DeleteGroup",
  "DeleteIdentityProvider",
  "DeleteResourceServer",
  "DeleteUser",
  "DeleteUserAttributes",
  "DeleteUserPool",
  "DeleteUserPoolClient",
  "DeleteUserPoolDomain",
  "DescribeIdentityProvider",
  "DescribeResourceServer",
  "DescribeRiskConfiguration",
  "DescribeUserImportJob",
  "DescribeUserPool",
  "DescribeUserPoolClient",
  "DescribeUserPoolDomain",
  "ForgetDevice",
  "ForgotPassword",
  "GetCSVHeader",
  "GetDevice",
  "GetGroup",
  "GetIdentityProviderByIdentifier",
  "GetLogDeliveryConfiguration",
  "GetSigningCertificate",
  "GetUICustomization",
  "GetUser",
  "GetUserAttributeVerificationCode",
  "GetUserPoolMfaConfig",
  "GlobalSignOut",
  "InitiateAuth",
  "ListDevices",
  "ListGroups",
  "ListIdentityProviders",
  "ListResourceServers",
  "ListTagsForResource",
  "ListUserImportJobs",
  "ListUserPoolClients",
  "ListUserPools",
  "ListUsers",
  "ListUsersInGroup",
  "ResendConfirmationCode",
  "RespondToAuthChallenge",
  "RevokeToken",
  "SetLogDeliveryConfiguration",
  "SetRiskConfiguration",
  "SetUICustomization",
  "SetUserMFAPreference",
  "SetUserPoolMfaConfig",
  "SetUserSettings",
  "SignUp",
  "StartUserImportJob",
  "StopUserImportJob",
  "TagResource",
  "UntagResource",
  "UpdateAuthEventFeedback",
  "UpdateDeviceStatus",
  "UpdateGroup",
  "UpdateIdentityProvider",
  "UpdateResourceServer",
  "UpdateUserAttributes",
  "UpdateUserPool",
  "UpdateUserPoolClient",
  "UpdateUserPoolDomain",
  "VerifySoftwareToken",
  "VerifyUserAttribute",
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Operations that expose `Limit`/`NextToken` style query parameters. */
export const QUERY_OPERATIONS: Record<string, readonly string[]> = {
  AdminListGroupsForUser: ["Limit", "NextToken"],
  AdminListUserAuthEvents: ["MaxResults", "NextToken"],
  ListGroups: ["Limit", "NextToken"],
  ListIdentityProviders: ["MaxResults", "NextToken"],
  ListResourceServers: ["MaxResults", "NextToken"],
  ListUserPoolClients: ["MaxResults", "NextToken"],
  ListUserPools: ["MaxResults", "NextToken"],
  ListUsers: ["Limit", "PaginationToken"],
  ListUsersInGroup: ["Limit", "NextToken"],
};

/** Path of one operation, including its `X-Amz-Target` selector. */
export function operationPath(operationId: string): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: operationPath(operationId),
  operationId,
}));

function parseBody(text: string): JsonObject {
  if (text.trim().length === 0) {
    return {};
  }
  try {
    const parsed: unknown = JSON.parse(text);
    if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as JsonObject;
    }
    return { value: parsed };
  } catch {
    return { message: text };
  }
}

function errorCode(body: JsonObject): string | undefined {
  const raw = body["__type"];
  if (typeof raw !== "string") {
    return undefined;
  }
  const at = raw.indexOf("#");
  return at < 0 ? raw : raw.slice(at + 1);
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
 * Client for the Amazon Cognito user pools API.
 *
 * Transport concerns (timeouts, abort propagation, retry with backoff) are
 * handled once in {@link CognitoIdpClient.request}; every endpoint method is a
 * thin typed wrapper around it.
 */
export class CognitoIdpClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: CognitoIdpClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://cognito-idp.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      "Content-Type": JSON_CONTENT_TYPE,
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Base URL of the service, without a trailing slash. */
  get endpoint(): string {
    return this.baseUrl;
  }

  /** Resolves a spec path such as `/#X-Amz-Target=...` against the base URL. */
  buildUrl(path: string): string {
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(path)) {
      return path;
    }
    return `${this.baseUrl}${path.startsWith("/") ? path : `/${path}`}`;
  }

  /** URL used for an actual HTTP call, with query parameters applied. */
  requestUrl(operationId: OperationId, query: Record<string, string | number | undefined> = {}): string {
    return `${this.baseUrl}/${appendQuery("", query)}`;
  }

  /**
   * Executes one operation and returns the decoded JSON response.
   *
   * Retries idempotent transport failures and 429/5xx responses with
   * exponential backoff, honouring `Retry-After` when present.
   */
  async request(
    operationId: OperationId,
    body?: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    const query: Record<string, string | number | undefined> = {};
    for (const name of QUERY_OPERATIONS[operationId] ?? []) {
      const value = body?.[name];
      if (typeof value === "string" || typeof value === "number") {
        query[name] = value;
      }
    }
    const url = this.requestUrl(operationId, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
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
        headers.set("X-Amz-Target", `${SERVICE_TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed;
        }
        const canRetry =
          external?.aborted !== true &&
          RETRYABLE_STATUS.has(response.status) &&
          attempt < this.maxRetries;
        if (canRetry) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new CognitoIdpApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof CognitoIdpApiError || external?.aborted === true) {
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

  addCustomAttributes(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("AddCustomAttributes", body, options);
  }

  adminAddUserToGroup(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("AdminAddUserToGroup", body, options);
  }

  adminConfirmSignUp(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("AdminConfirmSignUp", body, options);
  }

  adminCreateUser(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("AdminCreateUser", body, options);
  }

  adminDeleteUser(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("AdminDeleteUser", body, options);
  }

  adminDeleteUserAttributes(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("AdminDeleteUserAttributes", body, options);
  }

  adminDisableProviderForUser(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("AdminDisableProviderForUser", body, options);
  }

  adminDisableUser(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("AdminDisableUser", body, options);
  }

  adminEnableUser(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("AdminEnableUser", body, options);
  }

  adminForgetDevice(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("AdminForgetDevice", body, options);
  }

  adminGetDevice(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("AdminGetDevice", body, options);
  }

  adminGetUser(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("AdminGetUser", body, options);
  }

  adminInitiateAuth(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("AdminInitiateAuth", body, options);
  }

  adminLinkProviderForUser(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("AdminLinkProviderForUser", body, options);
  }

  adminListDevices(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("AdminListDevices", body, options);
  }

  adminListGroupsForUser(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("AdminListGroupsForUser", body, options);
  }

  adminListUserAuthEvents(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("AdminListUserAuthEvents", body, options);
  }

  adminRemoveUserFromGroup(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("AdminRemoveUserFromGroup", body, options);
  }

  adminResetUserPassword(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("AdminResetUserPassword", body, options);
  }

  adminRespondToAuthChallenge(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("AdminRespondToAuthChallenge", body, options);
  }

  adminSetUserMfaPreference(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("AdminSetUserMFAPreference", body, options);
  }

  adminSetUserPassword(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("AdminSetUserPassword", body, options);
  }

  adminSetUserSettings(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("AdminSetUserSettings", body, options);
  }

  adminUpdateAuthEventFeedback(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("AdminUpdateAuthEventFeedback", body, options);
  }

  adminUpdateDeviceStatus(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("AdminUpdateDeviceStatus", body, options);
  }

  adminUpdateUserAttributes(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("AdminUpdateUserAttributes", body, options);
  }

  adminUserGlobalSignOut(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("AdminUserGlobalSignOut", body, options);
  }

  associateSoftwareToken(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.request("AssociateSoftwareToken", body, options);
  }

  changePassword(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("ChangePassword", body, options);
  }

  confirmDevice(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("ConfirmDevice", body, options);
  }

  confirmForgotPassword(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("ConfirmForgotPassword", body, options);
  }

  confirmSignUp(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("ConfirmSignUp", body, options);
  }

  createGroup(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("CreateGroup", body, options);
  }

  createIdentityProvider(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("CreateIdentityProvider", body, options);
  }

  createResourceServer(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("CreateResourceServer", body, options);
  }

  createUserImportJob(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("CreateUserImportJob", body, options);
  }

  createUserPool(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("CreateUserPool", body, options);
  }

  createUserPoolClient(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("CreateUserPoolClient", body, options);
  }

  createUserPoolDomain(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("CreateUserPoolDomain", body, options);
  }

  deleteGroup(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("DeleteGroup", body, options);
  }

  deleteIdentityProvider(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("DeleteIdentityProvider", body, options);
  }

  deleteResourceServer(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("DeleteResourceServer", body, options);
  }

  deleteUser(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("DeleteUser", body, options);
  }

  deleteUserAttributes(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("DeleteUserAttributes", body, options);
  }

  deleteUserPool(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("DeleteUserPool", body, options);
  }

  deleteUserPoolClient(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("DeleteUserPoolClient", body, options);
  }

  deleteUserPoolDomain(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("DeleteUserPoolDomain", body, options);
  }

  describeIdentityProvider(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("DescribeIdentityProvider", body, options);
  }

  describeResourceServer(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("DescribeResourceServer", body, options);
  }

  describeRiskConfiguration(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("DescribeRiskConfiguration", body, options);
  }

  describeUserImportJob(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("DescribeUserImportJob", body, options);
  }

  describeUserPool(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("DescribeUserPool", body, options);
  }

  describeUserPoolClient(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("DescribeUserPoolClient", body, options);
  }

  describeUserPoolDomain(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("DescribeUserPoolDomain", body, options);
  }

  forgetDevice(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("ForgetDevice", body, options);
  }

  forgotPassword(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("ForgotPassword", body, options);
  }

  getCsvHeader(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GetCSVHeader", body, options);
  }

  getDevice(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GetDevice", body, options);
  }

  getGroup(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GetGroup", body, options);
  }

  getIdentityProviderByIdentifier(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GetIdentityProviderByIdentifier", body, options);
  }

  getLogDeliveryConfiguration(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GetLogDeliveryConfiguration", body, options);
  }

  getSigningCertificate(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GetSigningCertificate", body, options);
  }

  getUiCustomization(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GetUICustomization", body, options);
  }

  getUser(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GetUser", body, options);
  }

  getUserAttributeVerificationCode(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GetUserAttributeVerificationCode", body, options);
  }

  getUserPoolMfaConfig(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GetUserPoolMfaConfig", body, options);
  }

  globalSignOut(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GlobalSignOut", body, options);
  }

  initiateAuth(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("InitiateAuth", body, options);
  }

  listDevices(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("ListDevices", body, options);
  }

  listGroups(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("ListGroups", body, options);
  }

  listIdentityProviders(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("ListIdentityProviders", body, options);
  }

  listResourceServers(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("ListResourceServers", body, options);
  }

  listTagsForResource(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("ListTagsForResource", body, options);
  }

  listUserImportJobs(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("ListUserImportJobs", body, options);
  }

  listUserPoolClients(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("ListUserPoolClients", body, options);
  }

  listUserPools(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("ListUserPools", body, options);
  }

  listUsers(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("ListUsers", body, options);
  }

  listUsersInGroup(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("ListUsersInGroup", body, options);
  }

  resendConfirmationCode(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("ResendConfirmationCode", body, options);
  }

  respondToAuthChallenge(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("RespondToAuthChallenge", body, options);
  }

  revokeToken(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("RevokeToken", body, options);
  }

  setLogDeliveryConfiguration(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("SetLogDeliveryConfiguration", body, options);
  }

  setRiskConfiguration(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("SetRiskConfiguration", body, options);
  }

  setUiCustomization(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("SetUICustomization", body, options);
  }

  setUserMfaPreference(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("SetUserMFAPreference", body, options);
  }

  setUserPoolMfaConfig(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("SetUserPoolMfaConfig", body, options);
  }

  setUserSettings(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("SetUserSettings", body, options);
  }

  signUp(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("SignUp", body, options);
  }

  startUserImportJob(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("StartUserImportJob", body, options);
  }

  stopUserImportJob(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("StopUserImportJob", body, options);
  }

  tagResource(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("TagResource", body, options);
  }

  untagResource(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("UntagResource", body, options);
  }

  updateAuthEventFeedback(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("UpdateAuthEventFeedback", body, options);
  }

  updateDeviceStatus(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("UpdateDeviceStatus", body, options);
  }

  updateGroup(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("UpdateGroup", body, options);
  }

  updateIdentityProvider(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("UpdateIdentityProvider", body, options);
  }

  updateResourceServer(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("UpdateResourceServer", body, options);
  }

  updateUserAttributes(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("UpdateUserAttributes", body, options);
  }

  updateUserPool(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("UpdateUserPool", body, options);
  }

  updateUserPoolClient(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("UpdateUserPoolClient", body, options);
  }

  updateUserPoolDomain(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("UpdateUserPoolDomain", body, options);
  }

  verifySoftwareToken(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("VerifySoftwareToken", body, options);
  }

  verifyUserAttribute(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("VerifyUserAttribute", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: CognitoIdpClientConfig = {}): CognitoIdpClient {
  return new CognitoIdpClient(config);
}
