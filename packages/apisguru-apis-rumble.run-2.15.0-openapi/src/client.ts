/**
 * Zero-dependency TypeScript SDK for the Rumble (runZero) API 2.15.0
 * (`apisguru-apis-rumble.run-2.15.0-openapi`).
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
  { method: "GET", path: "/account/agents", operationId: "getAccountAgents" },
  { method: "GET", path: "/account/credentials", operationId: "getAccountCredentials" },
  { method: "PUT", path: "/account/credentials", operationId: "createAccountCredential" },
  { method: "DELETE", path: "/account/credentials/{credential_id}", operationId: "removeAccountCredential" },
  { method: "GET", path: "/account/credentials/{credential_id}", operationId: "getAccountCredential" },
  { method: "GET", path: "/account/events.json", operationId: "exportEventsJSON" },
  { method: "GET", path: "/account/events.jsonl", operationId: "exportEventsJSONL" },
  { method: "GET", path: "/account/groups", operationId: "getAccountGroups" },
  { method: "POST", path: "/account/groups", operationId: "createAccountGroup" },
  { method: "PUT", path: "/account/groups", operationId: "updateAccountGroup" },
  { method: "DELETE", path: "/account/groups/{group_id}", operationId: "removeAccountGroup" },
  { method: "GET", path: "/account/groups/{group_id}", operationId: "getAccountGroup" },
  { method: "GET", path: "/account/keys", operationId: "getAccountKeys" },
  { method: "PUT", path: "/account/keys", operationId: "createAccountKey" },
  { method: "DELETE", path: "/account/keys/{key_id}", operationId: "removeAccountKey" },
  { method: "GET", path: "/account/keys/{key_id}", operationId: "getAccountKey" },
  { method: "PATCH", path: "/account/keys/{key_id}/rotate", operationId: "rotateAccountKey" },
  { method: "GET", path: "/account/license", operationId: "getAccountLicense" },
  { method: "GET", path: "/account/orgs", operationId: "getAccountOrganizations" },
  { method: "PUT", path: "/account/orgs", operationId: "createAccountOrganization" },
  { method: "DELETE", path: "/account/orgs/{org_id}", operationId: "removeAccountOrganization" },
  { method: "GET", path: "/account/orgs/{org_id}", operationId: "getAccountOrganization" },
  { method: "PATCH", path: "/account/orgs/{org_id}", operationId: "updateAccountOrganization" },
  { method: "DELETE", path: "/account/orgs/{org_id}/exportToken", operationId: "deleteAccountOrganizationExportToken" },
  { method: "PATCH", path: "/account/orgs/{org_id}/exportToken/rotate", operationId: "rotateAccountOrganizationExportToken" },
  { method: "GET", path: "/account/sites", operationId: "getAccountSites" },
  { method: "GET", path: "/account/sso/groups", operationId: "getAccountGroupMappings" },
  { method: "POST", path: "/account/sso/groups", operationId: "createAccountGroupMapping" },
  { method: "PUT", path: "/account/sso/groups", operationId: "updateAccountGroupMapping" },
  { method: "DELETE", path: "/account/sso/groups/{group_mapping_id}", operationId: "removeAccountGroupMapping" },
  { method: "GET", path: "/account/sso/groups/{group_mapping_id}", operationId: "getAccountGroupMapping" },
  { method: "GET", path: "/account/tasks", operationId: "getAccountTasks" },
  { method: "GET", path: "/account/tasks/templates", operationId: "getAccountScanTemplates" },
  { method: "POST", path: "/account/tasks/templates", operationId: "createAccountScanTemplate" },
  { method: "PUT", path: "/account/tasks/templates", operationId: "updateAccountScanTemplate" },
  { method: "DELETE", path: "/account/tasks/templates/{scan_template_id}", operationId: "removeAccountScanTemplate" },
  { method: "GET", path: "/account/tasks/templates/{scan_template_id}", operationId: "getAccountScanTemplate" },
  { method: "GET", path: "/account/users", operationId: "getAccountUsers" },
  { method: "PUT", path: "/account/users", operationId: "createAccountUser" },
  { method: "PUT", path: "/account/users/invite", operationId: "createAccountUserInvite" },
  { method: "DELETE", path: "/account/users/{user_id}", operationId: "removeAccountUser" },
  { method: "GET", path: "/account/users/{user_id}", operationId: "getAccountUser" },
  { method: "PATCH", path: "/account/users/{user_id}", operationId: "updateAccountUser" },
  { method: "PATCH", path: "/account/users/{user_id}/resetLockout", operationId: "resetAccountUserLockout" },
  { method: "PATCH", path: "/account/users/{user_id}/resetMFA", operationId: "resetAccountUserMFA" },
  { method: "PATCH", path: "/account/users/{user_id}/resetPassword", operationId: "resetAccountUserPassword" },
  { method: "GET", path: "/export/org/assets.cisco.csv", operationId: "exportAssetsCiscoCSV" },
  { method: "GET", path: "/export/org/assets.csv", operationId: "exportAssetsCSV" },
  { method: "GET", path: "/export/org/assets.json", operationId: "exportAssetsJSON" },
  { method: "GET", path: "/export/org/assets.jsonl", operationId: "exportAssetsJSONL" },
  { method: "GET", path: "/export/org/assets.nmap.xml", operationId: "exportAssetsNmapXML" },
  { method: "GET", path: "/export/org/assets.servicenow.csv", operationId: "snowExportAssetsCSV" },
  { method: "GET", path: "/export/org/assets.servicenow.json", operationId: "snowExportAssetsJSON" },
  { method: "GET", path: "/export/org/assets/sync/created/assets.json", operationId: "splunkAssetSyncCreatedJSON" },
  { method: "GET", path: "/export/org/assets/sync/updated/assets.json", operationId: "splunkAssetSyncUpdatedJSON" },
  { method: "GET", path: "/export/org/services.csv", operationId: "exportServicesCSV" },
  { method: "GET", path: "/export/org/services.json", operationId: "exportServicesJSON" },
  { method: "GET", path: "/export/org/services.jsonl", operationId: "exportServicesJSONL" },
  { method: "GET", path: "/export/org/services.servicenow.csv", operationId: "snowExportServicesCSV" },
  { method: "GET", path: "/export/org/sites.csv", operationId: "exportSitesCSV" },
  { method: "GET", path: "/export/org/sites.json", operationId: "exportSitesJSON" },
  { method: "GET", path: "/export/org/sites.jsonl", operationId: "exportSitesJSONL" },
  { method: "GET", path: "/export/org/wireless.csv", operationId: "exportWirelessCSV" },
  { method: "GET", path: "/export/org/wireless.json", operationId: "exportWirelessJSON" },
  { method: "GET", path: "/export/org/wireless.jsonl", operationId: "exportWirelessJSONL" },
  { method: "GET", path: "/org", operationId: "getOrganization" },
  { method: "PATCH", path: "/org", operationId: "updateOrganization" },
  { method: "GET", path: "/org/agents", operationId: "getAgents" },
  { method: "DELETE", path: "/org/agents/{agent_id}", operationId: "removeAgent" },
  { method: "GET", path: "/org/agents/{agent_id}", operationId: "getAgent" },
  { method: "PATCH", path: "/org/agents/{agent_id}", operationId: "updateAgentSite" },
  { method: "POST", path: "/org/agents/{agent_id}/update", operationId: "upgradeAgent" },
  { method: "GET", path: "/org/assets", operationId: "getAssets" },
  { method: "POST", path: "/org/assets/bulk/clearTags", operationId: "clearBulkAssetTags" },
  { method: "PATCH", path: "/org/assets/bulk/tags", operationId: "updateBulkAssetTags" },
  { method: "GET", path: "/org/assets/top.hw.csv", operationId: "exportAssetTopHWCSV" },
  { method: "GET", path: "/org/assets/top.os.csv", operationId: "exportAssetTopOSCSV" },
  { method: "GET", path: "/org/assets/top.tags.csv", operationId: "exportAssetTopTagsCSV" },
  { method: "GET", path: "/org/assets/top.types.csv", operationId: "exportAssetTopTypesCSV" },
  { method: "DELETE", path: "/org/assets/{asset_id}", operationId: "removeAsset" },
  { method: "GET", path: "/org/assets/{asset_id}", operationId: "getAsset" },
  { method: "PATCH", path: "/org/assets/{asset_id}/comments", operationId: "updateAssetComments" },
  { method: "PATCH", path: "/org/assets/{asset_id}/tags", operationId: "updateAssetTags" },
  { method: "DELETE", path: "/org/key", operationId: "removeKey" },
  { method: "GET", path: "/org/key", operationId: "getKey" },
  { method: "PATCH", path: "/org/key/rotate", operationId: "rotateKey" },
  { method: "GET", path: "/org/services", operationId: "getServices" },
  { method: "GET", path: "/org/services/subnet.stats.csv", operationId: "exportSubnetUtilizationStatsCSV" },
  { method: "GET", path: "/org/services/top.products.csv", operationId: "exportServicesTopProductsCSV" },
  { method: "GET", path: "/org/services/top.protocols.csv", operationId: "exportServicesTopProtocolsCSV" },
  { method: "GET", path: "/org/services/top.tcp.csv", operationId: "exportServicesTopTCPCSV" },
  { method: "GET", path: "/org/services/top.udp.csv", operationId: "exportServicesTopUDPCSV" },
  { method: "DELETE", path: "/org/services/{service_id}", operationId: "removeService" },
  { method: "GET", path: "/org/services/{service_id}", operationId: "getService" },
  { method: "GET", path: "/org/sites", operationId: "getSites" },
  { method: "PUT", path: "/org/sites", operationId: "createSite" },
  { method: "DELETE", path: "/org/sites/{site_id}", operationId: "removeSite" },
  { method: "GET", path: "/org/sites/{site_id}", operationId: "getSite" },
  { method: "PATCH", path: "/org/sites/{site_id}", operationId: "updateSite" },
  { method: "PUT", path: "/org/sites/{site_id}/import", operationId: "importScanData" },
  { method: "PUT", path: "/org/sites/{site_id}/import/nessus", operationId: "importNessusScanData" },
  { method: "PUT", path: "/org/sites/{site_id}/scan", operationId: "createScan" },
  { method: "GET", path: "/org/tasks", operationId: "getTasks" },
  { method: "GET", path: "/org/tasks/{task_id}", operationId: "getTask" },
  { method: "PATCH", path: "/org/tasks/{task_id}", operationId: "updateTask" },
  { method: "GET", path: "/org/tasks/{task_id}/changes", operationId: "getTaskChangeReport" },
  { method: "GET", path: "/org/tasks/{task_id}/data", operationId: "getTaskScanData" },
  { method: "POST", path: "/org/tasks/{task_id}/hide", operationId: "hideTask" },
  { method: "GET", path: "/org/tasks/{task_id}/log", operationId: "getTaskLog" },
  { method: "POST", path: "/org/tasks/{task_id}/stop", operationId: "stopTask" },
  { method: "GET", path: "/org/wireless", operationId: "getWirelessLANs" },
  { method: "DELETE", path: "/org/wireless/{wireless_id}", operationId: "removeWirelessLAN" },
  { method: "GET", path: "/org/wireless/{wireless_id}", operationId: "getWirelessLAN" },
  { method: "GET", path: "/releases/agent/version", operationId: "getLatestAgentVersion" },
  { method: "GET", path: "/releases/platform/version", operationId: "getLatestPlatformVersion" },
  { method: "GET", path: "/releases/scanner/version", operationId: "getLatestScannerVersion" },
];

/** Operation id of any endpoint in {@link SDK_ENDPOINTS}. */
export type OperationId = string;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://console.rumble.run/api/v1.0`. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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

/** Per-call options accepted by {@link OrchidClient.call}. */
export interface CallOptions {
  /** Values for `{placeholders}` in the endpoint path. */
  path?: Record<string, string | number>;
  /** Query-string parameters; `undefined`, `null` and `""` are omitted. */
  query?: Record<string, QueryValue>;
  /** Request body, serialized according to {@link CallOptions.contentType}. */
  body?: unknown;
  /** Body content type (default `application/json` when a body is present). */
  contentType?: string;
  /** Caller abort signal forwarded to the request. */
  signal?: AbortSignal;
  /** Return the raw response text instead of decoding JSON. */
  raw?: boolean;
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

const DEFAULT_BASE_URL = "https://console.rumble.run/api/v1.0";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const PATH_PARAM = /\{(\w+)\}/g;

function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

function encodeSegment(value: string | number): string {
  const text = String(value);
  if (text === "." || text === ".." || text.includes("/") || text.includes("\\") || CONTROL_CHARS.test(text)) {
    throw new Error(`Unsafe path parameter value: ${text}`);
  }
  return encodeURIComponent(text);
}

function fillPath(template: string, params: Record<string, string | number>): string {
  return template.replace(PATH_PARAM, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeSegment(value);
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function serializeBody(body: unknown, contentType: string): BodyInit | undefined {
  if (body === undefined) {
    return undefined;
  }
  if (typeof body === "string" || body instanceof URLSearchParams || body instanceof ArrayBuffer || body instanceof Blob) {
    return body;
  }
  if (contentType.includes("json")) {
    return JSON.stringify(body);
  }
  throw new Error(`Unsupported body type for content type ${contentType}`);
}

/**
 * Typed client for the Rumble (runZero) API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.RUMBLE_TOKEN });
 * const sites = await client.call("getSites");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Look up the OpenAPI operation with the given id. */
  endpoint(operationId: OperationId): EndpointSpec {
    const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!found) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return found;
  }

  /** Every operation supported by this client. */
  listEndpoints(): readonly EndpointSpec[] {
    return SDK_ENDPOINTS;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute one OpenAPI operation by id. */
  async call<T = unknown>(operationId: OperationId, options: CallOptions = {}): Promise<T> {
    const endpoint = this.endpoint(operationId);
    const target = fillPath(endpoint.path, options.path ?? {});
    const url = this.buildUrl(target, options.query);
    const contentType = options.contentType ?? (options.body === undefined ? "" : "application/json");
    const payload = serializeBody(options.body, contentType);
    return this.request<T>(endpoint, url, payload, contentType, options);
  }

  private async request<T>(
    endpoint: EndpointSpec,
    url: URL,
    payload: BodyInit | undefined,
    contentType: string,
    options: CallOptions
  ): Promise<T> {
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
        if (this.token) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined && contentType) {
          headers.set("Content-Type", contentType);
        }

        const init: RequestInit = { method: endpoint.method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();

        if (response.ok) {
          if (options.raw) {
            return text as T;
          }
          if (text.length === 0) {
            return undefined as T;
          }
          const type = response.headers.get("Content-Type") ?? "";
          if (type.includes("json")) {
            try {
              return JSON.parse(text) as T;
            } catch {
              throw new ApiError("Malformed JSON response", response.status, text);
            }
          }
          return text as T;
        }

        let parsed: unknown = text;
        try {
          parsed = text.length === 0 ? undefined : JSON.parse(text);
        } catch {
          parsed = text;
        }

        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${endpoint.method} ${endpoint.path}`,
          response.status,
          parsed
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
    throw new Error(`Request failed: ${endpoint.method} ${endpoint.path}`);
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
