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

const SVC = "/providers/Microsoft.LabServices";
const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const OPS = `${SVC}/operations`;
const ACC = `${RG}${SVC}/labaccounts/{labAccountName}`;
const LAB = `${ACC}/labs/{labName}`;
const SET = `${LAB}/environmentsettings/{environmentSettingName}`;
const ENV = `${SET}/environments/{environmentName}`;
const GAL = `${ACC}/galleryimages/{galleryImageName}`;
const USERS = `${LAB}/users`;
const USR = `${USERS}/{userName}`;
const GU = `${SVC}/users/{userName}`;

const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", OPS, "ProviderOperations_List"],
  ["POST", `${GU}/getEnvironment`, "GlobalUsers_GetEnvironment"],
  ["POST", `${GU}/getOperationBatchStatus`, "GlobalUsers_GetOperationBatchStatus"],
  ["POST", `${GU}/getOperationStatus`, "GlobalUsers_GetOperationStatus"],
  ["POST", `${GU}/getPersonalPreferences`, "GlobalUsers_GetPersonalPreferences"],
  ["POST", `${GU}/listEnvironments`, "GlobalUsers_ListEnvironments"],
  ["POST", `${GU}/listLabs`, "GlobalUsers_ListLabs"],
  ["POST", `${GU}/register`, "GlobalUsers_Register"],
  ["POST", `${GU}/resetPassword`, "GlobalUsers_ResetPassword"],
  ["POST", `${GU}/startEnvironment`, "GlobalUsers_StartEnvironment"],
  ["POST", `${GU}/stopEnvironment`, "GlobalUsers_StopEnvironment"],
  ["GET", `${SUB}${SVC}/labaccounts`, "LabAccounts_ListBySubscription"],
  ["GET", `${SUB}${SVC}/locations/{locationName}/operations/{operationName}`, "Operations_Get"],
  ["GET", `${RG}${SVC}/labaccounts`, "LabAccounts_ListByResourceGroup"],
  ["DELETE", ACC, "LabAccounts_Delete"],
  ["GET", ACC, "LabAccounts_Get"],
  ["PATCH", ACC, "LabAccounts_Update"],
  ["PUT", ACC, "LabAccounts_CreateOrUpdate"],
  ["POST", `${ACC}/createLab`, "LabAccounts_CreateLab"],
  ["GET", `${ACC}/galleryimages`, "GalleryImages_List"],
  ["DELETE", GAL, "GalleryImages_Delete"],
  ["GET", GAL, "GalleryImages_Get"],
  ["PATCH", GAL, "GalleryImages_Update"],
  ["PUT", GAL, "GalleryImages_CreateOrUpdate"],
  ["POST", `${ACC}/getRegionalAvailability`, "LabAccounts_GetRegionalAvailability"],
  ["GET", `${ACC}/labs`, "Labs_List"],
  ["DELETE", LAB, "Labs_Delete"],
  ["GET", LAB, "Labs_Get"],
  ["PATCH", LAB, "Labs_Update"],
  ["PUT", LAB, "Labs_CreateOrUpdate"],
  ["POST", `${LAB}/addUsers`, "Labs_AddUsers"],
  ["GET", `${LAB}/environmentsettings`, "EnvironmentSettings_List"],
  ["DELETE", SET, "EnvironmentSettings_Delete"],
  ["GET", SET, "EnvironmentSettings_Get"],
  ["PATCH", SET, "EnvironmentSettings_Update"],
  ["PUT", SET, "EnvironmentSettings_CreateOrUpdate"],
  ["POST", `${SET}/claimAny`, "EnvironmentSettings_ClaimAny"],
  ["GET", `${SET}/environments`, "Environments_List"],
  ["DELETE", ENV, "Environments_Delete"],
  ["GET", ENV, "Environments_Get"],
  ["PATCH", ENV, "Environments_Update"],
  ["PUT", ENV, "Environments_CreateOrUpdate"],
  ["POST", `${ENV}/claim`, "Environments_Claim"],
  ["POST", `${ENV}/resetPassword`, "Environments_ResetPassword"],
  ["POST", `${ENV}/start`, "Environments_Start"],
  ["POST", `${ENV}/stop`, "Environments_Stop"],
  ["POST", `${SET}/publish`, "EnvironmentSettings_Publish"],
  ["POST", `${SET}/start`, "EnvironmentSettings_Start"],
  ["POST", `${SET}/stop`, "EnvironmentSettings_Stop"],
  ["POST", `${LAB}/register`, "Labs_Register"],
  ["GET", USERS, "Users_List"],
  ["DELETE", USR, "Users_Delete"],
  ["GET", USR, "Users_Get"],
  ["PATCH", USR, "Users_Update"],
  ["PUT", USR, "Users_CreateOrUpdate"],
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
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.LabServices/operations` — list REST API operations. */
  async providerOperationsList(options: RequestOptions = {}): Promise<ProviderOperationResult> {
    return this.request<ProviderOperationResult>("GET", OPS, {}, {}, options);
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
      `${GU}/getEnvironment`,
      { userName },
      query,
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
      `${GU}/getOperationBatchStatus`,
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
      `${GU}/getOperationStatus`,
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
      `${GU}/getPersonalPreferences`,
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
      `${GU}/listEnvironments`,
      { userName },
      {},
      options,
      body
    );
  }

  /** `POST .../users/{userName}/listLabs` — list labs for the user. */
  async globalUsersListLabs(userName: string, options: RequestOptions = {}): Promise<ListLabsResponse> {
    return this.request<ListLabsResponse>("POST", `${GU}/listLabs`, { userName }, {}, options);
  }

  /** `POST .../users/{userName}/register` — register a user to a managed lab. */
  async globalUsersRegister(
    userName: string,
    body: RegisterPayload,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("POST", `${GU}/register`, { userName }, {}, options, body);
  }

  /** `POST .../users/{userName}/resetPassword` — reset the user password on an environment. */
  async globalUsersResetPassword(
    userName: string,
    body: ResetPasswordPayload,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("POST", `${GU}/resetPassword`, { userName }, {}, options, body);
  }

  /** `POST .../users/{userName}/startEnvironment` — start all resources of an environment. */
  async globalUsersStartEnvironment(
    userName: string,
    body: EnvironmentOperationsPayload,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("POST", `${GU}/startEnvironment`, { userName }, {}, options, body);
  }

  /** `POST .../users/{userName}/stopEnvironment` — stop all resources of an environment. */
  async globalUsersStopEnvironment(
    userName: string,
    body: EnvironmentOperationsPayload,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("POST", `${GU}/stopEnvironment`, { userName }, {}, options, body);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.LabServices/labaccounts`. */
  async labAccountsListBySubscription(
    subscriptionId: string,
    query: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<PageOf<LabAccount>> {
    return this.request<PageOf<LabAccount>>(
      "GET",
      `${SUB}${SVC}/labaccounts`,
      { subscriptionId },
      query,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts`. */
  async labAccountsListByResourceGroup(
    params: ResourceGroupParams,
    query: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<PageOf<LabAccount>> {
    return this.request<PageOf<LabAccount>>("GET", `${RG}${SVC}/labaccounts`, params, query, options);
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
      `${SUB}${SVC}/locations/{locationName}/operations/{operationName}`,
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
    return this.request<LabAccount>("GET", ACC, params, query, options);
  }

  /** `PUT .../labaccounts/{labAccountName}` — create or replace a lab account. */
  async labAccountsCreateOrUpdate(
    params: LabAccountParams,
    body: LabAccount,
    options: RequestOptions = {}
  ): Promise<LabAccount> {
    return this.request<LabAccount>("PUT", ACC, params, {}, options, body);
  }

  /** `PATCH .../labaccounts/{labAccountName}` — modify lab account properties. */
  async labAccountsUpdate(
    params: LabAccountParams,
    body: LabAccount,
    options: RequestOptions = {}
  ): Promise<LabAccount> {
    return this.request<LabAccount>("PATCH", ACC, params, {}, options, body);
  }

  /** `DELETE .../labaccounts/{labAccountName}` — delete a lab account. */
  async labAccountsDelete(params: LabAccountParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", ACC, params, {}, options);
  }

  /** `POST .../labaccounts/{labAccountName}/createLab` — create a lab in a lab account. */
  async labAccountsCreateLab(
    params: LabAccountParams,
    body: CreateLabProperties,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("POST", `${ACC}/createLab`, params, {}, options, body);
  }

  /** `POST .../labaccounts/{labAccountName}/getRegionalAvailability`. */
  async labAccountsGetRegionalAvailability(
    params: LabAccountParams,
    options: RequestOptions = {}
  ): Promise<GetRegionalAvailabilityResponse> {
    return this.request<GetRegionalAvailabilityResponse>(
      "POST",
      `${ACC}/getRegionalAvailability`,
      params,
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
    return this.request<PageOf<GalleryImage>>("GET", `${ACC}/galleryimages`, params, query, options);
  }

  /** `GET .../galleryimages/{galleryImageName}` — get a gallery image. */
  async galleryImagesGet(
    params: GalleryImageParams,
    query: { $expand?: string } = {},
    options: RequestOptions = {}
  ): Promise<GalleryImage> {
    return this.request<GalleryImage>("GET", GAL, params, query, options);
  }

  /** `PUT .../galleryimages/{galleryImageName}` — create or replace a gallery image. */
  async galleryImagesCreateOrUpdate(
    params: GalleryImageParams,
    body: GalleryImage,
    options: RequestOptions = {}
  ): Promise<GalleryImage> {
    return this.request<GalleryImage>("PUT", GAL, params, {}, options, body);
  }

  /** `PATCH .../galleryimages/{galleryImageName}` — modify gallery image properties. */
  async galleryImagesUpdate(
    params: GalleryImageParams,
    body: GalleryImage,
    options: RequestOptions = {}
  ): Promise<GalleryImage> {
    return this.request<GalleryImage>("PATCH", GAL, params, {}, options, body);
  }

  /** `DELETE .../galleryimages/{galleryImageName}` — delete a gallery image. */
  async galleryImagesDelete(params: GalleryImageParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", GAL, params, {}, options);
  }

  /** `GET .../labaccounts/{labAccountName}/labs` — list labs in a lab account. */
  async labsList(
    params: LabAccountParams,
    query: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<PageOf<Lab>> {
    return this.request<PageOf<Lab>>("GET", `${ACC}/labs`, params, query, options);
  }

  /** `GET .../labs/{labName}` — get lab. */
  async labsGet(
    params: LabParams,
    query: { $expand?: string } = {},
    options: RequestOptions = {}
  ): Promise<Lab> {
    return this.request<Lab>("GET", LAB, params, query, options);
  }

  /** `PUT .../labs/{labName}` — create or replace a lab. */
  async labsCreateOrUpdate(params: LabParams, body: Lab, options: RequestOptions = {}): Promise<Lab> {
    return this.request<Lab>("PUT", LAB, params, {}, options, body);
  }

  /** `PATCH .../labs/{labName}` — modify lab properties. */
  async labsUpdate(params: LabParams, body: Lab, options: RequestOptions = {}): Promise<Lab> {
    return this.request<Lab>("PATCH", LAB, params, {}, options, body);
  }

  /** `DELETE .../labs/{labName}` — delete a lab. */
  async labsDelete(params: LabParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", LAB, params, {}, options);
  }

  /** `POST .../labs/{labName}/addUsers` — add users to a lab. */
  async labsAddUsers(params: LabParams, body: AddUsersPayload, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${LAB}/addUsers`, params, {}, options, body);
  }

  /** `POST .../labs/{labName}/register` — register to a managed lab. */
  async labsRegister(params: LabParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${LAB}/register`, params, {}, options);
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
      params,
      query,
      options
    );
  }

  /** `GET .../environmentsettings/{environmentSettingName}` — get environment setting. */
  async environmentSettingsGet(
    params: EnvironmentSettingParams,
    query: { $expand?: string } = {},
    options: RequestOptions = {}
  ): Promise<EnvironmentSetting> {
    return this.request<EnvironmentSetting>("GET", SET, params, query, options);
  }

  /** `PUT .../environmentsettings/{environmentSettingName}` — create or replace a setting. */
  async environmentSettingsCreateOrUpdate(
    params: EnvironmentSettingParams,
    body: EnvironmentSetting,
    options: RequestOptions = {}
  ): Promise<EnvironmentSetting> {
    return this.request<EnvironmentSetting>("PUT", SET, params, {}, options, body);
  }

  /** `PATCH .../environmentsettings/{environmentSettingName}` — modify a setting. */
  async environmentSettingsUpdate(
    params: EnvironmentSettingParams,
    body: EnvironmentSetting,
    options: RequestOptions = {}
  ): Promise<EnvironmentSetting> {
    return this.request<EnvironmentSetting>("PATCH", SET, params, {}, options, body);
  }

  /** `DELETE .../environmentsettings/{environmentSettingName}` — delete a setting. */
  async environmentSettingsDelete(params: EnvironmentSettingParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", SET, params, {}, options);
  }

  /** `POST .../environmentsettings/{environmentSettingName}/claimAny` — claim any environment. */
  async environmentSettingsClaimAny(params: EnvironmentSettingParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${SET}/claimAny`, params, {}, options);
  }

  /** `POST .../environmentsettings/{environmentSettingName}/publish` — publish a setting. */
  async environmentSettingsPublish(
    params: EnvironmentSettingParams,
    body: PublishPayload,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("POST", `${SET}/publish`, params, {}, options, body);
  }

  /** `POST .../environmentsettings/{environmentSettingName}/start` — start a template. */
  async environmentSettingsStart(params: EnvironmentSettingParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${SET}/start`, params, {}, options);
  }

  /** `POST .../environmentsettings/{environmentSettingName}/stop` — stop a template. */
  async environmentSettingsStop(params: EnvironmentSettingParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${SET}/stop`, params, {}, options);
  }

  /** `GET .../environmentsettings/{environmentSettingName}/environments` — list environments. */
  async environmentsList(
    params: EnvironmentSettingParams,
    query: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<PageOf<Environment>> {
    return this.request<PageOf<Environment>>("GET", `${SET}/environments`, params, query, options);
  }

  /** `GET .../environments/{environmentName}` — get environment. */
  async environmentsGet(
    params: EnvironmentParams,
    query: { $expand?: string } = {},
    options: RequestOptions = {}
  ): Promise<Environment> {
    return this.request<Environment>("GET", ENV, params, query, options);
  }

  /** `PUT .../environments/{environmentName}` — create or replace an environment. */
  async environmentsCreateOrUpdate(
    params: EnvironmentParams,
    body: Environment,
    options: RequestOptions = {}
  ): Promise<Environment> {
    return this.request<Environment>("PUT", ENV, params, {}, options, body);
  }

  /** `PATCH .../environments/{environmentName}` — modify environment properties. */
  async environmentsUpdate(
    params: EnvironmentParams,
    body: Environment,
    options: RequestOptions = {}
  ): Promise<Environment> {
    return this.request<Environment>("PATCH", ENV, params, {}, options, body);
  }

  /** `DELETE .../environments/{environmentName}` — delete an environment. */
  async environmentsDelete(params: EnvironmentParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", ENV, params, {}, options);
  }

  /** `POST .../environments/{environmentName}/claim` — claim an environment. */
  async environmentsClaim(params: EnvironmentParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${ENV}/claim`, params, {}, options);
  }

  /** `POST .../environments/{environmentName}/resetPassword` — reset the environment password. */
  async environmentsResetPassword(
    params: EnvironmentParams,
    body: ResetPasswordPayload,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("POST", `${ENV}/resetPassword`, params, {}, options, body);
  }

  /** `POST .../environments/{environmentName}/start` — start an environment. */
  async environmentsStart(params: EnvironmentParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${ENV}/start`, params, {}, options);
  }

  /** `POST .../environments/{environmentName}/stop` — stop an environment. */
  async environmentsStop(params: EnvironmentParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${ENV}/stop`, params, {}, options);
  }

  /** `GET .../labs/{labName}/users` — list users in a lab. */
  async usersList(
    params: LabParams,
    query: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<PageOf<LabUser>> {
    return this.request<PageOf<LabUser>>("GET", USERS, params, query, options);
  }

  /** `GET .../labs/{labName}/users/{userName}` — get user. */
  async usersGet(
    params: LabUserParams,
    query: { $expand?: string } = {},
    options: RequestOptions = {}
  ): Promise<LabUser> {
    return this.request<LabUser>("GET", USR, params, query, options);
  }

  /** `PUT .../labs/{labName}/users/{userName}` — create or replace a user. */
  async usersCreateOrUpdate(
    params: LabUserParams,
    body: LabUser,
    options: RequestOptions = {}
  ): Promise<LabUser> {
    return this.request<LabUser>("PUT", USR, params, {}, options, body);
  }

  /** `PATCH .../labs/{labName}/users/{userName}` — modify user properties. */
  async usersUpdate(params: LabUserParams, body: LabUser, options: RequestOptions = {}): Promise<LabUser> {
    return this.request<LabUser>("PATCH", USR, params, {}, options, body);
  }

  /** `DELETE .../labs/{labName}/users/{userName}` — delete a user. */
  async usersDelete(params: LabUserParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", USR, params, {}, options);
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
    pathParams: object,
    query: object,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams as Record<string, PathValue>, {
      ...(query as Record<string, QueryValue>),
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
