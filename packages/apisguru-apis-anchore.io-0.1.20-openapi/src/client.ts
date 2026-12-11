/**
 * Zero-dependency TypeScript SDK for the Anchore Engine API
 * (`apisguru-apis-anchore.io-0.1.20-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 *
 * Every operation is declared exactly once, in the {@link ROUTES} table, and
 * the typed methods dispatch through that table by index. That keeps each path
 * string in the minified bundle a single time instead of once per method.
 *
 * All untrusted values (path parameters, query keys/values, header names/values,
 * JSON bodies) are validated by `./security` before they reach the network.
 */
import {
  assertMaxDepth,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJsonValue,
  sanitizeQueryKey,
  sanitizeQueryValue,
  substitutePathParams,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** `[method, path, operationId]` tuple describing one OpenAPI operation. */
type Route = readonly [method: string, path: string, operationId: string];

/**
 * Single source of truth for the API surface: 100% of the operations defined in
 * the OpenAPI document. Route `n` backs the `n`-th method of {@link OrchidClient}.
 */
const ROUTES: readonly Route[] = [
  ["GET", "/", "ping"],
  ["GET", "/account", "get_users_account"],
  ["GET", "/accounts", "list_accounts"],
  ["POST", "/accounts", "create_account"],
  ["GET", "/accounts/{accountname}", "get_account"],
  ["DELETE", "/accounts/{accountname}", "delete_account"],
  ["PUT", "/accounts/{accountname}/state", "update_account_state"],
  ["GET", "/accounts/{accountname}/users", "list_users"],
  ["POST", "/accounts/{accountname}/users", "create_user"],
  ["GET", "/accounts/{accountname}/users/{username}", "get_account_user"],
  ["DELETE", "/accounts/{accountname}/users/{username}", "delete_user"],
  ["GET", "/accounts/{accountname}/users/{username}/credentials", "list_user_credentials"],
  ["POST", "/accounts/{accountname}/users/{username}/credentials", "create_user_credential"],
  ["DELETE", "/accounts/{accountname}/users/{username}/credentials", "delete_user_credential"],
  ["GET", "/archives", "list_archives"],
  ["GET", "/archives/images", "list_analysis_archive"],
  ["POST", "/archives/images", "archive_image_analysis"],
  ["GET", "/archives/images/{imageDigest}", "get_archived_analysis"],
  ["DELETE", "/archives/images/{imageDigest}", "delete_archived_analysis"],
  ["GET", "/archives/rules", "list_analysis_archive_rules"],
  ["POST", "/archives/rules", "create_analysis_archive_rule"],
  ["GET", "/archives/rules/{ruleId}", "get_analysis_archive_rule"],
  ["DELETE", "/archives/rules/{ruleId}", "delete_analysis_archive_rule"],
  ["GET", "/event_types", "list_event_types"],
  ["GET", "/events", "list_events"],
  ["DELETE", "/events", "delete_events"],
  ["GET", "/events/{eventId}", "get_event"],
  ["DELETE", "/events/{eventId}", "delete_event"],
  ["GET", "/health", "health_check"],
  ["GET", "/images", "list_images"],
  ["POST", "/images", "add_image"],
  ["DELETE", "/images", "delete_images_async"],
  ["GET", "/images/by_id/{imageId}", "get_image_by_imageId"],
  ["DELETE", "/images/by_id/{imageId}", "delete_image_by_imageId"],
  ["GET", "/images/by_id/{imageId}/check", "get_image_policy_check_by_imageId"],
  ["GET", "/images/by_id/{imageId}/content", "list_image_content_by_imageid"],
  ["GET", "/images/by_id/{imageId}/content/files", "get_image_content_by_type_imageId_files"],
  ["GET", "/images/by_id/{imageId}/content/java", "get_image_content_by_type_imageId_javapackage"],
  ["GET", "/images/by_id/{imageId}/content/{ctype}", "get_image_content_by_type_imageId"],
  ["GET", "/images/by_id/{imageId}/vuln", "get_image_vulnerability_types_by_imageId"],
  ["GET", "/images/by_id/{imageId}/vuln/{vtype}", "get_image_vulnerabilities_by_type_imageId"],
  ["GET", "/images/{imageDigest}", "get_image"],
  ["DELETE", "/images/{imageDigest}", "delete_image"],
  ["GET", "/images/{imageDigest}/artifacts/file_content_search", "list_file_content_search_results"],
  ["GET", "/images/{imageDigest}/artifacts/retrieved_files", "list_retrieved_files"],
  ["GET", "/images/{imageDigest}/artifacts/secret_search", "list_secret_search_results"],
  ["GET", "/images/{imageDigest}/check", "get_image_policy_check"],
  ["GET", "/images/{imageDigest}/content", "list_image_content"],
  ["GET", "/images/{imageDigest}/content/files", "get_image_content_by_type_files"],
  ["GET", "/images/{imageDigest}/content/java", "get_image_content_by_type_javapackage"],
  ["GET", "/images/{imageDigest}/content/malware", "get_image_content_by_type_malware"],
  ["GET", "/images/{imageDigest}/content/{ctype}", "get_image_content_by_type"],
  ["GET", "/images/{imageDigest}/metadata", "list_image_metadata"],
  ["GET", "/images/{imageDigest}/metadata/{mtype}", "get_image_metadata_by_type"],
  ["GET", "/images/{imageDigest}/sboms/native", "get_image_sbom_native"],
  ["GET", "/images/{imageDigest}/vuln", "get_image_vulnerability_types"],
  ["GET", "/images/{imageDigest}/vuln/{vtype}", "get_image_vulnerabilities_by_type"],
  ["POST", "/import/images", "import_image_archive"],
  ["GET", "/imports/images", "list_operations"],
  ["POST", "/imports/images", "create_operation"],
  ["GET", "/imports/images/{operation_id}", "get_operation"],
  ["DELETE", "/imports/images/{operation_id}", "invalidate_operation"],
  ["GET", "/imports/images/{operation_id}/dockerfile", "list_import_dockerfiles"],
  ["POST", "/imports/images/{operation_id}/dockerfile", "import_image_dockerfile"],
  ["GET", "/imports/images/{operation_id}/image_config", "list_import_image_configs"],
  ["POST", "/imports/images/{operation_id}/image_config", "import_image_config"],
  ["GET", "/imports/images/{operation_id}/manifest", "list_import_image_manifests"],
  ["POST", "/imports/images/{operation_id}/manifest", "import_image_manifest"],
  ["GET", "/imports/images/{operation_id}/packages", "list_import_packages"],
  ["POST", "/imports/images/{operation_id}/packages", "import_image_packages"],
  ["GET", "/imports/images/{operation_id}/parent_manifest", "list_import_parent_manifests"],
  ["POST", "/imports/images/{operation_id}/parent_manifest", "import_image_parent_manifest"],
  ["POST", "/oauth/token", "get_oauth_token"],
  ["GET", "/policies", "list_policies"],
  ["POST", "/policies", "add_policy"],
  ["GET", "/policies/{policyId}", "get_policy"],
  ["PUT", "/policies/{policyId}", "update_policy"],
  ["DELETE", "/policies/{policyId}", "delete_policy"],
  ["GET", "/query/images/by_package", "query_images_by_package"],
  ["GET", "/query/images/by_vulnerability", "query_images_by_vulnerability"],
  ["GET", "/query/vulnerabilities", "query_vulnerabilities"],
  ["GET", "/registries", "list_registries"],
  ["POST", "/registries", "create_registry"],
  ["GET", "/registries/{registry}", "get_registry"],
  ["PUT", "/registries/{registry}", "update_registry"],
  ["DELETE", "/registries/{registry}", "delete_registry"],
  ["POST", "/repositories", "add_repository"],
  ["GET", "/status", "get_status"],
  ["GET", "/subscriptions", "list_subscriptions"],
  ["POST", "/subscriptions", "add_subscription"],
  ["GET", "/subscriptions/{subscriptionId}", "get_subscription"],
  ["PUT", "/subscriptions/{subscriptionId}", "update_subscription"],
  ["DELETE", "/subscriptions/{subscriptionId}", "delete_subscription"],
  ["GET", "/summaries/imagetags", "list_imagetags"],
  ["GET", "/system", "get_service_detail"],
  ["GET", "/system/error_codes", "describe_error_codes"],
  ["GET", "/system/feeds", "get_system_feeds"],
  ["POST", "/system/feeds", "post_system_feeds"],
  ["PUT", "/system/feeds/{feed}", "toggle_feed_enabled"],
  ["DELETE", "/system/feeds/{feed}", "delete_feed"],
  ["PUT", "/system/feeds/{feed}/{group}", "toggle_group_enabled"],
  ["DELETE", "/system/feeds/{feed}/{group}", "delete_feed_group"],
  ["GET", "/system/policy_spec", "describe_policy"],
  ["GET", "/system/services", "list_services"],
  ["GET", "/system/services/{servicename}", "get_services_by_name"],
  ["GET", "/system/services/{servicename}/{hostid}", "get_services_by_name_and_host"],
  ["DELETE", "/system/services/{servicename}/{hostid}", "delete_service"],
  ["POST", "/system/webhooks/{webhook_type}/test", "test_webhook"],
  ["GET", "/user", "get_user"],
  ["GET", "/user/credentials", "get_credentials"],
  ["POST", "/user/credentials", "add_credential"],
  ["GET", "/version", "version_check"],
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
export type QueryValue = string | number | boolean | readonly (string | number | boolean)[] | null | undefined;

/** Arbitrary JSON object returned by most Anchore operations. */
export type JsonObject = Record<string, unknown>;

/** Path parameter values substituted into `{placeholder}` segments. */
export type PathParams = Record<string, string | number | boolean>;

/** Parameters shared by every operation. */
export interface RequestParams {
  /** Query string parameters; arrays are joined with commas (OpenAPI `form`/`explode=false`). */
  query?: Record<string, QueryValue>;
  /** Path parameters substituted into `{placeholder}` segments. */
  pathParams?: PathParams;
  /** JSON request body. */
  body?: unknown;
  /** Raw request body, used instead of `body` (e.g. text, form data or binary content). */
  rawBody?: BodyInit;
  /** Content type for `rawBody` or `body` (defaults to `application/json` for `body`). */
  contentType?: string;
  /** Extra headers for this call. */
  headers?: Record<string, string>;
  /** Caller abort signal. */
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Optional basic-auth username. */
  username?: string;
  /** Optional basic-auth password paired with {@link ClientOptions.username}. */
  password?: string;
  /** Default account scope sent as the `x-anchore-account` header. */
  account?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound for a single retry delay in milliseconds (default 2000). */
  maxDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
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

const DEFAULT_BASE_URL = "https://engine.anchore.io/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function abortError(): Error {
  const error = new Error("The operation was aborted");
  error.name = "AbortError";
  return error;
}

/**
 * Parse a `Retry-After` header, which is either delta-seconds or an HTTP date.
 * Returns milliseconds, or `null` when the header is absent or unparseable.
 */
export function parseRetryAfter(value: string | null): number | null {
  if (value === null) {
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return seconds * 1000;
  }
  const timestamp = Date.parse(trimmed);
  if (Number.isNaN(timestamp)) {
    return null;
  }
  return Math.max(0, timestamp - Date.now());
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

/**
 * Typed client for the Anchore Engine API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.ANCHORE_TOKEN });
 * const status = await client.getStatus();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly basicAuth: string | undefined;
  private readonly account: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.account = options.account;
    this.basicAuth =
      options.username === undefined ? undefined : `Basic ${btoa(`${options.username}:${options.password ?? ""}`)}`;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a path template, substituting path and query
   * params. Path segments and query keys/values are validated first, and the
   * final origin is compared with the configured base origin (SSRF guard).
   */
  buildUrl(pathTemplate: string, pathParams?: PathParams, query?: Record<string, QueryValue>): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username.length > 0 || base.password.length > 0) {
      throw new Error("Credentials in the base URL are rejected");
    }
    const resolved = substitutePathParams(pathTemplate, pathParams);
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin || url.host !== base.host || url.protocol !== base.protocol) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null) continue;
      const safeKey = sanitizeQueryKey(key);
      if (Array.isArray(value)) {
        if (value.length === 0) continue;
        url.searchParams.set(safeKey, sanitizeQueryValue(value.map((entry) => String(entry)).join(",")));
        continue;
      }
      url.searchParams.set(safeKey, sanitizeQueryValue(String(value)));
    }
    return url;
  }

  /** Low-level request helper used by every typed method. */
  async request<T>(method: string, pathTemplate: string, params: RequestParams = {}): Promise<T> {
    const url = this.buildUrl(pathTemplate, params.pathParams, params.query);
    if (params.body !== undefined) {
      assertMaxDepth(params.body);
      sanitizeJsonValue(params.body);
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (params.signal?.aborted) {
        throw abortError();
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      params.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(params.headers ?? {})) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        if (this.token) headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.token}`));
        else if (this.basicAuth) headers.set("Authorization", this.basicAuth);
        if (this.account) headers.set("x-anchore-account", sanitizeHeaderValue(this.account));
        headers.set("Accept", "application/json");

        let body: BodyInit | undefined = params.rawBody;
        if (body === undefined && params.body !== undefined) {
          headers.set("Content-Type", params.contentType ?? "application/json");
          body = JSON.stringify(params.body);
        } else if (body !== undefined && params.contentType) {
          headers.set("Content-Type", sanitizeHeaderValue(params.contentType));
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) init.body = body;

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${redactSecrets(pathTemplate)}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (params.signal?.aborted) {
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
        params.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${redactSecrets(pathTemplate)}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfterMs = parseRetryAfter(response.headers.get("Retry-After"));
    if (retryAfterMs !== null && retryAfterMs > 0) {
      return Math.min(retryAfterMs, this.maxDelayMs);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** Dispatch route `n` of {@link ROUTES}, merging positional path values. */
  private op<T>(n: number, params: RequestParams = {}, pathValues?: PathParams): Promise<T> {
    const route = ROUTES[n];
    if (!route) {
      throw new Error(`Unknown route index: ${n}`);
    }
    const [method, path] = route;
    return this.request<T>(
      method,
      path,
      pathValues ? { ...params, pathParams: { ...pathValues, ...params.pathParams } } : params
    );
  }

  /** `GET /` — simple status check. */
  ping(params: RequestParams = {}): Promise<string> {
    return this.op<string>(0, params);
  }

  /** `GET /account` — account of the authenticated user. */
  getUsersAccount(params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(1, params);
  }

  /** `GET /accounts` — list account summaries. */
  listAccounts(params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(2, params);
  }

  /** `POST /accounts` — create a new account. */
  createAccount(body: JsonObject, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(3, { ...params, body });
  }

  /** `GET /accounts/{accountname}` — get a single account. */
  getAccount(accountname: string, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(4, params, { accountname });
  }

  /** `DELETE /accounts/{accountname}` — delete an account. */
  deleteAccount(accountname: string, params: RequestParams = {}): Promise<void> {
    return this.op<void>(5, params, { accountname });
  }

  /** `PUT /accounts/{accountname}/state` — enable or disable an account. */
  updateAccountState(accountname: string, body: JsonObject, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(6, { ...params, body }, { accountname });
  }

  /** `GET /accounts/{accountname}/users` — list users of an account. */
  listUsers(accountname: string, params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(7, params, { accountname });
  }

  /** `POST /accounts/{accountname}/users` — create a user in an account. */
  createUser(accountname: string, body: JsonObject, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(8, { ...params, body }, { accountname });
  }

  /** `GET /accounts/{accountname}/users/{username}` — get a user. */
  getAccountUser(accountname: string, username: string, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(9, params, { accountname, username });
  }

  /** `DELETE /accounts/{accountname}/users/{username}` — delete a user. */
  deleteUser(accountname: string, username: string, params: RequestParams = {}): Promise<void> {
    return this.op<void>(10, params, { accountname, username });
  }

  /** `GET /accounts/{accountname}/users/{username}/credentials` — list credentials. */
  listUserCredentials(accountname: string, username: string, params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(11, params, { accountname, username });
  }

  /** `POST /accounts/{accountname}/users/{username}/credentials` — add or replace a credential. */
  createUserCredential(
    accountname: string,
    username: string,
    body: JsonObject,
    params: RequestParams = {}
  ): Promise<JsonObject> {
    return this.op<JsonObject>(12, { ...params, body }, { accountname, username });
  }

  /** `DELETE /accounts/{accountname}/users/{username}/credentials` — delete a credential by type. */
  deleteUserCredential(
    accountname: string,
    username: string,
    credentialType: string,
    params: RequestParams = {}
  ): Promise<void> {
    return this.op<void>(
      13,
      { ...params, query: { ...params.query, credential_type: credentialType } },
      { accountname, username }
    );
  }

  /** `GET /archives` — archive summary. */
  listArchives(params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(14, params);
  }

  /** `GET /archives/images` — list archived image analyses. */
  listAnalysisArchive(params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(15, params);
  }

  /** `POST /archives/images` — archive a set of image analyses. */
  archiveImageAnalysis(body: string[], params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(16, { ...params, body });
  }

  /** `GET /archives/images/{imageDigest}` — get one archived analysis. */
  getArchivedAnalysis(imageDigest: string, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(17, params, { imageDigest });
  }

  /** `DELETE /archives/images/{imageDigest}` — delete an archived analysis. */
  deleteArchivedAnalysis(imageDigest: string, params: RequestParams = {}): Promise<void> {
    return this.op<void>(18, params, { imageDigest });
  }

  /** `GET /archives/rules` — list archive transition rules. */
  listAnalysisArchiveRules(params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(19, params);
  }

  /** `POST /archives/rules` — create an archive transition rule. */
  createAnalysisArchiveRule(body: JsonObject, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(20, { ...params, body });
  }

  /** `GET /archives/rules/{ruleId}` — get an archive transition rule. */
  getAnalysisArchiveRule(ruleId: string, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(21, params, { ruleId });
  }

  /** `DELETE /archives/rules/{ruleId}` — delete an archive transition rule. */
  deleteAnalysisArchiveRule(ruleId: string, params: RequestParams = {}): Promise<void> {
    return this.op<void>(22, params, { ruleId });
  }

  /** `GET /event_types` — list event types in category hierarchy. */
  listEventTypes(params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(23, params);
  }

  /** `GET /events` — paginated event listing. */
  listEvents(params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(24, params);
  }

  /** `DELETE /events` — delete events matching the filters. */
  deleteEvents(params: RequestParams = {}): Promise<string[]> {
    return this.op<string[]>(25, params);
  }

  /** `GET /events/{eventId}` — get a single event. */
  getEvent(eventId: string, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(26, params, { eventId });
  }

  /** `DELETE /events/{eventId}` — delete a single event. */
  deleteEvent(eventId: string, params: RequestParams = {}): Promise<void> {
    return this.op<void>(27, params, { eventId });
  }

  /** `GET /health` — health check. */
  healthCheck(params: RequestParams = {}): Promise<void> {
    return this.op<void>(28, params);
  }

  /** `GET /images` — list visible images. */
  listImages(params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(29, params);
  }

  /** `POST /images` — submit an image for analysis. */
  addImage(body: JsonObject, params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(30, { ...params, body });
  }

  /** `DELETE /images` — bulk mark images for deletion. */
  deleteImagesAsync(imageDigests: string[], params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(31, { ...params, query: { ...params.query, imageDigests } });
  }

  /** `GET /images/by_id/{imageId}` — lookup an image by docker image id. */
  getImageByImageId(imageId: string, params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(32, params, { imageId });
  }

  /** `DELETE /images/by_id/{imageId}` — delete an image by docker image id. */
  deleteImageByImageId(imageId: string, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(33, params, { imageId });
  }

  /** `GET /images/by_id/{imageId}/check` — policy evaluation by image id. */
  getImagePolicyCheckByImageId(imageId: string, tag: string, params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(34, { ...params, query: { ...params.query, tag } }, { imageId });
  }

  /** `GET /images/by_id/{imageId}/content` — list image content types by id. */
  listImageContentByImageid(imageId: string, params: RequestParams = {}): Promise<string[]> {
    return this.op<string[]>(35, params, { imageId });
  }

  /** `GET /images/by_id/{imageId}/content/files` — file content by image id. */
  getImageContentByTypeImageIdFiles(imageId: string, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(36, params, { imageId });
  }

  /** `GET /images/by_id/{imageId}/content/java` — java package content by image id. */
  getImageContentByTypeImageIdJavapackage(imageId: string, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(37, params, { imageId });
  }

  /** `GET /images/by_id/{imageId}/content/{ctype}` — content by type and image id. */
  getImageContentByTypeImageId(ctype: string, imageId: string, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(38, params, { imageId, ctype });
  }

  /** `GET /images/by_id/{imageId}/vuln` — vulnerability types by image id. */
  getImageVulnerabilityTypesByImageId(imageId: string, params: RequestParams = {}): Promise<string[]> {
    return this.op<string[]>(39, params, { imageId });
  }

  /** `GET /images/by_id/{imageId}/vuln/{vtype}` — vulnerabilities by type and image id. */
  getImageVulnerabilitiesByTypeImageId(
    vtype: string,
    imageId: string,
    params: RequestParams = {}
  ): Promise<JsonObject> {
    return this.op<JsonObject>(40, params, { imageId, vtype });
  }

  /** `GET /images/{imageDigest}` — image metadata. */
  getImage(imageDigest: string, params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(41, params, { imageDigest });
  }

  /** `DELETE /images/{imageDigest}` — delete an image analysis. */
  deleteImage(imageDigest: string, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(42, params, { imageDigest });
  }

  /** `GET /images/{imageDigest}/artifacts/file_content_search` — file content search results. */
  listFileContentSearchResults(imageDigest: string, params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(43, params, { imageDigest });
  }

  /** `GET /images/{imageDigest}/artifacts/retrieved_files` — retrieved files. */
  listRetrievedFiles(imageDigest: string, params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(44, params, { imageDigest });
  }

  /** `GET /images/{imageDigest}/artifacts/secret_search` — secret search results. */
  listSecretSearchResults(imageDigest: string, params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(45, params, { imageDigest });
  }

  /** `GET /images/{imageDigest}/check` — policy evaluation by digest. */
  getImagePolicyCheck(imageDigest: string, tag: string, params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(46, { ...params, query: { ...params.query, tag } }, { imageDigest });
  }

  /** `GET /images/{imageDigest}/content` — list image content types. */
  listImageContent(imageDigest: string, params: RequestParams = {}): Promise<string[]> {
    return this.op<string[]>(47, params, { imageDigest });
  }

  /** `GET /images/{imageDigest}/content/files` — file content. */
  getImageContentByTypeFiles(imageDigest: string, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(48, params, { imageDigest });
  }

  /** `GET /images/{imageDigest}/content/java` — java package content. */
  getImageContentByTypeJavapackage(imageDigest: string, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(49, params, { imageDigest });
  }

  /** `GET /images/{imageDigest}/content/malware` — malware scan content. */
  getImageContentByTypeMalware(imageDigest: string, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(50, params, { imageDigest });
  }

  /** `GET /images/{imageDigest}/content/{ctype}` — content by type. */
  getImageContentByType(ctype: string, imageDigest: string, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(51, params, { imageDigest, ctype });
  }

  /** `GET /images/{imageDigest}/metadata` — list metadata types. */
  listImageMetadata(imageDigest: string, params: RequestParams = {}): Promise<string[]> {
    return this.op<string[]>(52, params, { imageDigest });
  }

  /** `GET /images/{imageDigest}/metadata/{mtype}` — metadata by type. */
  getImageMetadataByType(mtype: string, imageDigest: string, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(53, params, { imageDigest, mtype });
  }

  /** `GET /images/{imageDigest}/sboms/native` — native Anchore SBOM. */
  getImageSbomNative(imageDigest: string, params: RequestParams = {}): Promise<string> {
    return this.op<string>(54, params, { imageDigest });
  }

  /** `GET /images/{imageDigest}/vuln` — vulnerability types. */
  getImageVulnerabilityTypes(imageDigest: string, params: RequestParams = {}): Promise<string[]> {
    return this.op<string[]>(55, params, { imageDigest });
  }

  /** `GET /images/{imageDigest}/vuln/{vtype}` — vulnerabilities by type. */
  getImageVulnerabilitiesByType(
    vtype: string,
    imageDigest: string,
    params: RequestParams = {}
  ): Promise<JsonObject> {
    return this.op<JsonObject>(56, params, { imageDigest, vtype });
  }

  /** `POST /import/images` — import an anchore image tar.gz archive (deprecated route). */
  importImageArchive(archiveFile: Blob, params: RequestParams = {}): Promise<JsonObject[]> {
    const form = new FormData();
    form.set("archive_file", archiveFile, "archive.tar.gz");
    return this.op<JsonObject[]>(57, { ...params, rawBody: form });
  }

  /** `GET /imports/images` — list in-progress imports. */
  listOperations(params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(58, params);
  }

  /** `POST /imports/images` — begin an image import operation. */
  createOperation(params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(59, params);
  }

  /** `GET /imports/images/{operation_id}` — get one import operation. */
  getOperation(operationId: string, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(60, params, { operation_id: operationId });
  }

  /** `DELETE /imports/images/{operation_id}` — invalidate an import operation. */
  invalidateOperation(operationId: string, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(61, params, { operation_id: operationId });
  }

  /** `GET /imports/images/{operation_id}/dockerfile` — list uploaded dockerfiles. */
  listImportDockerfiles(operationId: string, params: RequestParams = {}): Promise<string[]> {
    return this.op<string[]>(62, params, { operation_id: operationId });
  }

  /** `POST /imports/images/{operation_id}/dockerfile` — import a dockerfile. */
  importImageDockerfile(operationId: string, dockerfile: string, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(
      63,
      { ...params, rawBody: dockerfile, contentType: "text/plain; utf-8" },
      { operation_id: operationId }
    );
  }

  /** `GET /imports/images/{operation_id}/image_config` — list uploaded image configs. */
  listImportImageConfigs(operationId: string, params: RequestParams = {}): Promise<string[]> {
    return this.op<string[]>(64, params, { operation_id: operationId });
  }

  /** `POST /imports/images/{operation_id}/image_config` — import an image config. */
  importImageConfig(operationId: string, body: JsonObject, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(65, { ...params, body }, { operation_id: operationId });
  }

  /** `GET /imports/images/{operation_id}/manifest` — list uploaded manifests. */
  listImportImageManifests(operationId: string, params: RequestParams = {}): Promise<string[]> {
    return this.op<string[]>(66, params, { operation_id: operationId });
  }

  /** `POST /imports/images/{operation_id}/manifest` — import an image manifest. */
  importImageManifest(operationId: string, body: JsonObject, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(
      67,
      { ...params, contentType: "application/vnd.docker.distribution.manifest.v2+json", body },
      { operation_id: operationId }
    );
  }

  /** `GET /imports/images/{operation_id}/packages` — list uploaded package manifests. */
  listImportPackages(operationId: string, params: RequestParams = {}): Promise<string[]> {
    return this.op<string[]>(68, params, { operation_id: operationId });
  }

  /** `POST /imports/images/{operation_id}/packages` — import a package manifest. */
  importImagePackages(operationId: string, body: JsonObject, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(69, { ...params, body }, { operation_id: operationId });
  }

  /** `GET /imports/images/{operation_id}/parent_manifest` — list uploaded parent manifests. */
  listImportParentManifests(operationId: string, params: RequestParams = {}): Promise<string[]> {
    return this.op<string[]>(70, params, { operation_id: operationId });
  }

  /** `POST /imports/images/{operation_id}/parent_manifest` — import a parent manifest. */
  importImageParentManifest(
    operationId: string,
    body: JsonObject,
    params: RequestParams = {}
  ): Promise<JsonObject> {
    return this.op<JsonObject>(
      71,
      { ...params, contentType: "application/vnd.oci.image.index.v1+json", body },
      { operation_id: operationId }
    );
  }

  /** `POST /oauth/token` — request a JWT token. */
  getOauthToken(
    form: { username?: string; password?: string; grant_type?: string; client_id?: string },
    params: RequestParams = {}
  ): Promise<JsonObject> {
    const encoded = new URLSearchParams();
    for (const [key, value] of Object.entries(form)) {
      if (value !== undefined) encoded.set(key, value);
    }
    return this.op<JsonObject>(72, {
      ...params,
      rawBody: encoded.toString(),
      contentType: "application/x-www-form-urlencoded",
    });
  }

  /** `GET /policies` — list policy bundles. */
  listPolicies(params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(73, params);
  }

  /** `POST /policies` — add a policy bundle. */
  addPolicy(body: JsonObject, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(74, { ...params, body });
  }

  /** `GET /policies/{policyId}` — get a policy bundle. */
  getPolicy(policyId: string, params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(75, params, { policyId });
  }

  /** `PUT /policies/{policyId}` — update a policy bundle. */
  updatePolicy(policyId: string, body: JsonObject, params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(76, { ...params, body }, { policyId });
  }

  /** `DELETE /policies/{policyId}` — delete a policy bundle. */
  deletePolicy(policyId: string, params: RequestParams = {}): Promise<void> {
    return this.op<void>(77, params, { policyId });
  }

  /** `GET /query/images/by_package` — images containing a package. */
  queryImagesByPackage(name: string, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(78, { ...params, query: { ...params.query, name } });
  }

  /** `GET /query/images/by_vulnerability` — images vulnerable to an ID. */
  queryImagesByVulnerability(vulnerabilityId: string, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(79, { ...params, query: { ...params.query, vulnerability_id: vulnerabilityId } });
  }

  /** `GET /query/vulnerabilities` — query vulnerability records. */
  queryVulnerabilities(ids: string[], params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(80, { ...params, query: { ...params.query, id: ids } });
  }

  /** `GET /registries` — list configured registries. */
  listRegistries(params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(81, params);
  }

  /** `POST /registries` — add a registry. */
  createRegistry(body: JsonObject, params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(82, { ...params, body });
  }

  /** `GET /registries/{registry}` — get a registry. */
  getRegistry(registry: string, params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(83, params, { registry });
  }

  /** `PUT /registries/{registry}` — replace a registry. */
  updateRegistry(registry: string, body: JsonObject, params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(84, { ...params, body }, { registry });
  }

  /** `DELETE /registries/{registry}` — delete a registry. */
  deleteRegistry(registry: string, params: RequestParams = {}): Promise<void> {
    return this.op<void>(85, params, { registry });
  }

  /** `POST /repositories` — add a repository to watch. */
  addRepository(repository: string, params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(86, { ...params, query: { ...params.query, repository } });
  }

  /** `GET /status` — API service status. */
  getStatus(params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(87, params);
  }

  /** `GET /subscriptions` — list subscriptions. */
  listSubscriptions(params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(88, params);
  }

  /** `POST /subscriptions` — add a subscription. */
  addSubscription(body: JsonObject, params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(89, { ...params, body });
  }

  /** `GET /subscriptions/{subscriptionId}` — get a subscription. */
  getSubscription(subscriptionId: string, params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(90, params, { subscriptionId });
  }

  /** `PUT /subscriptions/{subscriptionId}` — update a subscription. */
  updateSubscription(
    subscriptionId: string,
    body: JsonObject,
    params: RequestParams = {}
  ): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(91, { ...params, body }, { subscriptionId });
  }

  /** `DELETE /subscriptions/{subscriptionId}` — delete a subscription. */
  deleteSubscription(subscriptionId: string, params: RequestParams = {}): Promise<void> {
    return this.op<void>(92, params, { subscriptionId });
  }

  /** `GET /summaries/imagetags` — visible image digests and tags. */
  listImagetags(params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(93, params);
  }

  /** `GET /system` — system status including queue lengths. */
  getServiceDetail(params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(94, params);
  }

  /** `GET /system/error_codes` — describe engine error codes. */
  describeErrorCodes(params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(95, params);
  }

  /** `GET /system/feeds` — list feeds and groups. */
  getSystemFeeds(params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(96, params);
  }

  /** `POST /system/feeds` — trigger a feed sync. */
  postSystemFeeds(params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(97, params);
  }

  /** `PUT /system/feeds/{feed}` — enable or disable a feed. */
  toggleFeedEnabled(feed: string, enabled: boolean, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(98, { ...params, query: { ...params.query, enabled } }, { feed });
  }

  /** `DELETE /system/feeds/{feed}` — delete a feed and its data. */
  deleteFeed(feed: string, params: RequestParams = {}): Promise<void> {
    return this.op<void>(99, params, { feed });
  }

  /** `PUT /system/feeds/{feed}/{group}` — enable or disable a feed group. */
  toggleGroupEnabled(
    feed: string,
    group: string,
    enabled: boolean,
    params: RequestParams = {}
  ): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(
      100,
      { ...params, query: { ...params.query, enabled } },
      { feed, group }
    );
  }

  /** `DELETE /system/feeds/{feed}/{group}` — delete a feed group and its data. */
  deleteFeedGroup(feed: string, group: string, params: RequestParams = {}): Promise<void> {
    return this.op<void>(101, params, { feed, group });
  }

  /** `GET /system/policy_spec` — policy language specification. */
  describePolicy(params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(102, params);
  }

  /** `GET /system/services` — list system services. */
  listServices(params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(103, params);
  }

  /** `GET /system/services/{servicename}` — service configuration and state. */
  getServicesByName(servicename: string, params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(104, params, { servicename });
  }

  /** `GET /system/services/{servicename}/{hostid}` — service config for a host. */
  getServicesByNameAndHost(
    servicename: string,
    hostid: string,
    params: RequestParams = {}
  ): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(105, params, { servicename, hostid });
  }

  /** `DELETE /system/services/{servicename}/{hostid}` — delete a service config. */
  deleteService(servicename: string, hostid: string, params: RequestParams = {}): Promise<void> {
    return this.op<void>(106, params, { servicename, hostid });
  }

  /** `POST /system/webhooks/{webhook_type}/test` — send a test webhook notification. */
  testWebhook(webhookType: string, params: RequestParams = {}): Promise<void> {
    return this.op<void>(107, params, { webhook_type: webhookType });
  }

  /** `GET /user` — authenticated user info. */
  getUser(params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(108, params);
  }

  /** `GET /user/credentials` — current credential summary. */
  getCredentials(params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(109, params);
  }

  /** `POST /user/credentials` — add or replace a credential. */
  addCredential(body: JsonObject, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(110, { ...params, body });
  }

  /** `GET /version` — service version object. */
  versionCheck(params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(111, params);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
