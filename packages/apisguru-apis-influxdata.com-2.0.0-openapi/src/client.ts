/**
 * Zero-dependency TypeScript SDK for the Influx OSS API Service 2.0.0
 * (`apisguru-apis-influxdata.com-2.0.0-openapi`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `URLSearchParams`,
 * `Headers` and `AbortController` — no runtime npm dependencies.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** HTTP verbs used by the InfluxDB v2 API. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** Value accepted as a query-string parameter. */
export type QueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly (string | number | boolean)[];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Per-call options accepted by every SDK operation. */
export interface OperationOptions {
  /** Values substituted into `{placeholder}` path segments. */
  pathParams?: Record<string, string | number>;
  /** Query string parameters; `undefined`, `null` and `""` are dropped. */
  query?: Record<string, QueryValue>;
  /** JSON request body (serialized with `JSON.stringify`). */
  body?: unknown;
  /** Raw request body, sent verbatim (line protocol, Flux, CSV, ...). */
  rawBody?: string;
  /** Extra headers merged over the client headers. */
  headers?: Record<string, string>;
  /** Caller cancellation signal. */
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://us-west-2-1.aws.cloud2.influxdata.com/api/v2`. */
  baseUrl?: string;
  /** Token sent as `Authorization: Token <token>`. */
  token?: string;
  /** Basic-auth credentials (used by `/signin` and password endpoints). */
  username?: string;
  password?: string;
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

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/", operationId: "GetRoutes" },
  { method: "GET", path: "/authorizations", operationId: "GetAuthorizations" },
  { method: "POST", path: "/authorizations", operationId: "PostAuthorizations" },
  { method: "DELETE", path: "/authorizations/{authID}", operationId: "DeleteAuthorizationsID" },
  { method: "GET", path: "/authorizations/{authID}", operationId: "GetAuthorizationsID" },
  { method: "PATCH", path: "/authorizations/{authID}", operationId: "PatchAuthorizationsID" },
  { method: "GET", path: "/buckets", operationId: "GetBuckets" },
  { method: "POST", path: "/buckets", operationId: "PostBuckets" },
  { method: "DELETE", path: "/buckets/{bucketID}", operationId: "DeleteBucketsID" },
  { method: "GET", path: "/buckets/{bucketID}", operationId: "GetBucketsID" },
  { method: "PATCH", path: "/buckets/{bucketID}", operationId: "PatchBucketsID" },
  { method: "GET", path: "/buckets/{bucketID}/labels", operationId: "GetBucketsIDLabels" },
  { method: "POST", path: "/buckets/{bucketID}/labels", operationId: "PostBucketsIDLabels" },
  {
    method: "DELETE",
    path: "/buckets/{bucketID}/labels/{labelID}",
    operationId: "DeleteBucketsIDLabelsID",
  },
  { method: "GET", path: "/buckets/{bucketID}/members", operationId: "GetBucketsIDMembers" },
  { method: "POST", path: "/buckets/{bucketID}/members", operationId: "PostBucketsIDMembers" },
  {
    method: "DELETE",
    path: "/buckets/{bucketID}/members/{userID}",
    operationId: "DeleteBucketsIDMembersID",
  },
  { method: "GET", path: "/buckets/{bucketID}/owners", operationId: "GetBucketsIDOwners" },
  { method: "POST", path: "/buckets/{bucketID}/owners", operationId: "PostBucketsIDOwners" },
  {
    method: "DELETE",
    path: "/buckets/{bucketID}/owners/{userID}",
    operationId: "DeleteBucketsIDOwnersID",
  },
  { method: "GET", path: "/checks", operationId: "GetChecks" },
  { method: "POST", path: "/checks", operationId: "CreateCheck" },
  { method: "DELETE", path: "/checks/{checkID}", operationId: "DeleteChecksID" },
  { method: "GET", path: "/checks/{checkID}", operationId: "GetChecksID" },
  { method: "PATCH", path: "/checks/{checkID}", operationId: "PatchChecksID" },
  { method: "PUT", path: "/checks/{checkID}", operationId: "PutChecksID" },
  { method: "GET", path: "/checks/{checkID}/labels", operationId: "GetChecksIDLabels" },
  { method: "POST", path: "/checks/{checkID}/labels", operationId: "PostChecksIDLabels" },
  {
    method: "DELETE",
    path: "/checks/{checkID}/labels/{labelID}",
    operationId: "DeleteChecksIDLabelsID",
  },
  { method: "GET", path: "/checks/{checkID}/query", operationId: "GetChecksIDQuery" },
  { method: "GET", path: "/dashboards", operationId: "GetDashboards" },
  { method: "POST", path: "/dashboards", operationId: "PostDashboards" },
  { method: "DELETE", path: "/dashboards/{dashboardID}", operationId: "DeleteDashboardsID" },
  { method: "GET", path: "/dashboards/{dashboardID}", operationId: "GetDashboardsID" },
  { method: "PATCH", path: "/dashboards/{dashboardID}", operationId: "PatchDashboardsID" },
  {
    method: "POST",
    path: "/dashboards/{dashboardID}/cells",
    operationId: "PostDashboardsIDCells",
  },
  {
    method: "PUT",
    path: "/dashboards/{dashboardID}/cells",
    operationId: "PutDashboardsIDCells",
  },
  {
    method: "DELETE",
    path: "/dashboards/{dashboardID}/cells/{cellID}",
    operationId: "DeleteDashboardsIDCellsID",
  },
  {
    method: "PATCH",
    path: "/dashboards/{dashboardID}/cells/{cellID}",
    operationId: "PatchDashboardsIDCellsID",
  },
  {
    method: "GET",
    path: "/dashboards/{dashboardID}/cells/{cellID}/view",
    operationId: "GetDashboardsIDCellsIDView",
  },
  {
    method: "PATCH",
    path: "/dashboards/{dashboardID}/cells/{cellID}/view",
    operationId: "PatchDashboardsIDCellsIDView",
  },
  {
    method: "GET",
    path: "/dashboards/{dashboardID}/labels",
    operationId: "GetDashboardsIDLabels",
  },
  {
    method: "POST",
    path: "/dashboards/{dashboardID}/labels",
    operationId: "PostDashboardsIDLabels",
  },
  {
    method: "DELETE",
    path: "/dashboards/{dashboardID}/labels/{labelID}",
    operationId: "DeleteDashboardsIDLabelsID",
  },
  {
    method: "GET",
    path: "/dashboards/{dashboardID}/members",
    operationId: "GetDashboardsIDMembers",
  },
  {
    method: "POST",
    path: "/dashboards/{dashboardID}/members",
    operationId: "PostDashboardsIDMembers",
  },
  {
    method: "DELETE",
    path: "/dashboards/{dashboardID}/members/{userID}",
    operationId: "DeleteDashboardsIDMembersID",
  },
  {
    method: "GET",
    path: "/dashboards/{dashboardID}/owners",
    operationId: "GetDashboardsIDOwners",
  },
  {
    method: "POST",
    path: "/dashboards/{dashboardID}/owners",
    operationId: "PostDashboardsIDOwners",
  },
  {
    method: "DELETE",
    path: "/dashboards/{dashboardID}/owners/{userID}",
    operationId: "DeleteDashboardsIDOwnersID",
  },
  { method: "GET", path: "/dbrps", operationId: "GetDBRPs" },
  { method: "POST", path: "/dbrps", operationId: "PostDBRP" },
  { method: "DELETE", path: "/dbrps/{dbrpID}", operationId: "DeleteDBRPID" },
  { method: "GET", path: "/dbrps/{dbrpID}", operationId: "GetDBRPsID" },
  { method: "PATCH", path: "/dbrps/{dbrpID}", operationId: "PatchDBRPID" },
  { method: "POST", path: "/delete", operationId: "PostDelete" },
  { method: "GET", path: "/documents/templates", operationId: "GetDocumentsTemplates" },
  { method: "POST", path: "/documents/templates", operationId: "PostDocumentsTemplates" },
  {
    method: "DELETE",
    path: "/documents/templates/{templateID}",
    operationId: "DeleteDocumentsTemplatesID",
  },
  {
    method: "GET",
    path: "/documents/templates/{templateID}",
    operationId: "GetDocumentsTemplatesID",
  },
  {
    method: "PUT",
    path: "/documents/templates/{templateID}",
    operationId: "PutDocumentsTemplatesID",
  },
  {
    method: "GET",
    path: "/documents/templates/{templateID}/labels",
    operationId: "GetDocumentsTemplatesIDLabels",
  },
  {
    method: "POST",
    path: "/documents/templates/{templateID}/labels",
    operationId: "PostDocumentsTemplatesIDLabels",
  },
  {
    method: "DELETE",
    path: "/documents/templates/{templateID}/labels/{labelID}",
    operationId: "DeleteDocumentsTemplatesIDLabelsID",
  },
  { method: "GET", path: "/flags", operationId: "GetFlags" },
  { method: "GET", path: "/health", operationId: "GetHealth" },
  { method: "GET", path: "/labels", operationId: "GetLabels" },
  { method: "POST", path: "/labels", operationId: "PostLabels" },
  { method: "DELETE", path: "/labels/{labelID}", operationId: "DeleteLabelsID" },
  { method: "GET", path: "/labels/{labelID}", operationId: "GetLabelsID" },
  { method: "PATCH", path: "/labels/{labelID}", operationId: "PatchLabelsID" },
  { method: "GET", path: "/me", operationId: "GetMe" },
  { method: "PUT", path: "/me/password", operationId: "PutMePassword" },
  { method: "GET", path: "/notificationEndpoints", operationId: "GetNotificationEndpoints" },
  { method: "POST", path: "/notificationEndpoints", operationId: "CreateNotificationEndpoint" },
  {
    method: "DELETE",
    path: "/notificationEndpoints/{endpointID}",
    operationId: "DeleteNotificationEndpointsID",
  },
  {
    method: "GET",
    path: "/notificationEndpoints/{endpointID}",
    operationId: "GetNotificationEndpointsID",
  },
  {
    method: "PATCH",
    path: "/notificationEndpoints/{endpointID}",
    operationId: "PatchNotificationEndpointsID",
  },
  {
    method: "PUT",
    path: "/notificationEndpoints/{endpointID}",
    operationId: "PutNotificationEndpointsID",
  },
  {
    method: "GET",
    path: "/notificationEndpoints/{endpointID}/labels",
    operationId: "GetNotificationEndpointsIDLabels",
  },
  {
    method: "POST",
    path: "/notificationEndpoints/{endpointID}/labels",
    operationId: "PostNotificationEndpointIDLabels",
  },
  {
    method: "DELETE",
    path: "/notificationEndpoints/{endpointID}/labels/{labelID}",
    operationId: "DeleteNotificationEndpointsIDLabelsID",
  },
  { method: "GET", path: "/notificationRules", operationId: "GetNotificationRules" },
  { method: "POST", path: "/notificationRules", operationId: "CreateNotificationRule" },
  {
    method: "DELETE",
    path: "/notificationRules/{ruleID}",
    operationId: "DeleteNotificationRulesID",
  },
  { method: "GET", path: "/notificationRules/{ruleID}", operationId: "GetNotificationRulesID" },
  {
    method: "PATCH",
    path: "/notificationRules/{ruleID}",
    operationId: "PatchNotificationRulesID",
  },
  { method: "PUT", path: "/notificationRules/{ruleID}", operationId: "PutNotificationRulesID" },
  {
    method: "GET",
    path: "/notificationRules/{ruleID}/labels",
    operationId: "GetNotificationRulesIDLabels",
  },
  {
    method: "POST",
    path: "/notificationRules/{ruleID}/labels",
    operationId: "PostNotificationRuleIDLabels",
  },
  {
    method: "DELETE",
    path: "/notificationRules/{ruleID}/labels/{labelID}",
    operationId: "DeleteNotificationRulesIDLabelsID",
  },
  {
    method: "GET",
    path: "/notificationRules/{ruleID}/query",
    operationId: "GetNotificationRulesIDQuery",
  },
  { method: "GET", path: "/orgs", operationId: "GetOrgs" },
  { method: "POST", path: "/orgs", operationId: "PostOrgs" },
  { method: "DELETE", path: "/orgs/{orgID}", operationId: "DeleteOrgsID" },
  { method: "GET", path: "/orgs/{orgID}", operationId: "GetOrgsID" },
  { method: "PATCH", path: "/orgs/{orgID}", operationId: "PatchOrgsID" },
  { method: "GET", path: "/orgs/{orgID}/members", operationId: "GetOrgsIDMembers" },
  { method: "POST", path: "/orgs/{orgID}/members", operationId: "PostOrgsIDMembers" },
  {
    method: "DELETE",
    path: "/orgs/{orgID}/members/{userID}",
    operationId: "DeleteOrgsIDMembersID",
  },
  { method: "GET", path: "/orgs/{orgID}/owners", operationId: "GetOrgsIDOwners" },
  { method: "POST", path: "/orgs/{orgID}/owners", operationId: "PostOrgsIDOwners" },
  { method: "DELETE", path: "/orgs/{orgID}/owners/{userID}", operationId: "DeleteOrgsIDOwnersID" },
  { method: "GET", path: "/orgs/{orgID}/secrets", operationId: "GetOrgsIDSecrets" },
  { method: "PATCH", path: "/orgs/{orgID}/secrets", operationId: "PatchOrgsIDSecrets" },
  { method: "POST", path: "/orgs/{orgID}/secrets/delete", operationId: "PostOrgsIDSecrets" },
  { method: "POST", path: "/query", operationId: "PostQuery" },
  { method: "POST", path: "/query/analyze", operationId: "PostQueryAnalyze" },
  { method: "POST", path: "/query/ast", operationId: "PostQueryAst" },
  { method: "GET", path: "/query/suggestions", operationId: "GetQuerySuggestions" },
  {
    method: "GET",
    path: "/query/suggestions/{name}",
    operationId: "GetQuerySuggestionsName",
  },
  { method: "GET", path: "/ready", operationId: "GetReady" },
  { method: "GET", path: "/scrapers", operationId: "GetScrapers" },
  { method: "POST", path: "/scrapers", operationId: "PostScrapers" },
  { method: "DELETE", path: "/scrapers/{scraperTargetID}", operationId: "DeleteScrapersID" },
  { method: "GET", path: "/scrapers/{scraperTargetID}", operationId: "GetScrapersID" },
  { method: "PATCH", path: "/scrapers/{scraperTargetID}", operationId: "PatchScrapersID" },
  {
    method: "GET",
    path: "/scrapers/{scraperTargetID}/labels",
    operationId: "GetScrapersIDLabels",
  },
  {
    method: "POST",
    path: "/scrapers/{scraperTargetID}/labels",
    operationId: "PostScrapersIDLabels",
  },
  {
    method: "DELETE",
    path: "/scrapers/{scraperTargetID}/labels/{labelID}",
    operationId: "DeleteScrapersIDLabelsID",
  },
  {
    method: "GET",
    path: "/scrapers/{scraperTargetID}/members",
    operationId: "GetScrapersIDMembers",
  },
  {
    method: "POST",
    path: "/scrapers/{scraperTargetID}/members",
    operationId: "PostScrapersIDMembers",
  },
  {
    method: "DELETE",
    path: "/scrapers/{scraperTargetID}/members/{userID}",
    operationId: "DeleteScrapersIDMembersID",
  },
  {
    method: "GET",
    path: "/scrapers/{scraperTargetID}/owners",
    operationId: "GetScrapersIDOwners",
  },
  {
    method: "POST",
    path: "/scrapers/{scraperTargetID}/owners",
    operationId: "PostScrapersIDOwners",
  },
  {
    method: "DELETE",
    path: "/scrapers/{scraperTargetID}/owners/{userID}",
    operationId: "DeleteScrapersIDOwnersID",
  },
  { method: "GET", path: "/setup", operationId: "GetSetup" },
  { method: "POST", path: "/setup", operationId: "PostSetup" },
  { method: "POST", path: "/signin", operationId: "PostSignin" },
  { method: "POST", path: "/signout", operationId: "PostSignout" },
  { method: "GET", path: "/sources", operationId: "GetSources" },
  { method: "POST", path: "/sources", operationId: "PostSources" },
  { method: "DELETE", path: "/sources/{sourceID}", operationId: "DeleteSourcesID" },
  { method: "GET", path: "/sources/{sourceID}", operationId: "GetSourcesID" },
  { method: "PATCH", path: "/sources/{sourceID}", operationId: "PatchSourcesID" },
  { method: "GET", path: "/sources/{sourceID}/buckets", operationId: "GetSourcesIDBuckets" },
  { method: "GET", path: "/sources/{sourceID}/health", operationId: "GetSourcesIDHealth" },
  { method: "GET", path: "/stacks", operationId: "ListStacks" },
  { method: "POST", path: "/stacks", operationId: "CreateStack" },
  { method: "DELETE", path: "/stacks/{stack_id}", operationId: "DeleteStack" },
  { method: "GET", path: "/stacks/{stack_id}", operationId: "ReadStack" },
  { method: "PATCH", path: "/stacks/{stack_id}", operationId: "UpdateStack" },
  { method: "POST", path: "/stacks/{stack_id}/uninstall", operationId: "UninstallStack" },
  { method: "GET", path: "/tasks", operationId: "GetTasks" },
  { method: "POST", path: "/tasks", operationId: "PostTasks" },
  { method: "DELETE", path: "/tasks/{taskID}", operationId: "DeleteTasksID" },
  { method: "GET", path: "/tasks/{taskID}", operationId: "GetTasksID" },
  { method: "PATCH", path: "/tasks/{taskID}", operationId: "PatchTasksID" },
  { method: "GET", path: "/tasks/{taskID}/labels", operationId: "GetTasksIDLabels" },
  { method: "POST", path: "/tasks/{taskID}/labels", operationId: "PostTasksIDLabels" },
  {
    method: "DELETE",
    path: "/tasks/{taskID}/labels/{labelID}",
    operationId: "DeleteTasksIDLabelsID",
  },
  { method: "GET", path: "/tasks/{taskID}/logs", operationId: "GetTasksIDLogs" },
  { method: "GET", path: "/tasks/{taskID}/members", operationId: "GetTasksIDMembers" },
  { method: "POST", path: "/tasks/{taskID}/members", operationId: "PostTasksIDMembers" },
  {
    method: "DELETE",
    path: "/tasks/{taskID}/members/{userID}",
    operationId: "DeleteTasksIDMembersID",
  },
  { method: "GET", path: "/tasks/{taskID}/owners", operationId: "GetTasksIDOwners" },
  { method: "POST", path: "/tasks/{taskID}/owners", operationId: "PostTasksIDOwners" },
  {
    method: "DELETE",
    path: "/tasks/{taskID}/owners/{userID}",
    operationId: "DeleteTasksIDOwnersID",
  },
  { method: "GET", path: "/tasks/{taskID}/runs", operationId: "GetTasksIDRuns" },
  { method: "POST", path: "/tasks/{taskID}/runs", operationId: "PostTasksIDRuns" },
  { method: "DELETE", path: "/tasks/{taskID}/runs/{runID}", operationId: "DeleteTasksIDRunsID" },
  { method: "GET", path: "/tasks/{taskID}/runs/{runID}", operationId: "GetTasksIDRunsID" },
  {
    method: "GET",
    path: "/tasks/{taskID}/runs/{runID}/logs",
    operationId: "GetTasksIDRunsIDLogs",
  },
  {
    method: "POST",
    path: "/tasks/{taskID}/runs/{runID}/retry",
    operationId: "PostTasksIDRunsIDRetry",
  },
  { method: "GET", path: "/telegraf/plugins", operationId: "GetTelegrafPlugins" },
  { method: "GET", path: "/telegrafs", operationId: "GetTelegrafs" },
  { method: "POST", path: "/telegrafs", operationId: "PostTelegrafs" },
  { method: "DELETE", path: "/telegrafs/{telegrafID}", operationId: "DeleteTelegrafsID" },
  { method: "GET", path: "/telegrafs/{telegrafID}", operationId: "GetTelegrafsID" },
  { method: "PUT", path: "/telegrafs/{telegrafID}", operationId: "PutTelegrafsID" },
  {
    method: "GET",
    path: "/telegrafs/{telegrafID}/labels",
    operationId: "GetTelegrafsIDLabels",
  },
  {
    method: "POST",
    path: "/telegrafs/{telegrafID}/labels",
    operationId: "PostTelegrafsIDLabels",
  },
  {
    method: "DELETE",
    path: "/telegrafs/{telegrafID}/labels/{labelID}",
    operationId: "DeleteTelegrafsIDLabelsID",
  },
  {
    method: "GET",
    path: "/telegrafs/{telegrafID}/members",
    operationId: "GetTelegrafsIDMembers",
  },
  {
    method: "POST",
    path: "/telegrafs/{telegrafID}/members",
    operationId: "PostTelegrafsIDMembers",
  },
  {
    method: "DELETE",
    path: "/telegrafs/{telegrafID}/members/{userID}",
    operationId: "DeleteTelegrafsIDMembersID",
  },
  {
    method: "GET",
    path: "/telegrafs/{telegrafID}/owners",
    operationId: "GetTelegrafsIDOwners",
  },
  {
    method: "POST",
    path: "/telegrafs/{telegrafID}/owners",
    operationId: "PostTelegrafsIDOwners",
  },
  {
    method: "DELETE",
    path: "/telegrafs/{telegrafID}/owners/{userID}",
    operationId: "DeleteTelegrafsIDOwnersID",
  },
  { method: "POST", path: "/templates/apply", operationId: "ApplyTemplate" },
  { method: "POST", path: "/templates/export", operationId: "ExportTemplate" },
  { method: "GET", path: "/users", operationId: "GetUsers" },
  { method: "POST", path: "/users", operationId: "PostUsers" },
  { method: "DELETE", path: "/users/{userID}", operationId: "DeleteUsersID" },
  { method: "GET", path: "/users/{userID}", operationId: "GetUsersID" },
  { method: "PATCH", path: "/users/{userID}", operationId: "PatchUsersID" },
  { method: "POST", path: "/users/{userID}/password", operationId: "PostUsersIDPassword" },
  { method: "GET", path: "/variables", operationId: "GetVariables" },
  { method: "POST", path: "/variables", operationId: "PostVariables" },
  { method: "DELETE", path: "/variables/{variableID}", operationId: "DeleteVariablesID" },
  { method: "GET", path: "/variables/{variableID}", operationId: "GetVariablesID" },
  { method: "PATCH", path: "/variables/{variableID}", operationId: "PatchVariablesID" },
  { method: "PUT", path: "/variables/{variableID}", operationId: "PutVariablesID" },
  {
    method: "GET",
    path: "/variables/{variableID}/labels",
    operationId: "GetVariablesIDLabels",
  },
  {
    method: "POST",
    path: "/variables/{variableID}/labels",
    operationId: "PostVariablesIDLabels",
  },
  {
    method: "DELETE",
    path: "/variables/{variableID}/labels/{labelID}",
    operationId: "DeleteVariablesIDLabelsID",
  },
  { method: "POST", path: "/write", operationId: "PostWrite" },
];

const DEFAULT_BASE_URL = "https://us-west-2-1.aws.cloud2.influxdata.com/api/v2";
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

function encodePathValue(value: string | number): string {
  return encodeURIComponent(String(value));
}

/**
 * Typed client for the InfluxDB v2 HTTP API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.INFLUX_TOKEN });
 * const health = await client.invoke("GetHealth");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly username: string | undefined;
  private readonly password: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.username = options.username;
    this.password = options.password;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Look up an operation by its OpenAPI `operationId`. */
  static findOperation(operationId: string): EndpointSpec | undefined {
    return SDK_ENDPOINTS.find((endpoint) => endpoint.operationId === operationId);
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const root = new URL(base);
    if (root.protocol !== "https:" && root.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${root.protocol}`);
    }
    if (relative.startsWith("//") || relative.includes("://")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const url = new URL(`${root.origin}${root.pathname.replace(/\/$/, "")}${relative}`);
    if (url.origin !== root.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
        continue;
      }
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** Expand `{placeholder}` segments using `pathParams`. */
  static expandPath(path: string, pathParams: Record<string, string | number> = {}): string {
    return path.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
      const value = pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodePathValue(value);
    });
  }

  /** Execute an arbitrary operation by method and templated path. */
  async request<T = unknown>(
    method: HttpMethod,
    path: string,
    options: OperationOptions = {}
  ): Promise<T> {
    const resolved = OrchidClient.expandPath(path, options.pathParams);
    const url = this.buildUrl(resolved, options.query);
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    if (this.token !== undefined && !headers.has("Authorization")) {
      headers.set("Authorization", `Token ${sanitizeHeaderValue(this.token)}`);
    }
    if (
      this.username !== undefined &&
      this.password !== undefined &&
      !headers.has("Authorization")
    ) {
      const basic = `${this.username}:${this.password}`;
      headers.set("Authorization", `Basic ${btoa(basic)}`);
    }

    let payload: string | undefined;
    if (options.rawBody !== undefined) {
      payload = options.rawBody;
      if (!headers.has("Content-Type")) {
        headers.set("Content-Type", "text/plain; charset=utf-8");
      }
    } else if (options.body !== undefined) {
      payload = JSON.stringify(options.body);
      headers.set("Content-Type", "application/json");
    }
    if (!headers.has("Accept")) {
      headers.set("Accept", "application/json");
    }

    let lastError: unknown = null;
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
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
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${resolved}`,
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
    throw new Error(`Request failed: ${method} ${resolved}`);
  }

  /** Execute an operation by its OpenAPI `operationId`. */
  async invoke<T = unknown>(operationId: string, options: OperationOptions = {}): Promise<T> {
    const endpoint = OrchidClient.findOperation(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.request<T>(endpoint.method as HttpMethod, endpoint.path, options);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 5_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** `GET /health` — instance health. */
  getHealth(options: OperationOptions = {}): Promise<unknown> {
    return this.invoke("GetHealth", options);
  }

  /** `GET /ready` — instance readiness. */
  getReady(options: OperationOptions = {}): Promise<unknown> {
    return this.invoke("GetReady", options);
  }

  /** `GET /` — top-level routes. */
  getRoutes(options: OperationOptions = {}): Promise<unknown> {
    return this.invoke("GetRoutes", options);
  }

  /** `GET /setup` — onboarding state. */
  getSetup(options: OperationOptions = {}): Promise<unknown> {
    return this.invoke("GetSetup", options);
  }

  /** `POST /query` — run a Flux or InfluxQL query. */
  query(body: unknown, options: OperationOptions = {}): Promise<unknown> {
    return this.invoke("PostQuery", { ...options, body });
  }

  /** `POST /write` — write line protocol into a bucket. */
  write(
    lineProtocol: string,
    params: { org: string; bucket: string; precision?: string },
    options: OperationOptions = {}
  ): Promise<unknown> {
    return this.invoke("PostWrite", {
      ...options,
      query: { org: params.org, bucket: params.bucket, precision: params.precision },
      rawBody: lineProtocol,
      headers: { "Content-Type": "text/plain; charset=utf-8", ...(options.headers ?? {}) },
    });
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
