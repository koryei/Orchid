/**
 * Zero-dependency TypeScript SDK for the Rudder API v17
 * (`apisguru-apis-rudder.example.local-17-openapi`).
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
  { method: "GET", path: "/api/changeRequests", operationId: "listChangeRequests" },
  { method: "GET", path: "/archives/export", operationId: "export" },
  { method: "POST", path: "/archives/import", operationId: "import" },
  { method: "GET", path: "/branding", operationId: "getBrandingConf" },
  { method: "POST", path: "/branding", operationId: "updateBRandingConf" },
  { method: "POST", path: "/branding/reload", operationId: "reloadBrandingConf" },
  { method: "GET", path: "/campaigns", operationId: "allCampaigns" },
  { method: "POST", path: "/campaigns", operationId: "saveCampaign" },
  { method: "GET", path: "/campaigns/events", operationId: "getAllCampaignEvents" },
  { method: "DELETE", path: "/campaigns/events/{id}", operationId: "deleteCampaignEvent" },
  { method: "GET", path: "/campaigns/events/{id}", operationId: "getCampaignEvent" },
  { method: "POST", path: "/campaigns/events/{id}", operationId: "saveCampaignEvent" },
  { method: "DELETE", path: "/campaigns/{id}", operationId: "deleteCampaign" },
  { method: "GET", path: "/campaigns/{id}", operationId: "getCampaign" },
  { method: "GET", path: "/campaigns/{id}/events", operationId: "getEventsCampaign" },
  { method: "POST", path: "/campaigns/{id}/schedule", operationId: "scheduleCampaign" },
  { method: "DELETE", path: "/changeRequests/{changeRequestId}", operationId: "declineChangeRequest" },
  { method: "GET", path: "/changeRequests/{changeRequestId}", operationId: "changeRequestDetails" },
  { method: "POST", path: "/changeRequests/{changeRequestId}", operationId: "updateChangeRequest" },
  { method: "POST", path: "/changeRequests/{changeRequestId}/accept", operationId: "acceptChangeRequest" },
  { method: "GET", path: "/compliance", operationId: "getGlobalCompliance" },
  { method: "GET", path: "/compliance/directives", operationId: "getDirectivesCompliance" },
  { method: "GET", path: "/compliance/directives/{directiveId}", operationId: "getDirectiveComplianceId" },
  { method: "GET", path: "/compliance/nodes", operationId: "getNodesCompliance" },
  { method: "GET", path: "/compliance/nodes/{nodeId}", operationId: "getNodeCompliance" },
  { method: "GET", path: "/compliance/rules", operationId: "getRulesCompliance" },
  { method: "GET", path: "/compliance/rules/{ruleId}", operationId: "getRuleCompliance" },
  { method: "GET", path: "/cve", operationId: "getAllCve" },
  { method: "POST", path: "/cve/check", operationId: "checkCVE" },
  { method: "GET", path: "/cve/check/config", operationId: "getCVECheckConfiguration" },
  { method: "POST", path: "/cve/check/config", operationId: "updateCVECheckConfiguration" },
  { method: "GET", path: "/cve/check/last", operationId: "getLastCVECheck" },
  { method: "POST", path: "/cve/list", operationId: "getCVEList" },
  { method: "POST", path: "/cve/update", operationId: "updateCVE" },
  { method: "POST", path: "/cve/update/fs", operationId: "readCVEfromFS" },
  { method: "GET", path: "/cve/{cveId}", operationId: "getCve" },
  { method: "GET", path: "/datasources", operationId: "getAllDataSources" },
  { method: "PUT", path: "/datasources", operationId: "createDataSource" },
  { method: "POST", path: "/datasources/reload", operationId: "ReloadAllDatasourcesAllNodes" },
  { method: "POST", path: "/datasources/reload/{datasourceId}", operationId: "ReloadOneDatasourceAllNodes" },
  { method: "DELETE", path: "/datasources/{datasourceId}", operationId: "deleteDataSource" },
  { method: "GET", path: "/datasources/{datasourceId}", operationId: "getDataSource" },
  { method: "POST", path: "/datasources/{datasourceId}", operationId: "updateDataSource" },
  { method: "GET", path: "/directives", operationId: "listDirectives" },
  { method: "PUT", path: "/directives", operationId: "createDirective" },
  { method: "DELETE", path: "/directives/{directiveId}", operationId: "deleteDirective" },
  { method: "GET", path: "/directives/{directiveId}", operationId: "directiveDetails" },
  { method: "POST", path: "/directives/{directiveId}", operationId: "updateDirective" },
  { method: "POST", path: "/directives/{directiveId}/check", operationId: "checkDirective" },
  { method: "GET", path: "/groups", operationId: "listGroups" },
  { method: "PUT", path: "/groups", operationId: "createGroup" },
  { method: "PUT", path: "/groups/categories", operationId: "CreateGroupCategory" },
  { method: "DELETE", path: "/groups/categories/{groupCategoryId}", operationId: "DeleteGroupCategory" },
  { method: "GET", path: "/groups/categories/{groupCategoryId}", operationId: "GetGroupCategoryDetails" },
  { method: "POST", path: "/groups/categories/{groupCategoryId}", operationId: "UpdateGroupCategory" },
  { method: "GET", path: "/groups/tree", operationId: "GetGroupTree" },
  { method: "DELETE", path: "/groups/{groupId}", operationId: "deleteGroup" },
  { method: "GET", path: "/groups/{groupId}", operationId: "groupDetails" },
  { method: "POST", path: "/groups/{groupId}", operationId: "updateGroup" },
  { method: "POST", path: "/groups/{groupId}/reload", operationId: "reloadGroup" },
  { method: "GET", path: "/info", operationId: "apiGeneralInformations" },
  { method: "GET", path: "/info/details/{endpointName}", operationId: "apiInformations" },
  { method: "GET", path: "/info/{sectionId}", operationId: "apiSubInformations" },
  { method: "GET", path: "/inventories/info", operationId: "queueInformation" },
  { method: "POST", path: "/inventories/upload", operationId: "uploadInventory" },
  { method: "POST", path: "/inventories/watcher/restart", operationId: "fileWatcherRestart" },
  { method: "POST", path: "/inventories/watcher/start", operationId: "fileWatcherStart" },
  { method: "POST", path: "/inventories/watcher/stop", operationId: "fileWatcherStop" },
  { method: "GET", path: "/methods", operationId: "methods" },
  { method: "POST", path: "/methods/reload", operationId: "reloadMethods" },
  { method: "GET", path: "/nodes", operationId: "listAcceptedNodes" },
  { method: "PUT", path: "/nodes", operationId: "createNodes" },
  { method: "POST", path: "/nodes/applyPolicy", operationId: "applyPolicyAllNodes" },
  { method: "GET", path: "/nodes/pending", operationId: "listPendingNodes" },
  { method: "POST", path: "/nodes/pending/{nodeId}", operationId: "changePendingNodeStatus" },
  { method: "GET", path: "/nodes/status", operationId: "getNodesStatus" },
  { method: "DELETE", path: "/nodes/{nodeId}", operationId: "deleteNode" },
  { method: "GET", path: "/nodes/{nodeId}", operationId: "nodeDetails" },
  { method: "POST", path: "/nodes/{nodeId}", operationId: "updateNode" },
  { method: "POST", path: "/nodes/{nodeId}/applyPolicy", operationId: "applyPolicy" },
  { method: "POST", path: "/nodes/{nodeId}/fetchData", operationId: "ReloadAllDatasourcesOneNode" },
  { method: "POST", path: "/nodes/{nodeId}/fetchData/{datasourceId}", operationId: "ReloadOneDatasourceOneNode" },
  { method: "GET", path: "/nodes/{nodeId}/inheritedProperties", operationId: "nodeInheritedProperties" },
  { method: "GET", path: "/parameters", operationId: "listParameters" },
  { method: "PUT", path: "/parameters", operationId: "createParameter" },
  { method: "DELETE", path: "/parameters/{parameterId}", operationId: "deleteParameter" },
  { method: "GET", path: "/parameters/{parameterId}", operationId: "parameterDetails" },
  { method: "POST", path: "/parameters/{parameterId}", operationId: "updateParameter" },
  { method: "GET", path: "/rules", operationId: "listRules" },
  { method: "PUT", path: "/rules", operationId: "createRule" },
  { method: "PUT", path: "/rules/categories", operationId: "CreateRuleCategory" },
  { method: "DELETE", path: "/rules/categories/{ruleCategoryId}", operationId: "DeleteRuleCategory" },
  { method: "GET", path: "/rules/categories/{ruleCategoryId}", operationId: "GetRuleCategoryDetails" },
  { method: "POST", path: "/rules/categories/{ruleCategoryId}", operationId: "UpdateRuleCategory" },
  { method: "GET", path: "/rules/tree", operationId: "GetRuleTree" },
  { method: "DELETE", path: "/rules/{ruleId}", operationId: "deleteRule" },
  { method: "GET", path: "/rules/{ruleId}", operationId: "ruleDetails" },
  { method: "POST", path: "/rules/{ruleId}", operationId: "updateRule" },
  { method: "POST", path: "/scaleoutrelay/demote/{nodeId}", operationId: "demoteToNode" },
  { method: "POST", path: "/scaleoutrelay/promote/{nodeId}", operationId: "promoteToRelay" },
  { method: "GET", path: "/secret", operationId: "getAllSecrets" },
  { method: "POST", path: "/secret", operationId: "updateSecret" },
  { method: "PUT", path: "/secret", operationId: "addSecret" },
  { method: "DELETE", path: "/secret/{name}", operationId: "deleteSecret" },
  { method: "GET", path: "/secret/{name}", operationId: "getSecret" },
  { method: "GET", path: "/settings", operationId: "getAllSettings" },
  { method: "GET", path: "/settings/allowed_networks/{nodeId}", operationId: "getAllowedNetworks" },
  { method: "POST", path: "/settings/allowed_networks/{nodeId}", operationId: "setAllowedNetworks" },
  { method: "POST", path: "/settings/allowed_networks/{nodeId}/diff", operationId: "modifyAllowedNetworks" },
  { method: "GET", path: "/settings/{settingId}", operationId: "getSetting" },
  { method: "POST", path: "/settings/{settingId}", operationId: "modifySetting" },
  { method: "GET", path: "/status", operationId: "none" },
  { method: "GET", path: "/system/archives/{archiveKind}", operationId: "listArchives" },
  { method: "POST", path: "/system/archives/{archiveKind}", operationId: "createArchive" },
  { method: "POST", path: "/system/archives/{archiveKind}/restore/{archiveRestoreKind}", operationId: "restoreArchive" },
  { method: "GET", path: "/system/archives/{archiveKind}/zip/{commitId}", operationId: "getZipArchive" },
  { method: "GET", path: "/system/healthcheck", operationId: "getHealthcheckResult" },
  { method: "GET", path: "/system/info", operationId: "getSystemInfo" },
  { method: "POST", path: "/system/maintenance/purgeSoftware", operationId: "purgeSoftware" },
  { method: "POST", path: "/system/regenerate/policies", operationId: "regeneratePolicies" },
  { method: "POST", path: "/system/reload", operationId: "reloadAll" },
  { method: "POST", path: "/system/reload/groups", operationId: "reloadGroups" },
  { method: "POST", path: "/system/reload/techniques", operationId: "reloadTechniques" },
  { method: "GET", path: "/system/status", operationId: "getStatus" },
  { method: "POST", path: "/system/update/policies", operationId: "updatePolicies" },
  { method: "GET", path: "/systemUpdate/campaigns/{id}/history", operationId: "getCampaignHistory" },
  { method: "GET", path: "/systemUpdate/events/{id}/result", operationId: "getCampaignEventResult" },
  { method: "GET", path: "/systemUpdate/events/{id}/result/{nodeId}", operationId: "getCampaignEventResultForNode" },
  { method: "GET", path: "/techniques", operationId: "listTechniques" },
  { method: "PUT", path: "/techniques", operationId: "CreateTechnique" },
  { method: "GET", path: "/techniques/categories", operationId: "techniqueCategories" },
  { method: "POST", path: "/techniques/reload", operationId: "techniques" },
  { method: "GET", path: "/techniques/versions", operationId: "listTechniquesVersions" },
  { method: "GET", path: "/techniques/{techniqueId}", operationId: "getTechniqueAllVersion" },
  { method: "GET", path: "/techniques/{techniqueId}/directives", operationId: "listTechniquesDirectives" },
  { method: "DELETE", path: "/techniques/{techniqueId}/{techniqueVersion}", operationId: "deleteTechnique" },
  { method: "GET", path: "/techniques/{techniqueId}/{techniqueVersion}", operationId: "getTechniqueAllVersionId" },
  { method: "POST", path: "/techniques/{techniqueId}/{techniqueVersion}", operationId: "updateTechnique" },
  {
    method: "GET",
    path: "/techniques/{techniqueId}/{techniqueVersion}/directives",
    operationId: "listTechniqueVersionDirectives",
  },
  {
    method: "GET",
    path: "/techniques/{techniqueId}/{techniqueVersion}/resources",
    operationId: "getTechniquesResources",
  },
  {
    method: "GET",
    path: "/techniques/{techniqueId}/{techniqueVersion}/revisions",
    operationId: "techniqueRevisions",
  },
  { method: "POST", path: "/usermanagement", operationId: "addUser" },
  { method: "GET", path: "/usermanagement/roles", operationId: "getRole" },
  { method: "POST", path: "/usermanagement/update/{username}", operationId: "updateUser" },
  { method: "GET", path: "/usermanagement/users", operationId: "getUserInfo" },
  { method: "GET", path: "/usermanagement/users/reload", operationId: "reloadUserConf" },
  { method: "DELETE", path: "/usermanagement/{username}", operationId: "deleteUser" },
  { method: "GET", path: "/users", operationId: "listUsers" },
  { method: "POST", path: "/validatedUsers", operationId: "saveWorkflowUser" },
  { method: "DELETE", path: "/validatedUsers/{username}", operationId: "removeValidatedUser" },
];

/** Scalar accepted as a path or query parameter. */
export type ScalarValue = string | number | boolean;

/** Path or query parameter value. */
export type ParamValue = ScalarValue | readonly ScalarValue[] | null | undefined;

/** Per-endpoint invocation options. */
export interface CallOptions {
  /** Values substituted into `{placeholder}` path segments. */
  path?: Record<string, ParamValue>;
  /** Query-string parameters. */
  query?: Record<string, ParamValue>;
  /** JSON request body. */
  body?: unknown;
  /** `FormData` request body (multipart endpoints). */
  form?: FormData;
  /** Extra per-call headers. */
  headers?: Record<string, string>;
  /** Caller cancellation signal. */
  signal?: AbortSignal;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Constructor options for {@link RudderClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Token sent in the `X-API-Token` header. */
  apiToken?: string;
  /** API version segment, kept for callers building versioned base URLs. */
  apiVersion?: string;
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

/** Typed response envelope used by the Rudder API. */
export interface RudderEnvelope<Data = unknown> {
  readonly action?: string;
  readonly id?: string;
  readonly result?: "success" | "error";
  readonly data?: Data;
  readonly errorDetails?: string;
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

const DEFAULT_BASE_URL = "https://rudder.example.local/rudder/api/latest";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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
      return text;
    }
    return text;
  }
}

function encodePathValue(value: ParamValue): string {
  if (value === null || value === undefined) {
    throw new Error("Missing required path parameter");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => encodeURIComponent(String(entry))).join(",");
  }
  return encodeURIComponent(String(value));
}

function appendQuery(url: URL, query: Record<string, ParamValue> | undefined): void {
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const entry of value) {
        url.searchParams.append(key, String(entry));
      }
      continue;
    }
    url.searchParams.set(key, String(value));
  }
}

/**
 * Typed client for the Rudder API.
 *
 * @example
 * const client = new RudderClient({ apiToken: process.env.RUDDER_TOKEN });
 * const rules = await client.call("GET", "/rules");
 */
export class RudderClient {
  readonly baseUrl: string;
  private readonly apiToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiToken = options.apiToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(pathTemplate: string, params: Record<string, ParamValue> = {}, query?: Record<string, ParamValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
      const value = params[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodePathValue(value);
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
    appendQuery(url, query);
    return url;
  }

  /** Invoke any operation of the manifest by HTTP method and path template. */
  async call<T = RudderEnvelope>(method: string, pathTemplate: string, options: CallOptions = {}): Promise<T> {
    const url = this.buildUrl(pathTemplate, options.path, options.query);
    const upperMethod = method.toUpperCase();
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.apiToken !== undefined) {
          headers.set("X-API-Token", sanitizeHeaderValue(this.apiToken));
        }

        let body: BodyInit | undefined;
        if (options.form !== undefined) {
          body = options.form;
        } else if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(options.body);
        }
        const init: RequestInit = { method: upperMethod, headers, signal: controller.signal };
        if (body !== undefined && upperMethod !== "GET" && upperMethod !== "HEAD") {
          init.body = body;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${upperMethod} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${upperMethod} ${pathTemplate}`);
  }

  /** Look up a manifest entry by operation id. */
  endpoint(operationId: string): EndpointSpec | undefined {
    return SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  }

  /** Invoke an operation by its OpenAPI operation id. */
  async callOperation<T = RudderEnvelope>(operationId: string, options: CallOptions = {}): Promise<T> {
    const endpoint = this.endpoint(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.call<T>(endpoint.method, endpoint.path, options);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new RudderClient(options)`. */
export function createClient(options: ClientOptions = {}): RudderClient {
  return new RudderClient(options);
}
