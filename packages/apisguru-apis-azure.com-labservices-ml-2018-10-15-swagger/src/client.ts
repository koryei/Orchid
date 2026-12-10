/**
 * Zero-dependency TypeScript SDK for the Azure Managed Labs API
 * (`apisguru-apis-azure.com-labservices-ml-2018-10-15-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.LabServices/operations", operationId: "ProviderOperations_List" },
  {
    method: "POST",
    path: "/providers/Microsoft.LabServices/users/{userName}/getEnvironment",
    operationId: "GlobalUsers_GetEnvironment",
  },
  {
    method: "POST",
    path: "/providers/Microsoft.LabServices/users/{userName}/getOperationBatchStatus",
    operationId: "GlobalUsers_GetOperationBatchStatus",
  },
  {
    method: "POST",
    path: "/providers/Microsoft.LabServices/users/{userName}/getOperationStatus",
    operationId: "GlobalUsers_GetOperationStatus",
  },
  {
    method: "POST",
    path: "/providers/Microsoft.LabServices/users/{userName}/getPersonalPreferences",
    operationId: "GlobalUsers_GetPersonalPreferences",
  },
  {
    method: "POST",
    path: "/providers/Microsoft.LabServices/users/{userName}/listEnvironments",
    operationId: "GlobalUsers_ListEnvironments",
  },
  {
    method: "POST",
    path: "/providers/Microsoft.LabServices/users/{userName}/listLabs",
    operationId: "GlobalUsers_ListLabs",
  },
  {
    method: "POST",
    path: "/providers/Microsoft.LabServices/users/{userName}/register",
    operationId: "GlobalUsers_Register",
  },
  {
    method: "POST",
    path: "/providers/Microsoft.LabServices/users/{userName}/resetPassword",
    operationId: "GlobalUsers_ResetPassword",
  },
  {
    method: "POST",
    path: "/providers/Microsoft.LabServices/users/{userName}/startEnvironment",
    operationId: "GlobalUsers_StartEnvironment",
  },
  {
    method: "POST",
    path: "/providers/Microsoft.LabServices/users/{userName}/stopEnvironment",
    operationId: "GlobalUsers_StopEnvironment",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.LabServices/labaccounts",
    operationId: "LabAccounts_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.LabServices/locations/{locationName}/operations/{operationName}",
    operationId: "Operations_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts",
    operationId: "LabAccounts_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}",
    operationId: "LabAccounts_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}",
    operationId: "LabAccounts_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}",
    operationId: "LabAccounts_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}",
    operationId: "LabAccounts_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/createLab",
    operationId: "LabAccounts_CreateLab",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/galleryimages",
    operationId: "GalleryImages_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/galleryimages/{galleryImageName}",
    operationId: "GalleryImages_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/galleryimages/{galleryImageName}",
    operationId: "GalleryImages_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/galleryimages/{galleryImageName}",
    operationId: "GalleryImages_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/galleryimages/{galleryImageName}",
    operationId: "GalleryImages_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/getRegionalAvailability",
    operationId: "LabAccounts_GetRegionalAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/labs",
    operationId: "Labs_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/labs/{labName}",
    operationId: "Labs_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/labs/{labName}",
    operationId: "Labs_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/labs/{labName}",
    operationId: "Labs_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/labs/{labName}",
    operationId: "Labs_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/labs/{labName}/addUsers",
    operationId: "Labs_AddUsers",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/labs/{labName}/environmentsettings",
    operationId: "EnvironmentSettings_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/labs/{labName}/environmentsettings/{environmentSettingName}",
    operationId: "EnvironmentSettings_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/labs/{labName}/environmentsettings/{environmentSettingName}",
    operationId: "EnvironmentSettings_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/labs/{labName}/environmentsettings/{environmentSettingName}",
    operationId: "EnvironmentSettings_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/labs/{labName}/environmentsettings/{environmentSettingName}",
    operationId: "EnvironmentSettings_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/labs/{labName}/environmentsettings/{environmentSettingName}/claimAny",
    operationId: "EnvironmentSettings_ClaimAny",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/labs/{labName}/environmentsettings/{environmentSettingName}/environments",
    operationId: "Environments_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/labs/{labName}/environmentsettings/{environmentSettingName}/environments/{environmentName}",
    operationId: "Environments_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/labs/{labName}/environmentsettings/{environmentSettingName}/environments/{environmentName}",
    operationId: "Environments_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/labs/{labName}/environmentsettings/{environmentSettingName}/environments/{environmentName}",
    operationId: "Environments_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/labs/{labName}/environmentsettings/{environmentSettingName}/environments/{environmentName}",
    operationId: "Environments_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/labs/{labName}/environmentsettings/{environmentSettingName}/environments/{environmentName}/claim",
    operationId: "Environments_Claim",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/labs/{labName}/environmentsettings/{environmentSettingName}/environments/{environmentName}/resetPassword",
    operationId: "Environments_ResetPassword",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/labs/{labName}/environmentsettings/{environmentSettingName}/environments/{environmentName}/start",
    operationId: "Environments_Start",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/labs/{labName}/environmentsettings/{environmentSettingName}/environments/{environmentName}/stop",
    operationId: "Environments_Stop",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/labs/{labName}/environmentsettings/{environmentSettingName}/publish",
    operationId: "EnvironmentSettings_Publish",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/labs/{labName}/environmentsettings/{environmentSettingName}/start",
    operationId: "EnvironmentSettings_Start",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/labs/{labName}/environmentsettings/{environmentSettingName}/stop",
    operationId: "EnvironmentSettings_Stop",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/labs/{labName}/register",
    operationId: "Labs_Register",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/labs/{labName}/users",
    operationId: "Users_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/labs/{labName}/users/{userName}",
    operationId: "Users_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/labs/{labName}/users/{userName}",
    operationId: "Users_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/labs/{labName}/users/{userName}",
    operationId: "Users_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/labs/{labName}/users/{userName}",
    operationId: "Users_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** Arbitrary JSON object payload. */
export type JsonMap = Record<string, unknown>;

/** An Azure resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Properties shared by every long-running resource of the service. */
export interface LabServiceProperties {
  readonly provisioningState?: string;
  readonly uniqueIdentifier?: string;
  readonly latestOperationResult?: LatestOperationResult;
}

/** Details of the status of an operation. */
export interface LatestOperationResult {
  readonly errorCode?: string;
  readonly errorMessage?: string;
  readonly httpMethod?: string;
  readonly operationUrl?: string;
  readonly requestUri?: string;
  readonly status?: string;
}

/** Body of an error from a REST request. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly details?: readonly CloudErrorBody[];
  readonly message?: string;
  readonly target?: string;
}

/** Error from a REST request. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** A lab account resource. */
export interface LabAccount extends Resource {
  readonly properties?: JsonMap;
}

/** A lab resource. */
export interface Lab extends Resource {
  readonly properties?: JsonMap;
}

/** An environment setting resource. */
export interface EnvironmentSetting extends Resource {
  readonly properties?: JsonMap;
}

/** An environment resource. */
export interface Environment extends Resource {
  readonly properties?: JsonMap;
}

/** A gallery image resource. */
export interface GalleryImage extends Resource {
  readonly properties?: JsonMap;
}

/** A user registered to a lab. */
export interface LabUser extends Resource {
  readonly properties?: JsonMap;
}

/** Generic pageable list response with an optional continuation link. */
export interface PageOf<T> {
  readonly nextLink?: string;
  readonly value?: readonly T[];
}

/** The REST API operation supported by the resource provider. */
export interface OperationMetadata {
  readonly display?: {
    readonly description?: string;
    readonly operation?: string;
    readonly provider?: string;
    readonly resource?: string;
  };
  readonly name?: string;
}

/** Result of the request to list REST API operations. */
export interface ProviderOperationResult {
  readonly nextLink?: string;
  readonly value?: readonly OperationMetadata[];
}

/** An operation result. */
export interface OperationResult {
  readonly error?: { readonly code?: string; readonly message?: string };
  readonly status?: string;
}

/** Details about a user's environment and its state. */
export interface EnvironmentDetails extends JsonMap {
  readonly id?: string;
  readonly name?: string;
  readonly provisioningState?: string;
  readonly environmentState?: string;
  readonly description?: string;
  readonly passwordLastReset?: string;
  readonly totalUsage?: string;
}

/** The response of the getEnvironment action. */
export interface GetEnvironmentResponse {
  readonly environment?: EnvironmentDetails;
}

/** The response of the getPersonalPreferences action. */
export interface GetPersonalPreferencesResponse {
  readonly id?: string;
  readonly favoriteLabResourceIds?: readonly string[];
}

/** The response of the listEnvironments action. */
export interface ListEnvironmentsResponse {
  readonly environments?: readonly EnvironmentDetails[];
}

/** The response of the listLabs action. */
export interface ListLabsResponse {
  readonly labs?: readonly JsonMap[];
}

/** Status item of a batch operation. */
export interface OperationBatchStatusResponseItem {
  readonly operationUrl?: string;
  readonly status?: string;
}

/** Status details of the long running operation for an environment. */
export interface OperationBatchStatusResponse {
  readonly items?: readonly OperationBatchStatusResponseItem[];
}

/** Status details of the long running operation for an environment. */
export interface OperationStatusResponse {
  readonly status?: string;
}

/** The response model of the getRegionalAvailability action. */
export interface GetRegionalAvailabilityResponse {
  readonly regionalAvailability?: readonly JsonMap[];
}

/** Payload for any environment operation such as get, start, stop or connect. */
export interface EnvironmentOperationsPayload {
  readonly environmentId: string;
}

/** Payload for the reset password operation. */
export interface ResetPasswordPayload {
  readonly environmentId: string;
  readonly password?: string;
  readonly username?: string;
}

/** Payload to get the status of an operation. */
export interface OperationStatusPayload {
  readonly operationUrl: string;
}

/** Payload to get the status of a batch operation. */
export interface OperationBatchStatusPayload {
  readonly urls: readonly string[];
}

/** Payload for listing the environments owned by a user. */
export interface ListEnvironmentsPayload {
  readonly labId?: string;
}

/** Payload for the register action. */
export interface RegisterPayload {
  readonly registrationCode?: string;
}

/** Payload for the personal preferences operations. */
export interface PersonalPreferencesOperationsPayload {
  readonly addRemove?: "Add" | "Remove";
  readonly labAccountResourceId?: string;
  readonly labResourceId?: string;
}

/** Payload for adding users to a lab. */
export interface AddUsersPayload {
  readonly emailAddresses: readonly string[];
}

/** Payload for the publish operation on an environment setting. */
export interface PublishPayload {
  readonly useExistingImage?: boolean;
}

/** Properties for creating a managed lab and a default environment setting. */
export interface CreateLabProperties {
  readonly environmentSettingCreationParameters?: JsonMap;
  readonly labCreationParameters?: { readonly maxUsersInLab?: number };
  readonly location?: string;
  readonly name: string;
  readonly tags?: Record<string, string>;
}

/** OData query options accepted by the list operations. */
export interface ListQuery {
  readonly $expand?: string;
  readonly $filter?: string;
  readonly $top?: number;
  readonly $orderby?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Subscription scoped parameters. */
export interface SubscriptionParams {
  readonly subscriptionId: string;
}

/** Subscription + resource group scoped parameters. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/** Subscription + resource group + lab account scoped parameters. */
export interface LabAccountParams extends ResourceGroupParams {
  readonly labAccountName: string;
}

/** Lab account + lab scoped parameters. */
export interface LabParams extends LabAccountParams {
  readonly labName: string;
}

/** Lab + environment setting scoped parameters. */
export interface EnvironmentSettingParams extends LabParams {
  readonly environmentSettingName: string;
}

/** Environment setting + environment scoped parameters. */
export interface EnvironmentParams extends EnvironmentSettingParams {
  readonly environmentName: string;
}

/** Lab + user scoped parameters. */
export interface LabUserParams extends LabParams {
  readonly userName: string;
}

/** Lab account + gallery image scoped parameters. */
export interface GalleryImageParams extends LabAccountParams {
  readonly galleryImageName: string;
}

/** Error thrown for non-2xx responses or malformed payloads. */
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-10-15";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const GLOBAL_USER = "/providers/Microsoft.LabServices/users/{userName}";
const LAB_ACCOUNT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}";
const LAB = `${LAB_ACCOUNT}/labs/{labName}`;
const ENV_SETTING = `${LAB}/environmentsettings/{environmentSettingName}`;
const ENV = `${ENV_SETTING}/environments/{environmentName}`;
const GALLERY = `${LAB_ACCOUNT}/galleryimages/{galleryImageName}`;
const LAB_USERS = `${LAB}/users`;
const LAB_USER = `${LAB_USERS}/{userName}`;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

function definedQuery(query: Record<string, QueryValue>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = String(value);
    }
  }
  return out;
}

function listQuery(query: ListQuery): Record<string, QueryValue> {
  return { $expand: query.$expand, $filter: query.$filter, $top: query.$top, $orderby: query.$orderby };
}

function accountPath(params: LabAccountParams): Record<string, PathValue> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    labAccountName: params.labAccountName,
  };
}

function labPath(params: LabParams): Record<string, PathValue> {
  return { ...accountPath(params), labName: params.labName };
}

function settingPath(params: EnvironmentSettingParams): Record<string, PathValue> {
  return { ...labPath(params), environmentSettingName: params.environmentSettingName };
}

function environmentPath(params: EnvironmentParams): Record<string, PathValue> {
  return { ...settingPath(params), environmentName: params.environmentName };
}

function galleryPath(params: GalleryImageParams): Record<string, PathValue> {
  return { ...accountPath(params), galleryImageName: params.galleryImageName };
}

/**
 * Typed client for the Azure Managed Labs API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const accounts = await client.labAccountsListBySubscription(subscriptionId);
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(definedQuery(query))) {
      url.searchParams.set(key, value);
    }
    return url;
  }

  /** `GET /providers/Microsoft.LabServices/operations` — list REST API operations. */
  async providerOperationsList(options: RequestOptions = {}): Promise<ProviderOperationResult> {
    return this.request<ProviderOperationResult>(
      "GET",
      "/providers/Microsoft.LabServices/operations",
      {},
      {},
      options
    );
  }

  /** `POST .../users/{userName}/getEnvironment` — get the virtual machine details. */
  async globalUsersGetEnvironment(
    userName: string,
    body: EnvironmentOperationsPayload,
    query: { $expand?: string } = {},
    options: RequestOptions = {}
  ): Promise<GetEnvironmentResponse> {
    return this.request<GetEnvironmentResponse>(
      "POST",
      `${GLOBAL_USER}/getEnvironment`,
      { userName },
      { $expand: query.$expand },
      options,
      body
    );
  }

  /** `POST .../users/{userName}/getOperationBatchStatus` — get batch operation status. */
  async globalUsersGetOperationBatchStatus(
    userName: string,
    body: OperationBatchStatusPayload,
    options: RequestOptions = {}
  ): Promise<OperationBatchStatusResponse> {
    return this.request<OperationBatchStatusResponse>(
      "POST",
      `${GLOBAL_USER}/getOperationBatchStatus`,
      { userName },
      {},
      options,
      body
    );
  }

  /** `POST .../users/{userName}/getOperationStatus` — get long running operation status. */
  async globalUsersGetOperationStatus(
    userName: string,
    body: OperationStatusPayload,
    options: RequestOptions = {}
  ): Promise<OperationStatusResponse> {
    return this.request<OperationStatusResponse>(
      "POST",
      `${GLOBAL_USER}/getOperationStatus`,
      { userName },
      {},
      options,
      body
    );
  }

  /** `POST .../users/{userName}/getPersonalPreferences` — get personal preferences. */
  async globalUsersGetPersonalPreferences(
    userName: string,
    body: PersonalPreferencesOperationsPayload,
    options: RequestOptions = {}
  ): Promise<GetPersonalPreferencesResponse> {
    return this.request<GetPersonalPreferencesResponse>(
      "POST",
      `${GLOBAL_USER}/getPersonalPreferences`,
      { userName },
      {},
      options,
      body
    );
  }

  /** `POST .../users/{userName}/listEnvironments` — list environments owned by a user. */
  async globalUsersListEnvironments(
    userName: string,
    body: ListEnvironmentsPayload,
    options: RequestOptions = {}
  ): Promise<ListEnvironmentsResponse> {
    return this.request<ListEnvironmentsResponse>(
      "POST",
      `${GLOBAL_USER}/listEnvironments`,
      { userName },
      {},
      options,
      body
    );
  }

  /** `POST .../users/{userName}/listLabs` — list labs for the user. */
  async globalUsersListLabs(userName: string, options: RequestOptions = {}): Promise<ListLabsResponse> {
    return this.request<ListLabsResponse>("POST", `${GLOBAL_USER}/listLabs`, { userName }, {}, options);
  }

  /** `POST .../users/{userName}/register` — register a user to a managed lab. */
  async globalUsersRegister(
    userName: string,
    body: RegisterPayload,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("POST", `${GLOBAL_USER}/register`, { userName }, {}, options, body);
  }

  /** `POST .../users/{userName}/resetPassword` — reset the user password on an environment. */
  async globalUsersResetPassword(
    userName: string,
    body: ResetPasswordPayload,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("POST", `${GLOBAL_USER}/resetPassword`, { userName }, {}, options, body);
  }

  /** `POST .../users/{userName}/startEnvironment` — start all resources of an environment. */
  async globalUsersStartEnvironment(
    userName: string,
    body: EnvironmentOperationsPayload,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("POST", `${GLOBAL_USER}/startEnvironment`, { userName }, {}, options, body);
  }

  /** `POST .../users/{userName}/stopEnvironment` — stop all resources of an environment. */
  async globalUsersStopEnvironment(
    userName: string,
    body: EnvironmentOperationsPayload,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("POST", `${GLOBAL_USER}/stopEnvironment`, { userName }, {}, options, body);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.LabServices/labaccounts`. */
  async labAccountsListBySubscription(
    subscriptionId: string,
    query: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<PageOf<LabAccount>> {
    return this.request<PageOf<LabAccount>>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.LabServices/labaccounts",
      { subscriptionId },
      listQuery(query),
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts`. */
  async labAccountsListByResourceGroup(
    params: ResourceGroupParams,
    query: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<PageOf<LabAccount>> {
    return this.request<PageOf<LabAccount>>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts",
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
      listQuery(query),
      options
    );
  }

  /** `GET .../locations/{locationName}/operations/{operationName}` — get operation. */
  async operationsGet(
    subscriptionId: string,
    locationName: string,
    operationName: string,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    return this.request<OperationResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.LabServices/locations/{locationName}/operations/{operationName}",
      { subscriptionId, locationName, operationName },
      {},
      options
    );
  }

  /** `GET .../labaccounts/{labAccountName}` — get lab account. */
  async labAccountsGet(
    params: LabAccountParams,
    query: { $expand?: string } = {},
    options: RequestOptions = {}
  ): Promise<LabAccount> {
    return this.request<LabAccount>("GET", LAB_ACCOUNT, accountPath(params), { $expand: query.$expand }, options);
  }

  /** `PUT .../labaccounts/{labAccountName}` — create or replace a lab account. */
  async labAccountsCreateOrUpdate(
    params: LabAccountParams,
    body: LabAccount,
    options: RequestOptions = {}
  ): Promise<LabAccount> {
    return this.request<LabAccount>("PUT", LAB_ACCOUNT, accountPath(params), {}, options, body);
  }

  /** `PATCH .../labaccounts/{labAccountName}` — modify lab account properties. */
  async labAccountsUpdate(
    params: LabAccountParams,
    body: LabAccount,
    options: RequestOptions = {}
  ): Promise<LabAccount> {
    return this.request<LabAccount>("PATCH", LAB_ACCOUNT, accountPath(params), {}, options, body);
  }

  /** `DELETE .../labaccounts/{labAccountName}` — delete a lab account. */
  async labAccountsDelete(params: LabAccountParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", LAB_ACCOUNT, accountPath(params), {}, options);
  }

  /** `POST .../labaccounts/{labAccountName}/createLab` — create a lab in a lab account. */
  async labAccountsCreateLab(
    params: LabAccountParams,
    body: CreateLabProperties,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("POST", `${LAB_ACCOUNT}/createLab`, accountPath(params), {}, options, body);
  }

  /** `POST .../labaccounts/{labAccountName}/getRegionalAvailability`. */
  async labAccountsGetRegionalAvailability(
    params: LabAccountParams,
    options: RequestOptions = {}
  ): Promise<GetRegionalAvailabilityResponse> {
    return this.request<GetRegionalAvailabilityResponse>(
      "POST",
      `${LAB_ACCOUNT}/getRegionalAvailability`,
      accountPath(params),
      {},
      options
    );
  }

  /** `GET .../labaccounts/{labAccountName}/galleryimages` — list gallery images. */
  async galleryImagesList(
    params: LabAccountParams,
    query: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<PageOf<GalleryImage>> {
    return this.request<PageOf<GalleryImage>>(
      "GET",
      `${LAB_ACCOUNT}/galleryimages`,
      accountPath(params),
      listQuery(query),
      options
    );
  }

  /** `GET .../galleryimages/{galleryImageName}` — get a gallery image. */
  async galleryImagesGet(
    params: GalleryImageParams,
    query: { $expand?: string } = {},
    options: RequestOptions = {}
  ): Promise<GalleryImage> {
    return this.request<GalleryImage>("GET", GALLERY, galleryPath(params), { $expand: query.$expand }, options);
  }

  /** `PUT .../galleryimages/{galleryImageName}` — create or replace a gallery image. */
  async galleryImagesCreateOrUpdate(
    params: GalleryImageParams,
    body: GalleryImage,
    options: RequestOptions = {}
  ): Promise<GalleryImage> {
    return this.request<GalleryImage>("PUT", GALLERY, galleryPath(params), {}, options, body);
  }

  /** `PATCH .../galleryimages/{galleryImageName}` — modify gallery image properties. */
  async galleryImagesUpdate(
    params: GalleryImageParams,
    body: GalleryImage,
    options: RequestOptions = {}
  ): Promise<GalleryImage> {
    return this.request<GalleryImage>("PATCH", GALLERY, galleryPath(params), {}, options, body);
  }

  /** `DELETE .../galleryimages/{galleryImageName}` — delete a gallery image. */
  async galleryImagesDelete(params: GalleryImageParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", GALLERY, galleryPath(params), {}, options);
  }

  /** `GET .../labaccounts/{labAccountName}/labs` — list labs in a lab account. */
  async labsList(
    params: LabAccountParams,
    query: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<PageOf<Lab>> {
    return this.request<PageOf<Lab>>("GET", `${LAB_ACCOUNT}/labs`, accountPath(params), listQuery(query), options);
  }

  /** `GET .../labs/{labName}` — get lab. */
  async labsGet(
    params: LabParams,
    query: { $expand?: string } = {},
    options: RequestOptions = {}
  ): Promise<Lab> {
    return this.request<Lab>("GET", LAB, labPath(params), { $expand: query.$expand }, options);
  }

  /** `PUT .../labs/{labName}` — create or replace a lab. */
  async labsCreateOrUpdate(params: LabParams, body: Lab, options: RequestOptions = {}): Promise<Lab> {
    return this.request<Lab>("PUT", LAB, labPath(params), {}, options, body);
  }

  /** `PATCH .../labs/{labName}` — modify lab properties. */
  async labsUpdate(params: LabParams, body: Lab, options: RequestOptions = {}): Promise<Lab> {
    return this.request<Lab>("PATCH", LAB, labPath(params), {}, options, body);
  }

  /** `DELETE .../labs/{labName}` — delete a lab. */
  async labsDelete(params: LabParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", LAB, labPath(params), {}, options);
  }

  /** `POST .../labs/{labName}/addUsers` — add users to a lab. */
  async labsAddUsers(params: LabParams, body: AddUsersPayload, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${LAB}/addUsers`, labPath(params), {}, options, body);
  }

  /** `POST .../labs/{labName}/register` — register to a managed lab. */
  async labsRegister(params: LabParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${LAB}/register`, labPath(params), {}, options);
  }

  /** `GET .../labs/{labName}/environmentsettings` — list environment settings. */
  async environmentSettingsList(
    params: LabParams,
    query: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<PageOf<EnvironmentSetting>> {
    return this.request<PageOf<EnvironmentSetting>>(
      "GET",
      `${LAB}/environmentsettings`,
      labPath(params),
      listQuery(query),
      options
    );
  }

  /** `GET .../environmentsettings/{environmentSettingName}` — get environment setting. */
  async environmentSettingsGet(
    params: EnvironmentSettingParams,
    query: { $expand?: string } = {},
    options: RequestOptions = {}
  ): Promise<EnvironmentSetting> {
    return this.request<EnvironmentSetting>(
      "GET",
      ENV_SETTING,
      settingPath(params),
      { $expand: query.$expand },
      options
    );
  }

  /** `PUT .../environmentsettings/{environmentSettingName}` — create or replace a setting. */
  async environmentSettingsCreateOrUpdate(
    params: EnvironmentSettingParams,
    body: EnvironmentSetting,
    options: RequestOptions = {}
  ): Promise<EnvironmentSetting> {
    return this.request<EnvironmentSetting>("PUT", ENV_SETTING, settingPath(params), {}, options, body);
  }

  /** `PATCH .../environmentsettings/{environmentSettingName}` — modify a setting. */
  async environmentSettingsUpdate(
    params: EnvironmentSettingParams,
    body: EnvironmentSetting,
    options: RequestOptions = {}
  ): Promise<EnvironmentSetting> {
    return this.request<EnvironmentSetting>("PATCH", ENV_SETTING, settingPath(params), {}, options, body);
  }

  /** `DELETE .../environmentsettings/{environmentSettingName}` — delete a setting. */
  async environmentSettingsDelete(params: EnvironmentSettingParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", ENV_SETTING, settingPath(params), {}, options);
  }

  /** `POST .../environmentsettings/{environmentSettingName}/claimAny` — claim any environment. */
  async environmentSettingsClaimAny(params: EnvironmentSettingParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${ENV_SETTING}/claimAny`, settingPath(params), {}, options);
  }

  /** `POST .../environmentsettings/{environmentSettingName}/publish` — publish a setting. */
  async environmentSettingsPublish(
    params: EnvironmentSettingParams,
    body: PublishPayload,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("POST", `${ENV_SETTING}/publish`, settingPath(params), {}, options, body);
  }

  /** `POST .../environmentsettings/{environmentSettingName}/start` — start a template. */
  async environmentSettingsStart(params: EnvironmentSettingParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${ENV_SETTING}/start`, settingPath(params), {}, options);
  }

  /** `POST .../environmentsettings/{environmentSettingName}/stop` — stop a template. */
  async environmentSettingsStop(params: EnvironmentSettingParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${ENV_SETTING}/stop`, settingPath(params), {}, options);
  }

  /** `GET .../environmentsettings/{environmentSettingName}/environments` — list environments. */
  async environmentsList(
    params: EnvironmentSettingParams,
    query: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<PageOf<Environment>> {
    return this.request<PageOf<Environment>>(
      "GET",
      `${ENV_SETTING}/environments`,
      settingPath(params),
      listQuery(query),
      options
    );
  }

  /** `GET .../environments/{environmentName}` — get environment. */
  async environmentsGet(
    params: EnvironmentParams,
    query: { $expand?: string } = {},
    options: RequestOptions = {}
  ): Promise<Environment> {
    return this.request<Environment>("GET", ENV, environmentPath(params), { $expand: query.$expand }, options);
  }

  /** `PUT .../environments/{environmentName}` — create or replace an environment. */
  async environmentsCreateOrUpdate(
    params: EnvironmentParams,
    body: Environment,
    options: RequestOptions = {}
  ): Promise<Environment> {
    return this.request<Environment>("PUT", ENV, environmentPath(params), {}, options, body);
  }

  /** `PATCH .../environments/{environmentName}` — modify environment properties. */
  async environmentsUpdate(
    params: EnvironmentParams,
    body: Environment,
    options: RequestOptions = {}
  ): Promise<Environment> {
    return this.request<Environment>("PATCH", ENV, environmentPath(params), {}, options, body);
  }

  /** `DELETE .../environments/{environmentName}` — delete an environment. */
  async environmentsDelete(params: EnvironmentParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", ENV, environmentPath(params), {}, options);
  }

  /** `POST .../environments/{environmentName}/claim` — claim an environment. */
  async environmentsClaim(params: EnvironmentParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${ENV}/claim`, environmentPath(params), {}, options);
  }

  /** `POST .../environments/{environmentName}/resetPassword` — reset the environment password. */
  async environmentsResetPassword(
    params: EnvironmentParams,
    body: ResetPasswordPayload,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("POST", `${ENV}/resetPassword`, environmentPath(params), {}, options, body);
  }

  /** `POST .../environments/{environmentName}/start` — start an environment. */
  async environmentsStart(params: EnvironmentParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${ENV}/start`, environmentPath(params), {}, options);
  }

  /** `POST .../environments/{environmentName}/stop` — stop an environment. */
  async environmentsStop(params: EnvironmentParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${ENV}/stop`, environmentPath(params), {}, options);
  }

  /** `GET .../labs/{labName}/users` — list users in a lab. */
  async usersList(
    params: LabParams,
    query: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<PageOf<LabUser>> {
    return this.request<PageOf<LabUser>>("GET", LAB_USERS, labPath(params), listQuery(query), options);
  }

  /** `GET .../labs/{labName}/users/{userName}` — get user. */
  async usersGet(
    params: LabUserParams,
    query: { $expand?: string } = {},
    options: RequestOptions = {}
  ): Promise<LabUser> {
    return this.request<LabUser>(
      "GET",
      LAB_USER,
      { ...labPath(params), userName: params.userName },
      { $expand: query.$expand },
      options
    );
  }

  /** `PUT .../labs/{labName}/users/{userName}` — create or replace a user. */
  async usersCreateOrUpdate(
    params: LabUserParams,
    body: LabUser,
    options: RequestOptions = {}
  ): Promise<LabUser> {
    return this.request<LabUser>(
      "PUT",
      LAB_USER,
      { ...labPath(params), userName: params.userName },
      {},
      options,
      body
    );
  }

  /** `PATCH .../labs/{labName}/users/{userName}` — modify user properties. */
  async usersUpdate(params: LabUserParams, body: LabUser, options: RequestOptions = {}): Promise<LabUser> {
    return this.request<LabUser>(
      "PATCH",
      LAB_USER,
      { ...labPath(params), userName: params.userName },
      {},
      options,
      body
    );
  }

  /** `DELETE .../labs/{labName}/users/{userName}` — delete a user. */
  async usersDelete(params: LabUserParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", LAB_USER, { ...labPath(params), userName: params.userName }, {}, options);
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
