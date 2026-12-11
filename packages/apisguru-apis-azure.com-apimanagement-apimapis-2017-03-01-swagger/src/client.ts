/**
 * Zero-dependency TypeScript SDK for the Azure API Management API entity service
 * (`apisguru-apis-azure.com-apimanagement-apimapis-2017-03-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const APIS_PATH = `${SERVICE_BASE}/apis`;
const API_PATH = `${APIS_PATH}/{apiId}`;
const OPERATIONS_PATH = `${API_PATH}/operations`;
const OPERATION_PATH = `${OPERATIONS_PATH}/{operationId}`;
const OPERATION_POLICIES_PATH = `${OPERATION_PATH}/policies`;
const OPERATION_POLICY_PATH = `${OPERATION_POLICIES_PATH}/{policyId}`;
const API_POLICIES_PATH = `${API_PATH}/policies`;
const API_POLICY_PATH = `${API_POLICIES_PATH}/{policyId}`;
const API_DIAGNOSTICS_PATH = `${API_PATH}/diagnostics`;
const API_DIAGNOSTIC_PATH = `${API_DIAGNOSTICS_PATH}/{diagnosticId}`;
const API_DIAGNOSTIC_LOGGERS_PATH = `${API_DIAGNOSTIC_PATH}/loggers`;
const API_DIAGNOSTIC_LOGGER_PATH = `${API_DIAGNOSTIC_LOGGERS_PATH}/{loggerid}`;
const API_ISSUES_PATH = `${API_PATH}/issues`;
const API_ISSUE_PATH = `${API_ISSUES_PATH}/{issueId}`;
const API_ISSUE_ATTACHMENTS_PATH = `${API_ISSUE_PATH}/attachments`;
const API_ISSUE_ATTACHMENT_PATH = `${API_ISSUE_ATTACHMENTS_PATH}/{attachmentId}`;
const API_ISSUE_COMMENTS_PATH = `${API_ISSUE_PATH}/comments`;
const API_ISSUE_COMMENT_PATH = `${API_ISSUE_COMMENTS_PATH}/{commentId}`;
const API_RELEASES_PATH = `${API_PATH}/releases`;
const API_RELEASE_PATH = `${API_RELEASES_PATH}/{releaseId}`;
const API_REVISIONS_PATH = `${API_PATH}/revisions`;
const API_SCHEMAS_PATH = `${API_PATH}/schemas`;
const API_SCHEMA_PATH = `${API_SCHEMAS_PATH}/{schemaId}`;
const API_PRODUCTS_PATH = `${API_PATH}/products`;
const APIS_BY_TAGS_PATH = `${SERVICE_BASE}/apisByTags`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: APIS_PATH, operationId: "Api_ListByService" },
  { method: "DELETE", path: API_PATH, operationId: "Api_Delete" },
  { method: "GET", path: API_PATH, operationId: "Api_Get" },
  { method: "HEAD", path: API_PATH, operationId: "Api_GetEntityTag" },
  { method: "PATCH", path: API_PATH, operationId: "Api_Update" },
  { method: "PUT", path: API_PATH, operationId: "Api_CreateOrUpdate" },
  { method: "GET", path: API_DIAGNOSTICS_PATH, operationId: "ApiDiagnostic_ListByService" },
  { method: "DELETE", path: API_DIAGNOSTIC_PATH, operationId: "ApiDiagnostic_Delete" },
  { method: "GET", path: API_DIAGNOSTIC_PATH, operationId: "ApiDiagnostic_Get" },
  { method: "HEAD", path: API_DIAGNOSTIC_PATH, operationId: "ApiDiagnostic_Head" },
  { method: "PATCH", path: API_DIAGNOSTIC_PATH, operationId: "ApiDiagnostic_Update" },
  { method: "PUT", path: API_DIAGNOSTIC_PATH, operationId: "ApiDiagnostic_CreateOrUpdate" },
  { method: "GET", path: API_DIAGNOSTIC_LOGGERS_PATH, operationId: "ApiDiagnosticLogger_ListByService" },
  { method: "DELETE", path: API_DIAGNOSTIC_LOGGER_PATH, operationId: "ApiDiagnosticLogger_Delete" },
  {
    method: "HEAD",
    path: API_DIAGNOSTIC_LOGGER_PATH,
    operationId: "ApiDiagnosticLogger_CheckEntityExists",
  },
  { method: "PUT", path: API_DIAGNOSTIC_LOGGER_PATH, operationId: "ApiDiagnosticLogger_CreateOrUpdate" },
  { method: "GET", path: API_ISSUES_PATH, operationId: "ApiIssues_ListByService" },
  { method: "DELETE", path: API_ISSUE_PATH, operationId: "ApiIssue_Delete" },
  { method: "GET", path: API_ISSUE_PATH, operationId: "ApiIssue_Get" },
  { method: "HEAD", path: API_ISSUE_PATH, operationId: "ApiIssue_Head" },
  { method: "PUT", path: API_ISSUE_PATH, operationId: "ApiIssue_CreateOrUpdate" },
  { method: "GET", path: API_ISSUE_ATTACHMENTS_PATH, operationId: "ApiIssueAttachments_ListByService" },
  { method: "DELETE", path: API_ISSUE_ATTACHMENT_PATH, operationId: "ApiIssueAttachment_Delete" },
  { method: "GET", path: API_ISSUE_ATTACHMENT_PATH, operationId: "ApiIssueAttachment_Get" },
  { method: "HEAD", path: API_ISSUE_ATTACHMENT_PATH, operationId: "ApiIssuAttachment_Head" },
  { method: "PUT", path: API_ISSUE_ATTACHMENT_PATH, operationId: "ApiIssueAttachment_CreateOrUpdate" },
  { method: "GET", path: API_ISSUE_COMMENTS_PATH, operationId: "ApiIssueComments_ListByService" },
  { method: "DELETE", path: API_ISSUE_COMMENT_PATH, operationId: "ApiIssueComment_Delete" },
  { method: "GET", path: API_ISSUE_COMMENT_PATH, operationId: "ApiIssueComment_Get" },
  { method: "HEAD", path: API_ISSUE_COMMENT_PATH, operationId: "ApiIssuComment_Head" },
  { method: "PUT", path: API_ISSUE_COMMENT_PATH, operationId: "ApiIssueComment_CreateOrUpdate" },
  { method: "GET", path: OPERATIONS_PATH, operationId: "ApiOperation_ListByApi" },
  { method: "DELETE", path: OPERATION_PATH, operationId: "ApiOperation_Delete" },
  { method: "GET", path: OPERATION_PATH, operationId: "ApiOperation_Get" },
  { method: "HEAD", path: OPERATION_PATH, operationId: "ApiOperation_GetEntityTag" },
  { method: "PATCH", path: OPERATION_PATH, operationId: "ApiOperation_Update" },
  { method: "PUT", path: OPERATION_PATH, operationId: "ApiOperation_CreateOrUpdate" },
  { method: "GET", path: OPERATION_POLICIES_PATH, operationId: "ApiOperationPolicy_ListByOperation" },
  { method: "DELETE", path: OPERATION_POLICY_PATH, operationId: "ApiOperationPolicy_Delete" },
  { method: "GET", path: OPERATION_POLICY_PATH, operationId: "ApiOperationPolicy_Get" },
  { method: "HEAD", path: OPERATION_POLICY_PATH, operationId: "ApiOperationPolicy_GetEntityTag" },
  { method: "PUT", path: OPERATION_POLICY_PATH, operationId: "ApiOperationPolicy_CreateOrUpdate" },
  { method: "GET", path: API_POLICIES_PATH, operationId: "ApiPolicy_ListByApi" },
  { method: "DELETE", path: API_POLICY_PATH, operationId: "ApiPolicy_Delete" },
  { method: "GET", path: API_POLICY_PATH, operationId: "ApiPolicy_Get" },
  { method: "HEAD", path: API_POLICY_PATH, operationId: "ApiPolicy_GetEntityTag" },
  { method: "PUT", path: API_POLICY_PATH, operationId: "ApiPolicy_CreateOrUpdate" },
  { method: "GET", path: API_PRODUCTS_PATH, operationId: "ApiProduct_ListByApis" },
  { method: "GET", path: API_RELEASES_PATH, operationId: "ApiRelease_List" },
  { method: "DELETE", path: API_RELEASE_PATH, operationId: "ApiRelease_Delete" },
  { method: "GET", path: API_RELEASE_PATH, operationId: "ApiRelease_Get" },
  { method: "PATCH", path: API_RELEASE_PATH, operationId: "ApiRelease_Update" },
  { method: "PUT", path: API_RELEASE_PATH, operationId: "ApiRelease_Create" },
  { method: "GET", path: API_REVISIONS_PATH, operationId: "ApiRevisions_List" },
  { method: "GET", path: API_SCHEMAS_PATH, operationId: "ApiSchema_ListByApi" },
  { method: "DELETE", path: API_SCHEMA_PATH, operationId: "ApiSchema_Delete" },
  { method: "GET", path: API_SCHEMA_PATH, operationId: "ApiSchema_Get" },
  { method: "HEAD", path: API_SCHEMA_PATH, operationId: "ApiSchema_GetEntityTag" },
  { method: "PUT", path: API_SCHEMA_PATH, operationId: "ApiSchema_CreateOrUpdate" },
  { method: "GET", path: APIS_BY_TAGS_PATH, operationId: "Api_ListByTags" },
  { method: "GET", path: `${API_PATH}?export=true`, operationId: "ApiExport_Get" },
];

/** Protocol on which the operations in an API can be invoked. */
export type Protocol = "http" | "https";

/** Type of API. */
export type ApiType = "http" | "soap";

/** Status of an issue. */
export type IssueState = "proposed" | "open" | "removed" | "resolved" | "closed";

/** Format accepted by the API export operation. */
export type ExportFormat =
  | "application/vnd.swagger.link+json"
  | "application/vnd.sun.wadl.link+json"
  | "application/vnd.ms.wsdl.link+xml";

/** Format of the content when importing an API. */
export type ContentFormat =
  | "wadl-xml"
  | "wadl-link-json"
  | "swagger-json"
  | "swagger-link-json"
  | "wsdl"
  | "wsdl-link";

/** The Resource definition shared by every API Management entity. */
export interface ResourceContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** A paged collection returned by the list operations. */
export interface Paged<T> {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly T[];
}

/** API OAuth2 authentication settings. */
export interface OAuth2AuthenticationSettingsContract {
  readonly authorizationServerId?: string;
  readonly scope?: string;
}

/** API authentication settings. */
export interface AuthenticationSettingsContract {
  readonly oAuth2?: OAuth2AuthenticationSettingsContract;
}

/** Subscription key parameter names. */
export interface SubscriptionKeyParameterNamesContract {
  readonly header?: string;
  readonly query?: string;
}

/** Properties of an API version set. */
export interface ApiVersionSetContractProperties {
  readonly description?: string;
  readonly versionHeaderName?: string;
  readonly versionQueryName?: string;
  readonly displayName: string;
  readonly versioningScheme: "Segment" | "Query" | "Header";
}

/** Api Version Set Contract details. */
export interface ApiVersionSetContract extends ResourceContract {
  readonly properties?: ApiVersionSetContractProperties;
}

/** API entity properties. */
export interface ApiProperties {
  readonly apiRevision?: string;
  readonly apiVersion?: string;
  readonly apiVersionSetId?: string;
  readonly authenticationSettings?: AuthenticationSettingsContract;
  readonly description?: string;
  readonly isCurrent?: boolean;
  readonly isOnline?: boolean;
  readonly subscriptionKeyParameterNames?: SubscriptionKeyParameterNamesContract;
  readonly type?: ApiType;
  readonly apiVersionSet?: ApiVersionSetContract;
  readonly displayName?: string;
  readonly path?: string;
  readonly protocols?: readonly Protocol[];
  readonly serviceUrl?: string;
}

/** API details. */
export interface ApiContract extends ResourceContract {
  readonly properties?: ApiProperties;
}

/** Paged API list representation. */
export type ApiCollection = Paged<ApiContract>;

/** API update contract details. */
export interface ApiUpdateContract {
  readonly properties?: ApiProperties;
}

/** Criteria to limit the import of a WSDL document. */
export interface WsdlSelector {
  readonly wsdlEndpointName?: string;
  readonly wsdlServiceName?: string;
}

/** Api Create or Update Properties. */
export interface ApiCreateOrUpdateProperties extends ApiProperties {
  readonly contentFormat?: ContentFormat;
  readonly contentValue?: string;
  readonly wsdlSelector?: WsdlSelector;
}

/** API Create or Update Parameters. */
export interface ApiCreateOrUpdateParameter {
  readonly properties?: ApiCreateOrUpdateProperties;
}

/** API export result with a link to the exported document. */
export interface ApiExportResult {
  readonly link?: string;
}

/** Diagnostic entity properties. */
export interface DiagnosticContractProperties {
  readonly enabled: boolean;
}

/** Diagnostic details. */
export interface DiagnosticContract extends ResourceContract {
  readonly properties?: DiagnosticContractProperties;
}

/** Paged Diagnostic list representation. */
export type DiagnosticCollection = Paged<DiagnosticContract>;

/** Logger entity properties. */
export interface LoggerContractProperties {
  readonly credentials: Readonly<Record<string, string>>;
  readonly description?: string;
  readonly isBuffered?: boolean;
  readonly loggerType: "azureEventHub" | "applicationInsights";
  readonly sampling?: { readonly properties?: Readonly<Record<string, unknown>> };
}

/** Logger details. */
export interface LoggerContract extends ResourceContract {
  readonly properties?: LoggerContractProperties;
}

/** Paged Logger list representation. */
export type LoggerCollection = Paged<LoggerContract>;

/** Issue contract properties. */
export interface IssueContractProperties {
  readonly apiId?: string;
  readonly createdDate?: string;
  readonly description: string;
  readonly state?: IssueState;
  readonly title: string;
  readonly userId: string;
}

/** Issue Contract details. */
export interface IssueContract extends ResourceContract {
  readonly properties?: IssueContractProperties;
}

/** Paged Issue list representation. */
export type IssueCollection = Paged<IssueContract>;

/** Issue Attachment contract properties. */
export interface IssueAttachmentContractProperties {
  readonly content: string;
  readonly contentFormat: string;
  readonly title: string;
}

/** Issue Attachment Contract details. */
export interface IssueAttachmentContract extends ResourceContract {
  readonly properties?: IssueAttachmentContractProperties;
}

/** Paged Issue Attachment list representation. */
export type IssueAttachmentCollection = Paged<IssueAttachmentContract>;

/** Issue Comment contract properties. */
export interface IssueCommentContractProperties {
  readonly createdDate?: string;
  readonly text: string;
  readonly userId: string;
}

/** Issue Comment Contract details. */
export interface IssueCommentContract extends ResourceContract {
  readonly properties?: IssueCommentContractProperties;
}

/** Paged Issue Comment list representation. */
export type IssueCommentCollection = Paged<IssueCommentContract>;

/** Operation parameters details. */
export interface ParameterContract {
  readonly defaultValue?: string;
  readonly description?: string;
  readonly name: string;
  readonly required?: boolean;
  readonly type: string;
  readonly values?: readonly string[];
}

/** Operation request/response representation details. */
export interface RepresentationContract {
  readonly contentType: string;
  readonly formParameters?: readonly ParameterContract[];
  readonly sample?: string;
  readonly schemaId?: string;
  readonly typeName?: string;
}

/** Operation request details. */
export interface RequestContract {
  readonly description?: string;
  readonly headers?: readonly ParameterContract[];
  readonly queryParameters?: readonly ParameterContract[];
  readonly representations?: readonly RepresentationContract[];
}

/** Operation response details. */
export interface ResponseContract {
  readonly description?: string;
  readonly headers?: readonly ParameterContract[];
  readonly representations?: readonly RepresentationContract[];
  readonly statusCode: number;
}

/** Api Operation Entity Base Contract details. */
export interface OperationEntityBaseContract {
  readonly description?: string;
  readonly policies?: string;
  readonly request?: RequestContract;
  readonly responses?: readonly ResponseContract[];
  readonly templateParameters?: readonly ParameterContract[];
}

/** Operation Contract Properties. */
export interface OperationContractProperties extends OperationEntityBaseContract {
  readonly displayName: string;
  readonly method: string;
  readonly urlTemplate: string;
}

/** Api Operation details. */
export interface OperationContract extends ResourceContract {
  readonly properties?: OperationContractProperties;
}

/** Api Operation Update Contract details. */
export interface OperationUpdateContract {
  readonly properties?: Partial<OperationContractProperties>;
}

/** Paged Operation list representation. */
export type OperationCollection = Paged<OperationContract>;

/** Policy contract Properties. */
export interface PolicyContractProperties {
  readonly policyContent: string;
}

/** Policy Contract details. */
export interface PolicyContract extends ResourceContract {
  readonly properties?: PolicyContractProperties;
}

/** The response of the list policy operation. */
export type PolicyCollection = Paged<PolicyContract>;

/** Raw policy document text as returned by the policy GET operations. */
export type PolicyView = string;

/** Product Entity Base Parameters. */
export interface ProductEntityBaseParameters {
  readonly approvalRequired?: boolean;
  readonly description?: string;
  readonly state?: "notPublished" | "published";
  readonly subscriptionRequired?: boolean;
  readonly subscriptionsLimit?: number;
  readonly terms?: string;
}

/** Product profile. */
export interface ProductContractProperties extends ProductEntityBaseParameters {
  readonly displayName: string;
}

/** Product details. */
export interface ProductContract extends ResourceContract {
  readonly properties?: ProductContractProperties;
}

/** Paged Products list representation. */
export type ProductCollection = Paged<ProductContract>;

/** API Release details. */
export interface ApiReleaseContractProperties {
  readonly apiId?: string;
  readonly createdDateTime?: string;
  readonly notes?: string;
  readonly updatedDateTime?: string;
}

/** Api Release details. */
export interface ApiReleaseContract extends ResourceContract {
  readonly properties?: ApiReleaseContractProperties;
}

/** Paged Api Release list representation. */
export type ApiReleaseCollection = Paged<ApiReleaseContract>;

/** Summary of revision metadata. */
export interface ApiRevisionContractProperties {
  readonly apiId?: string;
  readonly apiRevision?: string;
  readonly createdDateTime?: string;
  readonly description?: string;
  readonly isCurrent?: boolean;
  readonly isOnline?: boolean;
  readonly privateUrl?: string;
  readonly updatedDateTime?: string;
}

/** Api Revision details. */
export interface ApiRevisionContract extends ResourceContract {
  readonly properties?: ApiRevisionContractProperties;
}

/** Paged Api Revision list representation. */
export type ApiRevisionCollection = Paged<ApiRevisionContract>;

/** Schema Document Properties. */
export interface SchemaDocumentProperties {
  readonly value?: string;
}

/** Schema contract Properties. */
export interface SchemaContractProperties {
  readonly contentType: string;
  readonly document?: SchemaDocumentProperties;
}

/** Schema Contract details. */
export interface SchemaContract extends ResourceContract {
  readonly properties?: SchemaContractProperties;
}

/** The response of the list schema operation. */
export type SchemaCollection = Paged<SchemaContract>;

/** Contract details for an entity associated with a tag. */
export interface TagResourceContract extends ResourceContract {
  readonly properties?: {
    readonly api?: ApiContract;
    readonly operation?: OperationContract;
    readonly product?: ProductContract;
    readonly tag?: ResourceContract & { readonly properties?: { readonly displayName?: string } };
  };
}

/** Paged Tag list representation. */
export type TagResourceCollection = Paged<TagResourceContract>;

/** Error Field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error Body contract. */
export interface ErrorBodyContract {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Parameters shared by every service-scoped route. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters for the API entity routes. */
export interface ApiParams extends ServiceParams {
  readonly apiId: string;
}

/** Parameters for the API operation routes. */
export interface OperationParams extends ApiParams {
  readonly operationId: string;
}

/** Parameters for the API operation policy routes. */
export interface OperationPolicyParams extends OperationParams {
  readonly policyId: string;
}

/** Parameters for the API policy routes. */
export interface ApiPolicyParams extends ApiParams {
  readonly policyId: string;
}

/** Parameters for the API diagnostic routes. */
export interface DiagnosticParams extends ApiParams {
  readonly diagnosticId: string;
}

/** Parameters for the API diagnostic logger routes. */
export interface DiagnosticLoggerParams extends DiagnosticParams {
  readonly loggerid: string;
}

/** Parameters for the API issue routes. */
export interface IssueParams extends ApiParams {
  readonly issueId: string;
}

/** Parameters for the API issue attachment routes. */
export interface IssueAttachmentParams extends IssueParams {
  readonly attachmentId: string;
}

/** Parameters for the API issue comment routes. */
export interface IssueCommentParams extends IssueParams {
  readonly commentId: string;
}

/** Parameters for the API release routes. */
export interface ReleaseParams extends ApiParams {
  readonly releaseId: string;
}

/** Parameters for the API schema routes. */
export interface SchemaParams extends ApiParams {
  readonly schemaId: string;
}

/** OData paging parameters accepted by the list operations. */
export interface ListOptions {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}

/** Entity tag returned by the HEAD operations. */
export interface EntityTag {
  readonly etag?: string;
}

/** Policy payload accepted by the policy create/update operations. */
export type PolicyContent = string | PolicyContract;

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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-03-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const JSON_CONTENT_TYPE = "application/json";
const POLICY_CONTENT_TYPE = "application/vnd.ms-azure-apim.policy+xml";

type ResponseType = "json" | "text" | "tag" | "none";

interface RequestConfig {
  readonly pathParams?: Record<string, PathValue>;
  readonly query?: Record<string, QueryValue>;
  readonly headers?: Record<string, string>;
  readonly body?: unknown;
  readonly contentType?: string;
  readonly responseType?: ResponseType;
  readonly options: RequestOptions;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /[\r\n]/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function toPathParams(source: object): Record<string, PathValue> {
  const out: Record<string, PathValue> = {};
  for (const [key, value] of Object.entries(source)) {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    }
  }
  return out;
}

function listQuery(options: ListOptions): Record<string, QueryValue> {
  return { $filter: options.filter, $top: options.top, $skip: options.skip };
}

function safeParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Typed client for the Azure API Management API entity service.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const apis = await client.apiListByService({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * }, { apiVersion: "2017-03-01" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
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
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../apis` — lists all APIs of the API Management service instance. */
  apiListByService(params: ServiceParams, list: ListOptions = {}, options: RequestOptions = {}): Promise<ApiCollection> {
    return this.request<ApiCollection>("GET", APIS_PATH, {
      pathParams: toPathParams(params),
      query: { ...listQuery(list), expandApiVersionSet: undefined },
      options,
    });
  }

  /** `DELETE .../apis/{apiId}` — deletes the specified API. */
  async apiDelete(params: ApiParams, ifMatch: string, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", API_PATH, {
      pathParams: toPathParams(params),
      headers: { "If-Match": ifMatch },
      responseType: "none",
      options,
    });
  }

  /** `GET .../apis/{apiId}` — gets the details of the API specified by its identifier. */
  apiGet(params: ApiParams, options: RequestOptions = {}): Promise<ApiContract> {
    return this.request<ApiContract>("GET", API_PATH, { pathParams: toPathParams(params), options });
  }

  /** `HEAD .../apis/{apiId}` — gets the entity state (Etag) version of the API. */
  apiGetEntityTag(params: ApiParams, options: RequestOptions = {}): Promise<EntityTag> {
    return this.request<EntityTag>("HEAD", API_PATH, {
      pathParams: toPathParams(params),
      responseType: "tag",
      options,
    });
  }

  /** `PATCH .../apis/{apiId}` — updates the specified API. */
  async apiUpdate(
    params: ApiParams,
    body: ApiUpdateContract,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>("PATCH", API_PATH, {
      pathParams: toPathParams(params),
      headers: { "If-Match": ifMatch },
      body,
      responseType: "none",
      options,
    });
  }

  /** `PUT .../apis/{apiId}` — creates a new API or updates an existing one. */
  apiCreateOrUpdate(
    params: ApiParams,
    body: ApiCreateOrUpdateParameter,
    ifMatch?: string,
    options: RequestOptions = {}
  ): Promise<ApiContract> {
    return this.request<ApiContract>("PUT", API_PATH, {
      pathParams: toPathParams(params),
      headers: ifMatch === undefined ? undefined : { "If-Match": ifMatch },
      body,
      options,
    });
  }

  /** `GET .../apis/{apiId}/diagnostics` — lists all diagnostics of an API. */
  apiDiagnosticListByService(
    params: ApiParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<DiagnosticCollection> {
    return this.request<DiagnosticCollection>("GET", API_DIAGNOSTICS_PATH, {
      pathParams: toPathParams(params),
      query: listQuery(list),
      options,
    });
  }

  /** `DELETE .../diagnostics/{diagnosticId}` — deletes the specified Diagnostic from an API. */
  async apiDiagnosticDelete(
    params: DiagnosticParams,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>("DELETE", API_DIAGNOSTIC_PATH, {
      pathParams: toPathParams(params),
      headers: { "If-Match": ifMatch },
      responseType: "none",
      options,
    });
  }

  /** `GET .../diagnostics/{diagnosticId}` — gets the details of the Diagnostic for an API. */
  apiDiagnosticGet(params: DiagnosticParams, options: RequestOptions = {}): Promise<DiagnosticContract> {
    return this.request<DiagnosticContract>("GET", API_DIAGNOSTIC_PATH, {
      pathParams: toPathParams(params),
      options,
    });
  }

  /** `HEAD .../diagnostics/{diagnosticId}` — gets the entity state version of the Diagnostic. */
  apiDiagnosticHead(params: DiagnosticParams, options: RequestOptions = {}): Promise<EntityTag> {
    return this.request<EntityTag>("HEAD", API_DIAGNOSTIC_PATH, {
      pathParams: toPathParams(params),
      responseType: "tag",
      options,
    });
  }

  /** `PATCH .../diagnostics/{diagnosticId}` — updates the details of the Diagnostic for an API. */
  async apiDiagnosticUpdate(
    params: DiagnosticParams,
    body: DiagnosticContract,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>("PATCH", API_DIAGNOSTIC_PATH, {
      pathParams: toPathParams(params),
      headers: { "If-Match": ifMatch },
      body,
      responseType: "none",
      options,
    });
  }

  /** `PUT .../diagnostics/{diagnosticId}` — creates a new Diagnostic for an API or updates an existing one. */
  apiDiagnosticCreateOrUpdate(
    params: DiagnosticParams,
    body: DiagnosticContract,
    ifMatch?: string,
    options: RequestOptions = {}
  ): Promise<DiagnosticContract> {
    return this.request<DiagnosticContract>("PUT", API_DIAGNOSTIC_PATH, {
      pathParams: toPathParams(params),
      headers: ifMatch === undefined ? undefined : { "If-Match": ifMatch },
      body,
      options,
    });
  }

  /** `GET .../diagnostics/{diagnosticId}/loggers` — lists all loggers associated with the Diagnostic. */
  apiDiagnosticLoggerListByService(
    params: DiagnosticParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<LoggerCollection> {
    return this.request<LoggerCollection>("GET", API_DIAGNOSTIC_LOGGERS_PATH, {
      pathParams: toPathParams(params),
      query: listQuery(list),
      options,
    });
  }

  /** `DELETE .../diagnostics/{diagnosticId}/loggers/{loggerid}` — deletes a Logger from a Diagnostic. */
  async apiDiagnosticLoggerDelete(
    params: DiagnosticLoggerParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>("DELETE", API_DIAGNOSTIC_LOGGER_PATH, {
      pathParams: toPathParams(params),
      responseType: "none",
      options,
    });
  }

  /** `HEAD .../diagnostics/{diagnosticId}/loggers/{loggerid}` — checks that the logger is associated. */
  apiDiagnosticLoggerCheckEntityExists(
    params: DiagnosticLoggerParams,
    options: RequestOptions = {}
  ): Promise<EntityTag> {
    return this.request<EntityTag>("HEAD", API_DIAGNOSTIC_LOGGER_PATH, {
      pathParams: toPathParams(params),
      responseType: "tag",
      options,
    });
  }

  /** `PUT .../diagnostics/{diagnosticId}/loggers/{loggerid}` — attaches a logger to a diagnostic. */
  apiDiagnosticLoggerCreateOrUpdate(
    params: DiagnosticLoggerParams,
    options: RequestOptions = {}
  ): Promise<LoggerContract> {
    return this.request<LoggerContract>("PUT", API_DIAGNOSTIC_LOGGER_PATH, {
      pathParams: toPathParams(params),
      options,
    });
  }

  /** `GET .../apis/{apiId}/issues` — lists all issues associated with the specified API. */
  apiIssuesListByService(
    params: ApiParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<IssueCollection> {
    return this.request<IssueCollection>("GET", API_ISSUES_PATH, {
      pathParams: toPathParams(params),
      query: listQuery(list),
      options,
    });
  }

  /** `DELETE .../issues/{issueId}` — deletes the specified Issue from an API. */
  async apiIssueDelete(params: IssueParams, ifMatch: string, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", API_ISSUE_PATH, {
      pathParams: toPathParams(params),
      headers: { "If-Match": ifMatch },
      responseType: "none",
      options,
    });
  }

  /** `GET .../issues/{issueId}` — gets the details of the Issue for an API. */
  apiIssueGet(params: IssueParams, options: RequestOptions = {}): Promise<IssueContract> {
    return this.request<IssueContract>("GET", API_ISSUE_PATH, { pathParams: toPathParams(params), options });
  }

  /** `HEAD .../issues/{issueId}` — gets the entity state version of the Issue for an API. */
  apiIssueHead(params: IssueParams, options: RequestOptions = {}): Promise<EntityTag> {
    return this.request<EntityTag>("HEAD", API_ISSUE_PATH, {
      pathParams: toPathParams(params),
      responseType: "tag",
      options,
    });
  }

  /** `PUT .../issues/{issueId}` — creates a new Issue for an API or updates an existing one. */
  async apiIssueCreateOrUpdate(
    params: IssueParams,
    body: IssueContract,
    ifMatch?: string,
    options: RequestOptions = {}
  ): Promise<IssueContract> {
    return this.request<IssueContract>("PUT", API_ISSUE_PATH, {
      pathParams: toPathParams(params),
      headers: ifMatch === undefined ? undefined : { "If-Match": ifMatch },
      body,
      options,
    });
  }

  /** `GET .../issues/{issueId}/attachments` — lists all attachments for the Issue. */
  apiIssueAttachmentsListByService(
    params: IssueParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<IssueAttachmentCollection> {
    return this.request<IssueAttachmentCollection>("GET", API_ISSUE_ATTACHMENTS_PATH, {
      pathParams: toPathParams(params),
      query: listQuery(list),
      options,
    });
  }

  /** `DELETE .../attachments/{attachmentId}` — deletes the specified comment from an Issue. */
  async apiIssueAttachmentDelete(
    params: IssueAttachmentParams,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>("DELETE", API_ISSUE_ATTACHMENT_PATH, {
      pathParams: toPathParams(params),
      headers: { "If-Match": ifMatch },
      responseType: "none",
      options,
    });
  }

  /** `GET .../attachments/{attachmentId}` — gets the details of the issue Attachment. */
  apiIssueAttachmentGet(
    params: IssueAttachmentParams,
    options: RequestOptions = {}
  ): Promise<IssueAttachmentContract> {
    return this.request<IssueAttachmentContract>("GET", API_ISSUE_ATTACHMENT_PATH, {
      pathParams: toPathParams(params),
      options,
    });
  }

  /** `HEAD .../attachments/{attachmentId}` — gets the entity state version of the attachment. */
  apiIssuAttachmentHead(params: IssueAttachmentParams, options: RequestOptions = {}): Promise<EntityTag> {
    return this.request<EntityTag>("HEAD", API_ISSUE_ATTACHMENT_PATH, {
      pathParams: toPathParams(params),
      responseType: "tag",
      options,
    });
  }

  /** `PUT .../attachments/{attachmentId}` — creates a new Attachment for the Issue. */
  apiIssueAttachmentCreateOrUpdate(
    params: IssueAttachmentParams,
    body: IssueAttachmentContract,
    ifMatch?: string,
    options: RequestOptions = {}
  ): Promise<IssueAttachmentContract> {
    return this.request<IssueAttachmentContract>("PUT", API_ISSUE_ATTACHMENT_PATH, {
      pathParams: toPathParams(params),
      headers: ifMatch === undefined ? undefined : { "If-Match": ifMatch },
      body,
      options,
    });
  }

  /** `GET .../issues/{issueId}/comments` — lists all comments for the Issue. */
  apiIssueCommentsListByService(
    params: IssueParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<IssueCommentCollection> {
    return this.request<IssueCommentCollection>("GET", API_ISSUE_COMMENTS_PATH, {
      pathParams: toPathParams(params),
      query: listQuery(list),
      options,
    });
  }

  /** `DELETE .../comments/{commentId}` — deletes the specified comment from an Issue. */
  async apiIssueCommentDelete(
    params: IssueCommentParams,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>("DELETE", API_ISSUE_COMMENT_PATH, {
      pathParams: toPathParams(params),
      headers: { "If-Match": ifMatch },
      responseType: "none",
      options,
    });
  }

  /** `GET .../comments/{commentId}` — gets the details of the issue Comment. */
  apiIssueCommentGet(params: IssueCommentParams, options: RequestOptions = {}): Promise<IssueCommentContract> {
    return this.request<IssueCommentContract>("GET", API_ISSUE_COMMENT_PATH, {
      pathParams: toPathParams(params),
      options,
    });
  }

  /** `HEAD .../comments/{commentId}` — gets the entity state version of the issue Comment. */
  apiIssuCommentHead(params: IssueCommentParams, options: RequestOptions = {}): Promise<EntityTag> {
    return this.request<EntityTag>("HEAD", API_ISSUE_COMMENT_PATH, {
      pathParams: toPathParams(params),
      responseType: "tag",
      options,
    });
  }

  /** `PUT .../comments/{commentId}` — creates a new Comment for the Issue or updates an existing one. */
  apiIssueCommentCreateOrUpdate(
    params: IssueCommentParams,
    body: IssueCommentContract,
    ifMatch?: string,
    options: RequestOptions = {}
  ): Promise<IssueCommentContract> {
    return this.request<IssueCommentContract>("PUT", API_ISSUE_COMMENT_PATH, {
      pathParams: toPathParams(params),
      headers: ifMatch === undefined ? undefined : { "If-Match": ifMatch },
      body,
      options,
    });
  }

  /** `GET .../apis/{apiId}/operations` — lists the operations for the specified API. */
  apiOperationListByApi(
    params: ApiParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<OperationCollection> {
    return this.request<OperationCollection>("GET", OPERATIONS_PATH, {
      pathParams: toPathParams(params),
      query: listQuery(list),
      options,
    });
  }

  /** `DELETE .../operations/{operationId}` — deletes the specified operation. */
  async apiOperationDelete(params: OperationParams, ifMatch: string, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", OPERATION_PATH, {
      pathParams: toPathParams(params),
      headers: { "If-Match": ifMatch },
      responseType: "none",
      options,
    });
  }

  /** `GET .../operations/{operationId}` — gets the details of the API Operation. */
  apiOperationGet(params: OperationParams, options: RequestOptions = {}): Promise<OperationContract> {
    return this.request<OperationContract>("GET", OPERATION_PATH, {
      pathParams: toPathParams(params),
      options,
    });
  }

  /** `HEAD .../operations/{operationId}` — gets the entity state version of the operation. */
  apiOperationGetEntityTag(params: OperationParams, options: RequestOptions = {}): Promise<EntityTag> {
    return this.request<EntityTag>("HEAD", OPERATION_PATH, {
      pathParams: toPathParams(params),
      responseType: "tag",
      options,
    });
  }

  /** `PATCH .../operations/{operationId}` — updates the details of the operation. */
  async apiOperationUpdate(
    params: OperationParams,
    body: OperationUpdateContract,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>("PATCH", OPERATION_PATH, {
      pathParams: toPathParams(params),
      headers: { "If-Match": ifMatch },
      body,
      responseType: "none",
      options,
    });
  }

  /** `PUT .../operations/{operationId}` — creates a new operation or updates an existing one. */
  apiOperationCreateOrUpdate(
    params: OperationParams,
    body: OperationContract,
    options: RequestOptions = {}
  ): Promise<OperationContract> {
    return this.request<OperationContract>("PUT", OPERATION_PATH, {
      pathParams: toPathParams(params),
      body,
      options,
    });
  }

  /** `GET .../operations/{operationId}/policies` — lists the policy configuration of the operation. */
  apiOperationPolicyListByOperation(
    params: OperationParams,
    options: RequestOptions = {}
  ): Promise<PolicyCollection> {
    return this.request<PolicyCollection>("GET", OPERATION_POLICIES_PATH, {
      pathParams: toPathParams(params),
      options,
    });
  }

  /** `DELETE .../operations/{operationId}/policies/{policyId}` — deletes the operation policy. */
  async apiOperationPolicyDelete(
    params: OperationPolicyParams,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>("DELETE", OPERATION_POLICY_PATH, {
      pathParams: toPathParams(params),
      headers: { "If-Match": ifMatch },
      responseType: "none",
      options,
    });
  }

  /** `GET .../operations/{operationId}/policies/{policyId}` — gets the operation policy. */
  apiOperationPolicyGet(params: OperationPolicyParams, options: RequestOptions = {}): Promise<PolicyView> {
    return this.request<PolicyView>("GET", OPERATION_POLICY_PATH, {
      pathParams: toPathParams(params),
      responseType: "text",
      options,
    });
  }

  /** `HEAD .../operations/{operationId}/policies/{policyId}` — gets the operation policy entity tag. */
  apiOperationPolicyGetEntityTag(
    params: OperationPolicyParams,
    options: RequestOptions = {}
  ): Promise<EntityTag> {
    return this.request<EntityTag>("HEAD", OPERATION_POLICY_PATH, {
      pathParams: toPathParams(params),
      responseType: "tag",
      options,
    });
  }

  /** `PUT .../operations/{operationId}/policies/{policyId}` — creates or updates the operation policy. */
  apiOperationPolicyCreateOrUpdate(
    params: OperationPolicyParams,
    policy: PolicyContent,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<PolicyContract> {
    return this.request<PolicyContract>("PUT", OPERATION_POLICY_PATH, {
      pathParams: toPathParams(params),
      headers: { "If-Match": ifMatch },
      body: policy,
      contentType: typeof policy === "string" ? POLICY_CONTENT_TYPE : JSON_CONTENT_TYPE,
      options,
    });
  }

  /** `GET .../apis/{apiId}/policies` — gets the policy configuration at the API level. */
  apiPolicyListByApi(params: ApiParams, options: RequestOptions = {}): Promise<PolicyCollection> {
    return this.request<PolicyCollection>("GET", API_POLICIES_PATH, {
      pathParams: toPathParams(params),
      options,
    });
  }

  /** `DELETE .../apis/{apiId}/policies/{policyId}` — deletes the API policy configuration. */
  async apiPolicyDelete(params: ApiPolicyParams, ifMatch: string, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", API_POLICY_PATH, {
      pathParams: toPathParams(params),
      headers: { "If-Match": ifMatch },
      responseType: "none",
      options,
    });
  }

  /** `GET .../apis/{apiId}/policies/{policyId}` — gets the API policy. */
  apiPolicyGet(params: ApiPolicyParams, options: RequestOptions = {}): Promise<PolicyView> {
    return this.request<PolicyView>("GET", API_POLICY_PATH, {
      pathParams: toPathParams(params),
      responseType: "text",
      options,
    });
  }

  /** `HEAD .../apis/{apiId}/policies/{policyId}` — gets the API policy entity tag. */
  apiPolicyGetEntityTag(params: ApiPolicyParams, options: RequestOptions = {}): Promise<EntityTag> {
    return this.request<EntityTag>("HEAD", API_POLICY_PATH, {
      pathParams: toPathParams(params),
      responseType: "tag",
      options,
    });
  }

  /** `PUT .../apis/{apiId}/policies/{policyId}` — creates or updates the API policy configuration. */
  apiPolicyCreateOrUpdate(
    params: ApiPolicyParams,
    policy: PolicyContent,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<PolicyContract> {
    return this.request<PolicyContract>("PUT", API_POLICY_PATH, {
      pathParams: toPathParams(params),
      headers: { "If-Match": ifMatch },
      body: policy,
      contentType: typeof policy === "string" ? POLICY_CONTENT_TYPE : JSON_CONTENT_TYPE,
      options,
    });
  }

  /** `GET .../apis/{apiId}/products` — lists all products the API is part of. */
  apiProductListByApis(
    params: ApiParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<ProductCollection> {
    return this.request<ProductCollection>("GET", API_PRODUCTS_PATH, {
      pathParams: toPathParams(params),
      query: listQuery(list),
      options,
    });
  }

  /** `GET .../apis/{apiId}/releases` — lists all releases of an API. */
  apiReleaseList(params: ApiParams, list: ListOptions = {}, options: RequestOptions = {}): Promise<ApiReleaseCollection> {
    return this.request<ApiReleaseCollection>("GET", API_RELEASES_PATH, {
      pathParams: toPathParams(params),
      query: listQuery(list),
      options,
    });
  }

  /** `DELETE .../releases/{releaseId}` — deletes the specified release in the API. */
  async apiReleaseDelete(params: ReleaseParams, ifMatch: string, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", API_RELEASE_PATH, {
      pathParams: toPathParams(params),
      headers: { "If-Match": ifMatch },
      responseType: "none",
      options,
    });
  }

  /** `GET .../releases/{releaseId}` — returns the details of an API release. */
  apiReleaseGet(params: ReleaseParams, options: RequestOptions = {}): Promise<ApiReleaseContract> {
    return this.request<ApiReleaseContract>("GET", API_RELEASE_PATH, {
      pathParams: toPathParams(params),
      options,
    });
  }

  /** `PATCH .../releases/{releaseId}` — updates the details of the release of the API. */
  async apiReleaseUpdate(
    params: ReleaseParams,
    body: ApiReleaseContract,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>("PATCH", API_RELEASE_PATH, {
      pathParams: toPathParams(params),
      headers: { "If-Match": ifMatch },
      body,
      responseType: "none",
      options,
    });
  }

  /** `PUT .../releases/{releaseId}` — creates a new Release for the API. */
  apiReleaseCreate(
    params: ReleaseParams,
    body: ApiReleaseContract,
    options: RequestOptions = {}
  ): Promise<ApiReleaseContract> {
    return this.request<ApiReleaseContract>("PUT", API_RELEASE_PATH, {
      pathParams: toPathParams(params),
      body,
      options,
    });
  }

  /** `GET .../apis/{apiId}/revisions` — lists all revisions of an API. */
  apiRevisionsList(
    params: ApiParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<ApiRevisionCollection> {
    return this.request<ApiRevisionCollection>("GET", API_REVISIONS_PATH, {
      pathParams: toPathParams(params),
      query: listQuery(list),
      options,
    });
  }

  /** `GET .../apis/{apiId}/schemas` — gets the schema configuration at the API level. */
  apiSchemaListByApi(params: ApiParams, options: RequestOptions = {}): Promise<SchemaCollection> {
    return this.request<SchemaCollection>("GET", API_SCHEMAS_PATH, {
      pathParams: toPathParams(params),
      options,
    });
  }

  /** `DELETE .../schemas/{schemaId}` — deletes the schema configuration at the API level. */
  async apiSchemaDelete(params: SchemaParams, ifMatch: string, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", API_SCHEMA_PATH, {
      pathParams: toPathParams(params),
      headers: { "If-Match": ifMatch },
      responseType: "none",
      options,
    });
  }

  /** `GET .../schemas/{schemaId}` — gets the schema configuration at the API level. */
  apiSchemaGet(params: SchemaParams, options: RequestOptions = {}): Promise<SchemaContract> {
    return this.request<SchemaContract>("GET", API_SCHEMA_PATH, {
      pathParams: toPathParams(params),
      options,
    });
  }

  /** `HEAD .../schemas/{schemaId}` — gets the entity state version of the schema. */
  apiSchemaGetEntityTag(params: SchemaParams, options: RequestOptions = {}): Promise<EntityTag> {
    return this.request<EntityTag>("HEAD", API_SCHEMA_PATH, {
      pathParams: toPathParams(params),
      responseType: "tag",
      options,
    });
  }

  /** `PUT .../schemas/{schemaId}` — creates or updates the schema configuration for the API. */
  apiSchemaCreateOrUpdate(
    params: SchemaParams,
    body: SchemaContract,
    ifMatch?: string,
    options: RequestOptions = {}
  ): Promise<SchemaContract> {
    return this.request<SchemaContract>("PUT", API_SCHEMA_PATH, {
      pathParams: toPathParams(params),
      headers: ifMatch === undefined ? undefined : { "If-Match": ifMatch },
      body,
      options,
    });
  }

  /** `GET .../apisByTags` — lists a collection of APIs associated with tags. */
  apiListByTags(
    params: ServiceParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<TagResourceCollection> {
    return this.request<TagResourceCollection>("GET", APIS_BY_TAGS_PATH, {
      pathParams: toPathParams(params),
      query: listQuery(list),
      options,
    });
  }

  /** `GET .../apis/{apiId}?export=true` — exports the API definition to a storage blob link. */
  apiExportGet(
    params: ApiParams,
    accept: ExportFormat,
    options: RequestOptions = {}
  ): Promise<ApiExportResult> {
    return this.request<ApiExportResult>("GET", API_PATH, {
      pathParams: toPathParams(params),
      query: { export: "true" },
      headers: { Accept: accept },
      options,
    });
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(method: string, pathTemplate: string, config: RequestConfig): Promise<T> {
    const options = config.options;
    const responseType: ResponseType = config.responseType ?? "json";
    const url = this.buildUrl(pathTemplate, config.pathParams ?? {}, {
      ...(config.query ?? {}),
      "api-version": options.apiVersion ?? this.apiVersion,
    });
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
        if (responseType !== "tag") {
          headers.set("Accept", responseType === "text" ? "*/*" : JSON_CONTENT_TYPE);
        }
        for (const [key, value] of Object.entries(config.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        let body: string | undefined;
        if (config.body !== undefined) {
          const contentType = config.contentType ?? JSON_CONTENT_TYPE;
          headers.set("Content-Type", contentType);
          body = contentType === JSON_CONTENT_TYPE ? JSON.stringify(config.body) : String(config.body);
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });

        if (response.ok) {
          if (responseType === "tag") {
            return { etag: response.headers.get("ETag") ?? undefined } as T;
          }
          if (responseType === "none") {
            return undefined as T;
          }
          const text = await response.text();
          if (responseType === "text") {
            return text as T;
          }
          return (text.length === 0 ? undefined : JSON.parse(text)) as T;
        }

        const errorText = await response.text();
        const parsed = errorText.length === 0 ? undefined : safeParse(errorText);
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
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
