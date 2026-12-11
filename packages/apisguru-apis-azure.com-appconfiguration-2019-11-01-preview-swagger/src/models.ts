/**
 * Public data model of the Azure App Configuration SDK: the OpenAPI schemas as
 * TypeScript interfaces plus the shared error type.
 */

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** An Azure resource. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** The display information for a configuration store operation. */
export interface OperationDefinitionDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** The definition of a configuration store operation. */
export interface OperationDefinition {
  readonly display?: OperationDefinitionDisplay;
  readonly name?: string;
}

/** The result of a request to list configuration store operations. */
export interface OperationDefinitionListResult {
  readonly nextLink?: string;
  readonly value?: readonly OperationDefinition[];
}

/** Parameters used for checking whether a resource name is available. */
export interface CheckNameAvailabilityParameters {
  readonly name: string;
  readonly type: "Microsoft.AppConfiguration/configurationStores";
}

/** The result of a request to check the availability of a resource name. */
export interface NameAvailabilityStatus {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
}

/** Settings concerning key vault encryption for a configuration store. */
export interface KeyVaultProperties {
  readonly identityClientId?: string;
  readonly keyIdentifier?: string;
}

/** The encryption settings for a configuration store. */
export interface EncryptionProperties {
  readonly keyVaultProperties?: KeyVaultProperties;
}

/** The properties of a configuration store. */
export interface ConfigurationStoreProperties {
  readonly creationDate?: string;
  readonly encryption?: EncryptionProperties;
  readonly endpoint?: string;
  readonly provisioningState?: string;
}

/** The properties for updating a configuration store. */
export interface ConfigurationStorePropertiesUpdateParameters {
  readonly encryption?: EncryptionProperties;
}

/** A resource identity that is managed by the user of the service. */
export interface UserIdentity {
  readonly clientId?: string;
  readonly principalId?: string;
}

/** An identity that can be associated with a resource. */
export interface ResourceIdentity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type?: "None" | "SystemAssigned" | "UserAssigned" | "SystemAssigned, UserAssigned";
  readonly userAssignedIdentities?: Readonly<Record<string, UserIdentity>>;
}

/** Describes a configuration store SKU. */
export interface Sku {
  readonly name: string;
}

/** The configuration store along with all resource properties. */
export interface ConfigurationStore extends Resource {
  readonly identity?: ResourceIdentity;
  readonly properties?: ConfigurationStoreProperties;
  readonly sku: Sku;
}

/** The result of a request to list configuration stores. */
export interface ConfigurationStoreListResult {
  readonly nextLink?: string;
  readonly value?: readonly ConfigurationStore[];
}

/** The parameters for updating a configuration store. */
export interface ConfigurationStoreUpdateParameters {
  readonly identity?: ResourceIdentity;
  readonly properties?: ConfigurationStorePropertiesUpdateParameters;
  readonly sku?: Sku;
  readonly tags?: Readonly<Record<string, string>>;
}

/** An API key used for authenticating with a configuration store endpoint. */
export interface ApiKey {
  readonly connectionString?: string;
  readonly id?: string;
  readonly lastModified?: string;
  readonly name?: string;
  readonly readOnly?: boolean;
  readonly value?: string;
}

/** The result of a request to list API keys. */
export interface ApiKeyListResult {
  readonly nextLink?: string;
  readonly value?: readonly ApiKey[];
}

/** The parameters used to regenerate an API key. */
export interface RegenerateKeyParameters {
  readonly id?: string;
}

/** The result of a request to retrieve a key-value from the specified configuration store. */
export interface KeyValue {
  readonly contentType?: string;
  readonly eTag?: string;
  readonly key?: string;
  readonly label?: string;
  readonly lastModified?: string;
  readonly locked?: boolean;
  readonly tags?: Readonly<Record<string, string>>;
  readonly value?: string;
}

/** The parameters used to list a configuration store key-value. */
export interface ListKeyValueParameters {
  readonly key: string;
  readonly label?: string;
}

/** Private endpoint which a connection belongs to. */
export interface PrivateEndpoint {
  readonly id?: string;
}

/** The state of a private link service connection. */
export interface PrivateLinkServiceConnectionState {
  readonly actionsRequired?: "None" | "Recreate";
  readonly description?: string;
  readonly status?: "Pending" | "Approved" | "Rejected" | "Disconnected";
}

/** Properties of a private endpoint connection. */
export interface PrivateEndpointConnectionProperties {
  readonly privateEndpoint?: PrivateEndpoint;
  readonly privateLinkServiceConnectionState: PrivateLinkServiceConnectionState;
  readonly provisioningState?: string;
}

/** A private endpoint connection. */
export interface PrivateEndpointConnection {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: PrivateEndpointConnectionProperties;
  readonly type?: string;
}

/** A list of private endpoint connections. */
export interface PrivateEndpointConnectionListResult {
  readonly nextLink?: string;
  readonly value?: readonly PrivateEndpointConnection[];
}

/** Properties of a private link resource. */
export interface PrivateLinkResourceProperties {
  readonly groupId?: string;
  readonly requiredMembers?: readonly string[];
}

/** A resource that supports private link capabilities. */
export interface PrivateLinkResource {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: PrivateLinkResourceProperties;
  readonly type?: string;
}

/** A list of private link resources. */
export interface PrivateLinkResourceListResult {
  readonly nextLink?: string;
  readonly value?: readonly PrivateLinkResource[];
}

/** AppConfiguration error object. */
export interface ErrorModel {
  readonly code?: string;
  readonly message?: string;
}

/** Query parameters accepted by paged list operations. */
export interface SkipTokenParams {
  readonly skipToken?: string;
}

/** Constructor options for the client. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2019-11-01-preview`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Single-flight async token provider, used when `token` is absent. */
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
  readonly signal?: AbortSignal;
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
