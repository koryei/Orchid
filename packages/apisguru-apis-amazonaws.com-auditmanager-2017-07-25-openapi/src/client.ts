/**
 * Zero-dependency TypeScript SDK for the AWS Audit Manager API (2017-07-25).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Each SDK method maps to exactly one operation of
 * `specs/valid/apisguru-apis-amazonaws.com-auditmanager-2017-07-25-openapi.json`.
 *
 * Requests are AWS REST-JSON calls: the HTTP method plus the path template
 * select the operation, path parameters are substituted, and remaining
 * parameters travel as query string values or a JSON body. Callers supply
 * authentication headers (for example `Authorization` produced by SigV4)
 * through the client configuration.
 */
import { appendQuery, resolveSameOrigin, type QueryValue } from "./url";

/** Loose JSON object shape used for free-form request and response payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Input accepted by every SDK method. */
export interface CallInput {
  pathParams?: Record<string, string | number>;
  queryParams?: Record<string, QueryValue>;
  body?: JsonObject;
}

/** Configuration for {@link AuditManagerClient}. */
export interface AuditManagerClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class AuditManagerApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "AuditManagerApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://auditmanager.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_NAME = "auditmanager";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "PUT", path: "/assessments/{assessmentId}/associateToAssessmentReport", operationId: "AssociateAssessmentReportEvidenceFolder" },
  { method: "PUT", path: "/assessments/{assessmentId}/batchAssociateToAssessmentReport", operationId: "BatchAssociateAssessmentReportEvidence" },
  { method: "POST", path: "/assessments/{assessmentId}/delegations", operationId: "BatchCreateDelegationByAssessment" },
  { method: "PUT", path: "/assessments/{assessmentId}/delegations", operationId: "BatchDeleteDelegationByAssessment" },
  { method: "PUT", path: "/assessments/{assessmentId}/batchDisassociateFromAssessmentReport", operationId: "BatchDisassociateAssessmentReportEvidence" },
  { method: "POST", path: "/assessments/{assessmentId}/controlSets/{controlSetId}/controls/{controlId}/evidence", operationId: "BatchImportEvidenceToAssessmentControl" },
  { method: "POST", path: "/assessments", operationId: "CreateAssessment" },
  { method: "GET", path: "/assessments", operationId: "ListAssessments" },
  { method: "POST", path: "/assessmentFrameworks", operationId: "CreateAssessmentFramework" },
  { method: "POST", path: "/assessments/{assessmentId}/reports", operationId: "CreateAssessmentReport" },
  { method: "POST", path: "/controls", operationId: "CreateControl" },
  { method: "DELETE", path: "/assessments/{assessmentId}", operationId: "DeleteAssessment" },
  { method: "GET", path: "/assessments/{assessmentId}", operationId: "GetAssessment" },
  { method: "PUT", path: "/assessments/{assessmentId}", operationId: "UpdateAssessment" },
  { method: "DELETE", path: "/assessmentFrameworks/{frameworkId}", operationId: "DeleteAssessmentFramework" },
  { method: "GET", path: "/assessmentFrameworks/{frameworkId}", operationId: "GetAssessmentFramework" },
  { method: "PUT", path: "/assessmentFrameworks/{frameworkId}", operationId: "UpdateAssessmentFramework" },
  { method: "DELETE", path: "/assessmentFrameworkShareRequests/{requestId}#requestType", operationId: "DeleteAssessmentFrameworkShare" },
  { method: "DELETE", path: "/assessments/{assessmentId}/reports/{assessmentReportId}", operationId: "DeleteAssessmentReport" },
  { method: "DELETE", path: "/controls/{controlId}", operationId: "DeleteControl" },
  { method: "GET", path: "/controls/{controlId}", operationId: "GetControl" },
  { method: "PUT", path: "/controls/{controlId}", operationId: "UpdateControl" },
  { method: "POST", path: "/account/deregisterAccount", operationId: "DeregisterAccount" },
  { method: "POST", path: "/account/deregisterOrganizationAdminAccount", operationId: "DeregisterOrganizationAdminAccount" },
  { method: "PUT", path: "/assessments/{assessmentId}/disassociateFromAssessmentReport", operationId: "DisassociateAssessmentReportEvidenceFolder" },
  { method: "GET", path: "/account/status", operationId: "GetAccountStatus" },
  { method: "GET", path: "/assessments/{assessmentId}/reports/{assessmentReportId}/url", operationId: "GetAssessmentReportUrl" },
  { method: "GET", path: "/assessments/{assessmentId}/changelogs", operationId: "GetChangeLogs" },
  { method: "GET", path: "/delegations", operationId: "GetDelegations" },
  { method: "GET", path: "/assessments/{assessmentId}/controlSets/{controlSetId}/evidenceFolders/{evidenceFolderId}/evidence/{evidenceId}", operationId: "GetEvidence" },
  { method: "GET", path: "/assessments/{assessmentId}/controlSets/{controlSetId}/evidenceFolders/{evidenceFolderId}/evidence", operationId: "GetEvidenceByEvidenceFolder" },
  { method: "GET", path: "/evidenceFileUploadUrl#fileName", operationId: "GetEvidenceFileUploadUrl" },
  { method: "GET", path: "/assessments/{assessmentId}/controlSets/{controlSetId}/evidenceFolders/{evidenceFolderId}", operationId: "GetEvidenceFolder" },
  { method: "GET", path: "/assessments/{assessmentId}/evidenceFolders", operationId: "GetEvidenceFoldersByAssessment" },
  { method: "GET", path: "/assessments/{assessmentId}/evidenceFolders-by-assessment-control/{controlSetId}/{controlId}", operationId: "GetEvidenceFoldersByAssessmentControl" },
  { method: "GET", path: "/insights", operationId: "GetInsights" },
  { method: "GET", path: "/insights/assessments/{assessmentId}", operationId: "GetInsightsByAssessment" },
  { method: "GET", path: "/account/organizationAdminAccount", operationId: "GetOrganizationAdminAccount" },
  { method: "GET", path: "/services", operationId: "GetServicesInScope" },
  { method: "GET", path: "/settings/{attribute}", operationId: "GetSettings" },
  { method: "GET", path: "/insights/controls-by-assessment#controlDomainId&assessmentId", operationId: "ListAssessmentControlInsightsByControlDomain" },
  { method: "GET", path: "/assessmentFrameworkShareRequests#requestType", operationId: "ListAssessmentFrameworkShareRequests" },
  { method: "GET", path: "/assessmentFrameworks#frameworkType", operationId: "ListAssessmentFrameworks" },
  { method: "GET", path: "/assessmentReports", operationId: "ListAssessmentReports" },
  { method: "GET", path: "/insights/control-domains", operationId: "ListControlDomainInsights" },
  { method: "GET", path: "/insights/control-domains-by-assessment#assessmentId", operationId: "ListControlDomainInsightsByAssessment" },
  { method: "GET", path: "/insights/controls#controlDomainId", operationId: "ListControlInsightsByControlDomain" },
  { method: "GET", path: "/controls#controlType", operationId: "ListControls" },
  { method: "GET", path: "/dataSourceKeywords#source", operationId: "ListKeywordsForDataSource" },
  { method: "GET", path: "/notifications", operationId: "ListNotifications" },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "POST", path: "/account/registerAccount", operationId: "RegisterAccount" },
  { method: "POST", path: "/account/registerOrganizationAdminAccount", operationId: "RegisterOrganizationAdminAccount" },
  { method: "POST", path: "/assessmentFrameworks/{frameworkId}/shareRequests", operationId: "StartAssessmentFrameworkShare" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
  { method: "PUT", path: "/assessments/{assessmentId}/controlSets/{controlSetId}/controls/{controlId}", operationId: "UpdateAssessmentControl" },
  { method: "PUT", path: "/assessments/{assessmentId}/controlSets/{controlSetId}/status", operationId: "UpdateAssessmentControlSetStatus" },
  { method: "PUT", path: "/assessmentFrameworkShareRequests/{requestId}", operationId: "UpdateAssessmentFrameworkShare" },
  { method: "PUT", path: "/assessments/{assessmentId}/status", operationId: "UpdateAssessmentStatus" },
  { method: "PUT", path: "/settings", operationId: "UpdateSettings" },
  { method: "POST", path: "/assessmentReports/integrity", operationId: "ValidateAssessmentReportIntegrity" },
] as const satisfies readonly EndpointSpec[];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

function parseBody(text: string): JsonObject {
  if (text.length === 0) {
    return {};
  }
  try {
    const parsed: unknown = JSON.parse(text);
    if (parsed !== null && typeof parsed === "object") {
      return parsed as JsonObject;
    }
    return { value: parsed };
  } catch {
    return { message: text };
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}
/**
 * Splits an OpenAPI path template into a concrete path and its query values.
 *
 * Audit Manager encodes path parameters as `{name}` and query parameters as a
 * trailing `#name&otherName` fragment. Both are resolved here.
 */
export function buildRequestPath(
  template: string,
  pathParams: Record<string, string | number> = {},
  queryParams: Record<string, QueryValue> = {}
): { path: string; query: Record<string, QueryValue> } {
  const hashAt = template.indexOf("#");
  const rawPath = hashAt < 0 ? template : template.slice(0, hashAt);
  const query: Record<string, QueryValue> = { ...queryParams };
  const path = rawPath.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, name: string) => {
    const value = pathParams[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
  return { path, query };
}

/**
 * Client for the AWS Audit Manager API.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place so each endpoint method stays a thin, typed
 * wrapper over {@link SDK_ENDPOINTS}.
 */
export class AuditManagerClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: AuditManagerClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://${SERVICE_NAME}.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async call(
    operationId: string,
    method: string,
    template: string,
    input: CallInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    const { path, query } = buildRequestPath(template, input.pathParams, input.queryParams);
    const url = this.buildUrl(appendQuery(path, query));
    const payload = input.body === undefined ? undefined : JSON.stringify(input.body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new AuditManagerApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof AuditManagerApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Associates an evidence folder to an assessment report in an Audit Manager assessment. */
  AssociateAssessmentReportEvidenceFolder(input: CallInput & { pathParams: { assessmentId: string } }, options?: RequestOptions): Promise<JsonObject> {
    return this.call("AssociateAssessmentReportEvidenceFolder", "PUT", "/assessments/{assessmentId}/associateToAssessmentReport", input, options);
  }

  /** Associates a list of evidence to an assessment report in an Audit Manager assessment. */
  BatchAssociateAssessmentReportEvidence(input: CallInput & { pathParams: { assessmentId: string } }, options?: RequestOptions): Promise<JsonObject> {
    return this.call("BatchAssociateAssessmentReportEvidence", "PUT", "/assessments/{assessmentId}/batchAssociateToAssessmentReport", input, options);
  }

  /** Creates a batch of delegations for an assessment in Audit Manager. */
  BatchCreateDelegationByAssessment(input: CallInput & { pathParams: { assessmentId: string } }, options?: RequestOptions): Promise<JsonObject> {
    return this.call("BatchCreateDelegationByAssessment", "POST", "/assessments/{assessmentId}/delegations", input, options);
  }

  /** Deletes a batch of delegations for an assessment in Audit Manager. */
  BatchDeleteDelegationByAssessment(input: CallInput & { pathParams: { assessmentId: string } }, options?: RequestOptions): Promise<JsonObject> {
    return this.call("BatchDeleteDelegationByAssessment", "PUT", "/assessments/{assessmentId}/delegations", input, options);
  }

  /** Disassociates a list of evidence from an assessment report in Audit Manager. */
  BatchDisassociateAssessmentReportEvidence(input: CallInput & { pathParams: { assessmentId: string } }, options?: RequestOptions): Promise<JsonObject> {
    return this.call("BatchDisassociateAssessmentReportEvidence", "PUT", "/assessments/{assessmentId}/batchDisassociateFromAssessmentReport", input, options);
  }

  /** Adds one or more pieces of evidence to a control in an Audit Manager assessment. */
  BatchImportEvidenceToAssessmentControl(input: CallInput & { pathParams: { assessmentId: string; controlSetId: string; controlId: string } }, options?: RequestOptions): Promise<JsonObject> {
    return this.call("BatchImportEvidenceToAssessmentControl", "POST", "/assessments/{assessmentId}/controlSets/{controlSetId}/controls/{controlId}/evidence", input, options);
  }

  /** Creates an assessment in Audit Manager. */
  CreateAssessment(input: CallInput = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateAssessment", "POST", "/assessments", input, options);
  }

  /** Returns a list of current and past assessments from Audit Manager. */
  ListAssessments(input: CallInput = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListAssessments", "GET", "/assessments", input, options);
  }

  /** Creates a custom framework in Audit Manager. */
  CreateAssessmentFramework(input: CallInput = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateAssessmentFramework", "POST", "/assessmentFrameworks", input, options);
  }

  /** Creates an assessment report for the specified assessment. */
  CreateAssessmentReport(input: CallInput & { pathParams: { assessmentId: string } }, options?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateAssessmentReport", "POST", "/assessments/{assessmentId}/reports", input, options);
  }

  /** Creates a new custom control in Audit Manager. */
  CreateControl(input: CallInput = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateControl", "POST", "/controls", input, options);
  }

  /** Deletes an assessment in Audit Manager. */
  DeleteAssessment(input: CallInput & { pathParams: { assessmentId: string } }, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteAssessment", "DELETE", "/assessments/{assessmentId}", input, options);
  }

  /** Gets information about a specified assessment. */
  GetAssessment(input: CallInput & { pathParams: { assessmentId: string } }, options?: RequestOptions): Promise<JsonObject> {
    return this.call("GetAssessment", "GET", "/assessments/{assessmentId}", input, options);
  }

  /** Edits an Audit Manager assessment. */
  UpdateAssessment(input: CallInput & { pathParams: { assessmentId: string } }, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateAssessment", "PUT", "/assessments/{assessmentId}", input, options);
  }

  /** Deletes a custom framework in Audit Manager. */
  DeleteAssessmentFramework(input: CallInput & { pathParams: { frameworkId: string } }, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteAssessmentFramework", "DELETE", "/assessmentFrameworks/{frameworkId}", input, options);
  }

  /** Gets information about a specified framework. */
  GetAssessmentFramework(input: CallInput & { pathParams: { frameworkId: string } }, options?: RequestOptions): Promise<JsonObject> {
    return this.call("GetAssessmentFramework", "GET", "/assessmentFrameworks/{frameworkId}", input, options);
  }

  /** Updates a custom framework in Audit Manager. */
  UpdateAssessmentFramework(input: CallInput & { pathParams: { frameworkId: string } }, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateAssessmentFramework", "PUT", "/assessmentFrameworks/{frameworkId}", input, options);
  }

  /** Deletes a share request for a custom framework in Audit Manager. */
  DeleteAssessmentFrameworkShare(input: CallInput & { pathParams: { requestId: string } }, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteAssessmentFrameworkShare", "DELETE", "/assessmentFrameworkShareRequests/{requestId}#requestType", input, options);
  }

  /** Deletes an assessment report in Audit Manager. */
  DeleteAssessmentReport(input: CallInput & { pathParams: { assessmentId: string; assessmentReportId: string } }, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteAssessmentReport", "DELETE", "/assessments/{assessmentId}/reports/{assessmentReportId}", input, options);
  }

  /** Deletes a custom control in Audit Manager. */
  DeleteControl(input: CallInput & { pathParams: { controlId: string } }, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteControl", "DELETE", "/controls/{controlId}", input, options);
  }

  /** Gets information about a specified control. */
  GetControl(input: CallInput & { pathParams: { controlId: string } }, options?: RequestOptions): Promise<JsonObject> {
    return this.call("GetControl", "GET", "/controls/{controlId}", input, options);
  }

  /** Updates a custom control in Audit Manager. */
  UpdateControl(input: CallInput & { pathParams: { controlId: string } }, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateControl", "PUT", "/controls/{controlId}", input, options);
  }

  /** Deregisters an account in Audit Manager. */
  DeregisterAccount(input: CallInput = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeregisterAccount", "POST", "/account/deregisterAccount", input, options);
  }

  /** Removes the specified Amazon Web Services account as a delegated administrator for Audit Manager. */
  DeregisterOrganizationAdminAccount(input: CallInput = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeregisterOrganizationAdminAccount", "POST", "/account/deregisterOrganizationAdminAccount", input, options);
  }

  /** Disassociates an evidence folder from the specified assessment report in Audit Manager. */
  DisassociateAssessmentReportEvidenceFolder(input: CallInput & { pathParams: { assessmentId: string } }, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DisassociateAssessmentReportEvidenceFolder", "PUT", "/assessments/{assessmentId}/disassociateFromAssessmentReport", input, options);
  }

  /** Gets the registration status of an account in Audit Manager. */
  GetAccountStatus(input: CallInput = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("GetAccountStatus", "GET", "/account/status", input, options);
  }

  /** Gets the URL of an assessment report in Audit Manager. */
  GetAssessmentReportUrl(input: CallInput & { pathParams: { assessmentId: string; assessmentReportId: string } }, options?: RequestOptions): Promise<JsonObject> {
    return this.call("GetAssessmentReportUrl", "GET", "/assessments/{assessmentId}/reports/{assessmentReportId}/url", input, options);
  }

  /** Gets a list of changelogs from Audit Manager. */
  GetChangeLogs(input: CallInput & { pathParams: { assessmentId: string } }, options?: RequestOptions): Promise<JsonObject> {
    return this.call("GetChangeLogs", "GET", "/assessments/{assessmentId}/changelogs", input, options);
  }

  /** Gets a list of delegations from an audit owner to a delegate. */
  GetDelegations(input: CallInput = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("GetDelegations", "GET", "/delegations", input, options);
  }

  /** Gets information about a specified evidence item. */
  GetEvidence(input: CallInput & { pathParams: { assessmentId: string; controlSetId: string; evidenceFolderId: string; evidenceId: string } }, options?: RequestOptions): Promise<JsonObject> {
    return this.call("GetEvidence", "GET", "/assessments/{assessmentId}/controlSets/{controlSetId}/evidenceFolders/{evidenceFolderId}/evidence/{evidenceId}", input, options);
  }

  /** Gets all evidence from a specified evidence folder in Audit Manager. */
  GetEvidenceByEvidenceFolder(input: CallInput & { pathParams: { assessmentId: string; controlSetId: string; evidenceFolderId: string } }, options?: RequestOptions): Promise<JsonObject> {
    return this.call("GetEvidenceByEvidenceFolder", "GET", "/assessments/{assessmentId}/controlSets/{controlSetId}/evidenceFolders/{evidenceFolderId}/evidence", input, options);
  }

  /** Creates a presigned Amazon S3 URL that can be used to upload a file as manual evidence. */
  GetEvidenceFileUploadUrl(input: CallInput = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("GetEvidenceFileUploadUrl", "GET", "/evidenceFileUploadUrl#fileName", input, options);
  }

  /** Gets an evidence folder from a specified assessment in Audit Manager. */
  GetEvidenceFolder(input: CallInput & { pathParams: { assessmentId: string; controlSetId: string; evidenceFolderId: string } }, options?: RequestOptions): Promise<JsonObject> {
    return this.call("GetEvidenceFolder", "GET", "/assessments/{assessmentId}/controlSets/{controlSetId}/evidenceFolders/{evidenceFolderId}", input, options);
  }

  /** Gets the evidence folders from a specified assessment in Audit Manager. */
  GetEvidenceFoldersByAssessment(input: CallInput & { pathParams: { assessmentId: string } }, options?: RequestOptions): Promise<JsonObject> {
    return this.call("GetEvidenceFoldersByAssessment", "GET", "/assessments/{assessmentId}/evidenceFolders", input, options);
  }

  /** Gets a list of evidence folders associated with a specified control in an Audit Manager assessment. */
  GetEvidenceFoldersByAssessmentControl(input: CallInput & { pathParams: { assessmentId: string; controlSetId: string; controlId: string } }, options?: RequestOptions): Promise<JsonObject> {
    return this.call("GetEvidenceFoldersByAssessmentControl", "GET", "/assessments/{assessmentId}/evidenceFolders-by-assessment-control/{controlSetId}/{controlId}", input, options);
  }

  /** Gets the latest analytics data for all your current active assessments. */
  GetInsights(input: CallInput = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("GetInsights", "GET", "/insights", input, options);
  }

  /** Gets the latest analytics data for a specific active assessment. */
  GetInsightsByAssessment(input: CallInput & { pathParams: { assessmentId: string } }, options?: RequestOptions): Promise<JsonObject> {
    return this.call("GetInsightsByAssessment", "GET", "/insights/assessments/{assessmentId}", input, options);
  }

  /** Gets the name of the delegated Amazon Web Services administrator account for a specified organization. */
  GetOrganizationAdminAccount(input: CallInput = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("GetOrganizationAdminAccount", "GET", "/account/organizationAdminAccount", input, options);
  }

  /** Gets a list of all of the Amazon Web Services that you can choose to include in your assessment. */
  GetServicesInScope(input: CallInput = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("GetServicesInScope", "GET", "/services", input, options);
  }

  /** Gets the settings for a specified Amazon Web Services account. */
  GetSettings(input: CallInput & { pathParams: { attribute: string } }, options?: RequestOptions): Promise<JsonObject> {
    return this.call("GetSettings", "GET", "/settings/{attribute}", input, options);
  }

  /** Lists the latest analytics data for controls within a specific control domain and a specific active assessment. */
  ListAssessmentControlInsightsByControlDomain(input: CallInput = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListAssessmentControlInsightsByControlDomain", "GET", "/insights/controls-by-assessment#controlDomainId&assessmentId", input, options);
  }

  /** Returns a list of sent or received share requests for custom frameworks in Audit Manager. */
  ListAssessmentFrameworkShareRequests(input: CallInput = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListAssessmentFrameworkShareRequests", "GET", "/assessmentFrameworkShareRequests#requestType", input, options);
  }

  /** Returns a list of the frameworks that are available in the Audit Manager framework library. */
  ListAssessmentFrameworks(input: CallInput = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListAssessmentFrameworks", "GET", "/assessmentFrameworks#frameworkType", input, options);
  }

  /** Returns a list of assessment reports created in Audit Manager. */
  ListAssessmentReports(input: CallInput = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListAssessmentReports", "GET", "/assessmentReports", input, options);
  }

  /** Lists the latest analytics data for control domains across all of your active assessments. */
  ListControlDomainInsights(input: CallInput = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListControlDomainInsights", "GET", "/insights/control-domains", input, options);
  }

  /** Lists analytics data for control domains within a specified active assessment. */
  ListControlDomainInsightsByAssessment(input: CallInput = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListControlDomainInsightsByAssessment", "GET", "/insights/control-domains-by-assessment#assessmentId", input, options);
  }

  /** Lists the latest analytics data for controls within a specific control domain across all active assessments. */
  ListControlInsightsByControlDomain(input: CallInput = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListControlInsightsByControlDomain", "GET", "/insights/controls#controlDomainId", input, options);
  }

  /** Returns a list of controls from Audit Manager. */
  ListControls(input: CallInput = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListControls", "GET", "/controls#controlType", input, options);
  }

  /** Returns a list of keywords that are pre-mapped to the specified control data source. */
  ListKeywordsForDataSource(input: CallInput = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListKeywordsForDataSource", "GET", "/dataSourceKeywords#source", input, options);
  }

  /** Returns a list of all Audit Manager notifications. */
  ListNotifications(input: CallInput = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListNotifications", "GET", "/notifications", input, options);
  }

  /** Returns a list of tags for the specified resource in Audit Manager. */
  ListTagsForResource(input: CallInput & { pathParams: { resourceArn: string } }, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListTagsForResource", "GET", "/tags/{resourceArn}", input, options);
  }

  /** Tags the specified resource in Audit Manager. */
  TagResource(input: CallInput & { pathParams: { resourceArn: string } }, options?: RequestOptions): Promise<JsonObject> {
    return this.call("TagResource", "POST", "/tags/{resourceArn}", input, options);
  }

  /** Enables Audit Manager for the specified Amazon Web Services account. */
  RegisterAccount(input: CallInput = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("RegisterAccount", "POST", "/account/registerAccount", input, options);
  }

  /** Enables an Amazon Web Services account within the organization as the delegated administrator for Audit Manager. */
  RegisterOrganizationAdminAccount(input: CallInput = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("RegisterOrganizationAdminAccount", "POST", "/account/registerOrganizationAdminAccount", input, options);
  }

  /** Creates a share request for a custom framework in Audit Manager. */
  StartAssessmentFrameworkShare(input: CallInput & { pathParams: { frameworkId: string } }, options?: RequestOptions): Promise<JsonObject> {
    return this.call("StartAssessmentFrameworkShare", "POST", "/assessmentFrameworks/{frameworkId}/shareRequests", input, options);
  }

  /** Removes a tag from a resource in Audit Manager. */
  UntagResource(input: CallInput & { pathParams: { resourceArn: string } }, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UntagResource", "DELETE", "/tags/{resourceArn}#tagKeys", input, options);
  }

  /** Updates a control within an assessment in Audit Manager. */
  UpdateAssessmentControl(input: CallInput & { pathParams: { assessmentId: string; controlSetId: string; controlId: string } }, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateAssessmentControl", "PUT", "/assessments/{assessmentId}/controlSets/{controlSetId}/controls/{controlId}", input, options);
  }

  /** Updates the status of a control set in an Audit Manager assessment. */
  UpdateAssessmentControlSetStatus(input: CallInput & { pathParams: { assessmentId: string; controlSetId: string } }, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateAssessmentControlSetStatus", "PUT", "/assessments/{assessmentId}/controlSets/{controlSetId}/status", input, options);
  }

  /** Updates a share request for a custom framework in Audit Manager. */
  UpdateAssessmentFrameworkShare(input: CallInput & { pathParams: { requestId: string } }, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateAssessmentFrameworkShare", "PUT", "/assessmentFrameworkShareRequests/{requestId}", input, options);
  }

  /** Updates the status of an assessment in Audit Manager. */
  UpdateAssessmentStatus(input: CallInput & { pathParams: { assessmentId: string } }, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateAssessmentStatus", "PUT", "/assessments/{assessmentId}/status", input, options);
  }

  /** Updates Audit Manager settings for the current account. */
  UpdateSettings(input: CallInput = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateSettings", "PUT", "/settings", input, options);
  }

  /** Validates the integrity of an assessment report in Audit Manager. */
  ValidateAssessmentReportIntegrity(input: CallInput = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ValidateAssessmentReportIntegrity", "POST", "/assessmentReports/integrity", input, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: AuditManagerClientConfig = {}): AuditManagerClient {
  return new AuditManagerClient(config);
}
