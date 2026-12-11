/**
 * Zero-dependency TypeScript SDK for the Azure Security Insights API
 * (`apisguru-apis-azure.com-securityinsights-securityinsights-2019-01-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 *
 * Hardened against hostile input: SSRF origin overrides, path traversal,
 * prototype pollution, CRLF/header injection, oversized payloads and
 * credential leakage in error messages.
 */

import {
  controlChars,
  forbiddenKeys,
  isTransientError,
  normalizeBaseUrl,
  queryKeyPattern,
  redactSecrets,
  retryableStatus,
  retryAfterMs,
  safeQueryValue,
  safeSegment,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJson,
  sleep,
} from "./security";

export {
  isTransientError,
  normalizeBaseUrl,
  redactSecrets,
  redactText,
  retryAfterMs,
  safeQueryValue,
  safeSegment,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJson,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Workspace-scoped path prefix shared by every Security Insights resource operation. */
const W =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/" +
  "{operationalInsightsResourceProvider}/workspaces/{workspaceName}/providers/Microsoft.SecurityInsights";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.SecurityInsights/operations", operationId: "Operations_List" },
  { method: "GET", path: `${W}/aggregations/{aggregationsName}`, operationId: "CasesAggregations_Get" },
  { method: "GET", path: `${W}/alertRuleTemplates`, operationId: "AlertRuleTemplates_List" },
  { method: "GET", path: `${W}/alertRuleTemplates/{alertRuleTemplateId}`, operationId: "AlertRuleTemplates_Get" },
  { method: "GET", path: `${W}/alertRules`, operationId: "AlertRules_List" },
  { method: "DELETE", path: `${W}/alertRules/{ruleId}`, operationId: "AlertRules_Delete" },
  { method: "GET", path: `${W}/alertRules/{ruleId}`, operationId: "AlertRules_Get" },
  { method: "PUT", path: `${W}/alertRules/{ruleId}`, operationId: "AlertRules_CreateOrUpdate" },
  { method: "GET", path: `${W}/alertRules/{ruleId}/actions`, operationId: "Actions_ListByAlertRule" },
  { method: "DELETE", path: `${W}/alertRules/{ruleId}/actions/{actionId}`, operationId: "AlertRules_DeleteAction" },
  { method: "GET", path: `${W}/alertRules/{ruleId}/actions/{actionId}`, operationId: "AlertRules_GetAction" },
  {
    method: "PUT",
    path: `${W}/alertRules/{ruleId}/actions/{actionId}`,
    operationId: "AlertRules_CreateOrUpdateAction",
  },
  { method: "GET", path: `${W}/bookmarks`, operationId: "Bookmarks_List" },
  { method: "DELETE", path: `${W}/bookmarks/{bookmarkId}`, operationId: "Bookmarks_Delete" },
  { method: "GET", path: `${W}/bookmarks/{bookmarkId}`, operationId: "Bookmarks_Get" },
  { method: "PUT", path: `${W}/bookmarks/{bookmarkId}`, operationId: "Bookmarks_CreateOrUpdate" },
  { method: "GET", path: `${W}/bookmarks/{bookmarkId}/relations`, operationId: "BookmarkRelations_List" },
  {
    method: "DELETE",
    path: `${W}/bookmarks/{bookmarkId}/relations/{relationName}`,
    operationId: "BookmarkRelations_DeleteRelation",
  },
  {
    method: "GET",
    path: `${W}/bookmarks/{bookmarkId}/relations/{relationName}`,
    operationId: "BookmarkRelations_GetRelation",
  },
  {
    method: "PUT",
    path: `${W}/bookmarks/{bookmarkId}/relations/{relationName}`,
    operationId: "BookmarkRelations_CreateOrUpdateRelation",
  },
  { method: "GET", path: `${W}/cases`, operationId: "Cases_List" },
  { method: "DELETE", path: `${W}/cases/{caseId}`, operationId: "Cases_Delete" },
  { method: "GET", path: `${W}/cases/{caseId}`, operationId: "Cases_Get" },
  { method: "PUT", path: `${W}/cases/{caseId}`, operationId: "Cases_CreateOrUpdate" },
  { method: "GET", path: `${W}/cases/{caseId}/comments`, operationId: "Comments_ListByCase" },
  { method: "GET", path: `${W}/cases/{caseId}/comments/{caseCommentId}`, operationId: "Cases_GetComment" },
  { method: "PUT", path: `${W}/cases/{caseId}/comments/{caseCommentId}`, operationId: "CaseComments_CreateComment" },
  { method: "GET", path: `${W}/cases/{caseId}/relations`, operationId: "CaseRelations_List" },
  {
    method: "DELETE",
    path: `${W}/cases/{caseId}/relations/{relationName}`,
    operationId: "CaseRelations_DeleteRelation",
  },
  { method: "GET", path: `${W}/cases/{caseId}/relations/{relationName}`, operationId: "CaseRelations_GetRelation" },
  {
    method: "PUT",
    path: `${W}/cases/{caseId}/relations/{relationName}`,
    operationId: "CaseRelations_CreateOrUpdateRelation",
  },
  { method: "GET", path: `${W}/dataConnectors`, operationId: "DataConnectors_List" },
  { method: "DELETE", path: `${W}/dataConnectors/{dataConnectorId}`, operationId: "DataConnectors_Delete" },
  { method: "GET", path: `${W}/dataConnectors/{dataConnectorId}`, operationId: "DataConnectors_Get" },
  { method: "PUT", path: `${W}/dataConnectors/{dataConnectorId}`, operationId: "DataConnectors_CreateOrUpdate" },
  { method: "GET", path: `${W}/entities`, operationId: "Entities_List" },
  { method: "GET", path: `${W}/entities/{entityId}`, operationId: "Entities_Get" },
  { method: "POST", path: `${W}/entities/{entityId}/expand`, operationId: "Entities_Expand" },
  { method: "GET", path: `${W}/entityQueries`, operationId: "EntityQueries_List" },
  { method: "GET", path: `${W}/entityQueries/{entityQueryId}`, operationId: "EntityQueries_Get" },
  { method: "GET", path: `${W}/officeConsents`, operationId: "OfficeConsents_List" },
  { method: "DELETE", path: `${W}/officeConsents/{consentId}`, operationId: "OfficeConsents_Delete" },
  { method: "GET", path: `${W}/officeConsents/{consentId}`, operationId: "OfficeConsents_Get" },
  { method: "GET", path: `${W}/settings/{settingsName}`, operationId: "ProductSettings_Get" },
  { method: "PUT", path: `${W}/settings/{settingsName}`, operationId: "ProductSettings_Update" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON value used by free-form Azure payloads. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Supplies a short-lived bearer token; may be invoked concurrently. */
export type TokenProvider = () => Promise<string>;

/** Base shape of every Azure Resource Manager resource. */
export interface ArmResource {
  id?: string;
  name?: string;
  type?: string;
  etag?: string;
  kind?: string;
}

/** Standard ARM list envelope. */
export interface ListResult<T> {
  value: T[];
  nextLink?: string;
}

/** Severity shared by alert rules, cases and security alerts. */
export type AlertSeverity = "High" | "Medium" | "Low" | "Informational";

/** Threshold operator that triggers a scheduled alert rule. */
export type TriggerOperator = "GreaterThan" | "LessThan" | "Equal" | "NotEqual";

/** Operation provided by the Security Insights resource provider. */
export interface Operation {
  name?: string;
  display?: {
    description?: string;
    operation?: string;
    provider?: string;
    resource?: string;
  };
}

/** Operations list response. */
export type OperationsList = ListResult<Operation>;

/** Aggregative results for cases under a workspace. */
export interface Aggregations extends ArmResource {
  properties?: {
    aggregationBySeverity?: {
      totalCriticalSeverity?: number;
      totalHighSeverity?: number;
      totalInformationalSeverity?: number;
      totalLowSeverity?: number;
      totalMediumSeverity?: number;
    };
    aggregationByStatus?: {
      totalDismissedStatus?: number;
      totalInProgressStatus?: number;
      totalNewStatus?: number;
      totalResolvedStatus?: number;
    };
  };
}

/** Alert rule resource (Scheduled, Fusion or MicrosoftSecurityIncidentCreation). */
export interface AlertRule extends ArmResource {
  properties?: {
    alertRuleTemplateName?: string;
    description?: string;
    displayName?: string;
    enabled?: boolean;
    lastModifiedUtc?: string;
    severity?: AlertSeverity;
    query?: string;
    queryFrequency?: string;
    queryPeriod?: string;
    suppressionDuration?: string;
    suppressionEnabled?: boolean;
    tactics?: string[];
    triggerOperator?: TriggerOperator;
    triggerThreshold?: number;
    productFilter?: string;
    displayNamesFilter?: string[];
    severitiesFilter?: AlertSeverity[];
  };
}

/** Alert rule list response. */
export type AlertRulesList = ListResult<AlertRule>;

/** Alert rule template resource. */
export interface AlertRuleTemplate extends ArmResource {
  properties?: {
    alertRulesCreatedByTemplateCount?: number;
    createdDateUTC?: string;
    description?: string;
    displayName?: string;
    severity?: AlertSeverity;
    status?: "Installed" | "Available" | "NotAvailable";
    tactics?: string[];
  };
}

/** Alert rule template list response. */
export type AlertRuleTemplatesList = ListResult<AlertRuleTemplate>;

/** Action attached to an alert rule. */
export interface ActionResponse extends ArmResource {
  properties?: { workflowId?: string };
}

/** Action list response. */
export type ActionsList = ListResult<ActionResponse>;

/** Request body used to create or update an alert rule action. */
export interface ActionRequest extends ArmResource {
  properties?: { triggerUri?: string };
}

/** Bookmark resource. */
export interface Bookmark extends ArmResource {
  properties?: {
    created?: string;
    displayName?: string;
    labels?: string[];
    notes?: string;
    query?: string;
    queryResult?: string;
    updated?: string;
    incidentInfo?: IncidentInfo;
    createdBy?: UserInfo;
    updatedBy?: UserInfo;
  };
}

/** Bookmark list response. */
export type BookmarkList = ListResult<Bookmark>;

/** Relation between a bookmark and a case. */
export interface BookmarkRelation extends ArmResource {
  properties?: {
    bookmarkId?: string;
    caseIdentifier?: string;
    caseSeverity?: string;
    caseTitle?: string;
    relationName?: string;
  };
}

/** Bookmark relation list response. */
export type BookmarkRelationList = ListResult<BookmarkRelation>;

/** Case resource. */
export interface Case extends ArmResource {
  properties?: {
    caseNumber?: number;
    closeReason?: string;
    closedReasonText?: string;
    createdTimeUtc?: string;
    description?: string;
    endTimeUtc?: string;
    labels?: string[];
    lastComment?: string;
    lastUpdatedTimeUtc?: string;
    owner?: UserInfo;
    relatedAlertIds?: string[];
    severity?: string;
    startTimeUtc?: string;
    status?: string;
    title?: string;
    totalComments?: number;
  };
}

/** Case list response. */
export type CaseList = ListResult<Case>;

/** Comment on a case. */
export interface CaseComment extends ArmResource {
  properties?: {
    createdTimeUtc?: string;
    message?: string;
    userInfo?: UserInfo;
  };
}

/** Case comment list response. */
export type CaseCommentList = ListResult<CaseComment>;

/** Relation between a case and a bookmark. */
export interface CaseRelation extends ArmResource {
  properties?: {
    bookmarkId?: string;
    bookmarkName?: string;
    caseIdentifier?: string;
    relationName?: string;
  };
}

/** Case relation list response. */
export type CaseRelationList = ListResult<CaseRelation>;

/** Node participating in a relation. */
export interface RelationNode {
  etag?: string;
  relationNodeId?: string;
  relationNodeKind?: "Case" | "Bookmark";
  relationAdditionalProperties?: Record<string, string>;
}

/** Request body used to create or update a relation. */
export interface RelationsModelInput extends ArmResource {
  properties?: {
    relationName?: string;
    sourceRelationNode?: RelationNode;
    targetRelationNode?: RelationNode;
  };
}

/** Data connector resource. */
export interface DataConnector extends ArmResource {
  properties?: {
    tenantId?: string;
    subscriptionId?: string;
    awsRoleArn?: string;
    dataTypes?: Record<string, JsonValue>;
  };
}

/** Data connector list response. */
export type DataConnectorList = ListResult<DataConnector>;

/** Security entity resource. */
export interface Entity extends ArmResource {
  properties?: Record<string, JsonValue>;
}

/** Entity list response. */
export type EntityList = ListResult<Entity>;

/** Request body for an entity expansion. */
export interface EntityExpandParameters {
  endTime?: string;
  expansionId?: string;
  startTime?: string;
}

/** Entity expansion response. */
export interface EntityExpandResponse {
  metaData?: {
    aggregations?: {
      aggregationType?: string;
      count?: number;
      displayName?: string;
      entityKind?: string;
    }[];
  };
  value?: { entities?: Entity[] };
}

/** Entity query resource. */
export interface EntityQuery extends ArmResource {
  properties?: {
    dataSources?: string[];
    displayName?: string;
    inputEntityType?: string;
    inputFields?: string[];
    outputEntityTypes?: string[];
    queryTemplate?: string;
  };
}

/** Entity query list response. */
export type EntityQueryList = ListResult<EntityQuery>;

/** Office 365 consent resource. */
export interface OfficeConsent extends ArmResource {
  properties?: { tenantId?: string; tenantName?: string };
}

/** Office consent list response. */
export type OfficeConsentList = ListResult<OfficeConsent>;

/** Product setting resource. */
export interface Settings extends ArmResource {
  properties?: {
    isEnabled?: boolean;
    atpLicenseStatus?: "Enabled" | "Disabled";
    statusInMcas?: "Enabled" | "Disabled";
  };
}

/** User that performed an action. */
export interface UserInfo {
  email?: string;
  name?: string;
  objectId?: string | null;
}

/** Incident summary attached to a bookmark. */
export interface IncidentInfo {
  incidentId?: string;
  relationName?: string;
  severity?: string;
  title?: string;
}

/** Error details returned by ARM. */
export interface CloudErrorBody {
  code?: string;
  message?: string;
}

/** ARM error envelope returned for failed requests. */
export interface CloudError {
  error?: CloudErrorBody;
}

/** Workspace-scoped path parameters shared by most operations. */
export interface WorkspaceScope {
  subscriptionId: string;
  resourceGroupName: string;
  operationalInsightsResourceProvider: string;
  workspaceName: string;
}

/** Optional OData query parameters accepted by list operations. */
export interface ODataOptions {
  filter?: string;
  orderBy?: string;
  top?: number;
  skipToken?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2019-01-01-preview`. */
  apiVersion?: string;
  /** Default workspace scope applied when a call omits one. */
  scope?: WorkspaceScope;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Static bearer token or a single-flight async token provider. */
  token?: string | TokenProvider;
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

/** Error thrown when an attempt exceeds the per-attempt timeout. */
export class TimeoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TimeoutError";
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-01-01-preview";

function parseBody(body: string, ok: boolean): unknown {
  if (body.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(body);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, body);
    }
    return body;
  }
}

function odataQuery(params: ODataOptions | undefined): Record<string, QueryValue> {
  if (!params) {
    return {};
  }
  return {
    $filter: params.filter,
    $orderby: params.orderBy,
    $top: params.top,
    $skipToken: params.skipToken,
  };
}

/**
 * Typed client for the Azure Security Insights API.
 *
 * @example
 * const client = new OrchidClient({ scope, token: async () => await acquireToken() });
 * const rules = await client.listAlertRules();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly scope: WorkspaceScope | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly tokenOption: string | TokenProvider | undefined;
  private tokenPromise: Promise<string> | null = null;
  private tokenGeneration = 0;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = normalizeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL).toString().replace(/\/+$/, "");
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.scope = options.scope;
    const extra: Record<string, string> = {};
    for (const [name, value] of Object.entries(options.headers ?? {})) {
      extra[sanitizeHeaderName(name)] = sanitizeHeaderValue(value);
    }
    this.headers = extra;
    this.tokenOption = options.token;
    if (typeof this.tokenOption === "string") {
      sanitizeHeaderValue(this.tokenOption);
    }
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (controlChars.test(path) || path.includes("\\")) {
      throw new Error("Unsafe request path");
    }
    const base = new URL(this.baseUrl);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(relative, `${base.origin}/`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username.length > 0 || url.password.length > 0) {
      throw new Error("URL must not contain credentials");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (!queryKeyPattern.test(key) || forbiddenKeys.has(key)) {
        throw new Error("Unsafe query parameter name");
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, safeQueryValue(value));
      }
    }
    return url;
  }

  /** Resolve the workspace scope for a call, falling back to the client default. */
  private resolveScope(scope: WorkspaceScope | undefined): WorkspaceScope {
    const resolved = scope ?? this.scope;
    if (!resolved) {
      throw new Error("Missing required workspace scope");
    }
    return resolved;
  }

  /** Build the workspace-scoped path prefix used by resource operations. */
  private workspace(scope: WorkspaceScope | undefined): string {
    const s = this.resolveScope(scope);
    return (
      `/subscriptions/${safeSegment(s.subscriptionId)}/resourceGroups/${safeSegment(s.resourceGroupName)}` +
      `/providers/${safeSegment(s.operationalInsightsResourceProvider)}/workspaces/${safeSegment(s.workspaceName)}` +
      "/providers/Microsoft.SecurityInsights"
    );
  }

  /** Resolve the bearer token exactly once for concurrent callers (single-flight). */
  private async currentToken(): Promise<string | undefined> {
    const option = this.tokenOption;
    if (option === undefined) {
      return undefined;
    }
    if (typeof option === "string") {
      return option;
    }
    if (this.tokenPromise === null) {
      const pending = option().then((token) => {
        sanitizeHeaderValue(token);
        return token;
      });
      this.tokenPromise = pending;
      pending.catch(() => {
        if (this.tokenPromise === pending) {
          this.tokenPromise = null;
          this.tokenGeneration += 1;
        }
      });
    }
    return this.tokenPromise;
  }

  /** Current token generation; bumped whenever a refresh is requested. */
  private generation(): number {
    return this.tokenGeneration;
  }

  /**
   * Drop the cached token so the next call refreshes it.
   *
   * When `expectedGeneration` is supplied the token is only dropped if no other
   * caller refreshed it meanwhile, so a burst of concurrent 401s triggers
   * exactly one refresh instead of one per failed request.
   */
  invalidateToken(expectedGeneration?: number): void {
    if (expectedGeneration !== undefined && expectedGeneration !== this.tokenGeneration) {
      return;
    }
    this.tokenPromise = null;
    this.tokenGeneration += 1;
  }

  /** `GET /providers/Microsoft.SecurityInsights/operations` */
  listOperations(options: RequestOptions = {}): Promise<OperationsList> {
    return this.req<OperationsList>("GET", "/providers/Microsoft.SecurityInsights/operations", {}, undefined, options);
  }

  /** `GET {workspace}/aggregations/{aggregationsName}` */
  getAggregations(
    aggregationsName: string,
    scope?: WorkspaceScope,
    options: RequestOptions = {}
  ): Promise<Aggregations> {
    return this.req<Aggregations>(
      "GET",
      `${this.workspace(scope)}/aggregations/${safeSegment(aggregationsName)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET {workspace}/alertRuleTemplates` */
  listAlertRuleTemplates(scope?: WorkspaceScope, options: RequestOptions = {}): Promise<AlertRuleTemplatesList> {
    return this.req<AlertRuleTemplatesList>(
      "GET",
      `${this.workspace(scope)}/alertRuleTemplates`,
      {},
      undefined,
      options
    );
  }

  /** `GET {workspace}/alertRuleTemplates/{alertRuleTemplateId}` */
  getAlertRuleTemplate(
    alertRuleTemplateId: string,
    scope?: WorkspaceScope,
    options: RequestOptions = {}
  ): Promise<AlertRuleTemplate> {
    return this.req<AlertRuleTemplate>(
      "GET",
      `${this.workspace(scope)}/alertRuleTemplates/${safeSegment(alertRuleTemplateId)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET {workspace}/alertRules` */
  listAlertRules(scope?: WorkspaceScope, options: RequestOptions = {}): Promise<AlertRulesList> {
    return this.req<AlertRulesList>("GET", `${this.workspace(scope)}/alertRules`, {}, undefined, options);
  }

  /** `DELETE {workspace}/alertRules/{ruleId}` */
  async deleteAlertRule(ruleId: string, scope?: WorkspaceScope, options: RequestOptions = {}): Promise<void> {
    await this.req<unknown>(
      "DELETE",
      `${this.workspace(scope)}/alertRules/${safeSegment(ruleId)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET {workspace}/alertRules/{ruleId}` */
  getAlertRule(ruleId: string, scope?: WorkspaceScope, options: RequestOptions = {}): Promise<AlertRule> {
    return this.req<AlertRule>(
      "GET",
      `${this.workspace(scope)}/alertRules/${safeSegment(ruleId)}`,
      {},
      undefined,
      options
    );
  }

  /** `PUT {workspace}/alertRules/{ruleId}` */
  createOrUpdateAlertRule(
    ruleId: string,
    body: AlertRule,
    scope?: WorkspaceScope,
    options: RequestOptions = {}
  ): Promise<AlertRule> {
    return this.req<AlertRule>("PUT", `${this.workspace(scope)}/alertRules/${safeSegment(ruleId)}`, {}, body, options);
  }

  /** `GET {workspace}/alertRules/{ruleId}/actions` */
  listActions(ruleId: string, scope?: WorkspaceScope, options: RequestOptions = {}): Promise<ActionsList> {
    return this.req<ActionsList>(
      "GET",
      `${this.workspace(scope)}/alertRules/${safeSegment(ruleId)}/actions`,
      {},
      undefined,
      options
    );
  }

  /** `DELETE {workspace}/alertRules/{ruleId}/actions/{actionId}` */
  async deleteAction(
    ruleId: string,
    actionId: string,
    scope?: WorkspaceScope,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.req<unknown>(
      "DELETE",
      `${this.workspace(scope)}/alertRules/${safeSegment(ruleId)}/actions/${safeSegment(actionId)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET {workspace}/alertRules/{ruleId}/actions/{actionId}` */
  getAction(
    ruleId: string,
    actionId: string,
    scope?: WorkspaceScope,
    options: RequestOptions = {}
  ): Promise<ActionResponse> {
    return this.req<ActionResponse>(
      "GET",
      `${this.workspace(scope)}/alertRules/${safeSegment(ruleId)}/actions/${safeSegment(actionId)}`,
      {},
      undefined,
      options
    );
  }

  /** `PUT {workspace}/alertRules/{ruleId}/actions/{actionId}` */
  createOrUpdateAction(
    ruleId: string,
    actionId: string,
    body: ActionRequest,
    scope?: WorkspaceScope,
    options: RequestOptions = {}
  ): Promise<ActionResponse> {
    return this.req<ActionResponse>(
      "PUT",
      `${this.workspace(scope)}/alertRules/${safeSegment(ruleId)}/actions/${safeSegment(actionId)}`,
      {},
      body,
      options
    );
  }

  /** `GET {workspace}/bookmarks` */
  listBookmarks(scope?: WorkspaceScope, options: RequestOptions = {}): Promise<BookmarkList> {
    return this.req<BookmarkList>("GET", `${this.workspace(scope)}/bookmarks`, {}, undefined, options);
  }

  /** `DELETE {workspace}/bookmarks/{bookmarkId}` */
  async deleteBookmark(bookmarkId: string, scope?: WorkspaceScope, options: RequestOptions = {}): Promise<void> {
    await this.req<unknown>(
      "DELETE",
      `${this.workspace(scope)}/bookmarks/${safeSegment(bookmarkId)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET {workspace}/bookmarks/{bookmarkId}` */
  getBookmark(bookmarkId: string, scope?: WorkspaceScope, options: RequestOptions = {}): Promise<Bookmark> {
    return this.req<Bookmark>(
      "GET",
      `${this.workspace(scope)}/bookmarks/${safeSegment(bookmarkId)}`,
      {},
      undefined,
      options
    );
  }

  /** `PUT {workspace}/bookmarks/{bookmarkId}` */
  createOrUpdateBookmark(
    bookmarkId: string,
    body: Bookmark,
    scope?: WorkspaceScope,
    options: RequestOptions = {}
  ): Promise<Bookmark> {
    return this.req<Bookmark>(
      "PUT",
      `${this.workspace(scope)}/bookmarks/${safeSegment(bookmarkId)}`,
      {},
      body,
      options
    );
  }

  /** `GET {workspace}/bookmarks/{bookmarkId}/relations` */
  listBookmarkRelations(
    bookmarkId: string,
    params: ODataOptions = {},
    scope?: WorkspaceScope,
    options: RequestOptions = {}
  ): Promise<BookmarkRelationList> {
    return this.req<BookmarkRelationList>(
      "GET",
      `${this.workspace(scope)}/bookmarks/${safeSegment(bookmarkId)}/relations`,
      odataQuery(params),
      undefined,
      options
    );
  }

  /** `DELETE {workspace}/bookmarks/{bookmarkId}/relations/{relationName}` */
  async deleteBookmarkRelation(
    bookmarkId: string,
    relationName: string,
    scope?: WorkspaceScope,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.req<unknown>(
      "DELETE",
      `${this.workspace(scope)}/bookmarks/${safeSegment(bookmarkId)}/relations/${safeSegment(relationName)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET {workspace}/bookmarks/{bookmarkId}/relations/{relationName}` */
  getBookmarkRelation(
    bookmarkId: string,
    relationName: string,
    scope?: WorkspaceScope,
    options: RequestOptions = {}
  ): Promise<BookmarkRelation> {
    return this.req<BookmarkRelation>(
      "GET",
      `${this.workspace(scope)}/bookmarks/${safeSegment(bookmarkId)}/relations/${safeSegment(relationName)}`,
      {},
      undefined,
      options
    );
  }

  /** `PUT {workspace}/bookmarks/{bookmarkId}/relations/{relationName}` */
  createOrUpdateBookmarkRelation(
    bookmarkId: string,
    relationName: string,
    body: RelationsModelInput,
    scope?: WorkspaceScope,
    options: RequestOptions = {}
  ): Promise<BookmarkRelation> {
    return this.req<BookmarkRelation>(
      "PUT",
      `${this.workspace(scope)}/bookmarks/${safeSegment(bookmarkId)}/relations/${safeSegment(relationName)}`,
      {},
      body,
      options
    );
  }

  /** `GET {workspace}/cases` */
  listCases(params: ODataOptions = {}, scope?: WorkspaceScope, options: RequestOptions = {}): Promise<CaseList> {
    return this.req<CaseList>("GET", `${this.workspace(scope)}/cases`, odataQuery(params), undefined, options);
  }

  /** `DELETE {workspace}/cases/{caseId}` */
  async deleteCase(caseId: string, scope?: WorkspaceScope, options: RequestOptions = {}): Promise<void> {
    await this.req<unknown>("DELETE", `${this.workspace(scope)}/cases/${safeSegment(caseId)}`, {}, undefined, options);
  }

  /** `GET {workspace}/cases/{caseId}` */
  getCase(caseId: string, scope?: WorkspaceScope, options: RequestOptions = {}): Promise<Case> {
    return this.req<Case>("GET", `${this.workspace(scope)}/cases/${safeSegment(caseId)}`, {}, undefined, options);
  }

  /** `PUT {workspace}/cases/{caseId}` */
  createOrUpdateCase(
    caseId: string,
    body: Case,
    scope?: WorkspaceScope,
    options: RequestOptions = {}
  ): Promise<Case> {
    return this.req<Case>("PUT", `${this.workspace(scope)}/cases/${safeSegment(caseId)}`, {}, body, options);
  }

  /** `GET {workspace}/cases/{caseId}/comments` */
  listCaseComments(
    caseId: string,
    params: ODataOptions = {},
    scope?: WorkspaceScope,
    options: RequestOptions = {}
  ): Promise<CaseCommentList> {
    return this.req<CaseCommentList>(
      "GET",
      `${this.workspace(scope)}/cases/${safeSegment(caseId)}/comments`,
      odataQuery(params),
      undefined,
      options
    );
  }

  /** `GET {workspace}/cases/{caseId}/comments/{caseCommentId}` */
  getCaseComment(
    caseId: string,
    caseCommentId: string,
    scope?: WorkspaceScope,
    options: RequestOptions = {}
  ): Promise<CaseComment> {
    return this.req<CaseComment>(
      "GET",
      `${this.workspace(scope)}/cases/${safeSegment(caseId)}/comments/${safeSegment(caseCommentId)}`,
      {},
      undefined,
      options
    );
  }

  /** `PUT {workspace}/cases/{caseId}/comments/{caseCommentId}` */
  createCaseComment(
    caseId: string,
    caseCommentId: string,
    body: CaseComment,
    scope?: WorkspaceScope,
    options: RequestOptions = {}
  ): Promise<CaseComment> {
    return this.req<CaseComment>(
      "PUT",
      `${this.workspace(scope)}/cases/${safeSegment(caseId)}/comments/${safeSegment(caseCommentId)}`,
      {},
      body,
      options
    );
  }

  /** `GET {workspace}/cases/{caseId}/relations` */
  listCaseRelations(
    caseId: string,
    params: ODataOptions = {},
    scope?: WorkspaceScope,
    options: RequestOptions = {}
  ): Promise<CaseRelationList> {
    return this.req<CaseRelationList>(
      "GET",
      `${this.workspace(scope)}/cases/${safeSegment(caseId)}/relations`,
      odataQuery(params),
      undefined,
      options
    );
  }

  /** `DELETE {workspace}/cases/{caseId}/relations/{relationName}` */
  async deleteCaseRelation(
    caseId: string,
    relationName: string,
    scope?: WorkspaceScope,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.req<unknown>(
      "DELETE",
      `${this.workspace(scope)}/cases/${safeSegment(caseId)}/relations/${safeSegment(relationName)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET {workspace}/cases/{caseId}/relations/{relationName}` */
  getCaseRelation(
    caseId: string,
    relationName: string,
    scope?: WorkspaceScope,
    options: RequestOptions = {}
  ): Promise<CaseRelation> {
    return this.req<CaseRelation>(
      "GET",
      `${this.workspace(scope)}/cases/${safeSegment(caseId)}/relations/${safeSegment(relationName)}`,
      {},
      undefined,
      options
    );
  }

  /** `PUT {workspace}/cases/{caseId}/relations/{relationName}` */
  createOrUpdateCaseRelation(
    caseId: string,
    relationName: string,
    body: RelationsModelInput,
    scope?: WorkspaceScope,
    options: RequestOptions = {}
  ): Promise<CaseRelation> {
    return this.req<CaseRelation>(
      "PUT",
      `${this.workspace(scope)}/cases/${safeSegment(caseId)}/relations/${safeSegment(relationName)}`,
      {},
      body,
      options
    );
  }

  /** `GET {workspace}/dataConnectors` */
  listDataConnectors(scope?: WorkspaceScope, options: RequestOptions = {}): Promise<DataConnectorList> {
    return this.req<DataConnectorList>("GET", `${this.workspace(scope)}/dataConnectors`, {}, undefined, options);
  }

  /** `DELETE {workspace}/dataConnectors/{dataConnectorId}` */
  async deleteDataConnector(
    dataConnectorId: string,
    scope?: WorkspaceScope,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.req<unknown>(
      "DELETE",
      `${this.workspace(scope)}/dataConnectors/${safeSegment(dataConnectorId)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET {workspace}/dataConnectors/{dataConnectorId}` */
  getDataConnector(
    dataConnectorId: string,
    scope?: WorkspaceScope,
    options: RequestOptions = {}
  ): Promise<DataConnector> {
    return this.req<DataConnector>(
      "GET",
      `${this.workspace(scope)}/dataConnectors/${safeSegment(dataConnectorId)}`,
      {},
      undefined,
      options
    );
  }

  /** `PUT {workspace}/dataConnectors/{dataConnectorId}` */
  createOrUpdateDataConnector(
    dataConnectorId: string,
    body: DataConnector,
    scope?: WorkspaceScope,
    options: RequestOptions = {}
  ): Promise<DataConnector> {
    return this.req<DataConnector>(
      "PUT",
      `${this.workspace(scope)}/dataConnectors/${safeSegment(dataConnectorId)}`,
      {},
      body,
      options
    );
  }

  /** `GET {workspace}/entities` */
  listEntities(scope?: WorkspaceScope, options: RequestOptions = {}): Promise<EntityList> {
    return this.req<EntityList>("GET", `${this.workspace(scope)}/entities`, {}, undefined, options);
  }

  /** `GET {workspace}/entities/{entityId}` */
  getEntity(entityId: string, scope?: WorkspaceScope, options: RequestOptions = {}): Promise<Entity> {
    return this.req<Entity>(
      "GET",
      `${this.workspace(scope)}/entities/${safeSegment(entityId)}`,
      {},
      undefined,
      options
    );
  }

  /** `POST {workspace}/entities/{entityId}/expand` */
  expandEntity(
    entityId: string,
    body: EntityExpandParameters,
    scope?: WorkspaceScope,
    options: RequestOptions = {}
  ): Promise<EntityExpandResponse> {
    return this.req<EntityExpandResponse>(
      "POST",
      `${this.workspace(scope)}/entities/${safeSegment(entityId)}/expand`,
      {},
      body,
      options
    );
  }

  /** `GET {workspace}/entityQueries` */
  listEntityQueries(scope?: WorkspaceScope, options: RequestOptions = {}): Promise<EntityQueryList> {
    return this.req<EntityQueryList>("GET", `${this.workspace(scope)}/entityQueries`, {}, undefined, options);
  }

  /** `GET {workspace}/entityQueries/{entityQueryId}` */
  getEntityQuery(
    entityQueryId: string,
    scope?: WorkspaceScope,
    options: RequestOptions = {}
  ): Promise<EntityQuery> {
    return this.req<EntityQuery>(
      "GET",
      `${this.workspace(scope)}/entityQueries/${safeSegment(entityQueryId)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET {workspace}/officeConsents` */
  listOfficeConsents(scope?: WorkspaceScope, options: RequestOptions = {}): Promise<OfficeConsentList> {
    return this.req<OfficeConsentList>("GET", `${this.workspace(scope)}/officeConsents`, {}, undefined, options);
  }

  /** `DELETE {workspace}/officeConsents/{consentId}` */
  async deleteOfficeConsent(
    consentId: string,
    scope?: WorkspaceScope,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.req<unknown>(
      "DELETE",
      `${this.workspace(scope)}/officeConsents/${safeSegment(consentId)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET {workspace}/officeConsents/{consentId}` */
  getOfficeConsent(consentId: string, scope?: WorkspaceScope, options: RequestOptions = {}): Promise<OfficeConsent> {
    return this.req<OfficeConsent>(
      "GET",
      `${this.workspace(scope)}/officeConsents/${safeSegment(consentId)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET {workspace}/settings/{settingsName}` */
  getSetting(settingsName: string, scope?: WorkspaceScope, options: RequestOptions = {}): Promise<Settings> {
    return this.req<Settings>(
      "GET",
      `${this.workspace(scope)}/settings/${safeSegment(settingsName)}`,
      {},
      undefined,
      options
    );
  }

  /** `PUT {workspace}/settings/{settingsName}` */
  updateSetting(
    settingsName: string,
    body: Settings,
    scope?: WorkspaceScope,
    options: RequestOptions = {}
  ): Promise<Settings> {
    return this.req<Settings>(
      "PUT",
      `${this.workspace(scope)}/settings/${safeSegment(settingsName)}`,
      {},
      body,
      options
    );
  }

  private async req<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
    const payloadSource = body === undefined ? undefined : sanitizeJson(body);
    let attempt = 0;
    let refreshed = false;

    for (;;) {
      if (options.signal?.aborted) {
        throw new Error(`Request aborted: ${method} ${path}`);
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const generation = this.generation();
        const token = await this.currentToken();
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        let payload: string | undefined;
        if (payloadSource !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(payloadSource);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const responseBody = await response.text();
        const parsed = parseBody(responseBody, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && typeof this.tokenOption === "function" && !refreshed) {
          refreshed = true;
          this.invalidateToken(generation);
          continue;
        }
        if (retryableStatus.has(response.status) && attempt < this.maxRetries) {
          attempt += 1;
          await sleep(retryAfterMs(response.headers.get("Retry-After"), attempt, this.baseDelayMs));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, redactSecrets(parsed));
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (options.signal?.aborted) {
          throw new Error(`Request aborted: ${method} ${path}`);
        }
        if (timedOut) {
          if (attempt < this.maxRetries) {
            attempt += 1;
            await sleep(retryAfterMs(null, attempt, this.baseDelayMs));
            continue;
          }
          throw new TimeoutError(`Request timed out after ${this.timeoutMs}ms: ${method} ${path}`);
        }
        if (isTransientError(error) && attempt < this.maxRetries) {
          attempt += 1;
          await sleep(retryAfterMs(null, attempt, this.baseDelayMs));
          continue;
        }
        if (isTransientError(error)) {
          throw new Error(`Request failed: ${method} ${path}`);
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
