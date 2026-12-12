/**
 * Public types of the Azure API Management API entity service SDK.
 * These declarations are type-only: they cost nothing in the bundle.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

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

/** Typed operation methods installed on {@link OrchidClient} from the endpoint table. */
export interface Operations {
  apiListByService(params: ServiceParams, list?: ListOptions, options?: RequestOptions): Promise<ApiCollection>;
  apiDelete(params: ApiParams, ifMatch: string, options?: RequestOptions): Promise<void>;
  apiGet(params: ApiParams, options?: RequestOptions): Promise<ApiContract>;
  apiGetEntityTag(params: ApiParams, options?: RequestOptions): Promise<EntityTag>;
  apiUpdate(params: ApiParams, body: ApiUpdateContract, ifMatch: string, options?: RequestOptions): Promise<void>;
  apiCreateOrUpdate(
    params: ApiParams,
    body: ApiCreateOrUpdateParameter,
    ifMatch?: string,
    options?: RequestOptions
  ): Promise<ApiContract>;
  apiDiagnosticListByService(
    params: ApiParams,
    list?: ListOptions,
    options?: RequestOptions
  ): Promise<DiagnosticCollection>;
  apiDiagnosticDelete(params: DiagnosticParams, ifMatch: string, options?: RequestOptions): Promise<void>;
  apiDiagnosticGet(params: DiagnosticParams, options?: RequestOptions): Promise<DiagnosticContract>;
  apiDiagnosticHead(params: DiagnosticParams, options?: RequestOptions): Promise<EntityTag>;
  apiDiagnosticUpdate(
    params: DiagnosticParams,
    body: DiagnosticContract,
    ifMatch: string,
    options?: RequestOptions
  ): Promise<void>;
  apiDiagnosticCreateOrUpdate(
    params: DiagnosticParams,
    body: DiagnosticContract,
    ifMatch?: string,
    options?: RequestOptions
  ): Promise<DiagnosticContract>;
  apiDiagnosticLoggerListByService(
    params: DiagnosticParams,
    list?: ListOptions,
    options?: RequestOptions
  ): Promise<LoggerCollection>;
  apiDiagnosticLoggerDelete(params: DiagnosticLoggerParams, options?: RequestOptions): Promise<void>;
  apiDiagnosticLoggerCheckEntityExists(
    params: DiagnosticLoggerParams,
    options?: RequestOptions
  ): Promise<EntityTag>;
  apiDiagnosticLoggerCreateOrUpdate(
    params: DiagnosticLoggerParams,
    options?: RequestOptions
  ): Promise<LoggerContract>;
  apiIssuesListByService(params: ApiParams, list?: ListOptions, options?: RequestOptions): Promise<IssueCollection>;
  apiIssueDelete(params: IssueParams, ifMatch: string, options?: RequestOptions): Promise<void>;
  apiIssueGet(params: IssueParams, options?: RequestOptions): Promise<IssueContract>;
  apiIssueHead(params: IssueParams, options?: RequestOptions): Promise<EntityTag>;
  apiIssueCreateOrUpdate(
    params: IssueParams,
    body: IssueContract,
    ifMatch?: string,
    options?: RequestOptions
  ): Promise<IssueContract>;
  apiIssueAttachmentsListByService(
    params: IssueParams,
    list?: ListOptions,
    options?: RequestOptions
  ): Promise<IssueAttachmentCollection>;
  apiIssueAttachmentDelete(
    params: IssueAttachmentParams,
    ifMatch: string,
    options?: RequestOptions
  ): Promise<void>;
  apiIssueAttachmentGet(
    params: IssueAttachmentParams,
    options?: RequestOptions
  ): Promise<IssueAttachmentContract>;
  apiIssuAttachmentHead(params: IssueAttachmentParams, options?: RequestOptions): Promise<EntityTag>;
  apiIssueAttachmentCreateOrUpdate(
    params: IssueAttachmentParams,
    body: IssueAttachmentContract,
    ifMatch?: string,
    options?: RequestOptions
  ): Promise<IssueAttachmentContract>;
  apiIssueCommentsListByService(
    params: IssueParams,
    list?: ListOptions,
    options?: RequestOptions
  ): Promise<IssueCommentCollection>;
  apiIssueCommentDelete(params: IssueCommentParams, ifMatch: string, options?: RequestOptions): Promise<void>;
  apiIssueCommentGet(params: IssueCommentParams, options?: RequestOptions): Promise<IssueCommentContract>;
  apiIssuCommentHead(params: IssueCommentParams, options?: RequestOptions): Promise<EntityTag>;
  apiIssueCommentCreateOrUpdate(
    params: IssueCommentParams,
    body: IssueCommentContract,
    ifMatch?: string,
    options?: RequestOptions
  ): Promise<IssueCommentContract>;
  apiOperationListByApi(
    params: ApiParams,
    list?: ListOptions,
    options?: RequestOptions
  ): Promise<OperationCollection>;
  apiOperationDelete(params: OperationParams, ifMatch: string, options?: RequestOptions): Promise<void>;
  apiOperationGet(params: OperationParams, options?: RequestOptions): Promise<OperationContract>;
  apiOperationGetEntityTag(params: OperationParams, options?: RequestOptions): Promise<EntityTag>;
  apiOperationUpdate(
    params: OperationParams,
    body: OperationUpdateContract,
    ifMatch: string,
    options?: RequestOptions
  ): Promise<void>;
  apiOperationCreateOrUpdate(
    params: OperationParams,
    body: OperationContract,
    options?: RequestOptions
  ): Promise<OperationContract>;
  apiOperationPolicyListByOperation(
    params: OperationParams,
    options?: RequestOptions
  ): Promise<PolicyCollection>;
  apiOperationPolicyDelete(
    params: OperationPolicyParams,
    ifMatch: string,
    options?: RequestOptions
  ): Promise<void>;
  apiOperationPolicyGet(params: OperationPolicyParams, options?: RequestOptions): Promise<PolicyView>;
  apiOperationPolicyGetEntityTag(
    params: OperationPolicyParams,
    options?: RequestOptions
  ): Promise<EntityTag>;
  apiOperationPolicyCreateOrUpdate(
    params: OperationPolicyParams,
    policy: PolicyContent,
    ifMatch: string,
    options?: RequestOptions
  ): Promise<PolicyContract>;
  apiPolicyListByApi(params: ApiParams, options?: RequestOptions): Promise<PolicyCollection>;
  apiPolicyDelete(params: ApiPolicyParams, ifMatch: string, options?: RequestOptions): Promise<void>;
  apiPolicyGet(params: ApiPolicyParams, options?: RequestOptions): Promise<PolicyView>;
  apiPolicyGetEntityTag(params: ApiPolicyParams, options?: RequestOptions): Promise<EntityTag>;
  apiPolicyCreateOrUpdate(
    params: ApiPolicyParams,
    policy: PolicyContent,
    ifMatch: string,
    options?: RequestOptions
  ): Promise<PolicyContract>;
  apiProductListByApis(
    params: ApiParams,
    list?: ListOptions,
    options?: RequestOptions
  ): Promise<ProductCollection>;
  apiReleaseList(params: ApiParams, list?: ListOptions, options?: RequestOptions): Promise<ApiReleaseCollection>;
  apiReleaseDelete(params: ReleaseParams, ifMatch: string, options?: RequestOptions): Promise<void>;
  apiReleaseGet(params: ReleaseParams, options?: RequestOptions): Promise<ApiReleaseContract>;
  apiReleaseUpdate(
    params: ReleaseParams,
    body: ApiReleaseContract,
    ifMatch: string,
    options?: RequestOptions
  ): Promise<void>;
  apiReleaseCreate(
    params: ReleaseParams,
    body: ApiReleaseContract,
    options?: RequestOptions
  ): Promise<ApiReleaseContract>;
  apiRevisionsList(
    params: ApiParams,
    list?: ListOptions,
    options?: RequestOptions
  ): Promise<ApiRevisionCollection>;
  apiSchemaListByApi(params: ApiParams, options?: RequestOptions): Promise<SchemaCollection>;
  apiSchemaDelete(params: SchemaParams, ifMatch: string, options?: RequestOptions): Promise<void>;
  apiSchemaGet(params: SchemaParams, options?: RequestOptions): Promise<SchemaContract>;
  apiSchemaGetEntityTag(params: SchemaParams, options?: RequestOptions): Promise<EntityTag>;
  apiSchemaCreateOrUpdate(
    params: SchemaParams,
    body: SchemaContract,
    ifMatch?: string,
    options?: RequestOptions
  ): Promise<SchemaContract>;
  apiListByTags(
    params: ServiceParams,
    list?: ListOptions,
    options?: RequestOptions
  ): Promise<TagResourceCollection>;
  apiExportGet(params: ApiParams, accept: ExportFormat, options?: RequestOptions): Promise<ApiExportResult>;
}
