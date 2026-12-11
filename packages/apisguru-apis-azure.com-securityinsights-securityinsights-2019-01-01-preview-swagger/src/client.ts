/**
 * Zero-dependency TypeScript SDK for the Azure Security Insights API.
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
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

/** Absolute paths (not under the workspace prefix) start with this marker. */
const ABS = "~";

/** One operation row: method, path suffix, operation id. */
type Row = readonly [string, string, string];

/** 100% of the operations defined in the OpenAPI document, one row each. */
const ROWS: readonly Row[] = [
  ["GET", `${ABS}/providers/Microsoft.SecurityInsights/operations`, "Operations_List"],
  ["GET", "/aggregations/{aggregationsName}", "CasesAggregations_Get"],
  ["GET", "/alertRuleTemplates", "AlertRuleTemplates_List"],
  ["GET", "/alertRuleTemplates/{alertRuleTemplateId}", "AlertRuleTemplates_Get"],
  ["GET", "/alertRules", "AlertRules_List"],
  ["DELETE", "/alertRules/{ruleId}", "AlertRules_Delete"],
  ["GET", "/alertRules/{ruleId}", "AlertRules_Get"],
  ["PUT", "/alertRules/{ruleId}", "AlertRules_CreateOrUpdate"],
  ["GET", "/alertRules/{ruleId}/actions", "Actions_ListByAlertRule"],
  ["DELETE", "/alertRules/{ruleId}/actions/{actionId}", "AlertRules_DeleteAction"],
  ["GET", "/alertRules/{ruleId}/actions/{actionId}", "AlertRules_GetAction"],
  ["PUT", "/alertRules/{ruleId}/actions/{actionId}", "AlertRules_CreateOrUpdateAction"],
  ["GET", "/bookmarks", "Bookmarks_List"],
  ["DELETE", "/bookmarks/{bookmarkId}", "Bookmarks_Delete"],
  ["GET", "/bookmarks/{bookmarkId}", "Bookmarks_Get"],
  ["PUT", "/bookmarks/{bookmarkId}", "Bookmarks_CreateOrUpdate"],
  ["GET", "/bookmarks/{bookmarkId}/relations", "BookmarkRelations_List"],
  ["DELETE", "/bookmarks/{bookmarkId}/relations/{relationName}", "BookmarkRelations_DeleteRelation"],
  ["GET", "/bookmarks/{bookmarkId}/relations/{relationName}", "BookmarkRelations_GetRelation"],
  ["PUT", "/bookmarks/{bookmarkId}/relations/{relationName}", "BookmarkRelations_CreateOrUpdateRelation"],
  ["GET", "/cases", "Cases_List"],
  ["DELETE", "/cases/{caseId}", "Cases_Delete"],
  ["GET", "/cases/{caseId}", "Cases_Get"],
  ["PUT", "/cases/{caseId}", "Cases_CreateOrUpdate"],
  ["GET", "/cases/{caseId}/comments", "Comments_ListByCase"],
  ["GET", "/cases/{caseId}/comments/{caseCommentId}", "Cases_GetComment"],
  ["PUT", "/cases/{caseId}/comments/{caseCommentId}", "CaseComments_CreateComment"],
  ["GET", "/cases/{caseId}/relations", "CaseRelations_List"],
  ["DELETE", "/cases/{caseId}/relations/{relationName}", "CaseRelations_DeleteRelation"],
  ["GET", "/cases/{caseId}/relations/{relationName}", "CaseRelations_GetRelation"],
  ["PUT", "/cases/{caseId}/relations/{relationName}", "CaseRelations_CreateOrUpdateRelation"],
  ["GET", "/dataConnectors", "DataConnectors_List"],
  ["DELETE", "/dataConnectors/{dataConnectorId}", "DataConnectors_Delete"],
  ["GET", "/dataConnectors/{dataConnectorId}", "DataConnectors_Get"],
  ["PUT", "/dataConnectors/{dataConnectorId}", "DataConnectors_CreateOrUpdate"],
  ["GET", "/entities", "Entities_List"],
  ["GET", "/entities/{entityId}", "Entities_Get"],
  ["POST", "/entities/{entityId}/expand", "Entities_Expand"],
  ["GET", "/entityQueries", "EntityQueries_List"],
  ["GET", "/entityQueries/{entityQueryId}", "EntityQueries_Get"],
  ["GET", "/officeConsents", "OfficeConsents_List"],
  ["DELETE", "/officeConsents/{consentId}", "OfficeConsents_Delete"],
  ["GET", "/officeConsents/{consentId}", "OfficeConsents_Get"],
  ["GET", "/settings/{settingsName}", "ProductSettings_Get"],
  ["PUT", "/settings/{settingsName}", "ProductSettings_Update"],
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
const PLACEHOLDER = /\{(\w+)\}/g;

function rowPath(suffix: string): string {
  return suffix.charAt(0) === ABS ? suffix.slice(1) : W + suffix;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, suffix, operationId]) => ({
  method,
  path: rowPath(suffix),
  operationId,
}));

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

/** Arguments accepted by {@link OrchidClient.call}. */
export interface CallArgs {
  /** Values for the `{placeholder}` segments of the endpoint path. */
  params?: Record<string, string>;
  /** Scope override; falls back to the constructor scope. */
  scope?: WorkspaceScope;
  /** OData query parameters. */
  query?: ODataOptions;
  /** JSON request body. */
  body?: unknown;
  /** Per-call abort signal. */
  signal?: AbortSignal;
}

/** Typed client for the Azure Security Insights API. */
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

  /** Build the workspace-scoped path prefix used by resource operations. */
  private workspace(scope: WorkspaceScope | undefined): string {
    const s = scope ?? this.scope;
    if (!s) {
      throw new Error("Missing required workspace scope");
    }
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

  /** Execute one endpoint by `operationId` (see {@link SDK_ENDPOINTS}). */
  call<T = unknown>(operationId: string, args: CallArgs = {}): Promise<T> {
    const row = ROWS.find((entry) => entry[2] === operationId);
    if (!row) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const [method, suffix] = row;
    const prefix = suffix.charAt(0) === ABS ? "" : this.workspace(args.scope);
    const path = (prefix + suffix.replace(ABS, "")).replace(PLACEHOLDER, (_match, name: string) =>
      safeSegment(args.params?.[name] ?? "")
    );
    return this.req<T>(method, path, odataQuery(args.query), args.body, { signal: args.signal });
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
        const generation = this.tokenGeneration;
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
