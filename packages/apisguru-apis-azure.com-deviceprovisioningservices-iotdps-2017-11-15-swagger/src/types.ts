/** Public data types of the Azure IoT Hub Device Provisioning Service SDK. */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON object with arbitrary string keys. */
export type JsonRecord = Record<string, unknown>;

/** Display metadata of one Microsoft.Devices operation. */
export interface OperationDisplay {
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** One Microsoft.Devices REST API operation. */
export interface Operation {
  readonly name?: string;
  readonly display?: OperationDisplay;
}

/** Result of listing Microsoft.Devices operations. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** Input values for the name-availability operation. */
export interface OperationInputs {
  readonly name: string;
}

/** Description of provisioning service name availability. */
export interface NameAvailabilityInfo {
  readonly nameAvailable?: boolean;
  readonly reason?: "Invalid" | "AlreadyExists";
  readonly message?: string;
}

/** Service specific properties of a provisioning service. */
export interface IotDpsPropertiesDescription {
  readonly allocationPolicy?: "Hashed" | "GeoLatency" | "Static";
  readonly authorizationPolicies?: readonly SharedAccessSignatureAuthorizationRule[];
  readonly deviceProvisioningHostName?: string;
  readonly idScope?: string;
  readonly iotHubs?: readonly IotHubDefinitionDescription[];
  readonly provisioningState?: string;
  readonly serviceOperationsHostName?: string;
  readonly state?: string;
}

/** Description of an IoT hub linked to a provisioning service. */
export interface IotHubDefinitionDescription {
  readonly allocationWeight?: number;
  readonly applyAllocationPolicy?: boolean;
  readonly connectionString: string;
  readonly location: string;
  readonly name?: string;
}

/** SKU information of a provisioning service. */
export interface IotDpsSkuInfo {
  readonly capacity?: number;
  readonly name?: "S1";
  readonly tier?: string;
}

/** The description of a provisioning service. */
export interface ProvisioningServiceDescription {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: IotDpsPropertiesDescription;
  readonly sku?: IotDpsSkuInfo;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** List of provisioning service descriptions. */
export interface ProvisioningServiceDescriptionListResult {
  readonly value?: readonly ProvisioningServiceDescription[];
  readonly nextLink?: string;
}

/** A container holding only the tags for a resource. */
export interface TagsResource {
  readonly tags?: Record<string, string>;
}

/** The JSON-serialized X509 certificate. */
export interface CertificateBodyDescription {
  readonly certificate?: string;
}

/** Description of an X509 CA certificate. */
export interface CertificateProperties {
  readonly created?: string;
  readonly expiry?: string;
  readonly isVerified?: boolean;
  readonly subject?: string;
  readonly thumbprint?: string;
  readonly updated?: string;
}

/** The X509 certificate resource. */
export interface CertificateResponse {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: CertificateProperties;
  readonly type?: string;
}

/** The JSON-serialized array of certificate objects. */
export interface CertificateListDescription {
  readonly value?: readonly CertificateResponse[];
}

/** The JSON-serialized leaf certificate used for proof of possession. */
export interface VerificationCodeRequest {
  readonly certificate?: string;
}

/** Verification code response for a certificate. */
export interface VerificationCodeResponse {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: CertificateProperties & { readonly verificationCode?: string };
  readonly type?: string;
}

/** Rights granted by a shared access policy. */
export type AccessRightsDescription =
  | "ServiceConfig"
  | "EnrollmentRead"
  | "EnrollmentWrite"
  | "DeviceConnect"
  | "RegistrationStatusRead"
  | "RegistrationStatusWrite";

/** Description of a shared access key. */
export interface SharedAccessSignatureAuthorizationRule {
  readonly keyName: string;
  readonly primaryKey?: string;
  readonly rights: AccessRightsDescription;
  readonly secondaryKey?: string;
}

/** List of shared access keys. */
export interface SharedAccessSignatureAuthorizationRuleListResult {
  readonly value?: readonly SharedAccessSignatureAuthorizationRule[];
  readonly nextLink?: string;
}

/** Result of a long running operation. */
export interface AsyncOperationResult {
  readonly status?: string;
  readonly error?: JsonRecord;
}

/** Available SKUs of tier and units. */
export interface IotDpsSkuDefinition {
  readonly name?: "S1";
}

/** List of available SKUs. */
export interface IotDpsSkuDefinitionListResult {
  readonly value?: readonly IotDpsSkuDefinition[];
  readonly nextLink?: string;
}

/** Common error envelope returned by the provisioning service. */
export interface ErrorDetails {
  readonly Code?: string;
  readonly Details?: string;
  readonly HttpStatusCode?: string;
  readonly Message?: string;
}

/** Certificate metadata accepted as query parameters by certificate operations. */
export interface CertificateQuery {
  readonly name?: string;
  readonly rawBytes?: string;
  readonly isVerified?: boolean;
  readonly purpose?: "clientAuthentication" | "serverAuthentication";
  readonly created?: string;
  readonly lastUpdated?: string;
  readonly hasPrivateKey?: boolean;
  readonly nonce?: string;
}

/** Constructor options for the client. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /** Rotating credential source; refreshed once for concurrent callers. */
  tokenProvider?: () => Promise<string>;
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
  signal?: AbortSignal;
}

/** Path parameters identifying one provisioning service. */
export interface ServiceParams {
  subscriptionId: string;
  resourceGroupName: string;
  provisioningServiceName: string;
  apiVersion?: string;
}

/** Path parameters identifying one certificate of a provisioning service. */
export interface CertificateParams extends ServiceParams {
  certificateName: string;
  /** ETag sent as the `If-Match` header. */
  ifMatch?: string;
  /** Certificate metadata forwarded as `certificate.*` query parameters. */
  certificate?: CertificateQuery;
}

/** Options accepted by `Operations_List`. */
export interface OperationsListParams {
  apiVersion?: string;
}

/** Options accepted by the subscription-wide operations. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by the resource-group listing operation. */
export interface ResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by `IotDpsResource_GetOperationResult`. */
export interface OperationResultParams extends ServiceParams {
  operationId: string;
  asyncinfo: string;
}
