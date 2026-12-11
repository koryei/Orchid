/**
 * Zero-dependency TypeScript SDK for the Amazon Macie 2 API
 * (`apisguru-apis-amazonaws.com-macie2-2020-01-01-openapi`).
 *
 * The OpenAPI document describes a JSON REST surface with path templates,
 * query parameters and JSON request bodies; every operation is implemented
 * one-to-one here. Pure Web Standards only: `fetch`, `URL`, `Headers` and
 * `AbortController`.
 *
 * Every outbound value is funnelled through `./security` so hostile input is
 * refused before it reaches the network: origin overrides (SSRF), encoded path
 * traversal, prototype-polluting JSON keys, CRLF header injection, oversized
 * or deeply nested payloads, and credential leakage into error messages.
 */

import {
  assertSafeBaseUrl,
  encodePathSegment,
  isUnsafeKey,
  redactSecrets,
  sanitizeHeader,
  sanitizeQueryEntry,
  serializeJsonBody,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** API version of the Amazon Macie 2 API. */
export const API_VERSION = "2020-01-01";

/** Service name used to derive the default endpoint host. */
export const SERVICE_NAME = "macie2";

const ENDPOINTS = [
  { method: "POST", path: "/invitations/accept", operationId: "AcceptInvitation" },
  { method: "POST", path: "/custom-data-identifiers/get", operationId: "BatchGetCustomDataIdentifiers" },
  { method: "POST", path: "/allow-lists", operationId: "CreateAllowList" },
  { method: "GET", path: "/allow-lists", operationId: "ListAllowLists" },
  { method: "POST", path: "/jobs", operationId: "CreateClassificationJob" },
  { method: "POST", path: "/custom-data-identifiers", operationId: "CreateCustomDataIdentifier" },
  { method: "POST", path: "/findingsfilters", operationId: "CreateFindingsFilter" },
  { method: "GET", path: "/findingsfilters", operationId: "ListFindingsFilters" },
  { method: "POST", path: "/invitations", operationId: "CreateInvitations" },
  { method: "GET", path: "/invitations", operationId: "ListInvitations" },
  { method: "POST", path: "/members", operationId: "CreateMember" },
  { method: "GET", path: "/members", operationId: "ListMembers" },
  { method: "POST", path: "/findings/sample", operationId: "CreateSampleFindings" },
  { method: "POST", path: "/invitations/decline", operationId: "DeclineInvitations" },
  { method: "DELETE", path: "/allow-lists/{id}", operationId: "DeleteAllowList" },
  { method: "GET", path: "/allow-lists/{id}", operationId: "GetAllowList" },
  { method: "PUT", path: "/allow-lists/{id}", operationId: "UpdateAllowList" },
  { method: "DELETE", path: "/custom-data-identifiers/{id}", operationId: "DeleteCustomDataIdentifier" },
  { method: "GET", path: "/custom-data-identifiers/{id}", operationId: "GetCustomDataIdentifier" },
  { method: "DELETE", path: "/findingsfilters/{id}", operationId: "DeleteFindingsFilter" },
  { method: "GET", path: "/findingsfilters/{id}", operationId: "GetFindingsFilter" },
  { method: "PATCH", path: "/findingsfilters/{id}", operationId: "UpdateFindingsFilter" },
  { method: "POST", path: "/invitations/delete", operationId: "DeleteInvitations" },
  { method: "DELETE", path: "/members/{id}", operationId: "DeleteMember" },
  { method: "GET", path: "/members/{id}", operationId: "GetMember" },
  { method: "POST", path: "/datasources/s3", operationId: "DescribeBuckets" },
  { method: "GET", path: "/jobs/{jobId}", operationId: "DescribeClassificationJob" },
  { method: "PATCH", path: "/jobs/{jobId}", operationId: "UpdateClassificationJob" },
  { method: "GET", path: "/admin/configuration", operationId: "DescribeOrganizationConfiguration" },
  { method: "PATCH", path: "/admin/configuration", operationId: "UpdateOrganizationConfiguration" },
  { method: "DELETE", path: "/macie", operationId: "DisableMacie" },
  { method: "POST", path: "/macie", operationId: "EnableMacie" },
  { method: "GET", path: "/macie", operationId: "GetMacieSession" },
  { method: "PATCH", path: "/macie", operationId: "UpdateMacieSession" },
  { method: "DELETE", path: "/admin#adminAccountId", operationId: "DisableOrganizationAdminAccount" },
  { method: "POST", path: "/administrator/disassociate", operationId: "DisassociateFromAdministratorAccount" },
  { method: "POST", path: "/master/disassociate", operationId: "DisassociateFromMasterAccount" },
  { method: "POST", path: "/members/disassociate/{id}", operationId: "DisassociateMember" },
  { method: "POST", path: "/admin", operationId: "EnableOrganizationAdminAccount" },
  { method: "GET", path: "/admin", operationId: "ListOrganizationAdminAccounts" },
  { method: "GET", path: "/administrator", operationId: "GetAdministratorAccount" },
  {
    method: "GET",
    path: "/automated-discovery/configuration",
    operationId: "GetAutomatedDiscoveryConfiguration",
  },
  {
    method: "PUT",
    path: "/automated-discovery/configuration",
    operationId: "UpdateAutomatedDiscoveryConfiguration",
  },
  { method: "POST", path: "/datasources/s3/statistics", operationId: "GetBucketStatistics" },
  {
    method: "GET",
    path: "/classification-export-configuration",
    operationId: "GetClassificationExportConfiguration",
  },
  {
    method: "PUT",
    path: "/classification-export-configuration",
    operationId: "PutClassificationExportConfiguration",
  },
  { method: "GET", path: "/classification-scopes/{id}", operationId: "GetClassificationScope" },
  { method: "PATCH", path: "/classification-scopes/{id}", operationId: "UpdateClassificationScope" },
  { method: "POST", path: "/findings/statistics", operationId: "GetFindingStatistics" },
  { method: "POST", path: "/findings/describe", operationId: "GetFindings" },
  {
    method: "GET",
    path: "/findings-publication-configuration",
    operationId: "GetFindingsPublicationConfiguration",
  },
  {
    method: "PUT",
    path: "/findings-publication-configuration",
    operationId: "PutFindingsPublicationConfiguration",
  },
  { method: "GET", path: "/invitations/count", operationId: "GetInvitationsCount" },
  { method: "GET", path: "/master", operationId: "GetMasterAccount" },
  { method: "GET", path: "/resource-profiles#resourceArn", operationId: "GetResourceProfile" },
  { method: "PATCH", path: "/resource-profiles#resourceArn", operationId: "UpdateResourceProfile" },
  { method: "GET", path: "/reveal-configuration", operationId: "GetRevealConfiguration" },
  { method: "PUT", path: "/reveal-configuration", operationId: "UpdateRevealConfiguration" },
  { method: "GET", path: "/findings/{findingId}/reveal", operationId: "GetSensitiveDataOccurrences" },
  {
    method: "GET",
    path: "/findings/{findingId}/reveal/availability",
    operationId: "GetSensitiveDataOccurrencesAvailability",
  },
  {
    method: "GET",
    path: "/templates/sensitivity-inspections/{id}",
    operationId: "GetSensitivityInspectionTemplate",
  },
  {
    method: "PUT",
    path: "/templates/sensitivity-inspections/{id}",
    operationId: "UpdateSensitivityInspectionTemplate",
  },
  { method: "POST", path: "/usage/statistics", operationId: "GetUsageStatistics" },
  { method: "GET", path: "/usage", operationId: "GetUsageTotals" },
  { method: "POST", path: "/jobs/list", operationId: "ListClassificationJobs" },
  { method: "GET", path: "/classification-scopes", operationId: "ListClassificationScopes" },
  { method: "POST", path: "/custom-data-identifiers/list", operationId: "ListCustomDataIdentifiers" },
  { method: "POST", path: "/findings", operationId: "ListFindings" },
  { method: "POST", path: "/managed-data-identifiers/list", operationId: "ListManagedDataIdentifiers" },
  {
    method: "GET",
    path: "/resource-profiles/artifacts#resourceArn",
    operationId: "ListResourceProfileArtifacts",
  },
  {
    method: "GET",
    path: "/resource-profiles/detections#resourceArn",
    operationId: "ListResourceProfileDetections",
  },
  {
    method: "PATCH",
    path: "/resource-profiles/detections#resourceArn",
    operationId: "UpdateResourceProfileDetections",
  },
  {
    method: "GET",
    path: "/templates/sensitivity-inspections",
    operationId: "ListSensitivityInspectionTemplates",
  },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "POST", path: "/datasources/search-resources", operationId: "SearchResources" },
  { method: "POST", path: "/custom-data-identifiers/test", operationId: "TestCustomDataIdentifier" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
  { method: "PATCH", path: "/macie/members/{id}", operationId: "UpdateMemberSession" },
] as const satisfies readonly EndpointSpec[];

/** Union of every operation identifier defined by the OpenAPI document. */
export type OperationId = (typeof ENDPOINTS)[number]["operationId"];

/** 100% of the operations defined in the OpenAPI document, in document order. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINTS;

/** Every operation identifier of the API. */
export const OPERATION_IDS: readonly OperationId[] = ENDPOINTS.map((entry) => entry.operationId);

/** Decoded JSON object returned by most operations. */
export type Json = Record<string, unknown>;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly (string | number | boolean)[];

/** Query parameters of a request. */
export type Query = Readonly<Record<string, QueryValue>>;

/** Path parameters of a request, keyed by template placeholder name. */
export type PathParams = Readonly<Record<string, string | number | boolean>>;

/** Constructor options for {@link MacieClient}. */
export interface ClientOptions {
  /** API base URL, defaults to the regional Macie 2 endpoint. */
  readonly baseUrl?: string;
  /** AWS region used to derive the default base URL (default `us-east-1`). */
  readonly region?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly headers?: Readonly<Record<string, string>>;
}

/** Options accepted by {@link MacieClient.request}. */
export interface DispatchOptions extends RequestOptions {
  readonly pathParams?: PathParams;
  readonly query?: Query;
  readonly body?: unknown;
}

/** Error thrown for non-2xx responses. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_REGION = "us-east-1";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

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

/** Build the outgoing header list, validating every name and value. */
function buildHeaders(
  base: Readonly<Record<string, string>>,
  extra: Readonly<Record<string, string>>,
  hasPayload: boolean
): Headers {
  const headers = new Headers();
  for (const [key, value] of Object.entries({ ...base, ...extra })) {
    const [name, safeValue] = sanitizeHeader(key, value);
    headers.set(name, safeValue);
  }
  headers.set("Accept", "application/json");
  if (hasPayload) {
    headers.set("Content-Type", "application/json");
  }
  return headers;
}

/**
 * Typed client for the Amazon Macie 2 API.
 *
 * @example
 * const client = new MacieClient({ region: "eu-west-1" });
 * const session = await client.getMacieSession();
 */
export class MacieClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.region = options.region ?? DEFAULT_REGION;
    this.baseUrl = options.baseUrl ?? `https://${SERVICE_NAME}.${this.region}.amazonaws.com`;
    assertSafeBaseUrl(this.baseUrl);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * Path templates are expanded with {@link encodePathSegment} and any
   * `#fragment` marker carried by the OpenAPI path is dropped from the request
   * target (its values travel as query parameters).
   */
  buildUrl(pathTemplate: string, pathParams?: PathParams, query?: Query): URL {
    const base = assertSafeBaseUrl(this.baseUrl);
    const rawPath = pathTemplate.split("#")[0] ?? pathTemplate;
    const resolved = rawPath.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathSegment(value);
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${relative}`);
    if (url.origin !== base.origin || url.hostname !== base.hostname) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.pathname !== relative && decodeURIComponent(url.pathname) !== relative) {
      throw new Error("URL path escaped the endpoint template (traversal blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (isUnsafeKey(key)) {
        throw new Error(`Unsafe query parameter: ${key}`);
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          const [safeKey, safeValue] = sanitizeQueryEntry(key, String(item));
          url.searchParams.append(safeKey, safeValue);
        }
      } else {
        const [safeKey, safeValue] = sanitizeQueryEntry(key, String(value));
        url.searchParams.set(safeKey, safeValue);
      }
    }
    return url;
  }

  /** Low-level typed dispatch for any operation in {@link SDK_ENDPOINTS}. */
  async request(operationId: OperationId, options: DispatchOptions = {}): Promise<Json> {
    const endpoint = ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const url = this.buildUrl(endpoint.path, options.pathParams, options.query);
    const payload = options.body === undefined ? undefined : serializeJsonBody(options.body);
    const extraHeaders = options.headers ?? {};
    const signal = options.signal;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = buildHeaders(this.headers, extraHeaders, payload !== undefined);
        const response = await this.fetchFn(url, {
          method: endpoint.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed !== null && typeof parsed === "object" ? (parsed as Json) : {};
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay =
            Number.isFinite(retryAfter) && retryAfter > 0
              ? Math.min(retryAfter * 1000, 2_000)
              : this.baseDelayMs * (attempt + 1);
          await sleep(delay);
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${endpoint.method} ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        const message = error instanceof Error ? error.message : "Request failed";
        throw new Error(redactSecrets(message));
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
    throw new Error(`Request failed: ${operationId}`);
  }

  // --- Operations (one typed method per OpenAPI operation) -----------------

  acceptInvitation(body: Json, options?: RequestOptions): Promise<Json> {
    return this.request("AcceptInvitation", { ...options, body });
  }
  batchGetCustomDataIdentifiers(body: Json, options?: RequestOptions): Promise<Json> {
    return this.request("BatchGetCustomDataIdentifiers", { ...options, body });
  }
  createAllowList(body: Json, options?: RequestOptions): Promise<Json> {
    return this.request("CreateAllowList", { ...options, body });
  }
  listAllowLists(query?: Query, options?: RequestOptions): Promise<Json> {
    return this.request("ListAllowLists", { ...options, query });
  }
  createClassificationJob(body: Json, options?: RequestOptions): Promise<Json> {
    return this.request("CreateClassificationJob", { ...options, body });
  }
  createCustomDataIdentifier(body: Json, options?: RequestOptions): Promise<Json> {
    return this.request("CreateCustomDataIdentifier", { ...options, body });
  }
  createFindingsFilter(body: Json, options?: RequestOptions): Promise<Json> {
    return this.request("CreateFindingsFilter", { ...options, body });
  }
  listFindingsFilters(query?: Query, options?: RequestOptions): Promise<Json> {
    return this.request("ListFindingsFilters", { ...options, query });
  }
  createInvitations(body: Json, options?: RequestOptions): Promise<Json> {
    return this.request("CreateInvitations", { ...options, body });
  }
  listInvitations(query?: Query, options?: RequestOptions): Promise<Json> {
    return this.request("ListInvitations", { ...options, query });
  }
  createMember(body: Json, options?: RequestOptions): Promise<Json> {
    return this.request("CreateMember", { ...options, body });
  }
  listMembers(query?: Query, options?: RequestOptions): Promise<Json> {
    return this.request("ListMembers", { ...options, query });
  }
  createSampleFindings(body: Json, options?: RequestOptions): Promise<Json> {
    return this.request("CreateSampleFindings", { ...options, body });
  }
  declineInvitations(body: Json, options?: RequestOptions): Promise<Json> {
    return this.request("DeclineInvitations", { ...options, body });
  }
  deleteAllowList(pathParams: PathParams, query?: Query, options?: RequestOptions): Promise<Json> {
    return this.request("DeleteAllowList", { ...options, pathParams, query });
  }
  getAllowList(pathParams: PathParams, options?: RequestOptions): Promise<Json> {
    return this.request("GetAllowList", { ...options, pathParams });
  }
  updateAllowList(pathParams: PathParams, body: Json, options?: RequestOptions): Promise<Json> {
    return this.request("UpdateAllowList", { ...options, pathParams, body });
  }
  deleteCustomDataIdentifier(pathParams: PathParams, options?: RequestOptions): Promise<Json> {
    return this.request("DeleteCustomDataIdentifier", { ...options, pathParams });
  }
  getCustomDataIdentifier(pathParams: PathParams, options?: RequestOptions): Promise<Json> {
    return this.request("GetCustomDataIdentifier", { ...options, pathParams });
  }
  deleteFindingsFilter(pathParams: PathParams, options?: RequestOptions): Promise<Json> {
    return this.request("DeleteFindingsFilter", { ...options, pathParams });
  }
  getFindingsFilter(pathParams: PathParams, options?: RequestOptions): Promise<Json> {
    return this.request("GetFindingsFilter", { ...options, pathParams });
  }
  updateFindingsFilter(pathParams: PathParams, body: Json, options?: RequestOptions): Promise<Json> {
    return this.request("UpdateFindingsFilter", { ...options, pathParams, body });
  }
  deleteInvitations(body: Json, options?: RequestOptions): Promise<Json> {
    return this.request("DeleteInvitations", { ...options, body });
  }
  deleteMember(pathParams: PathParams, options?: RequestOptions): Promise<Json> {
    return this.request("DeleteMember", { ...options, pathParams });
  }
  getMember(pathParams: PathParams, options?: RequestOptions): Promise<Json> {
    return this.request("GetMember", { ...options, pathParams });
  }
  describeBuckets(body: Json, query?: Query, options?: RequestOptions): Promise<Json> {
    return this.request("DescribeBuckets", { ...options, body, query });
  }
  describeClassificationJob(pathParams: PathParams, options?: RequestOptions): Promise<Json> {
    return this.request("DescribeClassificationJob", { ...options, pathParams });
  }
  updateClassificationJob(pathParams: PathParams, body: Json, options?: RequestOptions): Promise<Json> {
    return this.request("UpdateClassificationJob", { ...options, pathParams, body });
  }
  describeOrganizationConfiguration(options?: RequestOptions): Promise<Json> {
    return this.request("DescribeOrganizationConfiguration", options);
  }
  updateOrganizationConfiguration(body: Json, options?: RequestOptions): Promise<Json> {
    return this.request("UpdateOrganizationConfiguration", { ...options, body });
  }
  disableMacie(options?: RequestOptions): Promise<Json> {
    return this.request("DisableMacie", options);
  }
  enableMacie(body: Json, options?: RequestOptions): Promise<Json> {
    return this.request("EnableMacie", { ...options, body });
  }
  getMacieSession(options?: RequestOptions): Promise<Json> {
    return this.request("GetMacieSession", options);
  }
  updateMacieSession(body: Json, options?: RequestOptions): Promise<Json> {
    return this.request("UpdateMacieSession", { ...options, body });
  }
  disableOrganizationAdminAccount(query: Query, options?: RequestOptions): Promise<Json> {
    return this.request("DisableOrganizationAdminAccount", { ...options, query });
  }
  disassociateFromAdministratorAccount(options?: RequestOptions): Promise<Json> {
    return this.request("DisassociateFromAdministratorAccount", options);
  }
  disassociateFromMasterAccount(options?: RequestOptions): Promise<Json> {
    return this.request("DisassociateFromMasterAccount", options);
  }
  disassociateMember(pathParams: PathParams, options?: RequestOptions): Promise<Json> {
    return this.request("DisassociateMember", { ...options, pathParams });
  }
  enableOrganizationAdminAccount(body: Json, options?: RequestOptions): Promise<Json> {
    return this.request("EnableOrganizationAdminAccount", { ...options, body });
  }
  listOrganizationAdminAccounts(query?: Query, options?: RequestOptions): Promise<Json> {
    return this.request("ListOrganizationAdminAccounts", { ...options, query });
  }
  getAdministratorAccount(options?: RequestOptions): Promise<Json> {
    return this.request("GetAdministratorAccount", options);
  }
  getAutomatedDiscoveryConfiguration(options?: RequestOptions): Promise<Json> {
    return this.request("GetAutomatedDiscoveryConfiguration", options);
  }
  updateAutomatedDiscoveryConfiguration(body: Json, options?: RequestOptions): Promise<Json> {
    return this.request("UpdateAutomatedDiscoveryConfiguration", { ...options, body });
  }
  getBucketStatistics(body: Json, options?: RequestOptions): Promise<Json> {
    return this.request("GetBucketStatistics", { ...options, body });
  }
  getClassificationExportConfiguration(options?: RequestOptions): Promise<Json> {
    return this.request("GetClassificationExportConfiguration", options);
  }
  putClassificationExportConfiguration(body: Json, options?: RequestOptions): Promise<Json> {
    return this.request("PutClassificationExportConfiguration", { ...options, body });
  }
  getClassificationScope(pathParams: PathParams, options?: RequestOptions): Promise<Json> {
    return this.request("GetClassificationScope", { ...options, pathParams });
  }
  updateClassificationScope(pathParams: PathParams, body: Json, options?: RequestOptions): Promise<Json> {
    return this.request("UpdateClassificationScope", { ...options, pathParams, body });
  }
  getFindingStatistics(body: Json, options?: RequestOptions): Promise<Json> {
    return this.request("GetFindingStatistics", { ...options, body });
  }
  getFindings(body: Json, options?: RequestOptions): Promise<Json> {
    return this.request("GetFindings", { ...options, body });
  }
  getFindingsPublicationConfiguration(options?: RequestOptions): Promise<Json> {
    return this.request("GetFindingsPublicationConfiguration", options);
  }
  putFindingsPublicationConfiguration(body: Json, options?: RequestOptions): Promise<Json> {
    return this.request("PutFindingsPublicationConfiguration", { ...options, body });
  }
  getInvitationsCount(options?: RequestOptions): Promise<Json> {
    return this.request("GetInvitationsCount", options);
  }
  getMasterAccount(options?: RequestOptions): Promise<Json> {
    return this.request("GetMasterAccount", options);
  }
  getResourceProfile(query: Query, options?: RequestOptions): Promise<Json> {
    return this.request("GetResourceProfile", { ...options, query });
  }
  updateResourceProfile(query: Query, body: Json, options?: RequestOptions): Promise<Json> {
    return this.request("UpdateResourceProfile", { ...options, query, body });
  }
  getRevealConfiguration(options?: RequestOptions): Promise<Json> {
    return this.request("GetRevealConfiguration", options);
  }
  updateRevealConfiguration(body: Json, options?: RequestOptions): Promise<Json> {
    return this.request("UpdateRevealConfiguration", { ...options, body });
  }
  getSensitiveDataOccurrences(pathParams: PathParams, options?: RequestOptions): Promise<Json> {
    return this.request("GetSensitiveDataOccurrences", { ...options, pathParams });
  }
  getSensitiveDataOccurrencesAvailability(pathParams: PathParams, options?: RequestOptions): Promise<Json> {
    return this.request("GetSensitiveDataOccurrencesAvailability", { ...options, pathParams });
  }
  getSensitivityInspectionTemplate(pathParams: PathParams, options?: RequestOptions): Promise<Json> {
    return this.request("GetSensitivityInspectionTemplate", { ...options, pathParams });
  }
  updateSensitivityInspectionTemplate(pathParams: PathParams, body: Json, options?: RequestOptions): Promise<Json> {
    return this.request("UpdateSensitivityInspectionTemplate", { ...options, pathParams, body });
  }
  getUsageStatistics(body: Json, query?: Query, options?: RequestOptions): Promise<Json> {
    return this.request("GetUsageStatistics", { ...options, body, query });
  }
  getUsageTotals(query?: Query, options?: RequestOptions): Promise<Json> {
    return this.request("GetUsageTotals", { ...options, query });
  }
  listClassificationJobs(body: Json, query?: Query, options?: RequestOptions): Promise<Json> {
    return this.request("ListClassificationJobs", { ...options, body, query });
  }
  listClassificationScopes(query?: Query, options?: RequestOptions): Promise<Json> {
    return this.request("ListClassificationScopes", { ...options, query });
  }
  listCustomDataIdentifiers(body: Json, query?: Query, options?: RequestOptions): Promise<Json> {
    return this.request("ListCustomDataIdentifiers", { ...options, body, query });
  }
  listFindings(body: Json, query?: Query, options?: RequestOptions): Promise<Json> {
    return this.request("ListFindings", { ...options, body, query });
  }
  listManagedDataIdentifiers(body: Json, query?: Query, options?: RequestOptions): Promise<Json> {
    return this.request("ListManagedDataIdentifiers", { ...options, body, query });
  }
  listResourceProfileArtifacts(query: Query, options?: RequestOptions): Promise<Json> {
    return this.request("ListResourceProfileArtifacts", { ...options, query });
  }
  listResourceProfileDetections(query: Query, options?: RequestOptions): Promise<Json> {
    return this.request("ListResourceProfileDetections", { ...options, query });
  }
  updateResourceProfileDetections(query: Query, body: Json, options?: RequestOptions): Promise<Json> {
    return this.request("UpdateResourceProfileDetections", { ...options, query, body });
  }
  listSensitivityInspectionTemplates(query?: Query, options?: RequestOptions): Promise<Json> {
    return this.request("ListSensitivityInspectionTemplates", { ...options, query });
  }
  listTagsForResource(pathParams: PathParams, options?: RequestOptions): Promise<Json> {
    return this.request("ListTagsForResource", { ...options, pathParams });
  }
  tagResource(pathParams: PathParams, body: Json, options?: RequestOptions): Promise<Json> {
    return this.request("TagResource", { ...options, pathParams, body });
  }
  searchResources(body: Json, query?: Query, options?: RequestOptions): Promise<Json> {
    return this.request("SearchResources", { ...options, body, query });
  }
  testCustomDataIdentifier(body: Json, options?: RequestOptions): Promise<Json> {
    return this.request("TestCustomDataIdentifier", { ...options, body });
  }
  untagResource(pathParams: PathParams, query: Query, options?: RequestOptions): Promise<Json> {
    return this.request("UntagResource", { ...options, pathParams, query });
  }
  updateMemberSession(pathParams: PathParams, body: Json, options?: RequestOptions): Promise<Json> {
    return this.request("UpdateMemberSession", { ...options, pathParams, body });
  }
}

/** Convenience factory mirroring `new MacieClient(options)`. */
export function createClient(options: ClientOptions = {}): MacieClient {
  return new MacieClient(options);
}
