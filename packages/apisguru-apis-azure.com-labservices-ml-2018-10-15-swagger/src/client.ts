/**
 * Zero-dependency TypeScript SDK for the Azure Managed Labs API
 * (`apisguru-apis-azure.com-labservices-ml-2018-10-15-swagger`).
 *
 * Every operation is one row of {@link ROUTES}; the typed methods are bound
 * from that table at load time, so the runtime stays tiny.
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

import {
  assertJsonDepth,
  isSafePathTemplate,
  redactSecrets,
  sanitizeHeaderValue,
  sanitizeJsonPayload,
  sanitizePathParam,
  sanitizeQueryValue,
} from "./guard";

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

/** `[method, path, operationId, shape]`; shape letters: A path args, P params, B body, Q query. */
type Row = readonly [string, string, string, string];

const ROUTES: readonly Row[] = [
  ["GET", OPS, "ProviderOperations_List", ""],
  ["POST", `${GU}/getEnvironment`, "GlobalUsers_GetEnvironment", "ABQ"],
  ["POST", `${GU}/getOperationBatchStatus`, "GlobalUsers_GetOperationBatchStatus", "AB"],
  ["POST", `${GU}/getOperationStatus`, "GlobalUsers_GetOperationStatus", "AB"],
  ["POST", `${GU}/getPersonalPreferences`, "GlobalUsers_GetPersonalPreferences", "AB"],
  ["POST", `${GU}/listEnvironments`, "GlobalUsers_ListEnvironments", "AB"],
  ["POST", `${GU}/listLabs`, "GlobalUsers_ListLabs", "A"],
  ["POST", `${GU}/register`, "GlobalUsers_Register", "AB"],
  ["POST", `${GU}/resetPassword`, "GlobalUsers_ResetPassword", "AB"],
  ["POST", `${GU}/startEnvironment`, "GlobalUsers_StartEnvironment", "AB"],
  ["POST", `${GU}/stopEnvironment`, "GlobalUsers_StopEnvironment", "AB"],
  ["GET", `${SUB}${SVC}/labaccounts`, "LabAccounts_ListBySubscription", "AQ"],
  ["GET", `${SUB}${SVC}/locations/{locationName}/operations/{operationName}`, "Operations_Get", "A"],
  ["GET", `${RG}${SVC}/labaccounts`, "LabAccounts_ListByResourceGroup", "PQ"],
  ["DELETE", ACC, "LabAccounts_Delete", "P"],
  ["GET", ACC, "LabAccounts_Get", "PQ"],
  ["PATCH", ACC, "LabAccounts_Update", "PB"],
  ["PUT", ACC, "LabAccounts_CreateOrUpdate", "PB"],
  ["POST", `${ACC}/createLab`, "LabAccounts_CreateLab", "PB"],
  ["GET", `${ACC}/galleryimages`, "GalleryImages_List", "PQ"],
  ["DELETE", GAL, "GalleryImages_Delete", "P"],
  ["GET", GAL, "GalleryImages_Get", "PQ"],
  ["PATCH", GAL, "GalleryImages_Update", "PB"],
  ["PUT", GAL, "GalleryImages_CreateOrUpdate", "PB"],
  ["POST", `${ACC}/getRegionalAvailability`, "LabAccounts_GetRegionalAvailability", "P"],
  ["GET", `${ACC}/labs`, "Labs_List", "PQ"],
  ["DELETE", LAB, "Labs_Delete", "P"],
  ["GET", LAB, "Labs_Get", "PQ"],
  ["PATCH", LAB, "Labs_Update", "PB"],
  ["PUT", LAB, "Labs_CreateOrUpdate", "PB"],
  ["POST", `${LAB}/addUsers`, "Labs_AddUsers", "PB"],
  ["GET", `${LAB}/environmentsettings`, "EnvironmentSettings_List", "PQ"],
  ["DELETE", SET, "EnvironmentSettings_Delete", "P"],
  ["GET", SET, "EnvironmentSettings_Get", "PQ"],
  ["PATCH", SET, "EnvironmentSettings_Update", "PB"],
  ["PUT", SET, "EnvironmentSettings_CreateOrUpdate", "PB"],
  ["POST", `${SET}/claimAny`, "EnvironmentSettings_ClaimAny", "P"],
  ["GET", `${SET}/environments`, "Environments_List", "PQ"],
  ["DELETE", ENV, "Environments_Delete", "P"],
  ["GET", ENV, "Environments_Get", "PQ"],
  ["PATCH", ENV, "Environments_Update", "PB"],
  ["PUT", ENV, "Environments_CreateOrUpdate", "PB"],
  ["POST", `${ENV}/claim`, "Environments_Claim", "P"],
  ["POST", `${ENV}/resetPassword`, "Environments_ResetPassword", "PB"],
  ["POST", `${ENV}/start`, "Environments_Start", "P"],
  ["POST", `${ENV}/stop`, "Environments_Stop", "P"],
  ["POST", `${SET}/publish`, "EnvironmentSettings_Publish", "PB"],
  ["POST", `${SET}/start`, "EnvironmentSettings_Start", "P"],
  ["POST", `${SET}/stop`, "EnvironmentSettings_Stop", "P"],
  ["POST", `${LAB}/register`, "Labs_Register", "P"],
  ["GET", USERS, "Users_List", "PQ"],
  ["DELETE", USR, "Users_Delete", "P"],
  ["GET", USR, "Users_Get", "PQ"],
  ["PATCH", USR, "Users_Update", "PB"],
  ["PUT", USR, "Users_CreateOrUpdate", "PB"],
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
const RETRYABLE = [429, 502, 503, 504];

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
    const parsed: unknown = JSON.parse(text);
    assertJsonDepth(parsed);
    return parsed;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/** `LabAccounts_Get` becomes `labAccountsGet`. */
function methodName(operationId: string): string {
  const [head = "", ...rest] = operationId.split("_");
  return head.charAt(0).toLowerCase() + head.slice(1) + rest.join("");
}

/** Typed client for the Azure Managed Labs API. */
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
    if (base.username !== "" || base.password !== "") {
      throw new Error("Credentials in base URL are not allowed");
    }
    if (!isSafePathTemplate(pathTemplate)) {
      throw new Error("Unsafe path template");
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
    let url: URL;
    try {
      url = new URL(`${base.origin}${basePath}${relative}`);
    } catch {
      throw new Error("Invalid request URL");
    }
    if (url.origin !== base.origin || url.host !== base.host || url.protocol !== base.protocol) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, sanitizeQueryValue(String(value)));
      }
    }
    return url;
  }

  /** Execute one request with timeout, retry and auth handling. */
  async send<T>(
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
    const payload = body === undefined ? undefined : JSON.stringify(sanitizeJsonPayload(body));
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      let token = "";
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        token = (typeof this.accessToken === "function" ? await this.accessToken() : this.accessToken) ?? "";
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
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
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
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
        const message = error instanceof Error ? error.message : "Request failed";
        throw new Error(redactSecrets(message, [token]));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(redactSecrets(lastError.message, []));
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

/** Query shape accepted by the operations that support `$expand`. */
export interface ExpandQuery {
  readonly $expand?: string;
}

/** Typed surface of {@link OrchidClient}, bound from {@link ROUTES}. */
export interface OrchidClient {
  providerOperationsList(options?: RequestOptions): Promise<ProviderOperationResult>;
  globalUsersGetEnvironment(
    userName: string,
    body: EnvironmentOperationsPayload,
    query?: ExpandQuery,
    options?: RequestOptions
  ): Promise<GetEnvironmentResponse>;
  globalUsersGetOperationBatchStatus(
    userName: string,
    body: OperationBatchStatusPayload,
    options?: RequestOptions
  ): Promise<OperationBatchStatusResponse>;
  globalUsersGetOperationStatus(
    userName: string,
    body: OperationStatusPayload,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  globalUsersGetPersonalPreferences(
    userName: string,
    body: PersonalPreferencesOperationsPayload,
    options?: RequestOptions
  ): Promise<GetPersonalPreferencesResponse>;
  globalUsersListEnvironments(
    userName: string,
    body: ListEnvironmentsPayload,
    options?: RequestOptions
  ): Promise<ListEnvironmentsResponse>;
  globalUsersListLabs(userName: string, options?: RequestOptions): Promise<ListLabsResponse>;
  globalUsersRegister(userName: string, body: RegisterPayload, options?: RequestOptions): Promise<void>;
  globalUsersResetPassword(userName: string, body: ResetPasswordPayload, options?: RequestOptions): Promise<void>;
  globalUsersStartEnvironment(
    userName: string,
    body: EnvironmentOperationsPayload,
    options?: RequestOptions
  ): Promise<void>;
  globalUsersStopEnvironment(
    userName: string,
    body: EnvironmentOperationsPayload,
    options?: RequestOptions
  ): Promise<void>;
  labAccountsListBySubscription(
    subscriptionId: string,
    query?: ListQuery,
    options?: RequestOptions
  ): Promise<PageOf<LabAccount>>;
  labAccountsListByResourceGroup(
    params: ResourceGroupParams,
    query?: ListQuery,
    options?: RequestOptions
  ): Promise<PageOf<LabAccount>>;
  operationsGet(
    subscriptionId: string,
    locationName: string,
    operationName: string,
    options?: RequestOptions
  ): Promise<OperationResult>;
  labAccountsGet(params: LabAccountParams, query?: ExpandQuery, options?: RequestOptions): Promise<LabAccount>;
  labAccountsCreateOrUpdate(
    params: LabAccountParams,
    body: LabAccount,
    options?: RequestOptions
  ): Promise<LabAccount>;
  labAccountsUpdate(params: LabAccountParams, body: LabAccount, options?: RequestOptions): Promise<LabAccount>;
  labAccountsDelete(params: LabAccountParams, options?: RequestOptions): Promise<void>;
  labAccountsCreateLab(
    params: LabAccountParams,
    body: CreateLabProperties,
    options?: RequestOptions
  ): Promise<void>;
  labAccountsGetRegionalAvailability(
    params: LabAccountParams,
    options?: RequestOptions
  ): Promise<GetRegionalAvailabilityResponse>;
  galleryImagesList(
    params: LabAccountParams,
    query?: ListQuery,
    options?: RequestOptions
  ): Promise<PageOf<GalleryImage>>;
  galleryImagesGet(
    params: GalleryImageParams,
    query?: ExpandQuery,
    options?: RequestOptions
  ): Promise<GalleryImage>;
  galleryImagesCreateOrUpdate(
    params: GalleryImageParams,
    body: GalleryImage,
    options?: RequestOptions
  ): Promise<GalleryImage>;
  galleryImagesUpdate(
    params: GalleryImageParams,
    body: GalleryImage,
    options?: RequestOptions
  ): Promise<GalleryImage>;
  galleryImagesDelete(params: GalleryImageParams, options?: RequestOptions): Promise<void>;
  labsList(params: LabAccountParams, query?: ListQuery, options?: RequestOptions): Promise<PageOf<Lab>>;
  labsGet(params: LabParams, query?: ExpandQuery, options?: RequestOptions): Promise<Lab>;
  labsCreateOrUpdate(params: LabParams, body: Lab, options?: RequestOptions): Promise<Lab>;
  labsUpdate(params: LabParams, body: Lab, options?: RequestOptions): Promise<Lab>;
  labsDelete(params: LabParams, options?: RequestOptions): Promise<void>;
  labsAddUsers(params: LabParams, body: AddUsersPayload, options?: RequestOptions): Promise<void>;
  labsRegister(params: LabParams, options?: RequestOptions): Promise<void>;
  environmentSettingsList(
    params: LabParams,
    query?: ListQuery,
    options?: RequestOptions
  ): Promise<PageOf<EnvironmentSetting>>;
  environmentSettingsGet(
    params: EnvironmentSettingParams,
    query?: ExpandQuery,
    options?: RequestOptions
  ): Promise<EnvironmentSetting>;
  environmentSettingsCreateOrUpdate(
    params: EnvironmentSettingParams,
    body: EnvironmentSetting,
    options?: RequestOptions
  ): Promise<EnvironmentSetting>;
  environmentSettingsUpdate(
    params: EnvironmentSettingParams,
    body: EnvironmentSetting,
    options?: RequestOptions
  ): Promise<EnvironmentSetting>;
  environmentSettingsDelete(params: EnvironmentSettingParams, options?: RequestOptions): Promise<void>;
  environmentSettingsClaimAny(params: EnvironmentSettingParams, options?: RequestOptions): Promise<void>;
  environmentSettingsPublish(
    params: EnvironmentSettingParams,
    body: PublishPayload,
    options?: RequestOptions
  ): Promise<void>;
  environmentSettingsStart(params: EnvironmentSettingParams, options?: RequestOptions): Promise<void>;
  environmentSettingsStop(params: EnvironmentSettingParams, options?: RequestOptions): Promise<void>;
  environmentsList(
    params: EnvironmentSettingParams,
    query?: ListQuery,
    options?: RequestOptions
  ): Promise<PageOf<Environment>>;
  environmentsGet(
    params: EnvironmentParams,
    query?: ExpandQuery,
    options?: RequestOptions
  ): Promise<Environment>;
  environmentsCreateOrUpdate(
    params: EnvironmentParams,
    body: Environment,
    options?: RequestOptions
  ): Promise<Environment>;
  environmentsUpdate(
    params: EnvironmentParams,
    body: Environment,
    options?: RequestOptions
  ): Promise<Environment>;
  environmentsDelete(params: EnvironmentParams, options?: RequestOptions): Promise<void>;
  environmentsClaim(params: EnvironmentParams, options?: RequestOptions): Promise<void>;
  environmentsResetPassword(
    params: EnvironmentParams,
    body: ResetPasswordPayload,
    options?: RequestOptions
  ): Promise<void>;
  environmentsStart(params: EnvironmentParams, options?: RequestOptions): Promise<void>;
  environmentsStop(params: EnvironmentParams, options?: RequestOptions): Promise<void>;
  usersList(params: LabParams, query?: ListQuery, options?: RequestOptions): Promise<PageOf<LabUser>>;
  usersGet(params: LabUserParams, query?: ExpandQuery, options?: RequestOptions): Promise<LabUser>;
  usersCreateOrUpdate(params: LabUserParams, body: LabUser, options?: RequestOptions): Promise<LabUser>;
  usersUpdate(params: LabUserParams, body: LabUser, options?: RequestOptions): Promise<LabUser>;
  usersDelete(params: LabUserParams, options?: RequestOptions): Promise<void>;
}

const NAMES = (template: string): readonly string[] =>
  Array.from(template.matchAll(/\{([^}]+)\}/g), (match) => String(match[1]));

const proto = OrchidClient.prototype as unknown as Record<string, unknown>;

for (const [method, path, operationId, shape] of ROUTES) {
  const names = NAMES(path);
  proto[methodName(operationId)] = function dispatch(
    this: OrchidClient,
    ...args: readonly unknown[]
  ): Promise<unknown> {
    let index = 0;
    let pathParams: Record<string, PathValue> = {};
    if (shape.includes("P")) {
      pathParams = (args[index++] ?? {}) as Record<string, PathValue>;
    } else {
      for (const name of names) {
        pathParams[name] = args[index++] as PathValue;
      }
    }
    let body: unknown;
    if (shape.includes("B")) {
      body = args[index++];
    }
    const query = (shape.includes("Q") ? (args[index++] ?? {}) : {}) as Record<string, QueryValue>;
    const options = (args[index] ?? {}) as RequestOptions;
    return this.send(method, path, pathParams, query, options, body);
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
