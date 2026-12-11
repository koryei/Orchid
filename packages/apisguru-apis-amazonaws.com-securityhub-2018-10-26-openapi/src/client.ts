/**
 * Zero-dependency TypeScript SDK for the AWS Security Hub API (2018-10-26).
 *
 * Only Web Standards are used: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is addressed by its REST path from the
 * OpenAPI document, with path parameters substituted and query parameters
 * appended. {@link SDK_ENDPOINTS} is the single source of truth for the
 * method/path table and drives {@link SecurityHubClient.call}.
 *
 * Hostile input is funnelled through `./guards`: path parameters cannot escape
 * the path, request paths cannot escape the service origin, headers cannot be
 * split, payloads cannot pollute prototypes, and errors are redacted by
 * `./errors` so they never carry authorization material.
 *
 * Transport edge cases are handled explicitly: a pre-aborted caller signal
 * fails before the first byte is sent, backoff sleeps are abortable, a
 * truncated or malformed JSON body on a 2xx response raises a protocol error
 * instead of silently returning a string, and `Retry-After` accepts both
 * delta-seconds and HTTP-date forms.
 *
 * Query shapes are declared as type aliases (not interfaces) so they remain
 * assignable to the index-signature typed query parameter of
 * {@link SecurityHubClient.call}.
 */
import { SecurityHubApiError, toSafeError } from "./errors";
import {
  assertSafeHeaders,
  assertSafeKey,
  assertSafePayload,
  expandPathTemplate,
  resolveSameOriginPath,
  sanitizeJson,
} from "./guards";

export { SecurityHubApiError } from "./errors";

/** Free-form JSON object used for request and response payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Query value types accepted by {@link appendQuery}. */
export type QueryValue = string | number | boolean | readonly string[] | undefined;

/** Query string map accepted by {@link SecurityHubClient.call}. */
export type QueryParams = Record<string, QueryValue>;

/** Low-level options accepted by {@link SecurityHubClient.call}. */
export interface CallOptions extends RequestOptions {
  pathParams?: Record<string, string>;
  query?: QueryParams;
  body?: unknown;
}

/** Configuration for {@link SecurityHubClient}. */
export interface SecurityHubClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Default regional endpoint (us-east-1) for the Security Hub API. */
export const DEFAULT_BASE_URL = "https://securityhub.us-east-1.amazonaws.com";
export const API_VERSION = "2018-10-26";

/** Characters kept literal when expanding path parameters (ARN separators). */
const PATH_SAFE = ":/";

/** Statuses that are safe to retry: throttling and transient upstream outages. */
const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Upper bound applied to any single backoff sleep, in milliseconds. */
const MAX_BACKOFF_MS = 2_000;

/** Base delay used for exponential backoff when no `Retry-After` is present. */
const BASE_BACKOFF_MS = 50;

/** Generic pagination request body. */
export interface PaginationBody {
  NextToken?: string;
  MaxResults?: number;
}

/** Generic pagination query string. */
export type PaginationQuery = {
  NextToken?: string;
  MaxResults?: number;
};

/** Request body carrying a list of account IDs. */
export interface AccountIdsRequest {
  AccountIds: string[];
}

/** Request body carrying a single administrator account ID. */
export interface AdminAccountIdRequest {
  AdminAccountId: string;
}

/** Request body carrying a single product ARN. */
export interface ProductArnRequest {
  ProductArn: string;
}

/** Identifies one finding by its ID and product ARN. */
export interface AwsSecurityFindingIdentifier {
  Id: string;
  ProductArn: string;
}

/** Filter attributes applied to Security Hub findings. */
export interface FindingFilters {
  [attribute: string]: unknown;
}

/** Sorting directive for finding queries. */
export interface SortCriterion {
  Field?: string;
  SortOrder?: "asc" | "desc";
}

/** Body of {@link SecurityHubClient.getFindings}. */
export interface GetFindingsRequest extends PaginationBody {
  Filters?: FindingFilters;
  SortCriteria?: SortCriterion[];
}

/** Note attached to a finding. */
export interface NoteUpdate {
  Text?: string;
  UpdatedBy?: string;
}

/** Body of {@link SecurityHubClient.updateFindings}. */
export interface UpdateFindingsRequest {
  Filters: FindingFilters;
  Note?: NoteUpdate;
  RecordState?: "ACTIVE" | "ARCHIVED";
}

/** Query of {@link SecurityHubClient.listMembers}. */
export type ListMembersQuery = PaginationQuery & {
  OnlyAssociated?: boolean;
};

/** Query of {@link SecurityHubClient.describeProducts}. */
export type DescribeProductsQuery = PaginationQuery & {
  ProductArn?: string;
};

/** Query of {@link SecurityHubClient.listStandardsControlAssociations}. */
export type ListStandardsControlAssociationsQuery = PaginationQuery & {
  SecurityControlId: string;
};

/** Tag map accepted by {@link SecurityHubClient.tagResource}. */
export interface TagRequest {
  Tags: Record<string, string>;
}

/**
 * Every (method, path) pair exposed by this SDK.
 *
 * Path templates use `{Name}` placeholders that mirror the OpenAPI document,
 * including the `#` suffixes the document uses to disambiguate operations that
 * share a path.
 */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/administrator", operationId: "AcceptAdministratorInvitation" },
  { method: "GET", path: "/administrator", operationId: "GetAdministratorAccount" },
  { method: "POST", path: "/master", operationId: "AcceptInvitation" },
  { method: "GET", path: "/master", operationId: "GetMasterAccount" },
  { method: "POST", path: "/automationrules/delete", operationId: "BatchDeleteAutomationRules" },
  { method: "POST", path: "/standards/deregister", operationId: "BatchDisableStandards" },
  { method: "POST", path: "/standards/register", operationId: "BatchEnableStandards" },
  { method: "POST", path: "/automationrules/get", operationId: "BatchGetAutomationRules" },
  { method: "POST", path: "/securityControls/batchGet", operationId: "BatchGetSecurityControls" },
  { method: "POST", path: "/associations/batchGet", operationId: "BatchGetStandardsControlAssociations" },
  { method: "POST", path: "/findings/import", operationId: "BatchImportFindings" },
  { method: "PATCH", path: "/automationrules/update", operationId: "BatchUpdateAutomationRules" },
  { method: "PATCH", path: "/findings/batchupdate", operationId: "BatchUpdateFindings" },
  { method: "PATCH", path: "/associations", operationId: "BatchUpdateStandardsControlAssociations" },
  { method: "POST", path: "/actionTargets", operationId: "CreateActionTarget" },
  { method: "POST", path: "/automationrules/create", operationId: "CreateAutomationRule" },
  { method: "POST", path: "/findingAggregator/create", operationId: "CreateFindingAggregator" },
  { method: "POST", path: "/insights", operationId: "CreateInsight" },
  { method: "POST", path: "/members", operationId: "CreateMembers" },
  { method: "GET", path: "/members", operationId: "ListMembers" },
  { method: "POST", path: "/invitations/decline", operationId: "DeclineInvitations" },
  { method: "DELETE", path: "/actionTargets/{ActionTargetArn}", operationId: "DeleteActionTarget" },
  { method: "PATCH", path: "/actionTargets/{ActionTargetArn}", operationId: "UpdateActionTarget" },
  { method: "DELETE", path: "/findingAggregator/delete/{FindingAggregatorArn}", operationId: "DeleteFindingAggregator" },
  { method: "DELETE", path: "/insights/{InsightArn}", operationId: "DeleteInsight" },
  { method: "PATCH", path: "/insights/{InsightArn}", operationId: "UpdateInsight" },
  { method: "POST", path: "/invitations/delete", operationId: "DeleteInvitations" },
  { method: "POST", path: "/members/delete", operationId: "DeleteMembers" },
  { method: "POST", path: "/actionTargets/get", operationId: "DescribeActionTargets" },
  { method: "GET", path: "/accounts", operationId: "DescribeHub" },
  { method: "DELETE", path: "/accounts", operationId: "DisableSecurityHub" },
  { method: "POST", path: "/accounts", operationId: "EnableSecurityHub" },
  { method: "PATCH", path: "/accounts", operationId: "UpdateSecurityHubConfiguration" },
  { method: "GET", path: "/organization/configuration", operationId: "DescribeOrganizationConfiguration" },
  { method: "POST", path: "/organization/configuration", operationId: "UpdateOrganizationConfiguration" },
  { method: "GET", path: "/products", operationId: "DescribeProducts" },
  { method: "GET", path: "/standards", operationId: "DescribeStandards" },
  { method: "GET", path: "/standards/controls/{StandardsSubscriptionArn}", operationId: "DescribeStandardsControls" },
  { method: "DELETE", path: "/productSubscriptions/{ProductSubscriptionArn}", operationId: "DisableImportFindingsForProduct" },
  { method: "POST", path: "/organization/admin/disable", operationId: "DisableOrganizationAdminAccount" },
  { method: "POST", path: "/administrator/disassociate", operationId: "DisassociateFromAdministratorAccount" },
  { method: "POST", path: "/master/disassociate", operationId: "DisassociateFromMasterAccount" },
  { method: "POST", path: "/members/disassociate", operationId: "DisassociateMembers" },
  { method: "POST", path: "/productSubscriptions", operationId: "EnableImportFindingsForProduct" },
  { method: "GET", path: "/productSubscriptions", operationId: "ListEnabledProductsForImport" },
  { method: "POST", path: "/organization/admin/enable", operationId: "EnableOrganizationAdminAccount" },
  { method: "POST", path: "/standards/get", operationId: "GetEnabledStandards" },
  { method: "GET", path: "/findingAggregator/get/{FindingAggregatorArn}", operationId: "GetFindingAggregator" },
  { method: "POST", path: "/findingHistory/get", operationId: "GetFindingHistory" },
  { method: "POST", path: "/findings", operationId: "GetFindings" },
  { method: "PATCH", path: "/findings", operationId: "UpdateFindings" },
  { method: "GET", path: "/insights/results/{InsightArn}", operationId: "GetInsightResults" },
  { method: "POST", path: "/insights/get", operationId: "GetInsights" },
  { method: "GET", path: "/invitations/count", operationId: "GetInvitationsCount" },
  { method: "POST", path: "/members/get", operationId: "GetMembers" },
  { method: "POST", path: "/members/invite", operationId: "InviteMembers" },
  { method: "GET", path: "/automationrules/list", operationId: "ListAutomationRules" },
  { method: "GET", path: "/findingAggregator/list", operationId: "ListFindingAggregators" },
  { method: "GET", path: "/invitations", operationId: "ListInvitations" },
  { method: "GET", path: "/organization/admin", operationId: "ListOrganizationAdminAccounts" },
  { method: "GET", path: "/securityControls/definitions", operationId: "ListSecurityControlDefinitions" },
  { method: "GET", path: "/associations#SecurityControlId", operationId: "ListStandardsControlAssociations" },
  { method: "GET", path: "/tags/{ResourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{ResourceArn}", operationId: "TagResource" },
  { method: "DELETE", path: "/tags/{ResourceArn}#tagKeys", operationId: "UntagResource" },
  { method: "PATCH", path: "/findingAggregator/update", operationId: "UpdateFindingAggregator" },
  { method: "PATCH", path: "/standards/control/{StandardsControlArn}", operationId: "UpdateStandardsControl" },
];

const ENDPOINTS_BY_OPERATION: Record<string, EndpointSpec> = (() => {
  const table: Record<string, EndpointSpec> = {};
  for (const endpoint of SDK_ENDPOINTS) {
    table[endpoint.operationId] = endpoint;
  }
  return table;
})();

/** Returns the endpoint declaration for an operation ID, if any. */
export function findEndpoint(operationId: string): EndpointSpec | undefined {
  return ENDPOINTS_BY_OPERATION[operationId];
}

/**
 * Appends query parameters to a path, preserving any `#fragment`.
 *
 * `undefined` values are dropped, array values are repeated, and keys that
 * could pollute a prototype are rejected.
 */
export function appendQuery(path: string, query: QueryParams): string {
  const hashIndex = path.indexOf("#");
  const base = hashIndex === -1 ? path : path.slice(0, hashIndex);
  const hash = hashIndex === -1 ? "" : path.slice(hashIndex);
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    assertSafeKey(key);
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const item of value) params.append(key, item);
    } else {
      params.append(key, String(value));
    }
  }
  const qs = params.toString();
  if (qs.length === 0) return path;
  const separator = base.includes("?") ? "&" : "?";
  return `${base}${separator}${qs}${hash}`;
}

/**
 * Substitutes `{Name}` placeholders in a path template.
 *
 * Values are validated for path-traversal (raw, encoded and double-encoded),
 * header-injection and control characters, then percent-encoded, except for
 * characters listed in `safe`.
 */
export function expandPath(template: string, values: Record<string, string>, safe = ""): string {
  return expandPathTemplate(template, values, safe);
}

/** Resolves a relative path against the base URL without escaping its origin. */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  return resolveSameOriginPath(baseUrl, path);
}

/** Raised when a 2xx response carries a body that is not valid JSON. */
export class ProtocolError extends Error {
  readonly body: unknown;

  constructor(message: string, body: unknown) {
    super(message);
    this.name = "ProtocolError";
    this.body = body;
  }
}

/**
 * Parses a response body.
 *
 * Empty bodies (204, HEAD, or a bodiless 200) resolve to `undefined`. A body
 * that claims to be JSON but cannot be parsed raises a {@link ProtocolError}
 * instead of being handed back as a string, so truncated or corrupted
 * responses never look like a successful payload.
 */
function parseBody(text: string, contentType: string): unknown {
  if (text.length === 0) return undefined;
  const looksJson =
    contentType.toLowerCase().includes("json") || /^\s*[[{]/.test(text);
  if (!looksJson) return text;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new ProtocolError("malformed JSON response body", text.slice(0, 512));
  }
}

/** True when `signal` exists and has already been aborted. */
function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

/** Returns the error to reject with once `signal` aborts. */
function abortError(signal: AbortSignal | undefined): Error {
  const reason: unknown = signal?.reason;
  if (reason instanceof Error) return reason;
  const error = new Error("operation aborted");
  error.name = "AbortError";
  return error;
}

/** Sleeps for `ms`, rejecting early if `signal` aborts. */
function sleep(ms: number, signal: AbortSignal | undefined): Promise<void> {
  if (isAborted(signal)) return Promise.reject(abortError(signal));
  if (ms <= 0) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const owner = signal;
    function onAbort(): void {
      clearTimeout(timer);
      reject(abortError(owner));
    }
    const timer = setTimeout(() => {
      owner?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    owner?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Computes the backoff delay for one attempt.
 *
 * `Retry-After` is honoured in both delta-seconds and HTTP-date form, and every
 * delay is capped at {@link MAX_BACKOFF_MS}. Without a usable header the delay
 * grows exponentially: base, 2x base, 4x base, ...
 */
function backoffMs(attempt: number, retryAfter: string | null): number {
  if (retryAfter !== null) {
    const trimmed = retryAfter.trim();
    const seconds = Number(trimmed);
    if (trimmed.length > 0 && Number.isFinite(seconds) && seconds >= 0) {
      return Math.min(seconds * 1000, MAX_BACKOFF_MS);
    }
    const date = Date.parse(trimmed);
    if (Number.isFinite(date)) {
      return Math.min(Math.max(date - Date.now(), 0), MAX_BACKOFF_MS);
    }
  }
  return Math.min(BASE_BACKOFF_MS * 2 ** attempt, MAX_BACKOFF_MS);
}

/**
 * Client for the AWS Security Hub API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so that each endpoint method stays a thin, typed wrapper around
 * {@link SecurityHubClient.call}.
 */
export class SecurityHubClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: SecurityHubClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    assertSafeHeaders(config.headers);
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = Math.max(0, config.maxRetries ?? 2);
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Invokes an operation by ID, resolving method and path from {@link SDK_ENDPOINTS}. */
  call<T = JsonObject>(operationId: string, options: CallOptions = {}): Promise<T> {
    const endpoint = ENDPOINTS_BY_OPERATION[operationId];
    if (endpoint === undefined) {
      throw new Error(`unknown operation: ${operationId}`);
    }
    let path = expandPath(endpoint.path, options.pathParams ?? {}, PATH_SAFE);
    if (options.query !== undefined) {
      path = appendQuery(path, options.query);
    }
    return this.request<T>(operationId, endpoint.method, path, options);
  }

  private async request<T>(
    operationId: string,
    method: string,
    path: string,
    options: CallOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path);
    const external = options.signal ?? this.signal;
    if (options.body !== undefined) {
      assertSafePayload(options.body);
    }
    assertSafeHeaders(options.headers);
    const safeBody = options.body === undefined ? undefined : sanitizeJson(options.body);
    const payload = safeBody === undefined ? undefined : JSON.stringify(safeBody);
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (isAborted(external)) {
        throw toSafeError(abortError(external));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort, { once: true });
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) headers.set("Content-Type", "application/json");
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const contentType = response.headers.get("Content-Type") ?? "";
        if (response.ok) {
          return parseBody(text, contentType) as T;
        }
        let parsed: unknown;
        try {
          parsed = parseBody(text, contentType);
        } catch {
          parsed = text;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")), external);
          continue;
        }
        throw new SecurityHubApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof SecurityHubApiError || error instanceof ProtocolError) throw error;
        if (isAborted(external)) throw toSafeError(abortError(external));
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, null), external);
          continue;
        }
        throw toSafeError(error);
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw toSafeError(lastError);
  }

  /** Accepts an invitation to become a member account of an administrator account. */
  acceptAdministratorInvitation(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call("AcceptAdministratorInvitation", { ...options, body });
  }

  /** Returns details about the Security Hub administrator account for this member account. */
  getAdministratorAccount(options?: RequestOptions): Promise<JsonObject> {
    return this.call("GetAdministratorAccount", options);
  }

  /** Deprecated alias of {@link SecurityHubClient.acceptAdministratorInvitation}. */
  acceptInvitation(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call("AcceptInvitation", { ...options, body });
  }

  /** Deprecated alias of {@link SecurityHubClient.getAdministratorAccount}. */
  getMasterAccount(options?: RequestOptions): Promise<JsonObject> {
    return this.call("GetMasterAccount", options);
  }

  /** Deletes one or more automation rules. */
  batchDeleteAutomationRules(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call("BatchDeleteAutomationRules", { ...options, body });
  }

  /** Disables the specified standards subscriptions. */
  batchDisableStandards(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call("BatchDisableStandards", { ...options, body });
  }

  /** Enables the specified standards. */
  batchEnableStandards(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call("BatchEnableStandards", { ...options, body });
  }

  /** Retrieves details for automation rules by ARN. */
  batchGetAutomationRules(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call("BatchGetAutomationRules", { ...options, body });
  }

  /** Provides details about a batch of security controls. */
  batchGetSecurityControls(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call("BatchGetSecurityControls", { ...options, body });
  }

  /** Reports whether controls are enabled in given standards. */
  batchGetStandardsControlAssociations(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call("BatchGetStandardsControlAssociations", { ...options, body });
  }

  /** Imports findings generated by a finding provider. */
  batchImportFindings(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call("BatchImportFindings", { ...options, body });
  }

  /** Updates one or more automation rules. */
  batchUpdateAutomationRules(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call("BatchUpdateAutomationRules", { ...options, body });
  }

  /** Updates information about the investigation into findings. */
  batchUpdateFindings(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call("BatchUpdateFindings", { ...options, body });
  }

  /** Updates the enablement status of controls in standards. */
  batchUpdateStandardsControlAssociations(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call("BatchUpdateStandardsControlAssociations", { ...options, body });
  }

  /** Creates a custom action target. */
  createActionTarget(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateActionTarget", { ...options, body });
  }

  /** Creates an automation rule. */
  createAutomationRule(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateAutomationRule", { ...options, body });
  }

  /** Enables finding aggregation. */
  createFindingAggregator(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateFindingAggregator", { ...options, body });
  }

  /** Creates a custom insight. */
  createInsight(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateInsight", { ...options, body });
  }

  /** Adds member accounts to the administrator account. */
  createMembers(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateMembers", { ...options, body });
  }

  /** Lists details about all member accounts of the administrator account. */
  listMembers(query: ListMembersQuery = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListMembers", { ...options, query });
  }

  /** Declines invitations to become a member account. */
  declineInvitations(body: AccountIdsRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeclineInvitations", { ...options, body });
  }

  /** Deletes a custom action target. */
  deleteActionTarget(actionTargetArn: string, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteActionTarget", {
      ...options,
      pathParams: { ActionTargetArn: actionTargetArn },
    });
  }

  /** Updates the name and description of a custom action target. */
  updateActionTarget(
    actionTargetArn: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("UpdateActionTarget", {
      ...options,
      pathParams: { ActionTargetArn: actionTargetArn },
      body,
    });
  }

  /** Deletes a finding aggregator, stopping finding aggregation. */
  deleteFindingAggregator(findingAggregatorArn: string, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteFindingAggregator", {
      ...options,
      pathParams: { FindingAggregatorArn: findingAggregatorArn },
    });
  }

  /** Deletes an insight. */
  deleteInsight(insightArn: string, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteInsight", { ...options, pathParams: { InsightArn: insightArn } });
  }

  /** Updates an insight. */
  updateInsight(insightArn: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateInsight", {
      ...options,
      pathParams: { InsightArn: insightArn },
      body,
    });
  }

  /** Deletes invitations received by the account. */
  deleteInvitations(body: AccountIdsRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteInvitations", { ...options, body });
  }

  /** Deletes the specified member accounts. */
  deleteMembers(body: AccountIdsRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteMembers", { ...options, body });
  }

  /** Returns the custom action targets in the account. */
  describeActionTargets(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeActionTargets", { ...options, body });
  }

  /** Returns details about the Hub resource in the account. */
  describeHub(query: { HubArn?: string } = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeHub", { ...options, query });
  }

  /** Disables Security Hub in the current Region. */
  disableSecurityHub(options?: RequestOptions): Promise<JsonObject> {
    return this.call("DisableSecurityHub", options);
  }

  /** Enables Security Hub in the current Region. */
  enableSecurityHub(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("EnableSecurityHub", { ...options, body });
  }

  /** Updates configuration options for Security Hub. */
  updateSecurityHubConfiguration(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateSecurityHubConfiguration", { ...options, body });
  }

  /** Returns the Organizations configuration for Security Hub. */
  describeOrganizationConfiguration(options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeOrganizationConfiguration", options);
  }

  /** Updates the Organizations configuration for Security Hub. */
  updateOrganizationConfiguration(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateOrganizationConfiguration", { ...options, body });
  }

  /** Returns information about product integrations. */
  describeProducts(query: DescribeProductsQuery = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeProducts", { ...options, query });
  }

  /** Returns the available standards. */
  describeStandards(query: PaginationQuery = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeStandards", { ...options, query });
  }

  /** Returns the controls of a standards subscription. */
  describeStandardsControls(
    standardsSubscriptionArn: string,
    query: PaginationQuery = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DescribeStandardsControls", {
      ...options,
      pathParams: { StandardsSubscriptionArn: standardsSubscriptionArn },
      query,
    });
  }

  /** Disables a product integration by subscription ARN. */
  disableImportFindingsForProduct(
    productSubscriptionArn: string,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DisableImportFindingsForProduct", {
      ...options,
      pathParams: { ProductSubscriptionArn: productSubscriptionArn },
    });
  }

  /** Disables the Security Hub administrator account. */
  disableOrganizationAdminAccount(
    body: AdminAccountIdRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DisableOrganizationAdminAccount", { ...options, body });
  }

  /** Disassociates this member account from its administrator account. */
  disassociateFromAdministratorAccount(options?: RequestOptions): Promise<JsonObject> {
    return this.call("DisassociateFromAdministratorAccount", options);
  }

  /** Deprecated alias of {@link SecurityHubClient.disassociateFromAdministratorAccount}. */
  disassociateFromMasterAccount(options?: RequestOptions): Promise<JsonObject> {
    return this.call("DisassociateFromMasterAccount", options);
  }

  /** Disassociates member accounts from the administrator account. */
  disassociateMembers(body: AccountIdsRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DisassociateMembers", { ...options, body });
  }

  /** Enables a product integration. */
  enableImportFindingsForProduct(body: ProductArnRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call("EnableImportFindingsForProduct", { ...options, body });
  }

  /** Lists the findings-generating products the account is subscribed to. */
  listEnabledProductsForImport(
    query: PaginationQuery = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("ListEnabledProductsForImport", { ...options, query });
  }

  /** Designates the Security Hub administrator account for an organization. */
  enableOrganizationAdminAccount(
    body: AdminAccountIdRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("EnableOrganizationAdminAccount", { ...options, body });
  }

  /** Returns the standards that are currently enabled. */
  getEnabledStandards(
    body: JsonObject = {},
    query: PaginationQuery = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("GetEnabledStandards", { ...options, body, query });
  }

  /** Returns the finding aggregation configuration for one aggregator. */
  getFindingAggregator(findingAggregatorArn: string, options?: RequestOptions): Promise<JsonObject> {
    return this.call("GetFindingAggregator", {
      ...options,
      pathParams: { FindingAggregatorArn: findingAggregatorArn },
    });
  }

  /** Returns the history of a finding from the last 90 days. */
  getFindingHistory(
    body: JsonObject,
    query: PaginationQuery = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("GetFindingHistory", { ...options, body, query });
  }

  /** Returns findings that match the specified criteria. */
  getFindings(
    body: GetFindingsRequest = {},
    query: PaginationQuery = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("GetFindings", { ...options, body, query });
  }

  /** Deprecated; use {@link SecurityHubClient.batchUpdateFindings} instead. */
  updateFindings(body: UpdateFindingsRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateFindings", { ...options, body });
  }

  /** Lists the results of an insight. */
  getInsightResults(insightArn: string, options?: RequestOptions): Promise<JsonObject> {
    return this.call("GetInsightResults", { ...options, pathParams: { InsightArn: insightArn } });
  }

  /** Lists and describes insights for the specified ARNs. */
  getInsights(
    body: JsonObject = {},
    query: PaginationQuery = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("GetInsights", { ...options, body, query });
  }

  /** Returns the count of membership invitations sent to this account. */
  getInvitationsCount(options?: RequestOptions): Promise<JsonObject> {
    return this.call("GetInvitationsCount", options);
  }

  /** Returns details for the specified member accounts. */
  getMembers(body: AccountIdsRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call("GetMembers", { ...options, body });
  }

  /** Invites accounts to become members. */
  inviteMembers(body: AccountIdsRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call("InviteMembers", { ...options, body });
  }

  /** Lists automation rules and their metadata. */
  listAutomationRules(query: PaginationQuery = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListAutomationRules", { ...options, query });
  }

  /** Lists finding aggregators. */
  listFindingAggregators(query: PaginationQuery = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListFindingAggregators", { ...options, query });
  }

  /** Lists membership invitations sent to this account. */
  listInvitations(query: PaginationQuery = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListInvitations", { ...options, query });
  }

  /** Lists the Security Hub administrator accounts. */
  listOrganizationAdminAccounts(
    query: PaginationQuery = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("ListOrganizationAdminAccounts", { ...options, query });
  }

  /** Lists the security controls that apply to a standard. */
  listSecurityControlDefinitions(
    query: { StandardsArn?: string; NextToken?: string; MaxResults?: number } = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("ListSecurityControlDefinitions", { ...options, query });
  }

  /** Specifies whether a control is enabled in each enabled standard. */
  listStandardsControlAssociations(
    query: ListStandardsControlAssociationsQuery,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("ListStandardsControlAssociations", { ...options, query });
  }

  /** Returns the tags assigned to a resource. */
  listTagsForResource(resourceArn: string, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListTagsForResource", {
      ...options,
      pathParams: { ResourceArn: resourceArn },
    });
  }

  /** Applies tags to a resource. */
  tagResource(resourceArn: string, body: TagRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call("TagResource", {
      ...options,
      pathParams: { ResourceArn: resourceArn },
      body,
    });
  }

  /** Removes tags from a resource. */
  untagResource(resourceArn: string, tagKeys: string[], options?: RequestOptions): Promise<JsonObject> {
    return this.call("UntagResource", {
      ...options,
      pathParams: { ResourceArn: resourceArn },
      query: { tagKeys },
    });
  }

  /** Updates a finding aggregator configuration. */
  updateFindingAggregator(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateFindingAggregator", { ...options, body });
  }

  /** Enables or disables an individual standards control. */
  updateStandardsControl(
    standardsControlArn: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("UpdateStandardsControl", {
      ...options,
      pathParams: { StandardsControlArn: standardsControlArn },
      body,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: SecurityHubClientConfig = {}): SecurityHubClient {
  return new SecurityHubClient(config);
}
