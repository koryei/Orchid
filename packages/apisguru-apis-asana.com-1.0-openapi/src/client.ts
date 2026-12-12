/**
 * Zero-dependency TypeScript SDK for the Asana API
 * (`apisguru-apis-asana.com-1.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Asana OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/attachments", operationId: "getAttachmentsForObject" },
  { method: "POST", path: "/attachments", operationId: "createAttachmentForObject" },
  { method: "DELETE", path: "/attachments/{attachment_gid}", operationId: "deleteAttachment" },
  { method: "GET", path: "/attachments/{attachment_gid}", operationId: "getAttachment" },
  { method: "POST", path: "/batch", operationId: "createBatchRequest" },
  { method: "POST", path: "/custom_fields", operationId: "createCustomField" },
  { method: "DELETE", path: "/custom_fields/{custom_field_gid}", operationId: "deleteCustomField" },
  { method: "GET", path: "/custom_fields/{custom_field_gid}", operationId: "getCustomField" },
  { method: "PUT", path: "/custom_fields/{custom_field_gid}", operationId: "updateCustomField" },
  {
    method: "POST",
    path: "/custom_fields/{custom_field_gid}/enum_options",
    operationId: "createEnumOptionForCustomField",
  },
  {
    method: "POST",
    path: "/custom_fields/{custom_field_gid}/enum_options/insert",
    operationId: "insertEnumOptionForCustomField",
  },
  { method: "PUT", path: "/enum_options/{enum_option_gid}", operationId: "updateEnumOption" },
  { method: "GET", path: "/events", operationId: "getEvents" },
  { method: "GET", path: "/goal_relationships", operationId: "getGoalRelationships" },
  { method: "GET", path: "/goal_relationships/{goal_relationship_gid}", operationId: "getGoalRelationship" },
  { method: "PUT", path: "/goal_relationships/{goal_relationship_gid}", operationId: "updateGoalRelationship" },
  { method: "GET", path: "/goals", operationId: "getGoals" },
  { method: "POST", path: "/goals", operationId: "createGoal" },
  { method: "DELETE", path: "/goals/{goal_gid}", operationId: "deleteGoal" },
  { method: "GET", path: "/goals/{goal_gid}", operationId: "getGoal" },
  { method: "PUT", path: "/goals/{goal_gid}", operationId: "updateGoal" },
  { method: "POST", path: "/goals/{goal_gid}/addFollowers", operationId: "addFollowers" },
  {
    method: "POST",
    path: "/goals/{goal_gid}/addSupportingRelationship",
    operationId: "addSupportingRelationship",
  },
  { method: "GET", path: "/goals/{goal_gid}/parentGoals", operationId: "getParentGoalsForGoal" },
  { method: "POST", path: "/goals/{goal_gid}/removeFollowers", operationId: "removeFollowers" },
  {
    method: "POST",
    path: "/goals/{goal_gid}/removeSupportingRelationship",
    operationId: "removeSupportingRelationship",
  },
  { method: "POST", path: "/goals/{goal_gid}/setMetric", operationId: "createGoalMetric" },
  { method: "POST", path: "/goals/{goal_gid}/setMetricCurrentValue", operationId: "updateGoalMetric" },
  { method: "GET", path: "/jobs/{job_gid}", operationId: "getJob" },
  { method: "POST", path: "/organization_exports", operationId: "createOrganizationExport" },
  { method: "GET", path: "/organization_exports/{organization_export_gid}", operationId: "getOrganizationExport" },
  { method: "GET", path: "/portfolio_memberships", operationId: "getPortfolioMemberships" },
  { method: "GET", path: "/portfolio_memberships/{portfolio_membership_gid}", operationId: "getPortfolioMembership" },
  { method: "GET", path: "/portfolios", operationId: "getPortfolios" },
  { method: "POST", path: "/portfolios", operationId: "createPortfolio" },
  { method: "DELETE", path: "/portfolios/{portfolio_gid}", operationId: "deletePortfolio" },
  { method: "GET", path: "/portfolios/{portfolio_gid}", operationId: "getPortfolio" },
  { method: "PUT", path: "/portfolios/{portfolio_gid}", operationId: "updatePortfolio" },
  {
    method: "POST",
    path: "/portfolios/{portfolio_gid}/addCustomFieldSetting",
    operationId: "addCustomFieldSettingForPortfolio",
  },
  { method: "POST", path: "/portfolios/{portfolio_gid}/addItem", operationId: "addItemForPortfolio" },
  { method: "POST", path: "/portfolios/{portfolio_gid}/addMembers", operationId: "addMembersForPortfolio" },
  {
    method: "GET",
    path: "/portfolios/{portfolio_gid}/custom_field_settings",
    operationId: "getCustomFieldSettingsForPortfolio",
  },
  { method: "GET", path: "/portfolios/{portfolio_gid}/items", operationId: "getItemsForPortfolio" },
  {
    method: "GET",
    path: "/portfolios/{portfolio_gid}/portfolio_memberships",
    operationId: "getPortfolioMembershipsForPortfolio",
  },
  {
    method: "POST",
    path: "/portfolios/{portfolio_gid}/removeCustomFieldSetting",
    operationId: "removeCustomFieldSettingForPortfolio",
  },
  { method: "POST", path: "/portfolios/{portfolio_gid}/removeItem", operationId: "removeItemForPortfolio" },
  { method: "POST", path: "/portfolios/{portfolio_gid}/removeMembers", operationId: "removeMembersForPortfolio" },
  { method: "DELETE", path: "/project_briefs/{project_brief_gid}", operationId: "deleteProjectBrief" },
  { method: "GET", path: "/project_briefs/{project_brief_gid}", operationId: "getProjectBrief" },
  { method: "PUT", path: "/project_briefs/{project_brief_gid}", operationId: "updateProjectBrief" },
  { method: "GET", path: "/project_memberships/{project_membership_gid}", operationId: "getProjectMembership" },
  { method: "DELETE", path: "/project_statuses/{project_status_gid}", operationId: "deleteProjectStatus" },
  { method: "GET", path: "/project_statuses/{project_status_gid}", operationId: "getProjectStatus" },
  { method: "GET", path: "/project_templates", operationId: "getProjectTemplates" },
  { method: "GET", path: "/project_templates/{project_template_gid}", operationId: "getProjectTemplate" },
  {
    method: "POST",
    path: "/project_templates/{project_template_gid}/instantiateProject",
    operationId: "instantiateProject",
  },
  { method: "GET", path: "/projects", operationId: "getProjects" },
  { method: "POST", path: "/projects", operationId: "createProject" },
  { method: "DELETE", path: "/projects/{project_gid}", operationId: "deleteProject" },
  { method: "GET", path: "/projects/{project_gid}", operationId: "getProject" },
  { method: "PUT", path: "/projects/{project_gid}", operationId: "updateProject" },
  {
    method: "POST",
    path: "/projects/{project_gid}/addCustomFieldSetting",
    operationId: "addCustomFieldSettingForProject",
  },
  { method: "POST", path: "/projects/{project_gid}/addFollowers", operationId: "addFollowersForProject" },
  { method: "POST", path: "/projects/{project_gid}/addMembers", operationId: "addMembersForProject" },
  {
    method: "GET",
    path: "/projects/{project_gid}/custom_field_settings",
    operationId: "getCustomFieldSettingsForProject",
  },
  { method: "POST", path: "/projects/{project_gid}/duplicate", operationId: "duplicateProject" },
  { method: "POST", path: "/projects/{project_gid}/project_briefs", operationId: "createProjectBrief" },
  {
    method: "GET",
    path: "/projects/{project_gid}/project_memberships",
    operationId: "getProjectMembershipsForProject",
  },
  {
    method: "GET",
    path: "/projects/{project_gid}/project_statuses",
    operationId: "getProjectStatusesForProject",
  },
  {
    method: "POST",
    path: "/projects/{project_gid}/project_statuses",
    operationId: "createProjectStatusForProject",
  },
  {
    method: "POST",
    path: "/projects/{project_gid}/removeCustomFieldSetting",
    operationId: "removeCustomFieldSettingForProject",
  },
  { method: "POST", path: "/projects/{project_gid}/removeFollowers", operationId: "removeFollowersForProject" },
  { method: "POST", path: "/projects/{project_gid}/removeMembers", operationId: "removeMembersForProject" },
  { method: "POST", path: "/projects/{project_gid}/saveAsTemplate", operationId: "projectSaveAsTemplate" },
  { method: "GET", path: "/projects/{project_gid}/sections", operationId: "getSectionsForProject" },
  { method: "POST", path: "/projects/{project_gid}/sections", operationId: "createSectionForProject" },
  { method: "POST", path: "/projects/{project_gid}/sections/insert", operationId: "insertSectionForProject" },
  { method: "GET", path: "/projects/{project_gid}/task_counts", operationId: "getTaskCountsForProject" },
  { method: "GET", path: "/projects/{project_gid}/tasks", operationId: "getTasksForProject" },
  { method: "DELETE", path: "/sections/{section_gid}", operationId: "deleteSection" },
  { method: "GET", path: "/sections/{section_gid}", operationId: "getSection" },
  { method: "PUT", path: "/sections/{section_gid}", operationId: "updateSection" },
  { method: "POST", path: "/sections/{section_gid}/addTask", operationId: "addTaskForSection" },
  { method: "GET", path: "/sections/{section_gid}/tasks", operationId: "getTasksForSection" },
  { method: "GET", path: "/status_updates", operationId: "getStatusesForObject" },
  { method: "POST", path: "/status_updates", operationId: "createStatusForObject" },
  { method: "DELETE", path: "/status_updates/{status_gid}", operationId: "deleteStatus" },
  { method: "GET", path: "/status_updates/{status_gid}", operationId: "getStatus" },
  { method: "DELETE", path: "/stories/{story_gid}", operationId: "deleteStory" },
  { method: "GET", path: "/stories/{story_gid}", operationId: "getStory" },
  { method: "PUT", path: "/stories/{story_gid}", operationId: "updateStory" },
  { method: "GET", path: "/tags", operationId: "getTags" },
  { method: "POST", path: "/tags", operationId: "createTag" },
  { method: "DELETE", path: "/tags/{tag_gid}", operationId: "deleteTag" },
  { method: "GET", path: "/tags/{tag_gid}", operationId: "getTag" },
  { method: "PUT", path: "/tags/{tag_gid}", operationId: "updateTag" },
  { method: "GET", path: "/tags/{tag_gid}/tasks", operationId: "getTasksForTag" },
  { method: "GET", path: "/tasks", operationId: "getTasks" },
  { method: "POST", path: "/tasks", operationId: "createTask" },
  { method: "DELETE", path: "/tasks/{task_gid}", operationId: "deleteTask" },
  { method: "GET", path: "/tasks/{task_gid}", operationId: "getTask" },
  { method: "PUT", path: "/tasks/{task_gid}", operationId: "updateTask" },
  { method: "POST", path: "/tasks/{task_gid}/addDependencies", operationId: "addDependenciesForTask" },
  { method: "POST", path: "/tasks/{task_gid}/addDependents", operationId: "addDependentsForTask" },
  { method: "POST", path: "/tasks/{task_gid}/addFollowers", operationId: "addFollowersForTask" },
  { method: "POST", path: "/tasks/{task_gid}/addProject", operationId: "addProjectForTask" },
  { method: "POST", path: "/tasks/{task_gid}/addTag", operationId: "addTagForTask" },
  { method: "GET", path: "/tasks/{task_gid}/dependencies", operationId: "getDependenciesForTask" },
  { method: "GET", path: "/tasks/{task_gid}/dependents", operationId: "getDependentsForTask" },
  { method: "POST", path: "/tasks/{task_gid}/duplicate", operationId: "duplicateTask" },
  { method: "GET", path: "/tasks/{task_gid}/projects", operationId: "getProjectsForTask" },
  { method: "POST", path: "/tasks/{task_gid}/removeDependencies", operationId: "removeDependenciesForTask" },
  { method: "POST", path: "/tasks/{task_gid}/removeDependents", operationId: "removeDependentsForTask" },
  { method: "POST", path: "/tasks/{task_gid}/removeFollowers", operationId: "removeFollowerForTask" },
  { method: "POST", path: "/tasks/{task_gid}/removeProject", operationId: "removeProjectForTask" },
  { method: "POST", path: "/tasks/{task_gid}/removeTag", operationId: "removeTagForTask" },
  { method: "POST", path: "/tasks/{task_gid}/setParent", operationId: "setParentForTask" },
  { method: "GET", path: "/tasks/{task_gid}/stories", operationId: "getStoriesForTask" },
  { method: "POST", path: "/tasks/{task_gid}/stories", operationId: "createStoryForTask" },
  { method: "GET", path: "/tasks/{task_gid}/subtasks", operationId: "getSubtasksForTask" },
  { method: "POST", path: "/tasks/{task_gid}/subtasks", operationId: "createSubtaskForTask" },
  { method: "GET", path: "/tasks/{task_gid}/tags", operationId: "getTagsForTask" },
  { method: "GET", path: "/team_memberships", operationId: "getTeamMemberships" },
  { method: "GET", path: "/team_memberships/{team_membership_gid}", operationId: "getTeamMembership" },
  { method: "POST", path: "/teams", operationId: "createTeam" },
  { method: "PUT", path: "/teams", operationId: "updateTeam" },
  { method: "GET", path: "/teams/{team_gid}", operationId: "getTeam" },
  { method: "POST", path: "/teams/{team_gid}/addUser", operationId: "addUserForTeam" },
  { method: "GET", path: "/teams/{team_gid}/project_templates", operationId: "getProjectTemplatesForTeam" },
  { method: "GET", path: "/teams/{team_gid}/projects", operationId: "getProjectsForTeam" },
  { method: "POST", path: "/teams/{team_gid}/projects", operationId: "createProjectForTeam" },
  { method: "POST", path: "/teams/{team_gid}/removeUser", operationId: "removeUserForTeam" },
  { method: "GET", path: "/teams/{team_gid}/team_memberships", operationId: "getTeamMembershipsForTeam" },
  { method: "GET", path: "/teams/{team_gid}/users", operationId: "getUsersForTeam" },
  { method: "GET", path: "/time_periods", operationId: "getTimePeriods" },
  { method: "GET", path: "/time_periods/{time_period_gid}", operationId: "getTimePeriod" },
  { method: "GET", path: "/user_task_lists/{user_task_list_gid}", operationId: "getUserTaskList" },
  { method: "GET", path: "/user_task_lists/{user_task_list_gid}/tasks", operationId: "getTasksForUserTaskList" },
  { method: "GET", path: "/users", operationId: "getUsers" },
  { method: "GET", path: "/users/{user_gid}", operationId: "getUser" },
  { method: "GET", path: "/users/{user_gid}/favorites", operationId: "getFavoritesForUser" },
  { method: "GET", path: "/users/{user_gid}/team_memberships", operationId: "getTeamMembershipsForUser" },
  { method: "GET", path: "/users/{user_gid}/teams", operationId: "getTeamsForUser" },
  { method: "GET", path: "/users/{user_gid}/user_task_list", operationId: "getUserTaskListForUser" },
  {
    method: "GET",
    path: "/users/{user_gid}/workspace_memberships",
    operationId: "getWorkspaceMembershipsForUser",
  },
  { method: "GET", path: "/webhooks", operationId: "getWebhooks" },
  { method: "POST", path: "/webhooks", operationId: "createWebhook" },
  { method: "DELETE", path: "/webhooks/{webhook_gid}", operationId: "deleteWebhook" },
  { method: "GET", path: "/webhooks/{webhook_gid}", operationId: "getWebhook" },
  { method: "PUT", path: "/webhooks/{webhook_gid}", operationId: "updateWebhook" },
  {
    method: "GET",
    path: "/workspace_memberships/{workspace_membership_gid}",
    operationId: "getWorkspaceMembership",
  },
  { method: "GET", path: "/workspaces", operationId: "getWorkspaces" },
  { method: "GET", path: "/workspaces/{workspace_gid}", operationId: "getWorkspace" },
  { method: "PUT", path: "/workspaces/{workspace_gid}", operationId: "updateWorkspace" },
  { method: "POST", path: "/workspaces/{workspace_gid}/addUser", operationId: "addUserForWorkspace" },
  {
    method: "GET",
    path: "/workspaces/{workspace_gid}/audit_log_events",
    operationId: "getAuditLogEvents",
  },
  {
    method: "GET",
    path: "/workspaces/{workspace_gid}/custom_fields",
    operationId: "getCustomFieldsForWorkspace",
  },
  { method: "GET", path: "/workspaces/{workspace_gid}/projects", operationId: "getProjectsForWorkspace" },
  { method: "POST", path: "/workspaces/{workspace_gid}/projects", operationId: "createProjectForWorkspace" },
  { method: "POST", path: "/workspaces/{workspace_gid}/removeUser", operationId: "removeUserForWorkspace" },
  { method: "GET", path: "/workspaces/{workspace_gid}/tags", operationId: "getTagsForWorkspace" },
  { method: "POST", path: "/workspaces/{workspace_gid}/tags", operationId: "createTagForWorkspace" },
  {
    method: "GET",
    path: "/workspaces/{workspace_gid}/tasks/search",
    operationId: "searchTasksForWorkspace",
  },
  { method: "GET", path: "/workspaces/{workspace_gid}/teams", operationId: "getTeamsForWorkspace" },
  { method: "GET", path: "/workspaces/{workspace_gid}/typeahead", operationId: "typeaheadForWorkspace" },
  { method: "GET", path: "/workspaces/{workspace_gid}/users", operationId: "getUsersForWorkspace" },
  {
    method: "GET",
    path: "/workspaces/{workspace_gid}/workspace_memberships",
    operationId: "getWorkspaceMembershipsForWorkspace",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly (string | number)[];

/** Path parameters keyed by the placeholder name used in the OpenAPI path. */
export type PathParams = Readonly<Record<string, string | number>>;

/** Query parameters keyed by the OpenAPI query parameter name. */
export type QueryParams = Readonly<Record<string, QueryValue>>;

/** Base envelope shared by every Asana resource. */
export interface AsanaResource {
  readonly gid: string;
  readonly resource_type: string;
}

/** Error envelope returned by the Asana API for non-2xx responses. */
export interface ErrorBody {
  readonly errors: readonly { readonly message: string; readonly help?: string }[];
}

/** Call options accepted by {@link OrchidClient.request}. */
export interface RequestOptions {
  path?: PathParams;
  query?: QueryParams;
  body?: unknown;
  headers?: Readonly<Record<string, string>>;
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Personal access token or OAuth2 bearer token. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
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

const DEFAULT_BASE_URL = "https://app.asana.com/api/1.0";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PLACEHOLDER = /\{([^}]+)\}/g;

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

function fillPath(template: string, params: PathParams): string {
  return template.replace(PATH_PLACEHOLDER, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

function appendQuery(url: URL, query: QueryParams): void {
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      if (value.length === 0) {
        continue;
      }
      url.searchParams.set(key, value.map((item) => String(item)).join(","));
    } else {
      url.searchParams.set(key, String(value));
    }
  }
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
 * Typed client for the Asana API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.ASANA_TOKEN });
 * const task = await client.request<{ data: AsanaResource }>("GET", "/tasks/{task_gid}", {
 *   path: { task_gid: "1200" },
 * });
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams: PathParams = {}, query: QueryParams = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = fillPath(path.startsWith("/") ? path : `/${path}`, pathParams);
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query);
    return url;
  }

  /** Look up the OpenAPI operation descriptor for an `operationId`. */
  endpoint(operationId: string): EndpointSpec {
    const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!found) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return found;
  }

  /** Invoke an operation by its OpenAPI `operationId`. */
  async call<T>(operationId: string, options: RequestOptions = {}): Promise<T> {
    const spec = this.endpoint(operationId);
    return this.request<T>(spec.method, spec.path, options);
  }

  /** Perform a request against any OpenAPI operation of this API. */
  async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const url = this.buildUrl(path, options.path ?? {}, options.query ?? {});
    const verb = method.toUpperCase();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...(options.headers ?? {}) })) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        let payload: BodyInit | undefined;
        if (options.body instanceof FormData) {
          payload = options.body;
        } else if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(options.body);
        }

        const init: RequestInit = { method: verb, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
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
        throw new ApiError(`HTTP ${response.status} for ${verb} ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: ${verb} ${path}`);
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

/** Path placeholder names of an OpenAPI path template, in order of appearance. */
export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(PATH_PLACEHOLDER)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}
