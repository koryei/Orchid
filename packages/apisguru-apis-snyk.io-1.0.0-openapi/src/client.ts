/**
 * Zero-dependency TypeScript SDK for the Snyk API
 * (`apisguru-apis-snyk.io-1.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

interface OperationDef {
  readonly id: string;
  readonly method: string;
  readonly path: string;
}

/**
 * Every operation of the OpenAPI document, in document order.
 * This table is the single source of truth for the SDK and MCP server.
 */
const OPERATIONS = [
  { id: "getGroupAuditLogs", method: "POST", path: "/group/{groupId}/audit" },
  { id: "listGroupMembers", method: "GET", path: "/group/{groupId}/members" },
  { id: "addGroupOrgMember", method: "POST", path: "/group/{groupId}/org/{orgId}/members" },
  { id: "listGroupOrgs", method: "GET", path: "/group/{groupId}/orgs" },
  { id: "listGroupRoles", method: "GET", path: "/group/{groupId}/roles" },
  { id: "getGroupSettings", method: "GET", path: "/group/{groupId}/settings" },
  { id: "updateGroupSettings", method: "PUT", path: "/group/{groupId}/settings" },
  { id: "listGroupTags", method: "GET", path: "/group/{groupId}/tags" },
  { id: "deleteGroupTag", method: "POST", path: "/group/{groupId}/tags/delete" },
  { id: "monitorDepGraph", method: "POST", path: "/monitor/dep-graph" },
  { id: "createOrg", method: "POST", path: "/org" },
  { id: "deleteOrg", method: "DELETE", path: "/org/{orgId}" },
  { id: "getOrgAuditLogs", method: "POST", path: "/org/{orgId}/audit" },
  { id: "listDependencies", method: "POST", path: "/org/{orgId}/dependencies" },
  { id: "getEntitlement", method: "GET", path: "/org/{orgId}/entitlement/{entitlementKey}" },
  { id: "listEntitlements", method: "GET", path: "/org/{orgId}/entitlements" },
  { id: "listIntegrations", method: "GET", path: "/org/{orgId}/integrations" },
  { id: "addIntegration", method: "POST", path: "/org/{orgId}/integrations" },
  { id: "updateIntegration", method: "PUT", path: "/org/{orgId}/integrations/{integrationId}" },
  {
    id: "deleteIntegrationCredentials",
    method: "DELETE",
    path: "/org/{orgId}/integrations/{integrationId}/authentication",
  },
  {
    id: "provisionBrokerToken",
    method: "POST",
    path: "/org/{orgId}/integrations/{integrationId}/authentication/provision-token",
  },
  {
    id: "switchBrokerToken",
    method: "POST",
    path: "/org/{orgId}/integrations/{integrationId}/authentication/switch-token",
  },
  { id: "cloneIntegration", method: "POST", path: "/org/{orgId}/integrations/{integrationId}/clone" },
  { id: "importTargets", method: "POST", path: "/org/{orgId}/integrations/{integrationId}/import" },
  {
    id: "getImportJob",
    method: "GET",
    path: "/org/{orgId}/integrations/{integrationId}/import/{jobId}",
  },
  {
    id: "getIntegrationSettings",
    method: "GET",
    path: "/org/{orgId}/integrations/{integrationId}/settings",
  },
  {
    id: "updateIntegrationSettings",
    method: "PUT",
    path: "/org/{orgId}/integrations/{integrationId}/settings",
  },
  { id: "getIntegrationByType", method: "GET", path: "/org/{orgId}/integrations/{type}" },
  { id: "inviteUsers", method: "POST", path: "/org/{orgId}/invite" },
  { id: "listLicenses", method: "POST", path: "/org/{orgId}/licenses" },
  { id: "listMembers", method: "GET", path: "/org/{orgId}/members" },
  { id: "updateMemberRole", method: "PUT", path: "/org/{orgId}/members/update/{userId}" },
  { id: "updateMember", method: "PUT", path: "/org/{orgId}/members/{userId}" },
  { id: "removeMember", method: "DELETE", path: "/org/{orgId}/members/{userId}" },
  { id: "getNotificationSettings", method: "GET", path: "/org/{orgId}/notification-settings" },
  { id: "setNotificationSettings", method: "PUT", path: "/org/{orgId}/notification-settings" },
  { id: "getProject", method: "GET", path: "/org/{orgId}/project/{projectId}" },
  { id: "updateProject", method: "PUT", path: "/org/{orgId}/project/{projectId}" },
  { id: "deleteProject", method: "DELETE", path: "/org/{orgId}/project/{projectId}" },
  { id: "activateProject", method: "POST", path: "/org/{orgId}/project/{projectId}/activate" },
  {
    id: "listProjectIssues",
    method: "POST",
    path: "/org/{orgId}/project/{projectId}/aggregated-issues",
  },
  { id: "applyProjectAttributes", method: "POST", path: "/org/{orgId}/project/{projectId}/attributes" },
  { id: "deactivateProject", method: "POST", path: "/org/{orgId}/project/{projectId}/deactivate" },
  { id: "getProjectDepGraph", method: "GET", path: "/org/{orgId}/project/{projectId}/dep-graph" },
  { id: "listProjectSnapshots", method: "POST", path: "/org/{orgId}/project/{projectId}/history" },
  {
    id: "listSnapshotIssues",
    method: "POST",
    path: "/org/{orgId}/project/{projectId}/history/{snapshotId}/aggregated-issues",
  },
  {
    id: "listSnapshotIssuePaths",
    method: "GET",
    path: "/org/{orgId}/project/{projectId}/history/{snapshotId}/issue/{issueId}/paths",
  },
  { id: "getIgnore", method: "GET", path: "/org/{orgId}/project/{projectId}/ignore/{issueId}" },
  { id: "addIgnore", method: "POST", path: "/org/{orgId}/project/{projectId}/ignore/{issueId}" },
  { id: "replaceIgnores", method: "PUT", path: "/org/{orgId}/project/{projectId}/ignore/{issueId}" },
  { id: "deleteIgnores", method: "DELETE", path: "/org/{orgId}/project/{projectId}/ignore/{issueId}" },
  { id: "listIgnores", method: "GET", path: "/org/{orgId}/project/{projectId}/ignores" },
  {
    id: "createJiraIssue",
    method: "POST",
    path: "/org/{orgId}/project/{projectId}/issue/{issueId}/jira-issue",
  },
  {
    id: "listProjectIssuePaths",
    method: "GET",
    path: "/org/{orgId}/project/{projectId}/issue/{issueId}/paths",
  },
  { id: "listJiraIssues", method: "GET", path: "/org/{orgId}/project/{projectId}/jira-issues" },
  { id: "moveProject", method: "PUT", path: "/org/{orgId}/project/{projectId}/move" },
  { id: "getProjectSettings", method: "GET", path: "/org/{orgId}/project/{projectId}/settings" },
  { id: "updateProjectSettings", method: "PUT", path: "/org/{orgId}/project/{projectId}/settings" },
  { id: "deleteProjectSettings", method: "DELETE", path: "/org/{orgId}/project/{projectId}/settings" },
  { id: "addProjectTag", method: "POST", path: "/org/{orgId}/project/{projectId}/tags" },
  { id: "removeProjectTag", method: "POST", path: "/org/{orgId}/project/{projectId}/tags/remove" },
  { id: "listProjects", method: "POST", path: "/org/{orgId}/projects" },
  { id: "listProvisions", method: "GET", path: "/org/{orgId}/provision" },
  { id: "provisionUser", method: "POST", path: "/org/{orgId}/provision" },
  { id: "deleteProvision", method: "DELETE", path: "/org/{orgId}/provision" },
  { id: "getOrgSettings", method: "GET", path: "/org/{orgId}/settings" },
  { id: "updateOrgSettings", method: "PUT", path: "/org/{orgId}/settings" },
  { id: "listWebhooks", method: "GET", path: "/org/{orgId}/webhooks" },
  { id: "createWebhook", method: "POST", path: "/org/{orgId}/webhooks" },
  { id: "getWebhook", method: "GET", path: "/org/{orgId}/webhooks/{webhookId}" },
  { id: "deleteWebhook", method: "DELETE", path: "/org/{orgId}/webhooks/{webhookId}" },
  { id: "pingWebhook", method: "POST", path: "/org/{orgId}/webhooks/{webhookId}/ping" },
  { id: "listOrgs", method: "GET", path: "/orgs" },
  { id: "getIssueCounts", method: "POST", path: "/reporting/counts/issues" },
  { id: "getLatestIssueCounts", method: "POST", path: "/reporting/counts/issues/latest" },
  { id: "getProjectCounts", method: "POST", path: "/reporting/counts/projects" },
  { id: "getLatestProjectCounts", method: "POST", path: "/reporting/counts/projects/latest" },
  { id: "getTestCounts", method: "POST", path: "/reporting/counts/tests" },
  { id: "getIssues", method: "POST", path: "/reporting/issues/" },
  { id: "getLatestIssues", method: "POST", path: "/reporting/issues/latest" },
  { id: "testComposer", method: "POST", path: "/test/composer" },
  { id: "testDepGraph", method: "POST", path: "/test/dep-graph" },
  { id: "testGolangdep", method: "POST", path: "/test/golangdep" },
  { id: "testGovendor", method: "POST", path: "/test/govendor" },
  { id: "testGradle", method: "POST", path: "/test/gradle" },
  { id: "testGradlePackage", method: "GET", path: "/test/gradle/{group}/{name}/{version}" },
  { id: "testMaven", method: "POST", path: "/test/maven" },
  { id: "testMavenPackage", method: "GET", path: "/test/maven/{groupId}/{artifactId}/{version}" },
  { id: "testNpm", method: "POST", path: "/test/npm" },
  { id: "testNpmPackage", method: "GET", path: "/test/npm/{packageName}/{version}" },
  { id: "testPip", method: "POST", path: "/test/pip" },
  { id: "testPipPackage", method: "GET", path: "/test/pip/{packageName}/{version}" },
  { id: "testRubygems", method: "POST", path: "/test/rubygems" },
  { id: "testRubygemsPackage", method: "GET", path: "/test/rubygems/{gemName}/{version}" },
  { id: "testSbt", method: "POST", path: "/test/sbt" },
  { id: "testSbtPackage", method: "GET", path: "/test/sbt/{groupId}/{artifactId}/{version}" },
  { id: "testYarn", method: "POST", path: "/test/yarn" },
  { id: "getMe", method: "GET", path: "/user/me" },
  { id: "getMyOrgNotificationSettings", method: "GET", path: "/user/me/notification-settings/org/{orgId}" },
  {
    id: "updateMyOrgNotificationSettings",
    method: "PUT",
    path: "/user/me/notification-settings/org/{orgId}",
  },
  {
    id: "getMyProjectNotificationSettings",
    method: "GET",
    path: "/user/me/notification-settings/org/{orgId}/project/{projectId}",
  },
  {
    id: "updateMyProjectNotificationSettings",
    method: "PUT",
    path: "/user/me/notification-settings/org/{orgId}/project/{projectId}",
  },
  { id: "getUser", method: "GET", path: "/user/{userId}" },
] as const satisfies readonly OperationDef[];

/** Identifier of any operation exposed by this SDK. */
export type OperationId = (typeof OPERATIONS)[number]["id"];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map((op) => ({
  method: op.method,
  path: op.path,
  operationId: op.id,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly (string | number | boolean)[] | null | undefined;

/** Path parameter values substituted into `{placeholder}` segments. */
export type PathValues = Record<string, string | number>;

/** JSON value returned by the API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Per-call options shared by every operation. */
export interface RequestInput {
  /** Path parameters substituted into `{placeholder}` segments. */
  path?: PathValues;
  /** Query string parameters; arrays are joined with commas (OpenAPI `form`/`explode=false`). */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Raw request body used instead of `body` (text, form data or binary content). */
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
  /** Snyk API token sent as `Authorization: token <token>`. */
  token?: string;
  /** API version sent as the `version` query parameter when set. */
  apiVersion?: string;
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

const DEFAULT_BASE_URL = "https://api.snyk.io/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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
 * Typed client for the Snyk API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.SNYK_TOKEN });
 * const me = await client.callOperation("getMe");
 * const projects = await client.callOperation("listProjects", {
 *   path: { orgId: "4a18d42f-0706-4ad0-b127-24078731fbed" },
 *   body: { filters: { origin: "github" } },
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly apiVersion: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.apiVersion = options.apiVersion;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a path template, substituting path and query params. */
  buildUrl(pathTemplate: string, pathParams?: PathValues, query?: Record<string, QueryValue>): URL {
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
    const allQuery: Record<string, QueryValue> = { ...query };
    if (this.apiVersion !== undefined && allQuery["version"] === undefined) {
      allQuery["version"] = this.apiVersion;
    }
    for (const [key, value] of Object.entries(allQuery)) {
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

  /** Low-level request helper used by every operation. */
  async request<T = JsonValue>(
    method: string,
    pathTemplate: string,
    input: RequestInput = {}
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, input.path, input.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      input.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(input.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.token) headers.set("Authorization", sanitizeHeaderValue(`token ${this.token}`));
        headers.set("Accept", "application/json");

        let body: BodyInit | undefined = input.rawBody;
        if (body === undefined && input.body !== undefined) {
          headers.set("Content-Type", input.contentType ?? "application/json");
          body = JSON.stringify(input.body);
        } else if (body !== undefined && input.contentType) {
          headers.set("Content-Type", input.contentType);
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
        input.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  /** Invoke one OpenAPI operation by its typed identifier. */
  callOperation(id: OperationId, input: RequestInput = {}): Promise<JsonValue> {
    const op = OPERATIONS.find((entry) => entry.id === id);
    if (!op) {
      throw new Error(`Unknown operation: ${String(id)}`);
    }
    return this.request<JsonValue>(op.method, op.path, input);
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
