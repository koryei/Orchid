/**
 * Zero-dependency TypeScript SDK for the Anchore Engine API
 * (`apisguru-apis-anchore.io-0.1.20-openapi`).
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
  { method: "GET", path: "/", operationId: "ping" },
  { method: "GET", path: "/account", operationId: "get_users_account" },
  { method: "GET", path: "/accounts", operationId: "list_accounts" },
  { method: "POST", path: "/accounts", operationId: "create_account" },
  { method: "DELETE", path: "/accounts/{accountname}", operationId: "delete_account" },
  { method: "GET", path: "/accounts/{accountname}", operationId: "get_account" },
  { method: "PUT", path: "/accounts/{accountname}/state", operationId: "update_account_state" },
  { method: "GET", path: "/accounts/{accountname}/users", operationId: "list_users" },
  { method: "POST", path: "/accounts/{accountname}/users", operationId: "create_user" },
  { method: "DELETE", path: "/accounts/{accountname}/users/{username}", operationId: "delete_user" },
  { method: "GET", path: "/accounts/{accountname}/users/{username}", operationId: "get_account_user" },
  {
    method: "DELETE",
    path: "/accounts/{accountname}/users/{username}/credentials",
    operationId: "delete_user_credential",
  },
  {
    method: "GET",
    path: "/accounts/{accountname}/users/{username}/credentials",
    operationId: "list_user_credentials",
  },
  {
    method: "POST",
    path: "/accounts/{accountname}/users/{username}/credentials",
    operationId: "create_user_credential",
  },
  { method: "GET", path: "/archives", operationId: "list_archives" },
  { method: "GET", path: "/archives/images", operationId: "list_analysis_archive" },
  { method: "POST", path: "/archives/images", operationId: "archive_image_analysis" },
  { method: "DELETE", path: "/archives/images/{imageDigest}", operationId: "delete_archived_analysis" },
  { method: "GET", path: "/archives/images/{imageDigest}", operationId: "get_archived_analysis" },
  { method: "GET", path: "/archives/rules", operationId: "list_analysis_archive_rules" },
  { method: "POST", path: "/archives/rules", operationId: "create_analysis_archive_rule" },
  { method: "DELETE", path: "/archives/rules/{ruleId}", operationId: "delete_analysis_archive_rule" },
  { method: "GET", path: "/archives/rules/{ruleId}", operationId: "get_analysis_archive_rule" },
  { method: "GET", path: "/event_types", operationId: "list_event_types" },
  { method: "DELETE", path: "/events", operationId: "delete_events" },
  { method: "GET", path: "/events", operationId: "list_events" },
  { method: "DELETE", path: "/events/{eventId}", operationId: "delete_event" },
  { method: "GET", path: "/events/{eventId}", operationId: "get_event" },
  { method: "GET", path: "/health", operationId: "health_check" },
  { method: "DELETE", path: "/images", operationId: "delete_images_async" },
  { method: "GET", path: "/images", operationId: "list_images" },
  { method: "POST", path: "/images", operationId: "add_image" },
  { method: "DELETE", path: "/images/by_id/{imageId}", operationId: "delete_image_by_imageId" },
  { method: "GET", path: "/images/by_id/{imageId}", operationId: "get_image_by_imageId" },
  { method: "GET", path: "/images/by_id/{imageId}/check", operationId: "get_image_policy_check_by_imageId" },
  { method: "GET", path: "/images/by_id/{imageId}/content", operationId: "list_image_content_by_imageid" },
  {
    method: "GET",
    path: "/images/by_id/{imageId}/content/files",
    operationId: "get_image_content_by_type_imageId_files",
  },
  {
    method: "GET",
    path: "/images/by_id/{imageId}/content/java",
    operationId: "get_image_content_by_type_imageId_javapackage",
  },
  {
    method: "GET",
    path: "/images/by_id/{imageId}/content/{ctype}",
    operationId: "get_image_content_by_type_imageId",
  },
  {
    method: "GET",
    path: "/images/by_id/{imageId}/vuln",
    operationId: "get_image_vulnerability_types_by_imageId",
  },
  {
    method: "GET",
    path: "/images/by_id/{imageId}/vuln/{vtype}",
    operationId: "get_image_vulnerabilities_by_type_imageId",
  },
  { method: "DELETE", path: "/images/{imageDigest}", operationId: "delete_image" },
  { method: "GET", path: "/images/{imageDigest}", operationId: "get_image" },
  {
    method: "GET",
    path: "/images/{imageDigest}/artifacts/file_content_search",
    operationId: "list_file_content_search_results",
  },
  {
    method: "GET",
    path: "/images/{imageDigest}/artifacts/retrieved_files",
    operationId: "list_retrieved_files",
  },
  {
    method: "GET",
    path: "/images/{imageDigest}/artifacts/secret_search",
    operationId: "list_secret_search_results",
  },
  { method: "GET", path: "/images/{imageDigest}/check", operationId: "get_image_policy_check" },
  { method: "GET", path: "/images/{imageDigest}/content", operationId: "list_image_content" },
  { method: "GET", path: "/images/{imageDigest}/content/files", operationId: "get_image_content_by_type_files" },
  {
    method: "GET",
    path: "/images/{imageDigest}/content/java",
    operationId: "get_image_content_by_type_javapackage",
  },
  {
    method: "GET",
    path: "/images/{imageDigest}/content/malware",
    operationId: "get_image_content_by_type_malware",
  },
  { method: "GET", path: "/images/{imageDigest}/content/{ctype}", operationId: "get_image_content_by_type" },
  { method: "GET", path: "/images/{imageDigest}/metadata", operationId: "list_image_metadata" },
  { method: "GET", path: "/images/{imageDigest}/metadata/{mtype}", operationId: "get_image_metadata_by_type" },
  { method: "GET", path: "/images/{imageDigest}/sboms/native", operationId: "get_image_sbom_native" },
  { method: "GET", path: "/images/{imageDigest}/vuln", operationId: "get_image_vulnerability_types" },
  { method: "GET", path: "/images/{imageDigest}/vuln/{vtype}", operationId: "get_image_vulnerabilities_by_type" },
  { method: "POST", path: "/import/images", operationId: "import_image_archive" },
  { method: "GET", path: "/imports/images", operationId: "list_operations" },
  { method: "POST", path: "/imports/images", operationId: "create_operation" },
  { method: "DELETE", path: "/imports/images/{operation_id}", operationId: "invalidate_operation" },
  { method: "GET", path: "/imports/images/{operation_id}", operationId: "get_operation" },
  { method: "GET", path: "/imports/images/{operation_id}/dockerfile", operationId: "list_import_dockerfiles" },
  { method: "POST", path: "/imports/images/{operation_id}/dockerfile", operationId: "import_image_dockerfile" },
  { method: "GET", path: "/imports/images/{operation_id}/image_config", operationId: "list_import_image_configs" },
  { method: "POST", path: "/imports/images/{operation_id}/image_config", operationId: "import_image_config" },
  { method: "GET", path: "/imports/images/{operation_id}/manifest", operationId: "list_import_image_manifests" },
  { method: "POST", path: "/imports/images/{operation_id}/manifest", operationId: "import_image_manifest" },
  { method: "GET", path: "/imports/images/{operation_id}/packages", operationId: "list_import_packages" },
  { method: "POST", path: "/imports/images/{operation_id}/packages", operationId: "import_image_packages" },
  {
    method: "GET",
    path: "/imports/images/{operation_id}/parent_manifest",
    operationId: "list_import_parent_manifests",
  },
  {
    method: "POST",
    path: "/imports/images/{operation_id}/parent_manifest",
    operationId: "import_image_parent_manifest",
  },
  { method: "POST", path: "/oauth/token", operationId: "get_oauth_token" },
  { method: "GET", path: "/policies", operationId: "list_policies" },
  { method: "POST", path: "/policies", operationId: "add_policy" },
  { method: "DELETE", path: "/policies/{policyId}", operationId: "delete_policy" },
  { method: "GET", path: "/policies/{policyId}", operationId: "get_policy" },
  { method: "PUT", path: "/policies/{policyId}", operationId: "update_policy" },
  { method: "GET", path: "/query/images/by_package", operationId: "query_images_by_package" },
  { method: "GET", path: "/query/images/by_vulnerability", operationId: "query_images_by_vulnerability" },
  { method: "GET", path: "/query/vulnerabilities", operationId: "query_vulnerabilities" },
  { method: "GET", path: "/registries", operationId: "list_registries" },
  { method: "POST", path: "/registries", operationId: "create_registry" },
  { method: "DELETE", path: "/registries/{registry}", operationId: "delete_registry" },
  { method: "GET", path: "/registries/{registry}", operationId: "get_registry" },
  { method: "PUT", path: "/registries/{registry}", operationId: "update_registry" },
  { method: "POST", path: "/repositories", operationId: "add_repository" },
  { method: "GET", path: "/status", operationId: "get_status" },
  { method: "GET", path: "/subscriptions", operationId: "list_subscriptions" },
  { method: "POST", path: "/subscriptions", operationId: "add_subscription" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}", operationId: "delete_subscription" },
  { method: "GET", path: "/subscriptions/{subscriptionId}", operationId: "get_subscription" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}", operationId: "update_subscription" },
  { method: "GET", path: "/summaries/imagetags", operationId: "list_imagetags" },
  { method: "GET", path: "/system", operationId: "get_service_detail" },
  { method: "GET", path: "/system/error_codes", operationId: "describe_error_codes" },
  { method: "GET", path: "/system/feeds", operationId: "get_system_feeds" },
  { method: "POST", path: "/system/feeds", operationId: "post_system_feeds" },
  { method: "DELETE", path: "/system/feeds/{feed}", operationId: "delete_feed" },
  { method: "PUT", path: "/system/feeds/{feed}", operationId: "toggle_feed_enabled" },
  { method: "DELETE", path: "/system/feeds/{feed}/{group}", operationId: "delete_feed_group" },
  { method: "PUT", path: "/system/feeds/{feed}/{group}", operationId: "toggle_group_enabled" },
  { method: "GET", path: "/system/policy_spec", operationId: "describe_policy" },
  { method: "GET", path: "/system/services", operationId: "list_services" },
  { method: "GET", path: "/system/services/{servicename}", operationId: "get_services_by_name" },
  { method: "DELETE", path: "/system/services/{servicename}/{hostid}", operationId: "delete_service" },
  { method: "GET", path: "/system/services/{servicename}/{hostid}", operationId: "get_services_by_name_and_host" },
  { method: "POST", path: "/system/webhooks/{webhook_type}/test", operationId: "test_webhook" },
  { method: "GET", path: "/user", operationId: "get_user" },
  { method: "GET", path: "/user/credentials", operationId: "get_credentials" },
  { method: "POST", path: "/user/credentials", operationId: "add_credential" },
  { method: "GET", path: "/version", operationId: "version_check" },
];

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

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: string | number | boolean): string {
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

function pp(key: string, value: string | number | boolean): PathParams {
  return { [key]: value };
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
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a path template, substituting path and query params. */
  buildUrl(pathTemplate: string, pathParams?: PathParams, query?: Record<string, QueryValue>): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams?.[key];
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null) continue;
      if (Array.isArray(value)) {
        if (value.length === 0) continue;
        url.searchParams.set(
          key,
          value.map((entry) => String(entry)).join(",")
        );
        continue;
      }
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** Low-level request helper used by every typed method. */
  async request<T>(method: string, pathTemplate: string, params: RequestParams = {}): Promise<T> {
    const url = this.buildUrl(pathTemplate, params.pathParams, params.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      params.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(params.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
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
          headers.set("Content-Type", params.contentType);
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
        params.signal?.removeEventListener("abort", forwardAbort);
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

  private op<T>(
    method: string,
    pathTemplate: string,
    params: RequestParams,
    pathParams?: PathParams,
    body?: unknown
  ): Promise<T> {
    const merged: RequestParams = { ...params, pathParams: { ...pathParams, ...params.pathParams } };
    if (body !== undefined) merged.body = body;
    return this.request<T>(method, pathTemplate, merged);
  }

  /** `GET /` — simple status check. */
  ping(params: RequestParams = {}): Promise<string> {
    return this.op<string>("GET", "/", params);
  }

  /** `GET /account` — account of the authenticated user. */
  getUsersAccount(params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>("GET", "/account", params);
  }

  /** `GET /accounts` — list account summaries. */
  listAccounts(params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>("GET", "/accounts", params);
  }

  /** `POST /accounts` — create a new account. */
  createAccount(body: JsonObject, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>("POST", "/accounts", params, undefined, body);
  }

  /** `GET /accounts/{accountname}` — get a single account. */
  getAccount(accountname: string, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>("GET", "/accounts/{accountname}", params, pp("accountname", accountname));
  }

  /** `DELETE /accounts/{accountname}` — delete an account. */
  deleteAccount(accountname: string, params: RequestParams = {}): Promise<void> {
    return this.op<void>("DELETE", "/accounts/{accountname}", params, pp("accountname", accountname));
  }

  /** `PUT /accounts/{accountname}/state` — enable or disable an account. */
  updateAccountState(accountname: string, body: JsonObject, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(
      "PUT",
      "/accounts/{accountname}/state",
      params,
      pp("accountname", accountname),
      body
    );
  }

  /** `GET /accounts/{accountname}/users` — list users of an account. */
  listUsers(accountname: string, params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>("GET", "/accounts/{accountname}/users", params, pp("accountname", accountname));
  }

  /** `POST /accounts/{accountname}/users` — create a user in an account. */
  createUser(accountname: string, body: JsonObject, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(
      "POST",
      "/accounts/{accountname}/users",
      params,
      pp("accountname", accountname),
      body
    );
  }

  /** `GET /accounts/{accountname}/users/{username}` — get a user. */
  getAccountUser(accountname: string, username: string, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>("GET", "/accounts/{accountname}/users/{username}", params, {
      ...pp("accountname", accountname),
      ...pp("username", username),
    });
  }

  /** `DELETE /accounts/{accountname}/users/{username}` — delete a user. */
  deleteUser(accountname: string, username: string, params: RequestParams = {}): Promise<void> {
    return this.op<void>("DELETE", "/accounts/{accountname}/users/{username}", params, {
      ...pp("accountname", accountname),
      ...pp("username", username),
    });
  }

  /** `GET /accounts/{accountname}/users/{username}/credentials` — list credentials. */
  listUserCredentials(accountname: string, username: string, params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>("GET", "/accounts/{accountname}/users/{username}/credentials", params, {
      ...pp("accountname", accountname),
      ...pp("username", username),
    });
  }

  /** `POST /accounts/{accountname}/users/{username}/credentials` — add or replace a credential. */
  createUserCredential(
    accountname: string,
    username: string,
    body: JsonObject,
    params: RequestParams = {}
  ): Promise<JsonObject> {
    return this.op<JsonObject>(
      "POST",
      "/accounts/{accountname}/users/{username}/credentials",
      params,
      { ...pp("accountname", accountname), ...pp("username", username) },
      body
    );
  }

  /** `DELETE /accounts/{accountname}/users/{username}/credentials` — delete a credential by type. */
  deleteUserCredential(
    accountname: string,
    username: string,
    credentialType: string,
    params: RequestParams = {}
  ): Promise<void> {
    return this.op<void>("DELETE", "/accounts/{accountname}/users/{username}/credentials", {
      ...params,
      query: { ...params.query, credential_type: credentialType },
    }, { ...pp("accountname", accountname), ...pp("username", username) });
  }

  /** `GET /archives` — archive summary. */
  listArchives(params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>("GET", "/archives", params);
  }

  /** `GET /archives/images` — list archived image analyses. */
  listAnalysisArchive(params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>("GET", "/archives/images", params);
  }

  /** `POST /archives/images` — archive a set of image analyses. */
  archiveImageAnalysis(body: string[], params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>("POST", "/archives/images", params, undefined, body);
  }

  /** `GET /archives/images/{imageDigest}` — get one archived analysis. */
  getArchivedAnalysis(imageDigest: string, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>("GET", "/archives/images/{imageDigest}", params, pp("imageDigest", imageDigest));
  }

  /** `DELETE /archives/images/{imageDigest}` — delete an archived analysis. */
  deleteArchivedAnalysis(imageDigest: string, params: RequestParams = {}): Promise<void> {
    return this.op<void>("DELETE", "/archives/images/{imageDigest}", params, pp("imageDigest", imageDigest));
  }

  /** `GET /archives/rules` — list archive transition rules. */
  listAnalysisArchiveRules(params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>("GET", "/archives/rules", params);
  }

  /** `POST /archives/rules` — create an archive transition rule. */
  createAnalysisArchiveRule(body: JsonObject, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>("POST", "/archives/rules", params, undefined, body);
  }

  /** `GET /archives/rules/{ruleId}` — get an archive transition rule. */
  getAnalysisArchiveRule(ruleId: string, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>("GET", "/archives/rules/{ruleId}", params, pp("ruleId", ruleId));
  }

  /** `DELETE /archives/rules/{ruleId}` — delete an archive transition rule. */
  deleteAnalysisArchiveRule(ruleId: string, params: RequestParams = {}): Promise<void> {
    return this.op<void>("DELETE", "/archives/rules/{ruleId}", params, pp("ruleId", ruleId));
  }

  /** `GET /event_types` — list event types in category hierarchy. */
  listEventTypes(params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>("GET", "/event_types", params);
  }

  /** `GET /events` — paginated event listing. */
  listEvents(params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>("GET", "/events", params);
  }

  /** `DELETE /events` — delete events matching the filters. */
  deleteEvents(params: RequestParams = {}): Promise<string[]> {
    return this.op<string[]>("DELETE", "/events", params);
  }

  /** `GET /events/{eventId}` — get a single event. */
  getEvent(eventId: string, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>("GET", "/events/{eventId}", params, pp("eventId", eventId));
  }

  /** `DELETE /events/{eventId}` — delete a single event. */
  deleteEvent(eventId: string, params: RequestParams = {}): Promise<void> {
    return this.op<void>("DELETE", "/events/{eventId}", params, pp("eventId", eventId));
  }

  /** `GET /health` — health check. */
  healthCheck(params: RequestParams = {}): Promise<void> {
    return this.op<void>("GET", "/health", params);
  }

  /** `GET /images` — list visible images. */
  listImages(params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>("GET", "/images", params);
  }

  /** `POST /images` — submit an image for analysis. */
  addImage(body: JsonObject, params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>("POST", "/images", params, undefined, body);
  }

  /** `DELETE /images` — bulk mark images for deletion. */
  deleteImagesAsync(imageDigests: string[], params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>("DELETE", "/images", {
      ...params,
      query: { ...params.query, imageDigests },
    });
  }

  /** `GET /images/by_id/{imageId}` — lookup an image by docker image id. */
  getImageByImageId(imageId: string, params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>("GET", "/images/by_id/{imageId}", params, pp("imageId", imageId));
  }

  /** `DELETE /images/by_id/{imageId}` — delete an image by docker image id. */
  deleteImageByImageId(imageId: string, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>("DELETE", "/images/by_id/{imageId}", params, pp("imageId", imageId));
  }

  /** `GET /images/by_id/{imageId}/check` — policy evaluation by image id. */
  getImagePolicyCheckByImageId(imageId: string, tag: string, params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>("GET", "/images/by_id/{imageId}/check", {
      ...params,
      query: { ...params.query, tag },
    }, pp("imageId", imageId));
  }

  /** `GET /images/by_id/{imageId}/content` — list image content types by id. */
  listImageContentByImageid(imageId: string, params: RequestParams = {}): Promise<string[]> {
    return this.op<string[]>("GET", "/images/by_id/{imageId}/content", params, pp("imageId", imageId));
  }

  /** `GET /images/by_id/{imageId}/content/files` — file content by image id. */
  getImageContentByTypeImageIdFiles(imageId: string, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>("GET", "/images/by_id/{imageId}/content/files", params, pp("imageId", imageId));
  }

  /** `GET /images/by_id/{imageId}/content/java` — java package content by image id. */
  getImageContentByTypeImageIdJavapackage(imageId: string, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>("GET", "/images/by_id/{imageId}/content/java", params, pp("imageId", imageId));
  }

  /** `GET /images/by_id/{imageId}/content/{ctype}` — content by type and image id. */
  getImageContentByTypeImageId(ctype: string, imageId: string, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(
      "GET",
      "/images/by_id/{imageId}/content/{ctype}",
      params,
      { ...pp("imageId", imageId), ...pp("ctype", ctype) }
    );
  }

  /** `GET /images/by_id/{imageId}/vuln` — vulnerability types by image id. */
  getImageVulnerabilityTypesByImageId(imageId: string, params: RequestParams = {}): Promise<string[]> {
    return this.op<string[]>("GET", "/images/by_id/{imageId}/vuln", params, pp("imageId", imageId));
  }

  /** `GET /images/by_id/{imageId}/vuln/{vtype}` — vulnerabilities by type and image id. */
  getImageVulnerabilitiesByTypeImageId(
    vtype: string,
    imageId: string,
    params: RequestParams = {}
  ): Promise<JsonObject> {
    return this.op<JsonObject>(
      "GET",
      "/images/by_id/{imageId}/vuln/{vtype}",
      params,
      { ...pp("imageId", imageId), ...pp("vtype", vtype) }
    );
  }

  /** `GET /images/{imageDigest}` — image metadata. */
  getImage(imageDigest: string, params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>("GET", "/images/{imageDigest}", params, pp("imageDigest", imageDigest));
  }

  /** `DELETE /images/{imageDigest}` — delete an image analysis. */
  deleteImage(imageDigest: string, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>("DELETE", "/images/{imageDigest}", params, pp("imageDigest", imageDigest));
  }

  /** `GET /images/{imageDigest}/artifacts/file_content_search` — file content search results. */
  listFileContentSearchResults(imageDigest: string, params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(
      "GET",
      "/images/{imageDigest}/artifacts/file_content_search",
      params,
      pp("imageDigest", imageDigest)
    );
  }

  /** `GET /images/{imageDigest}/artifacts/retrieved_files` — retrieved files. */
  listRetrievedFiles(imageDigest: string, params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(
      "GET",
      "/images/{imageDigest}/artifacts/retrieved_files",
      params,
      pp("imageDigest", imageDigest)
    );
  }

  /** `GET /images/{imageDigest}/artifacts/secret_search` — secret search results. */
  listSecretSearchResults(imageDigest: string, params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(
      "GET",
      "/images/{imageDigest}/artifacts/secret_search",
      params,
      pp("imageDigest", imageDigest)
    );
  }

  /** `GET /images/{imageDigest}/check` — policy evaluation by digest. */
  getImagePolicyCheck(imageDigest: string, tag: string, params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>("GET", "/images/{imageDigest}/check", {
      ...params,
      query: { ...params.query, tag },
    }, pp("imageDigest", imageDigest));
  }

  /** `GET /images/{imageDigest}/content` — list image content types. */
  listImageContent(imageDigest: string, params: RequestParams = {}): Promise<string[]> {
    return this.op<string[]>("GET", "/images/{imageDigest}/content", params, pp("imageDigest", imageDigest));
  }

  /** `GET /images/{imageDigest}/content/files` — file content. */
  getImageContentByTypeFiles(imageDigest: string, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(
      "GET",
      "/images/{imageDigest}/content/files",
      params,
      pp("imageDigest", imageDigest)
    );
  }

  /** `GET /images/{imageDigest}/content/java` — java package content. */
  getImageContentByTypeJavapackage(imageDigest: string, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>("GET", "/images/{imageDigest}/content/java", params, pp("imageDigest", imageDigest));
  }

  /** `GET /images/{imageDigest}/content/malware` — malware scan content. */
  getImageContentByTypeMalware(imageDigest: string, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(
      "GET",
      "/images/{imageDigest}/content/malware",
      params,
      pp("imageDigest", imageDigest)
    );
  }

  /** `GET /images/{imageDigest}/content/{ctype}` — content by type. */
  getImageContentByType(ctype: string, imageDigest: string, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(
      "GET",
      "/images/{imageDigest}/content/{ctype}",
      params,
      { ...pp("imageDigest", imageDigest), ...pp("ctype", ctype) }
    );
  }

  /** `GET /images/{imageDigest}/metadata` — list metadata types. */
  listImageMetadata(imageDigest: string, params: RequestParams = {}): Promise<string[]> {
    return this.op<string[]>("GET", "/images/{imageDigest}/metadata", params, pp("imageDigest", imageDigest));
  }

  /** `GET /images/{imageDigest}/metadata/{mtype}` — metadata by type. */
  getImageMetadataByType(mtype: string, imageDigest: string, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(
      "GET",
      "/images/{imageDigest}/metadata/{mtype}",
      params,
      { ...pp("imageDigest", imageDigest), ...pp("mtype", mtype) }
    );
  }

  /** `GET /images/{imageDigest}/sboms/native` — native Anchore SBOM. */
  getImageSbomNative(imageDigest: string, params: RequestParams = {}): Promise<string> {
    return this.op<string>("GET", "/images/{imageDigest}/sboms/native", params, pp("imageDigest", imageDigest));
  }

  /** `GET /images/{imageDigest}/vuln` — vulnerability types. */
  getImageVulnerabilityTypes(imageDigest: string, params: RequestParams = {}): Promise<string[]> {
    return this.op<string[]>("GET", "/images/{imageDigest}/vuln", params, pp("imageDigest", imageDigest));
  }

  /** `GET /images/{imageDigest}/vuln/{vtype}` — vulnerabilities by type. */
  getImageVulnerabilitiesByType(
    vtype: string,
    imageDigest: string,
    params: RequestParams = {}
  ): Promise<JsonObject> {
    return this.op<JsonObject>(
      "GET",
      "/images/{imageDigest}/vuln/{vtype}",
      params,
      { ...pp("imageDigest", imageDigest), ...pp("vtype", vtype) }
    );
  }

  /** `POST /import/images` — import an anchore image tar.gz archive (deprecated route). */
  importImageArchive(archiveFile: Blob, params: RequestParams = {}): Promise<JsonObject[]> {
    const form = new FormData();
    form.set("archive_file", archiveFile, "archive.tar.gz");
    return this.op<JsonObject[]>("POST", "/import/images", { ...params, rawBody: form });
  }

  /** `GET /imports/images` — list in-progress imports. */
  listOperations(params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>("GET", "/imports/images", params);
  }

  /** `POST /imports/images` — begin an image import operation. */
  createOperation(params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>("POST", "/imports/images", params);
  }

  /** `GET /imports/images/{operation_id}` — get one import operation. */
  getOperation(operationId: string, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>("GET", "/imports/images/{operation_id}", params, pp("operation_id", operationId));
  }

  /** `DELETE /imports/images/{operation_id}` — invalidate an import operation. */
  invalidateOperation(operationId: string, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(
      "DELETE",
      "/imports/images/{operation_id}",
      params,
      pp("operation_id", operationId)
    );
  }

  /** `GET /imports/images/{operation_id}/dockerfile` — list uploaded dockerfiles. */
  listImportDockerfiles(operationId: string, params: RequestParams = {}): Promise<string[]> {
    return this.op<string[]>(
      "GET",
      "/imports/images/{operation_id}/dockerfile",
      params,
      pp("operation_id", operationId)
    );
  }

  /** `POST /imports/images/{operation_id}/dockerfile` — import a dockerfile. */
  importImageDockerfile(operationId: string, dockerfile: string, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>("POST", "/imports/images/{operation_id}/dockerfile", {
      ...params,
      rawBody: dockerfile,
      contentType: "text/plain; utf-8",
    }, pp("operation_id", operationId));
  }

  /** `GET /imports/images/{operation_id}/image_config` — list uploaded image configs. */
  listImportImageConfigs(operationId: string, params: RequestParams = {}): Promise<string[]> {
    return this.op<string[]>(
      "GET",
      "/imports/images/{operation_id}/image_config",
      params,
      pp("operation_id", operationId)
    );
  }

  /** `POST /imports/images/{operation_id}/image_config` — import an image config. */
  importImageConfig(operationId: string, body: JsonObject, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(
      "POST",
      "/imports/images/{operation_id}/image_config",
      params,
      pp("operation_id", operationId),
      body
    );
  }

  /** `GET /imports/images/{operation_id}/manifest` — list uploaded manifests. */
  listImportImageManifests(operationId: string, params: RequestParams = {}): Promise<string[]> {
    return this.op<string[]>(
      "GET",
      "/imports/images/{operation_id}/manifest",
      params,
      pp("operation_id", operationId)
    );
  }

  /** `POST /imports/images/{operation_id}/manifest` — import an image manifest. */
  importImageManifest(operationId: string, body: JsonObject, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>("POST", "/imports/images/{operation_id}/manifest", {
      ...params,
      contentType: "application/vnd.docker.distribution.manifest.v2+json",
    }, pp("operation_id", operationId), body);
  }

  /** `GET /imports/images/{operation_id}/packages` — list uploaded package manifests. */
  listImportPackages(operationId: string, params: RequestParams = {}): Promise<string[]> {
    return this.op<string[]>(
      "GET",
      "/imports/images/{operation_id}/packages",
      params,
      pp("operation_id", operationId)
    );
  }

  /** `POST /imports/images/{operation_id}/packages` — import a package manifest. */
  importImagePackages(operationId: string, body: JsonObject, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>(
      "POST",
      "/imports/images/{operation_id}/packages",
      params,
      pp("operation_id", operationId),
      body
    );
  }

  /** `GET /imports/images/{operation_id}/parent_manifest` — list uploaded parent manifests. */
  listImportParentManifests(operationId: string, params: RequestParams = {}): Promise<string[]> {
    return this.op<string[]>(
      "GET",
      "/imports/images/{operation_id}/parent_manifest",
      params,
      pp("operation_id", operationId)
    );
  }

  /** `POST /imports/images/{operation_id}/parent_manifest` — import a parent manifest. */
  importImageParentManifest(
    operationId: string,
    body: JsonObject,
    params: RequestParams = {}
  ): Promise<JsonObject> {
    return this.op<JsonObject>("POST", "/imports/images/{operation_id}/parent_manifest", {
      ...params,
      contentType: "application/vnd.oci.image.index.v1+json",
    }, pp("operation_id", operationId), body);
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
    return this.op<JsonObject>("POST", "/oauth/token", {
      ...params,
      rawBody: encoded.toString(),
      contentType: "application/x-www-form-urlencoded",
    });
  }

  /** `GET /policies` — list policy bundles. */
  listPolicies(params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>("GET", "/policies", params);
  }

  /** `POST /policies` — add a policy bundle. */
  addPolicy(body: JsonObject, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>("POST", "/policies", params, undefined, body);
  }

  /** `GET /policies/{policyId}` — get a policy bundle. */
  getPolicy(policyId: string, params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>("GET", "/policies/{policyId}", params, pp("policyId", policyId));
  }

  /** `PUT /policies/{policyId}` — update a policy bundle. */
  updatePolicy(policyId: string, body: JsonObject, params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>("PUT", "/policies/{policyId}", params, pp("policyId", policyId), body);
  }

  /** `DELETE /policies/{policyId}` — delete a policy bundle. */
  deletePolicy(policyId: string, params: RequestParams = {}): Promise<void> {
    return this.op<void>("DELETE", "/policies/{policyId}", params, pp("policyId", policyId));
  }

  /** `GET /query/images/by_package` — images containing a package. */
  queryImagesByPackage(name: string, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>("GET", "/query/images/by_package", {
      ...params,
      query: { ...params.query, name },
    });
  }

  /** `GET /query/images/by_vulnerability` — images vulnerable to an ID. */
  queryImagesByVulnerability(vulnerabilityId: string, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>("GET", "/query/images/by_vulnerability", {
      ...params,
      query: { ...params.query, vulnerability_id: vulnerabilityId },
    });
  }

  /** `GET /query/vulnerabilities` — query vulnerability records. */
  queryVulnerabilities(ids: string[], params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>("GET", "/query/vulnerabilities", {
      ...params,
      query: { ...params.query, id: ids },
    });
  }

  /** `GET /registries` — list configured registries. */
  listRegistries(params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>("GET", "/registries", params);
  }

  /** `POST /registries` — add a registry. */
  createRegistry(body: JsonObject, params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>("POST", "/registries", params, undefined, body);
  }

  /** `GET /registries/{registry}` — get a registry. */
  getRegistry(registry: string, params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>("GET", "/registries/{registry}", params, pp("registry", registry));
  }

  /** `PUT /registries/{registry}` — replace a registry. */
  updateRegistry(registry: string, body: JsonObject, params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>("PUT", "/registries/{registry}", params, pp("registry", registry), body);
  }

  /** `DELETE /registries/{registry}` — delete a registry. */
  deleteRegistry(registry: string, params: RequestParams = {}): Promise<void> {
    return this.op<void>("DELETE", "/registries/{registry}", params, pp("registry", registry));
  }

  /** `POST /repositories` — add a repository to watch. */
  addRepository(repository: string, params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>("POST", "/repositories", {
      ...params,
      query: { ...params.query, repository },
    });
  }

  /** `GET /status` — API service status. */
  getStatus(params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>("GET", "/status", params);
  }

  /** `GET /subscriptions` — list subscriptions. */
  listSubscriptions(params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>("GET", "/subscriptions", params);
  }

  /** `POST /subscriptions` — add a subscription. */
  addSubscription(body: JsonObject, params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>("POST", "/subscriptions", params, undefined, body);
  }

  /** `GET /subscriptions/{subscriptionId}` — get a subscription. */
  getSubscription(subscriptionId: string, params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(
      "GET",
      "/subscriptions/{subscriptionId}",
      params,
      pp("subscriptionId", subscriptionId)
    );
  }

  /** `PUT /subscriptions/{subscriptionId}` — update a subscription. */
  updateSubscription(
    subscriptionId: string,
    body: JsonObject,
    params: RequestParams = {}
  ): Promise<JsonObject[]> {
    return this.op<JsonObject[]>(
      "PUT",
      "/subscriptions/{subscriptionId}",
      params,
      pp("subscriptionId", subscriptionId),
      body
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}` — delete a subscription. */
  deleteSubscription(subscriptionId: string, params: RequestParams = {}): Promise<void> {
    return this.op<void>("DELETE", "/subscriptions/{subscriptionId}", params, pp("subscriptionId", subscriptionId));
  }

  /** `GET /summaries/imagetags` — visible image digests and tags. */
  listImagetags(params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>("GET", "/summaries/imagetags", params);
  }

  /** `GET /system` — system status including queue lengths. */
  getServiceDetail(params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>("GET", "/system", params);
  }

  /** `GET /system/error_codes` — describe engine error codes. */
  describeErrorCodes(params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>("GET", "/system/error_codes", params);
  }

  /** `GET /system/feeds` — list feeds and groups. */
  getSystemFeeds(params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>("GET", "/system/feeds", params);
  }

  /** `POST /system/feeds` — trigger a feed sync. */
  postSystemFeeds(params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>("POST", "/system/feeds", params);
  }

  /** `PUT /system/feeds/{feed}` — enable or disable a feed. */
  toggleFeedEnabled(feed: string, enabled: boolean, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>("PUT", "/system/feeds/{feed}", {
      ...params,
      query: { ...params.query, enabled },
    }, pp("feed", feed));
  }

  /** `DELETE /system/feeds/{feed}` — delete a feed and its data. */
  deleteFeed(feed: string, params: RequestParams = {}): Promise<void> {
    return this.op<void>("DELETE", "/system/feeds/{feed}", params, pp("feed", feed));
  }

  /** `PUT /system/feeds/{feed}/{group}` — enable or disable a feed group. */
  toggleGroupEnabled(
    feed: string,
    group: string,
    enabled: boolean,
    params: RequestParams = {}
  ): Promise<JsonObject[]> {
    return this.op<JsonObject[]>("PUT", "/system/feeds/{feed}/{group}", {
      ...params,
      query: { ...params.query, enabled },
    }, { ...pp("feed", feed), ...pp("group", group) });
  }

  /** `DELETE /system/feeds/{feed}/{group}` — delete a feed group and its data. */
  deleteFeedGroup(feed: string, group: string, params: RequestParams = {}): Promise<void> {
    return this.op<void>("DELETE", "/system/feeds/{feed}/{group}", params, {
      ...pp("feed", feed),
      ...pp("group", group),
    });
  }

  /** `GET /system/policy_spec` — policy language specification. */
  describePolicy(params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>("GET", "/system/policy_spec", params);
  }

  /** `GET /system/services` — list system services. */
  listServices(params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>("GET", "/system/services", params);
  }

  /** `GET /system/services/{servicename}` — service configuration and state. */
  getServicesByName(servicename: string, params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>("GET", "/system/services/{servicename}", params, pp("servicename", servicename));
  }

  /** `GET /system/services/{servicename}/{hostid}` — service config for a host. */
  getServicesByNameAndHost(
    servicename: string,
    hostid: string,
    params: RequestParams = {}
  ): Promise<JsonObject[]> {
    return this.op<JsonObject[]>("GET", "/system/services/{servicename}/{hostid}", params, {
      ...pp("servicename", servicename),
      ...pp("hostid", hostid),
    });
  }

  /** `DELETE /system/services/{servicename}/{hostid}` — delete a service config. */
  deleteService(servicename: string, hostid: string, params: RequestParams = {}): Promise<void> {
    return this.op<void>("DELETE", "/system/services/{servicename}/{hostid}", params, {
      ...pp("servicename", servicename),
      ...pp("hostid", hostid),
    });
  }

  /** `POST /system/webhooks/{webhook_type}/test` — send a test webhook notification. */
  testWebhook(webhookType: string, params: RequestParams = {}): Promise<void> {
    return this.op<void>(
      "POST",
      "/system/webhooks/{webhook_type}/test",
      params,
      pp("webhook_type", webhookType)
    );
  }

  /** `GET /user` — authenticated user info. */
  getUser(params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>("GET", "/user", params);
  }

  /** `GET /user/credentials` — current credential summary. */
  getCredentials(params: RequestParams = {}): Promise<JsonObject[]> {
    return this.op<JsonObject[]>("GET", "/user/credentials", params);
  }

  /** `POST /user/credentials` — add or replace a credential. */
  addCredential(body: JsonObject, params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>("POST", "/user/credentials", params, undefined, body);
  }

  /** `GET /version` — service version object. */
  versionCheck(params: RequestParams = {}): Promise<JsonObject> {
    return this.op<JsonObject>("GET", "/version", params);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
