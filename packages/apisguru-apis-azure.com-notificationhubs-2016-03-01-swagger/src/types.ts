/** Shared type surface of the Azure Notification Hubs SDK. */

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

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Access rights carried by a shared access authorization rule. */
export type AccessRights = "Manage" | "Send" | "Listen";

/** SKU name of a notification hub namespace. */
export type SkuName = "Free" | "Basic" | "Standard";

/** Namespace flavour reported by the resource provider. */
export type NamespaceType = "Messaging" | "NotificationHub";

/** The Sku description for a namespace. */
export interface Sku {
  readonly name: SkuName;
  readonly capacity?: number;
  readonly family?: string;
  readonly size?: string;
  readonly tier?: string;
}

/** Common Azure resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Properties of a namespace. */
export interface NamespaceProperties {
  readonly createdAt?: string;
  readonly critical?: boolean;
  readonly enabled?: boolean;
  readonly name?: string;
  readonly namespaceType?: NamespaceType;
  readonly provisioningState?: string;
  readonly region?: string;
  readonly scaleUnit?: string;
  readonly serviceBusEndpoint?: string;
  readonly status?: string;
  readonly subscriptionId?: string;
}

/** Description of a Namespace resource. */
export interface NamespaceResource extends Resource {
  readonly properties?: NamespaceProperties;
}

/** Parameters supplied to the CreateOrUpdate Namespace operation. */
export interface NamespaceCreateOrUpdateParameters extends Resource {
  readonly properties?: NamespaceProperties;
}

/** Parameters supplied to the Patch Namespace operation. */
export interface NamespacePatchParameters {
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
}

/** The response of the List Namespace operation. */
export interface NamespaceListResult {
  readonly nextLink?: string;
  readonly value?: readonly NamespaceResource[];
}

/** Parameters supplied to the Check Name Availability operation. */
export interface CheckAvailabilityParameters {
  readonly id?: string;
  readonly isAvailiable?: boolean;
  readonly location: string;
  readonly name: string;
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Description of a CheckAvailability resource. */
export interface CheckAvailabilityResult extends Resource {
  readonly isAvailiable?: boolean;
}

/** Shared access authorization rule properties. */
export interface SharedAccessAuthorizationRuleProperties {
  readonly rights?: readonly AccessRights[];
}

/** Description of a Namespace AuthorizationRule. */
export interface SharedAccessAuthorizationRuleResource extends Resource {
  readonly properties?: SharedAccessAuthorizationRuleProperties;
}

/** Parameters supplied to the CreateOrUpdate AuthorizationRule operation. */
export interface SharedAccessAuthorizationRuleCreateOrUpdateParameters extends Resource {
  readonly properties: SharedAccessAuthorizationRuleProperties;
}

/** The response of the List AuthorizationRules operation. */
export interface SharedAccessAuthorizationRuleListResult {
  readonly nextLink?: string;
  readonly value?: readonly SharedAccessAuthorizationRuleResource[];
}

/** Namespace/NotificationHub connection string bundle. */
export interface ResourceListKeys {
  readonly keyName?: string;
  readonly primaryConnectionString?: string;
  readonly primaryKey?: string;
  readonly secondaryConnectionString?: string;
  readonly secondaryKey?: string;
}

/** Namespace/NotificationHub regenerate keys request. */
export interface PolicykeyResource {
  readonly policyKey?: string;
}

/** Description of a NotificationHub AdmCredential. */
export interface AdmCredentialProperties {
  readonly authTokenUrl?: string;
  readonly clientId?: string;
  readonly clientSecret?: string;
}

/** Description of a NotificationHub AdmCredential wrapper. */
export interface AdmCredential {
  readonly properties?: AdmCredentialProperties;
}

/** Description of a NotificationHub ApnsCredential. */
export interface ApnsCredentialProperties {
  readonly apnsCertificate?: string;
  readonly certificateKey?: string;
  readonly endpoint?: string;
  readonly thumbprint?: string;
}

/** Description of a NotificationHub ApnsCredential wrapper. */
export interface ApnsCredential {
  readonly properties?: ApnsCredentialProperties;
}

/** Description of a NotificationHub BaiduCredential. */
export interface BaiduCredentialProperties {
  readonly baiduApiKey?: string;
  readonly baiduEndPoint?: string;
  readonly baiduSecretKey?: string;
}

/** Description of a NotificationHub BaiduCredential wrapper. */
export interface BaiduCredential {
  readonly properties?: BaiduCredentialProperties;
}

/** Description of a NotificationHub GcmCredential. */
export interface GcmCredentialProperties {
  readonly gcmEndpoint?: string;
  readonly googleApiKey?: string;
}

/** Description of a NotificationHub GcmCredential wrapper. */
export interface GcmCredential {
  readonly properties?: GcmCredentialProperties;
}

/** Description of a NotificationHub MpnsCredential. */
export interface MpnsCredentialProperties {
  readonly certificateKey?: string;
  readonly mpnsCertificate?: string;
  readonly thumbprint?: string;
}

/** Description of a NotificationHub MpnsCredential wrapper. */
export interface MpnsCredential {
  readonly properties?: MpnsCredentialProperties;
}

/** Description of a NotificationHub WnsCredential. */
export interface WnsCredentialProperties {
  readonly packageSid?: string;
  readonly secretKey?: string;
  readonly windowsLiveEndpoint?: string;
}

/** Description of a NotificationHub WnsCredential wrapper. */
export interface WnsCredential {
  readonly properties?: WnsCredentialProperties;
}

/** NotificationHub properties. */
export interface NotificationHubProperties {
  readonly admCredential?: AdmCredential;
  readonly apnsCredential?: ApnsCredential;
  readonly authorizationRules?: readonly SharedAccessAuthorizationRuleProperties[];
  readonly baiduCredential?: BaiduCredential;
  readonly gcmCredential?: GcmCredential;
  readonly mpnsCredential?: MpnsCredential;
  readonly name?: string;
  readonly registrationTtl?: string;
  readonly wnsCredential?: WnsCredential;
}

/** Parameters supplied to the CreateOrUpdate NotificationHub operation. */
export interface NotificationHubCreateOrUpdateParameters extends Resource {
  readonly properties: NotificationHubProperties;
}

/** Description of a NotificationHub Resource. */
export interface NotificationHubResource extends Resource {
  readonly properties?: NotificationHubProperties;
}

/** The response of the List NotificationHub operation. */
export interface NotificationHubListResult {
  readonly nextLink?: string;
  readonly value?: readonly NotificationHubResource[];
}

/** Description of NotificationHub PNS credentials. */
export interface PnsCredentialsProperties {
  readonly admCredential?: AdmCredential;
  readonly apnsCredential?: ApnsCredential;
  readonly baiduCredential?: BaiduCredential;
  readonly gcmCredential?: GcmCredential;
  readonly mpnsCredential?: MpnsCredential;
  readonly wnsCredential?: WnsCredential;
}

/** Description of a NotificationHub PNS Credentials resource. */
export interface PnsCredentialsResource extends Resource {
  readonly properties?: PnsCredentialsProperties;
}

/** Describes the format of an error response. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for the SDK client. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Azure subscription id used for `{subscriptionId}` path parameters. */
  subscriptionId?: string;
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
  /** Maximum accepted response body size in bytes (default 8 MiB). */
  maxResponseBytes?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
  readonly subscriptionId?: string;
}

/** Parameters identifying one namespace. */
export interface NamespaceParams {
  readonly resourceGroupName: string;
  readonly namespaceName: string;
}

/** Parameters identifying one namespace authorization rule. */
export interface NamespaceAuthorizationRuleParams extends NamespaceParams {
  readonly authorizationRuleName: string;
}

/** Parameters identifying one notification hub. */
export interface NotificationHubParams extends NamespaceParams {
  readonly notificationHubName: string;
}

/** Parameters identifying one notification hub authorization rule. */
export interface NotificationHubAuthorizationRuleParams extends NotificationHubParams {
  readonly authorizationRuleName: string;
}
