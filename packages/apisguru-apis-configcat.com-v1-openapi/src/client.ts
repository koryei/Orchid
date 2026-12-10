/**
 * Zero-dependency TypeScript SDK for the ConfigCat Public Management API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Endpoints are declared in {@link SDK_ENDPOINTS} with 100% parity against
 * `specs/valid/apisguru-apis-configcat.com-v1-openapi.json`.
 */

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A parameter declared by an OpenAPI operation. */
export interface EndpointParam {
  readonly name: string;
  readonly in: "path" | "query" | "header";
  readonly required: boolean;
}

/** Per-request options accepted by {@link ConfigCatClient.request}. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  headers?: Record<string, string>;
  body?: BodyInit | unknown;
}

/** Configuration for {@link ConfigCatClient}. */
export interface ConfigCatClientOptions {
  /** API root, defaults to `https://api.configcat.com`. */
  baseUrl?: string;
  /** Basic-auth user name (Public API credential id). */
  username?: string;
  /** Basic-auth password (Public API credential secret). */
  password?: string;
  /** Async basic-auth supplier, invoked before every request. */
  getCredentials?: () =>
    | Promise<{ username: string; password: string } | undefined>
    | { username: string; password: string }
    | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Error thrown for any non-2xx response or transport failure. */
export class ConfigCatApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ConfigCatApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://api.configcat.com";
const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const PATH_PARAM_RE = /\{([^}]+)\}/g;

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(PATH_PARAM_RE, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function base64(value: string): string {
  const bytes = new TextEncoder().encode(value);
  const table = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i] ?? 0;
    const b1 = bytes[i + 1];
    const b2 = bytes[i + 2];
    out += table[b0 >> 2];
    out += table[((b0 & 3) << 4) | ((b1 ?? 0) >> 4)];
    out += b1 === undefined ? "=" : table[((b1 & 15) << 2) | ((b2 ?? 0) >> 6)];
    out += b2 === undefined ? "=" : table[b2 & 63];
  }
  return out;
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

function isRetryable(err: unknown): boolean {
  if (err instanceof ConfigCatApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function pathParamsOf(...names: readonly string[]): readonly EndpointParam[] {
  return names.map((name) => ({ name, in: "path", required: true }) as const);
}

function queryParam(name: string): EndpointParam {
  return { name, in: "query", required: false };
}

function headerParam(name: string): EndpointParam {
  return { name, in: "header", required: false };
}

/** Typed client for the ConfigCat Public Management API v1. */
export class ConfigCatClient {
  readonly baseUrl: string;
  private readonly username?: string;
  private readonly password?: string;
  private readonly getCredentials?: ConfigCatClientOptions["getCredentials"];
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ConfigCatClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.username = options.username;
    this.password = options.password;
    this.getCredentials = options.getCredentials;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof ConfigCatApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const supplied =
      this.username !== undefined && this.password !== undefined
        ? { username: this.username, password: this.password }
        : this.getCredentials
          ? await this.getCredentials()
          : undefined;
    if (supplied) {
      const encoded = base64(`${supplied.username}:${supplied.password}`);
      headers.set("Authorization", rejectHeaderInjection(`Basic ${encoded}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (typeof opts.body === "string" || opts.body instanceof FormData) {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new ConfigCatApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- code references ----------------------------------------------------

  /** `POST /v1/code-references` - Upload code references. */
  uploadCodeReferences(body: Record<string, unknown>): Promise<void> {
    return this.request<void>("POST", "/v1/code-references", { body });
  }

  /** `POST /v1/code-references/delete-reports` - Delete code reference reports. */
  deleteCodeReferenceReports(body: Record<string, unknown>): Promise<void> {
    return this.request<void>("POST", "/v1/code-references/delete-reports", { body });
  }

  // ---- configs ------------------------------------------------------------

  /** `GET /v1/configs/{configId}` - Get Config. */
  getConfig(configId: string): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>("GET", "/v1/configs/{configId}", {
      pathParams: { configId },
    });
  }

  /** `PUT /v1/configs/{configId}` - Update Config. */
  updateConfig(configId: string, body: Record<string, unknown>): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>("PUT", "/v1/configs/{configId}", {
      pathParams: { configId },
      body,
    });
  }

  /** `DELETE /v1/configs/{configId}` - Delete Config. */
  deleteConfig(configId: string): Promise<void> {
    return this.request<void>("DELETE", "/v1/configs/{configId}", { pathParams: { configId } });
  }

  /** `GET /v1/configs/{configId}/deleted-settings` - List Deleted Settings. */
  getDeletedSettings(configId: string): Promise<unknown[]> {
    return this.request<unknown[]>("GET", "/v1/configs/{configId}/deleted-settings", {
      pathParams: { configId },
    });
  }

  /** `GET /v1/configs/{configId}/environments/{environmentId}` - Get SDK Key. */
  getSdkKeys(configId: string, environmentId: string): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>("GET", "/v1/configs/{configId}/environments/{environmentId}", {
      pathParams: { configId, environmentId },
    });
  }

  /** `GET /v1/configs/{configId}/environments/{environmentId}/values` - Get values. */
  getSettingValues(configId: string, environmentId: string): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      "GET",
      "/v1/configs/{configId}/environments/{environmentId}/values",
      { pathParams: { configId, environmentId } }
    );
  }

  /** `POST /v1/configs/{configId}/environments/{environmentId}/values` - Post values. */
  postSettingValues(
    configId: string,
    environmentId: string,
    body: Record<string, unknown>,
    query?: { reason?: string }
  ): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      "POST",
      "/v1/configs/{configId}/environments/{environmentId}/values",
      { pathParams: { configId, environmentId }, query, body }
    );
  }

  /** `GET /v1/configs/{configId}/settings` - List Flags. */
  getSettings(configId: string): Promise<unknown[]> {
    return this.request<unknown[]>("GET", "/v1/configs/{configId}/settings", { pathParams: { configId } });
  }

  /** `POST /v1/configs/{configId}/settings` - Create Flag. */
  createSetting(configId: string, body: Record<string, unknown>): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>("POST", "/v1/configs/{configId}/settings", {
      pathParams: { configId },
      body,
    });
  }

  // ---- environments -------------------------------------------------------

  /** `GET /v1/environments/{environmentId}` - Get Environment. */
  getEnvironment(environmentId: string): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>("GET", "/v1/environments/{environmentId}", {
      pathParams: { environmentId },
    });
  }

  /** `PUT /v1/environments/{environmentId}` - Update Environment. */
  updateEnvironment(environmentId: string, body: Record<string, unknown>): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>("PUT", "/v1/environments/{environmentId}", {
      pathParams: { environmentId },
      body,
    });
  }

  /** `DELETE /v1/environments/{environmentId}` - Delete Environment. */
  deleteEnvironment(environmentId: string): Promise<void> {
    return this.request<void>("DELETE", "/v1/environments/{environmentId}", {
      pathParams: { environmentId },
    });
  }

  // ---- integration links --------------------------------------------------

  /** `DELETE /v1/environments/{environmentId}/settings/{settingId}/integrationLinks/{integrationLinkType}/{key}` */
  deleteIntegrationLink(
    environmentId: string,
    settingId: number,
    integrationLinkType: string,
    key: string
  ): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      "DELETE",
      "/v1/environments/{environmentId}/settings/{settingId}/integrationLinks/{integrationLinkType}/{key}",
      { pathParams: { environmentId, settingId, integrationLinkType, key } }
    );
  }

  /** `POST /v1/environments/{environmentId}/settings/{settingId}/integrationLinks/{integrationLinkType}/{key}` */
  addOrUpdateIntegrationLink(
    environmentId: string,
    settingId: number,
    integrationLinkType: string,
    key: string,
    body: Record<string, unknown>
  ): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      "POST",
      "/v1/environments/{environmentId}/settings/{settingId}/integrationLinks/{integrationLinkType}/{key}",
      { pathParams: { environmentId, settingId, integrationLinkType, key }, body }
    );
  }

  /** `GET /v1/integrationLink/{integrationLinkType}/{key}/details` - Get Integration link. */
  getIntegrationLinkDetails(integrationLinkType: string, key: string): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>("GET", "/v1/integrationLink/{integrationLinkType}/{key}/details", {
      pathParams: { integrationLinkType, key },
    });
  }

  /** `POST /v1/jira/Connect` - Connect Jira. */
  connectJira(body: Record<string, unknown>): Promise<void> {
    return this.request<void>("POST", "/v1/jira/Connect", { body });
  }

  /** `POST /v1/jira/environments/{environmentId}/settings/{settingId}/integrationLinks/{key}` */
  jiraAddOrUpdateIntegrationLink(
    environmentId: string,
    settingId: number,
    key: string,
    body: Record<string, unknown>
  ): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      "POST",
      "/v1/jira/environments/{environmentId}/settings/{settingId}/integrationLinks/{key}",
      { pathParams: { environmentId, settingId, key }, body }
    );
  }

  // ---- setting values -----------------------------------------------------

  /** `GET /v1/environments/{environmentId}/settings/{settingId}/value` - Get value. */
  getSettingValue(environmentId: string, settingId: number): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      "GET",
      "/v1/environments/{environmentId}/settings/{settingId}/value",
      { pathParams: { environmentId, settingId } }
    );
  }

  /** `PATCH /v1/environments/{environmentId}/settings/{settingId}/value` - Update value. */
  updateSettingValue(
    environmentId: string,
    settingId: number,
    body: unknown[],
    query?: { reason?: string }
  ): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      "PATCH",
      "/v1/environments/{environmentId}/settings/{settingId}/value",
      { pathParams: { environmentId, settingId }, query, body }
    );
  }

  /** `PUT /v1/environments/{environmentId}/settings/{settingId}/value` - Replace value. */
  replaceSettingValue(
    environmentId: string,
    settingId: number,
    body: Record<string, unknown>,
    query?: { reason?: string }
  ): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      "PUT",
      "/v1/environments/{environmentId}/settings/{settingId}/value",
      { pathParams: { environmentId, settingId }, query, body }
    );
  }

  // ---- me / organizations -------------------------------------------------

  /** `GET /v1/me` - Get authenticated user details. */
  getMe(): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>("GET", "/v1/me");
  }

  /** `GET /v1/organizations` - List Organizations. */
  getOrganizations(): Promise<unknown[]> {
    return this.request<unknown[]>("GET", "/v1/organizations");
  }

  /** `GET /v1/organizations/{organizationId}/auditlogs` - List Audit log items for Organization. */
  getOrganizationAuditLogs(
    organizationId: string,
    query?: {
      productId?: string;
      configId?: string;
      environmentId?: string;
      auditLogType?: string;
      fromUtcDateTime?: string;
      toUtcDateTime?: string;
    }
  ): Promise<unknown[]> {
    return this.request<unknown[]>("GET", "/v1/organizations/{organizationId}/auditlogs", {
      pathParams: { organizationId },
      query,
    });
  }

  /** `GET /v1/organizations/{organizationId}/members` - List Organization Members. */
  getOrganizationMembers(organizationId: string): Promise<unknown[]> {
    return this.request<unknown[]>("GET", "/v1/organizations/{organizationId}/members", {
      pathParams: { organizationId },
    });
  }

  /** `DELETE /v1/organizations/{organizationId}/members/{userId}` - Delete Member from Organization. */
  deleteOrganizationMember(organizationId: string, userId: string): Promise<void> {
    return this.request<void>("DELETE", "/v1/organizations/{organizationId}/members/{userId}", {
      pathParams: { organizationId, userId },
    });
  }

  /** `POST /v1/organizations/{organizationId}/members/{userId}` - Update Member Permissions. */
  addMemberToGroup(organizationId: string, userId: string, body: Record<string, unknown>): Promise<void> {
    return this.request<void>("POST", "/v1/organizations/{organizationId}/members/{userId}", {
      pathParams: { organizationId, userId },
      body,
    });
  }

  /** `POST /v1/organizations/{organizationId}/products` - Create Product. */
  createProduct(organizationId: string, body: Record<string, unknown>): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>("POST", "/v1/organizations/{organizationId}/products", {
      pathParams: { organizationId },
      body,
    });
  }

  // ---- permission groups --------------------------------------------------

  /** `GET /v1/permissions/{permissionGroupId}` - Get Permission Group. */
  getPermissionGroup(permissionGroupId: number): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>("GET", "/v1/permissions/{permissionGroupId}", {
      pathParams: { permissionGroupId },
    });
  }

  /** `PUT /v1/permissions/{permissionGroupId}` - Update Permission Group. */
  updatePermissionGroup(permissionGroupId: number, body: Record<string, unknown>): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>("PUT", "/v1/permissions/{permissionGroupId}", {
      pathParams: { permissionGroupId },
      body,
    });
  }

  /** `DELETE /v1/permissions/{permissionGroupId}` - Delete Permission Group. */
  deletePermissionGroup(permissionGroupId: number): Promise<void> {
    return this.request<void>("DELETE", "/v1/permissions/{permissionGroupId}", {
      pathParams: { permissionGroupId },
    });
  }

  // ---- products -----------------------------------------------------------

  /** `GET /v1/products` - List Products. */
  getProducts(): Promise<unknown[]> {
    return this.request<unknown[]>("GET", "/v1/products");
  }

  /** `GET /v1/products/{productId}` - Get Product. */
  getProduct(productId: string): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>("GET", "/v1/products/{productId}", {
      pathParams: { productId },
    });
  }

  /** `PUT /v1/products/{productId}` - Update Product. */
  updateProduct(productId: string, body: Record<string, unknown>): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>("PUT", "/v1/products/{productId}", {
      pathParams: { productId },
      body,
    });
  }

  /** `DELETE /v1/products/{productId}` - Delete Product. */
  deleteProduct(productId: string): Promise<void> {
    return this.request<void>("DELETE", "/v1/products/{productId}", { pathParams: { productId } });
  }

  /** `GET /v1/products/{productId}/auditlogs` - List Audit log items for Product. */
  getAuditLogs(
    productId: string,
    query?: {
      configId?: string;
      environmentId?: string;
      auditLogType?: string;
      fromUtcDateTime?: string;
      toUtcDateTime?: string;
    }
  ): Promise<unknown[]> {
    return this.request<unknown[]>("GET", "/v1/products/{productId}/auditlogs", {
      pathParams: { productId },
      query,
    });
  }

  /** `GET /v1/products/{productId}/configs` - List Configs. */
  getConfigs(productId: string): Promise<unknown[]> {
    return this.request<unknown[]>("GET", "/v1/products/{productId}/configs", {
      pathParams: { productId },
    });
  }

  /** `POST /v1/products/{productId}/configs` - Create Config. */
  createConfig(productId: string, body: Record<string, unknown>): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>("POST", "/v1/products/{productId}/configs", {
      pathParams: { productId },
      body,
    });
  }

  /** `GET /v1/products/{productId}/environments` - List Environments. */
  getEnvironments(productId: string): Promise<unknown[]> {
    return this.request<unknown[]>("GET", "/v1/products/{productId}/environments", {
      pathParams: { productId },
    });
  }

  /** `POST /v1/products/{productId}/environments` - Create Environment. */
  createEnvironment(productId: string, body: Record<string, unknown>): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>("POST", "/v1/products/{productId}/environments", {
      pathParams: { productId },
      body,
    });
  }

  /** `GET /v1/products/{productId}/members` - List Product Members. */
  getProductMembers(productId: string): Promise<unknown[]> {
    return this.request<unknown[]>("GET", "/v1/products/{productId}/members", {
      pathParams: { productId },
    });
  }

  /** `POST /v1/products/{productId}/members/invite` - Invite Member. */
  inviteMember(productId: string, body: Record<string, unknown>): Promise<void> {
    return this.request<void>("POST", "/v1/products/{productId}/members/invite", {
      pathParams: { productId },
      body,
    });
  }

  /** `DELETE /v1/products/{productId}/members/{userId}` - Delete Member from Product. */
  deleteProductMember(productId: string, userId: string): Promise<void> {
    return this.request<void>("DELETE", "/v1/products/{productId}/members/{userId}", {
      pathParams: { productId, userId },
    });
  }

  /** `GET /v1/products/{productId}/permissions` - List Permission Groups. */
  getPermissionGroups(productId: string): Promise<unknown[]> {
    return this.request<unknown[]>("GET", "/v1/products/{productId}/permissions", {
      pathParams: { productId },
    });
  }

  /** `POST /v1/products/{productId}/permissions` - Create Permission Group. */
  createPermissionGroup(productId: string, body: Record<string, unknown>): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>("POST", "/v1/products/{productId}/permissions", {
      pathParams: { productId },
      body,
    });
  }

  /** `GET /v1/products/{productId}/segments` - List Segments. */
  getSegments(productId: string): Promise<unknown[]> {
    return this.request<unknown[]>("GET", "/v1/products/{productId}/segments", {
      pathParams: { productId },
    });
  }

  /** `POST /v1/products/{productId}/segments` - Create Segment. */
  createSegment(productId: string, body: Record<string, unknown>): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>("POST", "/v1/products/{productId}/segments", {
      pathParams: { productId },
      body,
    });
  }

  /** `GET /v1/products/{productId}/tags` - List Tags. */
  getTags(productId: string): Promise<unknown[]> {
    return this.request<unknown[]>("GET", "/v1/products/{productId}/tags", {
      pathParams: { productId },
    });
  }

  /** `POST /v1/products/{productId}/tags` - Create Tag. */
  createTag(productId: string, body: Record<string, unknown>): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>("POST", "/v1/products/{productId}/tags", {
      pathParams: { productId },
      body,
    });
  }

  // ---- segments -----------------------------------------------------------

  /** `GET /v1/segments/{segmentId}` - Get Segment. */
  getSegment(segmentId: string): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>("GET", "/v1/segments/{segmentId}", {
      pathParams: { segmentId },
    });
  }

  /** `PUT /v1/segments/{segmentId}` - Update Segment. */
  updateSegment(segmentId: string, body: Record<string, unknown>): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>("PUT", "/v1/segments/{segmentId}", {
      pathParams: { segmentId },
      body,
    });
  }

  /** `DELETE /v1/segments/{segmentId}` - Delete Segment. */
  deleteSegment(segmentId: string): Promise<void> {
    return this.request<void>("DELETE", "/v1/segments/{segmentId}", { pathParams: { segmentId } });
  }

  // ---- settings -----------------------------------------------------------

  /** `GET /v1/settings/{settingId}` - Get Flag. */
  getSetting(settingId: number): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>("GET", "/v1/settings/{settingId}", {
      pathParams: { settingId },
    });
  }

  /** `PATCH /v1/settings/{settingId}` - Update Flag. */
  updateSetting(settingId: number, body: unknown[]): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>("PATCH", "/v1/settings/{settingId}", {
      pathParams: { settingId },
      body,
    });
  }

  /** `DELETE /v1/settings/{settingId}` - Delete Flag. */
  deleteSetting(settingId: number): Promise<void> {
    return this.request<void>("DELETE", "/v1/settings/{settingId}", { pathParams: { settingId } });
  }

  /** `GET /v1/settings/{settingKeyOrId}/value` - Get value by SDK key. */
  getSettingValueBySdkKey(settingKeyOrId: string, sdkKey?: string): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>("GET", "/v1/settings/{settingKeyOrId}/value", {
      pathParams: { settingKeyOrId },
      headers: sdkKey === undefined ? undefined : { "X-CONFIGCAT-SDKKEY": sdkKey },
    });
  }

  /** `PATCH /v1/settings/{settingKeyOrId}/value` - Update value by SDK key. */
  updateSettingValueBySdkKey(
    settingKeyOrId: string,
    body: unknown[],
    options?: { reason?: string; sdkKey?: string }
  ): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>("PATCH", "/v1/settings/{settingKeyOrId}/value", {
      pathParams: { settingKeyOrId },
      query: options?.reason === undefined ? undefined : { reason: options.reason },
      headers: options?.sdkKey === undefined ? undefined : { "X-CONFIGCAT-SDKKEY": options.sdkKey },
      body,
    });
  }

  /** `PUT /v1/settings/{settingKeyOrId}/value` - Replace value by SDK key. */
  replaceSettingValueBySdkKey(
    settingKeyOrId: string,
    body: Record<string, unknown>,
    options?: { reason?: string; sdkKey?: string }
  ): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>("PUT", "/v1/settings/{settingKeyOrId}/value", {
      pathParams: { settingKeyOrId },
      query: options?.reason === undefined ? undefined : { reason: options.reason },
      headers: options?.sdkKey === undefined ? undefined : { "X-CONFIGCAT-SDKKEY": options.sdkKey },
      body,
    });
  }

  // ---- tags ---------------------------------------------------------------

  /** `GET /v1/tags/{tagId}` - Get Tag. */
  getTag(tagId: number): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>("GET", "/v1/tags/{tagId}", { pathParams: { tagId } });
  }

  /** `PUT /v1/tags/{tagId}` - Update Tag. */
  updateTag(tagId: number, body: Record<string, unknown>): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>("PUT", "/v1/tags/{tagId}", { pathParams: { tagId }, body });
  }

  /** `DELETE /v1/tags/{tagId}` - Delete Tag. */
  deleteTag(tagId: number): Promise<void> {
    return this.request<void>("DELETE", "/v1/tags/{tagId}", { pathParams: { tagId } });
  }

  /** `GET /v1/tags/{tagId}/settings` - List Settings by Tag. */
  getSettingsByTag(tagId: number): Promise<unknown[]> {
    return this.request<unknown[]>("GET", "/v1/tags/{tagId}/settings", { pathParams: { tagId } });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/v1/code-references", operationId: "uploadCodeReferences" },
  { method: "POST", path: "/v1/code-references/delete-reports", operationId: "deleteCodeReferenceReports" },
  { method: "DELETE", path: "/v1/configs/{configId}", operationId: "deleteConfig" },
  { method: "GET", path: "/v1/configs/{configId}", operationId: "getConfig" },
  { method: "PUT", path: "/v1/configs/{configId}", operationId: "updateConfig" },
  { method: "GET", path: "/v1/configs/{configId}/deleted-settings", operationId: "getDeletedSettings" },
  {
    method: "GET",
    path: "/v1/configs/{configId}/environments/{environmentId}",
    operationId: "getSdkKeys",
  },
  {
    method: "GET",
    path: "/v1/configs/{configId}/environments/{environmentId}/values",
    operationId: "getSettingValues",
  },
  {
    method: "POST",
    path: "/v1/configs/{configId}/environments/{environmentId}/values",
    operationId: "postSettingValues",
  },
  { method: "GET", path: "/v1/configs/{configId}/settings", operationId: "getSettings" },
  { method: "POST", path: "/v1/configs/{configId}/settings", operationId: "createSetting" },
  { method: "DELETE", path: "/v1/environments/{environmentId}", operationId: "deleteEnvironment" },
  { method: "GET", path: "/v1/environments/{environmentId}", operationId: "getEnvironment" },
  { method: "PUT", path: "/v1/environments/{environmentId}", operationId: "updateEnvironment" },
  {
    method: "DELETE",
    path: "/v1/environments/{environmentId}/settings/{settingId}/integrationLinks/{integrationLinkType}/{key}",
    operationId: "deleteIntegrationLink",
  },
  {
    method: "POST",
    path: "/v1/environments/{environmentId}/settings/{settingId}/integrationLinks/{integrationLinkType}/{key}",
    operationId: "addOrUpdateIntegrationLink",
  },
  {
    method: "GET",
    path: "/v1/environments/{environmentId}/settings/{settingId}/value",
    operationId: "getSettingValue",
  },
  {
    method: "PATCH",
    path: "/v1/environments/{environmentId}/settings/{settingId}/value",
    operationId: "updateSettingValue",
  },
  {
    method: "PUT",
    path: "/v1/environments/{environmentId}/settings/{settingId}/value",
    operationId: "replaceSettingValue",
  },
  {
    method: "GET",
    path: "/v1/integrationLink/{integrationLinkType}/{key}/details",
    operationId: "getIntegrationLinkDetails",
  },
  { method: "POST", path: "/v1/jira/Connect", operationId: "connectJira" },
  {
    method: "POST",
    path: "/v1/jira/environments/{environmentId}/settings/{settingId}/integrationLinks/{key}",
    operationId: "jiraAddOrUpdateIntegrationLink",
  },
  { method: "GET", path: "/v1/me", operationId: "getMe" },
  { method: "GET", path: "/v1/organizations", operationId: "getOrganizations" },
  {
    method: "GET",
    path: "/v1/organizations/{organizationId}/auditlogs",
    operationId: "getOrganizationAuditLogs",
  },
  {
    method: "GET",
    path: "/v1/organizations/{organizationId}/members",
    operationId: "getOrganizationMembers",
  },
  {
    method: "DELETE",
    path: "/v1/organizations/{organizationId}/members/{userId}",
    operationId: "deleteOrganizationMember",
  },
  {
    method: "POST",
    path: "/v1/organizations/{organizationId}/members/{userId}",
    operationId: "addMemberToGroup",
  },
  {
    method: "POST",
    path: "/v1/organizations/{organizationId}/products",
    operationId: "createProduct",
  },
  { method: "DELETE", path: "/v1/permissions/{permissionGroupId}", operationId: "deletePermissionGroup" },
  { method: "GET", path: "/v1/permissions/{permissionGroupId}", operationId: "getPermissionGroup" },
  { method: "PUT", path: "/v1/permissions/{permissionGroupId}", operationId: "updatePermissionGroup" },
  { method: "GET", path: "/v1/products", operationId: "getProducts" },
  { method: "DELETE", path: "/v1/products/{productId}", operationId: "deleteProduct" },
  { method: "GET", path: "/v1/products/{productId}", operationId: "getProduct" },
  { method: "PUT", path: "/v1/products/{productId}", operationId: "updateProduct" },
  { method: "GET", path: "/v1/products/{productId}/auditlogs", operationId: "getAuditLogs" },
  { method: "GET", path: "/v1/products/{productId}/configs", operationId: "getConfigs" },
  { method: "POST", path: "/v1/products/{productId}/configs", operationId: "createConfig" },
  { method: "GET", path: "/v1/products/{productId}/environments", operationId: "getEnvironments" },
  { method: "POST", path: "/v1/products/{productId}/environments", operationId: "createEnvironment" },
  { method: "GET", path: "/v1/products/{productId}/members", operationId: "getProductMembers" },
  { method: "POST", path: "/v1/products/{productId}/members/invite", operationId: "inviteMember" },
  { method: "DELETE", path: "/v1/products/{productId}/members/{userId}", operationId: "deleteProductMember" },
  { method: "GET", path: "/v1/products/{productId}/permissions", operationId: "getPermissionGroups" },
  { method: "POST", path: "/v1/products/{productId}/permissions", operationId: "createPermissionGroup" },
  { method: "GET", path: "/v1/products/{productId}/segments", operationId: "getSegments" },
  { method: "POST", path: "/v1/products/{productId}/segments", operationId: "createSegment" },
  { method: "GET", path: "/v1/products/{productId}/tags", operationId: "getTags" },
  { method: "POST", path: "/v1/products/{productId}/tags", operationId: "createTag" },
  { method: "DELETE", path: "/v1/segments/{segmentId}", operationId: "deleteSegment" },
  { method: "GET", path: "/v1/segments/{segmentId}", operationId: "getSegment" },
  { method: "PUT", path: "/v1/segments/{segmentId}", operationId: "updateSegment" },
  { method: "DELETE", path: "/v1/settings/{settingId}", operationId: "deleteSetting" },
  { method: "GET", path: "/v1/settings/{settingId}", operationId: "getSetting" },
  { method: "PATCH", path: "/v1/settings/{settingId}", operationId: "updateSetting" },
  { method: "GET", path: "/v1/settings/{settingKeyOrId}/value", operationId: "getSettingValueBySdkKey" },
  { method: "PATCH", path: "/v1/settings/{settingKeyOrId}/value", operationId: "updateSettingValueBySdkKey" },
  { method: "PUT", path: "/v1/settings/{settingKeyOrId}/value", operationId: "replaceSettingValueBySdkKey" },
  { method: "DELETE", path: "/v1/tags/{tagId}", operationId: "deleteTag" },
  { method: "GET", path: "/v1/tags/{tagId}", operationId: "getTag" },
  { method: "PUT", path: "/v1/tags/{tagId}", operationId: "updateTag" },
  { method: "GET", path: "/v1/tags/{tagId}/settings", operationId: "getSettingsByTag" },
];

/**
 * Parameter metadata for every SDK endpoint, keyed by `"METHOD path"`.
 * Derived from the OpenAPI `parameters` arrays so MCP tools can build strict
 * Zod schemas without hand-maintained duplication.
 */
export const ENDPOINT_PARAMS: Readonly<Record<string, readonly EndpointParam[]>> = {
  "POST /v1/code-references": [],
  "POST /v1/code-references/delete-reports": [],
  "DELETE /v1/configs/{configId}": pathParamsOf("configId"),
  "GET /v1/configs/{configId}": pathParamsOf("configId"),
  "PUT /v1/configs/{configId}": pathParamsOf("configId"),
  "GET /v1/configs/{configId}/deleted-settings": pathParamsOf("configId"),
  "GET /v1/configs/{configId}/environments/{environmentId}": pathParamsOf("configId", "environmentId"),
  "GET /v1/configs/{configId}/environments/{environmentId}/values": pathParamsOf("configId", "environmentId"),
  "POST /v1/configs/{configId}/environments/{environmentId}/values": [
    ...pathParamsOf("configId", "environmentId"),
    queryParam("reason"),
  ],
  "GET /v1/configs/{configId}/settings": pathParamsOf("configId"),
  "POST /v1/configs/{configId}/settings": pathParamsOf("configId"),
  "DELETE /v1/environments/{environmentId}": pathParamsOf("environmentId"),
  "GET /v1/environments/{environmentId}": pathParamsOf("environmentId"),
  "PUT /v1/environments/{environmentId}": pathParamsOf("environmentId"),
  "DELETE /v1/environments/{environmentId}/settings/{settingId}/integrationLinks/{integrationLinkType}/{key}":
    pathParamsOf("environmentId", "settingId", "integrationLinkType", "key"),
  "POST /v1/environments/{environmentId}/settings/{settingId}/integrationLinks/{integrationLinkType}/{key}":
    pathParamsOf("environmentId", "settingId", "integrationLinkType", "key"),
  "GET /v1/environments/{environmentId}/settings/{settingId}/value": pathParamsOf("environmentId", "settingId"),
  "PATCH /v1/environments/{environmentId}/settings/{settingId}/value": [
    ...pathParamsOf("environmentId", "settingId"),
    queryParam("reason"),
  ],
  "PUT /v1/environments/{environmentId}/settings/{settingId}/value": [
    ...pathParamsOf("environmentId", "settingId"),
    queryParam("reason"),
  ],
  "GET /v1/integrationLink/{integrationLinkType}/{key}/details": pathParamsOf("integrationLinkType", "key"),
  "POST /v1/jira/Connect": [],
  "POST /v1/jira/environments/{environmentId}/settings/{settingId}/integrationLinks/{key}": pathParamsOf(
    "environmentId",
    "settingId",
    "key"
  ),
  "GET /v1/me": [],
  "GET /v1/organizations": [],
  "GET /v1/organizations/{organizationId}/auditlogs": [
    ...pathParamsOf("organizationId"),
    queryParam("productId"),
    queryParam("configId"),
    queryParam("environmentId"),
    queryParam("auditLogType"),
    queryParam("fromUtcDateTime"),
    queryParam("toUtcDateTime"),
  ],
  "GET /v1/organizations/{organizationId}/members": pathParamsOf("organizationId"),
  "DELETE /v1/organizations/{organizationId}/members/{userId}": pathParamsOf("organizationId", "userId"),
  "POST /v1/organizations/{organizationId}/members/{userId}": pathParamsOf("organizationId", "userId"),
  "POST /v1/organizations/{organizationId}/products": pathParamsOf("organizationId"),
  "DELETE /v1/permissions/{permissionGroupId}": pathParamsOf("permissionGroupId"),
  "GET /v1/permissions/{permissionGroupId}": pathParamsOf("permissionGroupId"),
  "PUT /v1/permissions/{permissionGroupId}": pathParamsOf("permissionGroupId"),
  "GET /v1/products": [],
  "DELETE /v1/products/{productId}": pathParamsOf("productId"),
  "GET /v1/products/{productId}": pathParamsOf("productId"),
  "PUT /v1/products/{productId}": pathParamsOf("productId"),
  "GET /v1/products/{productId}/auditlogs": [
    ...pathParamsOf("productId"),
    queryParam("configId"),
    queryParam("environmentId"),
    queryParam("auditLogType"),
    queryParam("fromUtcDateTime"),
    queryParam("toUtcDateTime"),
  ],
  "GET /v1/products/{productId}/configs": pathParamsOf("productId"),
  "POST /v1/products/{productId}/configs": pathParamsOf("productId"),
  "GET /v1/products/{productId}/environments": pathParamsOf("productId"),
  "POST /v1/products/{productId}/environments": pathParamsOf("productId"),
  "GET /v1/products/{productId}/members": pathParamsOf("productId"),
  "POST /v1/products/{productId}/members/invite": pathParamsOf("productId"),
  "DELETE /v1/products/{productId}/members/{userId}": pathParamsOf("productId", "userId"),
  "GET /v1/products/{productId}/permissions": pathParamsOf("productId"),
  "POST /v1/products/{productId}/permissions": pathParamsOf("productId"),
  "GET /v1/products/{productId}/segments": pathParamsOf("productId"),
  "POST /v1/products/{productId}/segments": pathParamsOf("productId"),
  "GET /v1/products/{productId}/tags": pathParamsOf("productId"),
  "POST /v1/products/{productId}/tags": pathParamsOf("productId"),
  "DELETE /v1/segments/{segmentId}": pathParamsOf("segmentId"),
  "GET /v1/segments/{segmentId}": pathParamsOf("segmentId"),
  "PUT /v1/segments/{segmentId}": pathParamsOf("segmentId"),
  "DELETE /v1/settings/{settingId}": pathParamsOf("settingId"),
  "GET /v1/settings/{settingId}": pathParamsOf("settingId"),
  "PATCH /v1/settings/{settingId}": pathParamsOf("settingId"),
  "GET /v1/settings/{settingKeyOrId}/value": [
    ...pathParamsOf("settingKeyOrId"),
    headerParam("X-CONFIGCAT-SDKKEY"),
  ],
  "PATCH /v1/settings/{settingKeyOrId}/value": [
    ...pathParamsOf("settingKeyOrId"),
    queryParam("reason"),
    headerParam("X-CONFIGCAT-SDKKEY"),
  ],
  "PUT /v1/settings/{settingKeyOrId}/value": [
    ...pathParamsOf("settingKeyOrId"),
    queryParam("reason"),
    headerParam("X-CONFIGCAT-SDKKEY"),
  ],
  "DELETE /v1/tags/{tagId}": pathParamsOf("tagId"),
  "GET /v1/tags/{tagId}": pathParamsOf("tagId"),
  "PUT /v1/tags/{tagId}": pathParamsOf("tagId"),
  "GET /v1/tags/{tagId}/settings": pathParamsOf("tagId"),
};
