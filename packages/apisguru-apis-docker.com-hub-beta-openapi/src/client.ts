/**
 * Zero-dependency TypeScript SDK for the Docker Hub API (beta)
 * (`apisguru-apis-docker.com-hub-beta-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v2/access-tokens", operationId: "get_v2_access-tokens" },
  { method: "POST", path: "/v2/access-tokens", operationId: "post_v2_access-tokens" },
  { method: "DELETE", path: "/v2/access-tokens/{uuid}", operationId: "delete_v2_access-tokens_uuid" },
  { method: "GET", path: "/v2/access-tokens/{uuid}", operationId: "get_v2_access-tokens_uuid" },
  { method: "PATCH", path: "/v2/access-tokens/{uuid}", operationId: "patch_v2_access-tokens_uuid" },
  { method: "GET", path: "/v2/auditlogs/{account}", operationId: "AuditLogs_GetAuditLogs" },
  { method: "GET", path: "/v2/auditlogs/{account}/actions", operationId: "AuditLogs_GetAuditActions" },
  {
    method: "POST",
    path: "/v2/namespaces/{namespace}/delete-images",
    operationId: "PostNamespacesDeleteImages",
  },
  {
    method: "GET",
    path: "/v2/namespaces/{namespace}/repositories/{repository}/images",
    operationId: "GetNamespacesRepositoriesImages",
  },
  {
    method: "GET",
    path: "/v2/namespaces/{namespace}/repositories/{repository}/images-summary",
    operationId: "GetNamespacesRepositoriesImagesSummary",
  },
  {
    method: "GET",
    path: "/v2/namespaces/{namespace}/repositories/{repository}/images/{digest}/tags",
    operationId: "GetNamespacesRepositoriesImagesTags",
  },
  {
    method: "GET",
    path: "/v2/namespaces/{namespace}/repositories/{repository}/tags",
    operationId: "get_v2_namespaces_namespace_repositories_repository_tags",
  },
  {
    method: "HEAD",
    path: "/v2/namespaces/{namespace}/repositories/{repository}/tags",
    operationId: "head_v2_namespaces_namespace_repositories_repository_tags",
  },
  {
    method: "GET",
    path: "/v2/namespaces/{namespace}/repositories/{repository}/tags/{tag}",
    operationId: "get_v2_namespaces_namespace_repositories_repository_tags_tag",
  },
  {
    method: "HEAD",
    path: "/v2/namespaces/{namespace}/repositories/{repository}/tags/{tag}",
    operationId: "head_v2_namespaces_namespace_repositories_repository_tags_tag",
  },
  { method: "GET", path: "/v2/orgs/{name}/settings", operationId: "get_v2_orgs_name_settings" },
  { method: "PUT", path: "/v2/orgs/{name}/settings", operationId: "put_v2_orgs_name_settings" },
  { method: "GET", path: "/v2/scim/2.0/ResourceTypes", operationId: "get_v2_scim_2.0_ResourceTypes" },
  {
    method: "GET",
    path: "/v2/scim/2.0/ResourceTypes/{name}",
    operationId: "get_v2_scim_2.0_ResourceTypes_name",
  },
  { method: "GET", path: "/v2/scim/2.0/Schemas", operationId: "get_v2_scim_2.0_Schemas" },
  { method: "GET", path: "/v2/scim/2.0/Schemas/{id}", operationId: "get_v2_scim_2.0_Schemas_id" },
  {
    method: "GET",
    path: "/v2/scim/2.0/ServiceProviderConfig",
    operationId: "get_v2_scim_2.0_ServiceProviderConfig",
  },
  { method: "GET", path: "/v2/scim/2.0/Users", operationId: "get_v2_scim_2.0_Users" },
  { method: "POST", path: "/v2/scim/2.0/Users", operationId: "post_v2_scim_2.0_Users" },
  { method: "GET", path: "/v2/scim/2.0/Users/{id}", operationId: "get_v2_scim_2.0_Users_id" },
  { method: "PUT", path: "/v2/scim/2.0/Users/{id}", operationId: "put_v2_scim_2.0_Users_id" },
  { method: "POST", path: "/v2/users/2fa-login", operationId: "PostUsers2FALogin" },
  { method: "POST", path: "/v2/users/login", operationId: "PostUsersLogin" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON payload accepted or returned by the API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Loose JSON object shape for documented-but-open response bodies. */
export type JsonObject = Record<string, unknown>;

/** Paginated list envelope shared by the Hub collection endpoints. */
export interface Paginated<T> {
  readonly count?: number;
  readonly next?: string | null;
  readonly previous?: string | null;
  readonly results?: readonly T[];
}

/** A personal access token as returned by the access-token endpoints. */
export interface AccessToken {
  readonly uuid?: string;
  readonly client_id?: string;
  readonly created_at?: string;
  readonly creator_ip?: string;
  readonly creator_ua?: string;
  readonly generated_by?: string;
  readonly is_active?: boolean;
  readonly last_used?: string | null;
  readonly scopes?: readonly string[];
  readonly token?: string;
  readonly token_label?: string;
}

/** Body accepted by `POST /v2/access-tokens`. */
export interface CreateAccessTokenRequest {
  readonly token_label: string;
  readonly scopes: readonly string[];
}

/** Body accepted by `PATCH /v2/access-tokens/{uuid}`. */
export interface PatchAccessTokenRequest {
  readonly is_active?: boolean;
  readonly token_label?: string;
}

/** A repository tag as returned by the tag endpoints. */
export interface Tag {
  readonly creator?: number;
  readonly full_size?: number;
  readonly id?: number;
  readonly last_updated?: string | null;
  readonly last_updater?: number;
  readonly last_updater_username?: string;
  readonly name?: string;
  readonly repository?: number;
  readonly status?: "active" | "inactive";
  readonly tag_last_pulled?: string | null;
  readonly tag_last_pushed?: string | null;
  readonly v2?: string;
}

/** Organization settings document. */
export interface OrgSettings {
  readonly restricted_images?: {
    readonly allow_official_images?: boolean;
    readonly allow_verified_publishers?: boolean;
    readonly enabled?: boolean;
  };
}

/** Body accepted by `PUT /v2/orgs/{name}/settings`. */
export interface UpdateOrgSettingsRequest {
  readonly restricted_images: {
    readonly allow_official_images: boolean;
    readonly allow_verified_publishers: boolean;
    readonly enabled: boolean;
  };
}

/** Credentials accepted by `POST /v2/users/login`. */
export interface UsersLoginRequest {
  readonly username: string;
  readonly password: string;
}

/** Second factor accepted by `POST /v2/users/2fa-login`. */
export interface Users2FALoginRequest {
  readonly login_2fa_token: string;
  readonly code: string;
}

/** Successful authentication response. */
export interface PostUsersLoginSuccessResponse {
  readonly token?: string;
}

/** Failed authentication response (may carry the intermediate 2FA token). */
export interface PostUsersLoginErrorResponse {
  readonly detail: string;
  readonly login_2fa_token?: string | null;
}

/** Manifest reference used by the image deletion endpoint. */
export interface DeleteImageManifest {
  readonly repository: string;
  readonly digest: string;
}

/** Ignorable warning entry used by the image deletion endpoint. */
export interface DeleteImageWarning {
  readonly repository: string;
  readonly digest: string;
  readonly warning: "is_active" | "current_tag";
  readonly tags?: readonly string[];
}

/** Body accepted by `POST /v2/namespaces/{namespace}/delete-images`. */
export interface PostNamespacesDeleteImagesRequest {
  readonly active_from?: string;
  readonly dry_run?: boolean;
  readonly ignore_warnings?: readonly DeleteImageWarning[];
  readonly manifests?: readonly DeleteImageManifest[];
}

/** Successful deletion summary. */
export interface PostNamespacesDeleteImagesResponseSuccess {
  readonly dry_run?: boolean;
  readonly metrics?: {
    readonly manifest_deletes?: number;
    readonly manifest_errors?: number;
    readonly tag_deletes?: number;
    readonly tag_errors?: number;
  };
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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
  signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://hub.docker.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const NOT_FOUND = 404;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: string | number): string {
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

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Docker Hub API (beta).
 *
 * @example
 * const client = new OrchidClient({ headers: { Authorization: "Bearer <jwt>" } });
 * const tags = await client.listRepositoryTags({ namespace: "library", repository: "alpine" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, string | number> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /v2/access-tokens` — paginated personal access tokens. */
  async listAccessTokens(
    params: { page?: number; page_size?: number } = {},
    options: RequestOptions = {}
  ): Promise<Paginated<AccessToken> & { active_count?: number }> {
    return this.request<Paginated<AccessToken> & { active_count?: number }>(
      "GET",
      "/v2/access-tokens",
      {},
      { page: params.page, page_size: params.page_size },
      undefined,
      options
    );
  }

  /** `POST /v2/access-tokens` — create a personal access token. */
  async createAccessToken(
    body: CreateAccessTokenRequest,
    options: RequestOptions = {}
  ): Promise<AccessToken> {
    return this.request<AccessToken>("POST", "/v2/access-tokens", {}, {}, body, options);
  }

  /** `GET /v2/access-tokens/{uuid}` — read one personal access token. */
  async getAccessToken(uuid: string, options: RequestOptions = {}): Promise<AccessToken> {
    return this.request<AccessToken>("GET", "/v2/access-tokens/{uuid}", { uuid }, {}, undefined, options);
  }

  /** `PATCH /v2/access-tokens/{uuid}` — partially update a personal access token. */
  async patchAccessToken(
    uuid: string,
    body: PatchAccessTokenRequest,
    options: RequestOptions = {}
  ): Promise<AccessToken> {
    return this.request<AccessToken>(
      "PATCH",
      "/v2/access-tokens/{uuid}",
      { uuid },
      {},
      body,
      options
    );
  }

  /** `DELETE /v2/access-tokens/{uuid}` — permanently delete a personal access token. */
  async deleteAccessToken(uuid: string, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", "/v2/access-tokens/{uuid}", { uuid }, {}, undefined, options);
  }

  /** `GET /v2/auditlogs/{account}` — audit log events for a namespace. */
  async getAuditLogs(
    params: {
      account: string;
      action?: string;
      name?: string;
      actor?: string;
      from?: string;
      to?: string;
      page?: number;
      page_size?: number;
    },
    options: RequestOptions = {}
  ): Promise<{ logs?: readonly JsonObject[] }> {
    return this.request<{ logs?: readonly JsonObject[] }>(
      "GET",
      "/v2/auditlogs/{account}",
      { account: params.account },
      {
        action: params.action,
        name: params.name,
        actor: params.actor,
        from: params.from,
        to: params.to,
        page: params.page,
        page_size: params.page_size,
      },
      undefined,
      options
    );
  }

  /** `GET /v2/auditlogs/{account}/actions` — audit actions usable as filters. */
  async getAuditActions(
    account: string,
    options: RequestOptions = {}
  ): Promise<{ actions?: Record<string, JsonObject> }> {
    return this.request<{ actions?: Record<string, JsonObject> }>(
      "GET",
      "/v2/auditlogs/{account}/actions",
      { account },
      {},
      undefined,
      options
    );
  }

  /** `POST /v2/namespaces/{namespace}/delete-images` — delete images in a namespace. */
  async deleteImages(
    namespace: string,
    body: PostNamespacesDeleteImagesRequest,
    options: RequestOptions = {}
  ): Promise<PostNamespacesDeleteImagesResponseSuccess> {
    return this.request<PostNamespacesDeleteImagesResponseSuccess>(
      "POST",
      "/v2/namespaces/{namespace}/delete-images",
      { namespace },
      {},
      body,
      options
    );
  }

  /** `GET /v2/namespaces/{namespace}/repositories/{repository}/images` — list repository images. */
  async listRepositoryImages(
    params: {
      namespace: string;
      repository: string;
      status?: "active" | "inactive";
      currently_tagged?: boolean;
      ordering?: "last_activity" | "-last_activity" | "digest" | "-digest";
      active_from?: string;
      page?: number;
      page_size?: number;
    },
    options: RequestOptions = {}
  ): Promise<Paginated<JsonObject>> {
    return this.request<Paginated<JsonObject>>(
      "GET",
      "/v2/namespaces/{namespace}/repositories/{repository}/images",
      { namespace: params.namespace, repository: params.repository },
      {
        status: params.status,
        currently_tagged: params.currently_tagged,
        ordering: params.ordering,
        active_from: params.active_from,
        page: params.page,
        page_size: params.page_size,
      },
      undefined,
      options
    );
  }

  /** `GET /v2/namespaces/{namespace}/repositories/{repository}/images-summary` — image counts. */
  async getRepositoryImagesSummary(
    params: { namespace: string; repository: string; active_from?: string },
    options: RequestOptions = {}
  ): Promise<{
    active_from?: string;
    statistics?: { active?: number; inactive?: number; total?: number };
  }> {
    return this.request<{
      active_from?: string;
      statistics?: { active?: number; inactive?: number; total?: number };
    }>(
      "GET",
      "/v2/namespaces/{namespace}/repositories/{repository}/images-summary",
      { namespace: params.namespace, repository: params.repository },
      { active_from: params.active_from },
      undefined,
      options
    );
  }

  /** `GET /v2/namespaces/{namespace}/repositories/{repository}/images/{digest}/tags` — image tags. */
  async listImageTags(
    params: { namespace: string; repository: string; digest: string; page?: number; page_size?: number },
    options: RequestOptions = {}
  ): Promise<Paginated<{ is_current?: boolean; tag?: string }>> {
    return this.request<Paginated<{ is_current?: boolean; tag?: string }>>(
      "GET",
      "/v2/namespaces/{namespace}/repositories/{repository}/images/{digest}/tags",
      { namespace: params.namespace, repository: params.repository, digest: params.digest },
      { page: params.page, page_size: params.page_size },
      undefined,
      options
    );
  }

  /** `GET /v2/namespaces/{namespace}/repositories/{repository}/tags` — list repository tags. */
  async listRepositoryTags(
    params: { namespace: string; repository: string; page?: number; page_size?: number },
    options: RequestOptions = {}
  ): Promise<Paginated<Tag>> {
    return this.request<Paginated<Tag>>(
      "GET",
      "/v2/namespaces/{namespace}/repositories/{repository}/tags",
      { namespace: params.namespace, repository: params.repository },
      { page: params.page, page_size: params.page_size },
      undefined,
      options
    );
  }

  /** `HEAD /v2/namespaces/{namespace}/repositories/{repository}/tags` — check tags exist. */
  async checkRepositoryTags(
    params: { namespace: string; repository: string },
    options: RequestOptions = {}
  ): Promise<boolean> {
    return this.probe(
      "/v2/namespaces/{namespace}/repositories/{repository}/tags",
      { namespace: params.namespace, repository: params.repository },
      options
    );
  }

  /** `GET /v2/namespaces/{namespace}/repositories/{repository}/tags/{tag}` — read one tag. */
  async getRepositoryTag(
    params: { namespace: string; repository: string; tag: string },
    options: RequestOptions = {}
  ): Promise<Tag> {
    return this.request<Tag>(
      "GET",
      "/v2/namespaces/{namespace}/repositories/{repository}/tags/{tag}",
      { namespace: params.namespace, repository: params.repository, tag: params.tag },
      {},
      undefined,
      options
    );
  }

  /** `HEAD /v2/namespaces/{namespace}/repositories/{repository}/tags/{tag}` — check one tag. */
  async checkRepositoryTag(
    params: { namespace: string; repository: string; tag: string },
    options: RequestOptions = {}
  ): Promise<boolean> {
    return this.probe(
      "/v2/namespaces/{namespace}/repositories/{repository}/tags/{tag}",
      { namespace: params.namespace, repository: params.repository, tag: params.tag },
      options
    );
  }

  /** `GET /v2/orgs/{name}/settings` — read organization settings. */
  async getOrgSettings(name: string, options: RequestOptions = {}): Promise<OrgSettings> {
    return this.request<OrgSettings>("GET", "/v2/orgs/{name}/settings", { name }, {}, undefined, options);
  }

  /** `PUT /v2/orgs/{name}/settings` — update organization settings. */
  async updateOrgSettings(
    name: string,
    body: UpdateOrgSettingsRequest,
    options: RequestOptions = {}
  ): Promise<OrgSettings> {
    return this.request<OrgSettings>(
      "PUT",
      "/v2/orgs/{name}/settings",
      { name },
      {},
      body,
      options
    );
  }

  /** `GET /v2/scim/2.0/ResourceTypes` — list SCIM resource types. */
  async listScimResourceTypes(options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v2/scim/2.0/ResourceTypes",
      {},
      {},
      undefined,
      options
    );
  }

  /** `GET /v2/scim/2.0/ResourceTypes/{name}` — read one SCIM resource type. */
  async getScimResourceType(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v2/scim/2.0/ResourceTypes/{name}",
      { name },
      {},
      undefined,
      options
    );
  }

  /** `GET /v2/scim/2.0/Schemas` — list SCIM schemas. */
  async listScimSchemas(options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v2/scim/2.0/Schemas", {}, {}, undefined, options);
  }

  /** `GET /v2/scim/2.0/Schemas/{id}` — read one SCIM schema. */
  async getScimSchema(id: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v2/scim/2.0/Schemas/{id}", { id }, {}, undefined, options);
  }

  /** `GET /v2/scim/2.0/ServiceProviderConfig` — SCIM service provider configuration. */
  async getScimServiceProviderConfig(options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v2/scim/2.0/ServiceProviderConfig",
      {},
      {},
      undefined,
      options
    );
  }

  /** `GET /v2/scim/2.0/Users` — paginated SCIM users. */
  async listScimUsers(
    params: {
      startIndex?: number;
      count?: number;
      filter?: string;
      attributes?: string;
      sortOrder?: "ascending" | "descending";
      sortBy?: string;
    } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v2/scim/2.0/Users",
      {},
      {
        startIndex: params.startIndex,
        count: params.count,
        filter: params.filter,
        attributes: params.attributes,
        sortOrder: params.sortOrder,
        sortBy: params.sortBy,
      },
      undefined,
      options
    );
  }

  /** `POST /v2/scim/2.0/Users` — create a SCIM user. */
  async createScimUser(body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v2/scim/2.0/Users", {}, {}, body, options);
  }

  /** `GET /v2/scim/2.0/Users/{id}` — read one SCIM user. */
  async getScimUser(id: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v2/scim/2.0/Users/{id}", { id }, {}, undefined, options);
  }

  /** `PUT /v2/scim/2.0/Users/{id}` — update a SCIM user. */
  async updateScimUser(id: string, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("PUT", "/v2/scim/2.0/Users/{id}", { id }, {}, body, options);
  }

  /** `POST /v2/users/login` — create an authentication token. */
  async login(body: UsersLoginRequest, options: RequestOptions = {}): Promise<PostUsersLoginSuccessResponse> {
    return this.request<PostUsersLoginSuccessResponse>(
      "POST",
      "/v2/users/login",
      {},
      {},
      body,
      options
    );
  }

  /** `POST /v2/users/2fa-login` — complete second factor authentication. */
  async login2fa(
    body: Users2FALoginRequest,
    options: RequestOptions = {}
  ): Promise<PostUsersLoginSuccessResponse> {
    return this.request<PostUsersLoginSuccessResponse>(
      "POST",
      "/v2/users/2fa-login",
      {},
      {},
      body,
      options
    );
  }

  /**
   * HEAD probe: `true` when the resource exists (2xx), `false` on 404.
   * Any other status is surfaced as an {@link ApiError}.
   */
  private async probe(
    path: string,
    pathParams: Record<string, string | number>,
    options: RequestOptions
  ): Promise<boolean> {
    try {
      const response = await this.send("HEAD", path, pathParams, {}, undefined, options);
      return response.ok;
    } catch (error) {
      if (error instanceof ApiError && error.status === NOT_FOUND) {
        return false;
      }
      throw error;
    }
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, string | number>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const response = await this.send(method, path, pathParams, query, body, options);
    const text = await response.text();
    return parseBody(text, response.ok) as T;
  }

  private async send(
    method: string,
    path: string,
    pathParams: Record<string, string | number>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<Response> {
    const url = this.buildUrl(path, pathParams, query);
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

        if (response.ok) {
          return response;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const text = await response.text();
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parseBody(text, false)
        );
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
