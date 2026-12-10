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

const RETRYABLE = "429 502 503 504";
const PATH_PARAM_RE = /\{([^}]+)\}/g;
const BASE64_TABLE = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function retryable(status: number): boolean {
  return RETRYABLE.includes(String(status));
}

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
  if (/[/\\%]|\.\./.test(raw)) {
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
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i] ?? 0;
    const b1 = bytes[i + 1];
    const b2 = bytes[i + 2];
    out += BASE64_TABLE[b0 >> 2];
    out += BASE64_TABLE[((b0 & 3) << 4) | ((b1 ?? 0) >> 4)];
    out += b1 === undefined ? "=" : BASE64_TABLE[((b1 & 15) << 2) | ((b2 ?? 0) >> 6)];
    out += b2 === undefined ? "=" : BASE64_TABLE[b2 & 63];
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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the ConfigCat Public Management API v1. */
export class ConfigCatClient {
  readonly baseUrl: string;
  private readonly options: ConfigCatClientOptions;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ConfigCatClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? "https://api.configcat.com";
    this.options = options;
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
        const retryableErr =
          err instanceof ConfigCatApiError ? retryable(err.status) : err instanceof Error;
        if (attempt >= this.maxRetries || !retryableErr) {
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
    const headers = new Headers(this.options.headers);
    for (const [key, value] of Object.entries(opts.headers ?? {})) {
      headers.set(key, rejectHeaderInjection(value));
    }
    const supplied =
      this.options.username !== undefined && this.options.password !== undefined
        ? { username: this.options.username, password: this.options.password }
        : await this.options.getCredentials?.();
    if (supplied) {
      headers.set(
        "Authorization",
        rejectHeaderInjection(`Basic ${base64(`${supplied.username}:${supplied.password}`)}`)
      );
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
      const parsed = parseBody(await response.text());
      if (response.ok) {
        return parsed as T;
      }
      const error = new ConfigCatApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (retryable(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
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

interface Route {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ROUTES: readonly (readonly [string, string, string])[] = [
  ["POST", "/v1/code-references", "uploadCodeReferences"],
  ["POST", "/v1/code-references/delete-reports", "deleteCodeReferenceReports"],
  ["DELETE", "/v1/configs/{configId}", "deleteConfig"],
  ["GET", "/v1/configs/{configId}", "getConfig"],
  ["PUT", "/v1/configs/{configId}", "updateConfig"],
  ["GET", "/v1/configs/{configId}/deleted-settings", "getDeletedSettings"],
  ["GET", "/v1/configs/{configId}/environments/{environmentId}", "getSdkKeys"],
  ["GET", "/v1/configs/{configId}/environments/{environmentId}/values", "getSettingValues"],
  ["POST", "/v1/configs/{configId}/environments/{environmentId}/values", "postSettingValues"],
  ["GET", "/v1/configs/{configId}/settings", "getSettings"],
  ["POST", "/v1/configs/{configId}/settings", "createSetting"],
  ["DELETE", "/v1/environments/{environmentId}", "deleteEnvironment"],
  ["GET", "/v1/environments/{environmentId}", "getEnvironment"],
  ["PUT", "/v1/environments/{environmentId}", "updateEnvironment"],
  [
    "DELETE",
    "/v1/environments/{environmentId}/settings/{settingId}/integrationLinks/{integrationLinkType}/{key}",
    "deleteIntegrationLink",
  ],
  [
    "POST",
    "/v1/environments/{environmentId}/settings/{settingId}/integrationLinks/{integrationLinkType}/{key}",
    "addOrUpdateIntegrationLink",
  ],
  ["GET", "/v1/environments/{environmentId}/settings/{settingId}/value", "getSettingValue"],
  ["PATCH", "/v1/environments/{environmentId}/settings/{settingId}/value", "updateSettingValue"],
  ["PUT", "/v1/environments/{environmentId}/settings/{settingId}/value", "replaceSettingValue"],
  ["GET", "/v1/integrationLink/{integrationLinkType}/{key}/details", "getIntegrationLinkDetails"],
  ["POST", "/v1/jira/Connect", "connectJira"],
  ["POST", "/v1/jira/environments/{environmentId}/settings/{settingId}/integrationLinks/{key}", "jiraAddOrUpdateIntegrationLink"],
  ["GET", "/v1/me", "getMe"],
  ["GET", "/v1/organizations", "getOrganizations"],
  ["GET", "/v1/organizations/{organizationId}/auditlogs", "getOrganizationAuditLogs"],
  ["GET", "/v1/organizations/{organizationId}/members", "getOrganizationMembers"],
  ["DELETE", "/v1/organizations/{organizationId}/members/{userId}", "deleteOrganizationMember"],
  ["POST", "/v1/organizations/{organizationId}/members/{userId}", "addMemberToGroup"],
  ["POST", "/v1/organizations/{organizationId}/products", "createProduct"],
  ["DELETE", "/v1/permissions/{permissionGroupId}", "deletePermissionGroup"],
  ["GET", "/v1/permissions/{permissionGroupId}", "getPermissionGroup"],
  ["PUT", "/v1/permissions/{permissionGroupId}", "updatePermissionGroup"],
  ["GET", "/v1/products", "getProducts"],
  ["DELETE", "/v1/products/{productId}", "deleteProduct"],
  ["GET", "/v1/products/{productId}", "getProduct"],
  ["PUT", "/v1/products/{productId}", "updateProduct"],
  ["GET", "/v1/products/{productId}/auditlogs", "getAuditLogs"],
  ["GET", "/v1/products/{productId}/configs", "getConfigs"],
  ["POST", "/v1/products/{productId}/configs", "createConfig"],
  ["GET", "/v1/products/{productId}/environments", "getEnvironments"],
  ["POST", "/v1/products/{productId}/environments", "createEnvironment"],
  ["GET", "/v1/products/{productId}/members", "getProductMembers"],
  ["POST", "/v1/products/{productId}/members/invite", "inviteMember"],
  ["DELETE", "/v1/products/{productId}/members/{userId}", "deleteProductMember"],
  ["GET", "/v1/products/{productId}/permissions", "getPermissionGroups"],
  ["POST", "/v1/products/{productId}/permissions", "createPermissionGroup"],
  ["GET", "/v1/products/{productId}/segments", "getSegments"],
  ["POST", "/v1/products/{productId}/segments", "createSegment"],
  ["GET", "/v1/products/{productId}/tags", "getTags"],
  ["POST", "/v1/products/{productId}/tags", "createTag"],
  ["DELETE", "/v1/segments/{segmentId}", "deleteSegment"],
  ["GET", "/v1/segments/{segmentId}", "getSegment"],
  ["PUT", "/v1/segments/{segmentId}", "updateSegment"],
  ["DELETE", "/v1/settings/{settingId}", "deleteSetting"],
  ["GET", "/v1/settings/{settingId}", "getSetting"],
  ["PATCH", "/v1/settings/{settingId}", "updateSetting"],
  ["GET", "/v1/settings/{settingKeyOrId}/value", "getSettingValueBySdkKey"],
  ["PATCH", "/v1/settings/{settingKeyOrId}/value", "updateSettingValueBySdkKey"],
  ["PUT", "/v1/settings/{settingKeyOrId}/value", "replaceSettingValueBySdkKey"],
  ["DELETE", "/v1/tags/{tagId}", "deleteTag"],
  ["GET", "/v1/tags/{tagId}", "getTag"],
  ["PUT", "/v1/tags/{tagId}", "updateTag"],
  ["GET", "/v1/tags/{tagId}/settings", "getSettingsByTag"],
];

function toRoute([method, path, operationId]: readonly [string, string, string]): Route {
  return { method, path, operationId };
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ROUTES.map(toRoute);
