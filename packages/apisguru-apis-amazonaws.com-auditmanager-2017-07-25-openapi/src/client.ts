/**
 * Zero-dependency TypeScript SDK for the AWS Audit Manager API (2017-07-25).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation of
 * `specs/valid/apisguru-apis-amazonaws.com-auditmanager-2017-07-25-openapi.json`
 * appears once in the compact `ROUTES` table below; `SDK_ENDPOINTS` and the
 * client methods are both derived from it, so parity is structural.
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

/**
 * Compact route table: `<METHOD> <path template> <operationId>` per operation.
 * Query parameters are encoded as a trailing `#name&otherName` fragment.
 */
const ROUTES = [
  "PUT /assessments/{assessmentId}/associateToAssessmentReport AssociateAssessmentReportEvidenceFolder",
  "PUT /assessments/{assessmentId}/batchAssociateToAssessmentReport BatchAssociateAssessmentReportEvidence",
  "POST /assessments/{assessmentId}/delegations BatchCreateDelegationByAssessment",
  "PUT /assessments/{assessmentId}/delegations BatchDeleteDelegationByAssessment",
  "PUT /assessments/{assessmentId}/batchDisassociateFromAssessmentReport BatchDisassociateAssessmentReportEvidence",
  "POST /assessments/{assessmentId}/controlSets/{controlSetId}/controls/{controlId}/evidence BatchImportEvidenceToAssessmentControl",
  "POST /assessments CreateAssessment",
  "GET /assessments ListAssessments",
  "POST /assessmentFrameworks CreateAssessmentFramework",
  "POST /assessments/{assessmentId}/reports CreateAssessmentReport",
  "POST /controls CreateControl",
  "DELETE /assessments/{assessmentId} DeleteAssessment",
  "GET /assessments/{assessmentId} GetAssessment",
  "PUT /assessments/{assessmentId} UpdateAssessment",
  "DELETE /assessmentFrameworks/{frameworkId} DeleteAssessmentFramework",
  "GET /assessmentFrameworks/{frameworkId} GetAssessmentFramework",
  "PUT /assessmentFrameworks/{frameworkId} UpdateAssessmentFramework",
  "DELETE /assessmentFrameworkShareRequests/{requestId}#requestType DeleteAssessmentFrameworkShare",
  "DELETE /assessments/{assessmentId}/reports/{assessmentReportId} DeleteAssessmentReport",
  "DELETE /controls/{controlId} DeleteControl",
  "GET /controls/{controlId} GetControl",
  "PUT /controls/{controlId} UpdateControl",
  "POST /account/deregisterAccount DeregisterAccount",
  "POST /account/deregisterOrganizationAdminAccount DeregisterOrganizationAdminAccount",
  "PUT /assessments/{assessmentId}/disassociateFromAssessmentReport DisassociateAssessmentReportEvidenceFolder",
  "GET /account/status GetAccountStatus",
  "GET /assessments/{assessmentId}/reports/{assessmentReportId}/url GetAssessmentReportUrl",
  "GET /assessments/{assessmentId}/changelogs GetChangeLogs",
  "GET /delegations GetDelegations",
  "GET /assessments/{assessmentId}/controlSets/{controlSetId}/evidenceFolders/{evidenceFolderId}/evidence/{evidenceId} GetEvidence",
  "GET /assessments/{assessmentId}/controlSets/{controlSetId}/evidenceFolders/{evidenceFolderId}/evidence GetEvidenceByEvidenceFolder",
  "GET /evidenceFileUploadUrl#fileName GetEvidenceFileUploadUrl",
  "GET /assessments/{assessmentId}/controlSets/{controlSetId}/evidenceFolders/{evidenceFolderId} GetEvidenceFolder",
  "GET /assessments/{assessmentId}/evidenceFolders GetEvidenceFoldersByAssessment",
  "GET /assessments/{assessmentId}/evidenceFolders-by-assessment-control/{controlSetId}/{controlId} GetEvidenceFoldersByAssessmentControl",
  "GET /insights GetInsights",
  "GET /insights/assessments/{assessmentId} GetInsightsByAssessment",
  "GET /account/organizationAdminAccount GetOrganizationAdminAccount",
  "GET /services GetServicesInScope",
  "GET /settings/{attribute} GetSettings",
  "GET /insights/controls-by-assessment#controlDomainId&assessmentId ListAssessmentControlInsightsByControlDomain",
  "GET /assessmentFrameworkShareRequests#requestType ListAssessmentFrameworkShareRequests",
  "GET /assessmentFrameworks#frameworkType ListAssessmentFrameworks",
  "GET /assessmentReports ListAssessmentReports",
  "GET /insights/control-domains ListControlDomainInsights",
  "GET /insights/control-domains-by-assessment#assessmentId ListControlDomainInsightsByAssessment",
  "GET /insights/controls#controlDomainId ListControlInsightsByControlDomain",
  "GET /controls#controlType ListControls",
  "GET /dataSourceKeywords#source ListKeywordsForDataSource",
  "GET /notifications ListNotifications",
  "GET /tags/{resourceArn} ListTagsForResource",
  "POST /tags/{resourceArn} TagResource",
  "POST /account/registerAccount RegisterAccount",
  "POST /account/registerOrganizationAdminAccount RegisterOrganizationAdminAccount",
  "POST /assessmentFrameworks/{frameworkId}/shareRequests StartAssessmentFrameworkShare",
  "DELETE /tags/{resourceArn}#tagKeys UntagResource",
  "PUT /assessments/{assessmentId}/controlSets/{controlSetId}/controls/{controlId} UpdateAssessmentControl",
  "PUT /assessments/{assessmentId}/controlSets/{controlSetId}/status UpdateAssessmentControlSetStatus",
  "PUT /assessmentFrameworkShareRequests/{requestId} UpdateAssessmentFrameworkShare",
  "PUT /assessments/{assessmentId}/status UpdateAssessmentStatus",
  "PUT /settings UpdateSettings",
  "POST /assessmentReports/integrity ValidateAssessmentReportIntegrity",
] as const;

type Route = (typeof ROUTES)[number];
type RouteOperationId<R> = R extends `${string} ${string} ${infer Id}` ? Id : never;

/** Signature of every generated operation method. */
export type OperationMethod = (
  input?: CallInput,
  options?: RequestOptions
) => Promise<JsonObject>;

/** Generated methods of the client, keyed by operation id. */
export type AuditManagerOperations = {
  [K in RouteOperationId<Route>]: OperationMethod;
};

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map((route) => {
  const [method = "", path = "", operationId = ""] = route.split(" ");
  return { method, path, operationId };
});

export type SdkEndpoint = EndpointSpec;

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

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return 50 * (attempt + 1);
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
  const path = rawPath.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, name: string) => {
    const value = pathParams[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
  return { path, query: { ...queryParams } };
}

/**
 * Client for the AWS Audit Manager API.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place so each endpoint method stays a thin, typed
 * wrapper over a {@link ROUTES} entry.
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
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Dispatches one operation: path/query expansion, retries, timeouts, errors. */
  async call(
    operationId: string,
    method: string,
    template: string,
    input: CallInput = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    const { path, query } = buildRequestPath(template, input.pathParams, input.queryParams);
    const url = this.buildUrl(appendQuery(path, query));
    const payload = input.body === undefined ? undefined : JSON.stringify(input.body);
    const external = options?.signal ?? this.signal;

    for (let attempt = 0; ; attempt += 1) {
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
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new AuditManagerApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof AuditManagerApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
  }
}

/** The generated per-operation methods are merged into the client type. */
export interface AuditManagerClient extends AuditManagerOperations {}

/** Installs one thin method per {@link ROUTES} entry on the client prototype. */
const proto = AuditManagerClient.prototype as unknown as Record<string, OperationMethod>;
for (const route of ROUTES) {
  const [method = "", template = "", operationId = ""] = route.split(" ");
  proto[operationId] = function operation(
    this: AuditManagerClient,
    input: CallInput = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call(operationId, method, template, input, options);
  };
}

/** Creates a client with the given configuration. */
export function createClient(config: AuditManagerClientConfig = {}): AuditManagerClient {
  return new AuditManagerClient(config);
}
