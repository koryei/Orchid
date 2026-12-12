/**
 * Public type surface of the Azure Service Fabric Mesh SDK.
 *
 * Only Web Standard types are referenced (`fetch`, `URL`, `Headers`,
 * `AbortController`), so the package stays zero-dependency.
 */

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

/** Service Fabric health state enumeration. */
export type HealthState = "Invalid" | "Ok" | "Warning" | "Error" | "Unknown";

/** Lifecycle status of a provisioned resource. */
export type ResourceStatus = "Unknown" | "Ready" | "Upgrading" | "Creating" | "Deleting" | "Failed";

/** Operating system required by the code in a service. */
export type OperatingSystemType = "Linux" | "Windows";

/** The type of a Service Fabric container network. */
export type NetworkKind = "Local";

/** The kind of a secret resource. */
export type SecretKind = "inlinedValue";

/** The provider of a volume resource. */
export type VolumeProvider = "SFAzureFile";

/** A pageable list of resources. */
export interface ResourceList<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** Common identity of an Azure Resource Manager resource. */
export interface ResourceIdentity {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Display information for an available operation. */
export interface AvailableOperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** One operation available at the Service Fabric Mesh resource provider. */
export interface OperationResult {
  readonly name?: string;
  readonly display?: AvailableOperationDisplay;
  readonly origin?: string;
  readonly nextLink?: string;
}

/** Describes the result of the request to list operations. */
export interface OperationListResult {
  readonly value?: readonly OperationResult[];
  readonly nextLink?: string;
}

/** Error model details information. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
}

/** Error model information. */
export interface ErrorBody {
  readonly code?: string;
  readonly message?: string;
  readonly details?: readonly ErrorDetails[];
  readonly innerError?: string;
}

/** The error details returned by the Service Fabric Mesh provider. */
export interface ErrorModel {
  readonly error?: ErrorBody;
}

/** A container endpoint. */
export interface Endpoint {
  readonly name?: string;
  readonly port?: number;
}

/** Reference to an endpoint exposed on a network. */
export interface EndpointRef {
  readonly name?: string;
}

/** Network reference used by a service or gateway. */
export interface NetworkRef {
  readonly name?: string;
  readonly endpointRefs?: readonly EndpointRef[];
}

/** Resource requests for a container. */
export interface ResourceRequirements {
  readonly requests?: {
    readonly cpu?: number;
    readonly memoryInGB?: number;
  };
  readonly limits?: {
    readonly cpu?: number;
    readonly memoryInGB?: number;
  };
}

/** A code package (container) of a service replica. */
export interface CodePackage {
  readonly name?: string;
  readonly image?: string;
  readonly endpoints?: readonly Endpoint[];
  readonly resources?: ResourceRequirements;
  readonly instanceView?: {
    readonly restartCount?: number;
    readonly currentState?: { readonly state?: string; readonly exitCode?: string };
    readonly previousState?: { readonly state?: string; readonly exitCode?: string };
  };
}

/** Application resource properties. */
export interface ApplicationProperties {
  readonly debugParams?: string;
  readonly description?: string;
  readonly healthState?: HealthState;
  readonly provisioningState?: string;
  readonly serviceNames?: readonly string[];
  readonly services?: readonly ServiceResourceDescription[];
  readonly status?: ResourceStatus;
  readonly statusDetails?: string;
  readonly unhealthyEvaluation?: string;
}

/** This type describes an application resource. */
export interface ApplicationResourceDescription extends ResourceIdentity {
  readonly properties?: ApplicationProperties;
}

/** A pageable list of application resources. */
export type ApplicationResourceDescriptionList = ResourceList<ApplicationResourceDescription>;

/** This type describes a service resource. */
export interface ServiceResourceDescription extends ResourceIdentity {
  readonly properties?: {
    readonly description?: string;
    readonly replicaCount?: number;
    readonly osType?: OperatingSystemType;
    readonly healthState?: HealthState;
    readonly provisioningState?: string;
    readonly status?: ResourceStatus;
    readonly codePackages?: readonly CodePackage[];
    readonly networkRefs?: readonly NetworkRef[];
  };
}

/** A pageable list of service resources. */
export type ServiceResourceDescriptionList = ResourceList<ServiceResourceDescription>;

/** Describes a replica of a service resource. */
export interface ServiceReplicaDescription {
  readonly replicaName?: string;
  readonly osType?: OperatingSystemType;
  readonly codePackages?: readonly CodePackage[];
  readonly networkRefs?: readonly NetworkRef[];
}

/** A pageable list of service replicas. */
export type ServiceReplicaDescriptionList = ResourceList<ServiceReplicaDescription>;

/** Container logs. */
export interface ContainerLogs {
  readonly content?: string;
}

/** This type describes a gateway resource. */
export interface GatewayResourceDescription extends ResourceIdentity {
  readonly properties?: {
    readonly description?: string;
    readonly ipAddress?: string;
    readonly provisioningState?: string;
    readonly status?: ResourceStatus;
    readonly statusDetails?: string;
    readonly destinationNetwork?: NetworkRef;
    readonly sourceNetwork?: NetworkRef;
    readonly http?: readonly { readonly name?: string; readonly port?: number }[];
    readonly tcp?: readonly { readonly name?: string; readonly port?: number }[];
  };
}

/** A pageable list of gateway resources. */
export type GatewayResourceDescriptionList = ResourceList<GatewayResourceDescription>;

/** This type describes a network resource. */
export interface NetworkResourceDescription extends ResourceIdentity {
  readonly properties?: {
    readonly kind?: NetworkKind;
    readonly networkAddressPrefix?: string;
    readonly description?: string;
    readonly provisioningState?: string;
    readonly status?: ResourceStatus;
    readonly statusDetails?: string;
  };
}

/** A pageable list of network resources. */
export type NetworkResourceDescriptionList = ResourceList<NetworkResourceDescription>;

/** This type describes a secret resource. */
export interface SecretResourceDescription extends ResourceIdentity {
  readonly properties?: {
    readonly kind?: SecretKind;
    readonly contentType?: string;
    readonly description?: string;
    readonly provisioningState?: string;
    readonly status?: ResourceStatus;
    readonly statusDetails?: string;
  };
}

/** A pageable list of secret resources. */
export type SecretResourceDescriptionList = ResourceList<SecretResourceDescription>;

/** This type describes a value of a secret resource. */
export interface SecretValueResourceDescription extends ResourceIdentity {
  readonly properties?: {
    readonly value?: string;
    readonly provisioningState?: string;
  };
}

/** A pageable list of secret values. */
export type SecretValueResourceDescriptionList = ResourceList<SecretValueResourceDescription>;

/** This type represents the unencrypted value of a secret. */
export interface SecretValue {
  readonly value?: string;
}

/** This type describes a volume resource. */
export interface VolumeResourceDescription extends ResourceIdentity {
  readonly properties?: {
    readonly description?: string;
    readonly provider?: VolumeProvider;
    readonly provisioningState?: string;
    readonly status?: ResourceStatus;
    readonly statusDetails?: string;
    readonly azureFileParameters?: {
      readonly accountName?: string;
      readonly shareName?: string;
      readonly accountKey?: string;
    };
  };
}

/** A pageable list of volume resources. */
export type VolumeResourceDescriptionList = ResourceList<VolumeResourceDescription>;

/** Constructor options for `ServiceFabricMeshClient`. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI `servers[0].url`. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-09-01-preview`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /**
   * OAuth2 token source. When supplied, concurrent requests share a single
   * in-flight refresh (single-flight mutex), so a token refresh race can never
   * fire the provider more than once at a time.
   */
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

/** Parameters of a single SDK request. */
export interface RequestParams {
  readonly pathParams?: Readonly<Record<string, string>>;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}
