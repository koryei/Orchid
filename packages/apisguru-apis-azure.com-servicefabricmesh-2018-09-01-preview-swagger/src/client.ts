/**
 * Zero-dependency TypeScript SDK for the Azure Service Fabric Mesh Management API
 * (`apisguru-apis-azure.com-servicefabricmesh-2018-09-01-preview-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUP = `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}`;
const PROVIDER = "/providers/Microsoft.ServiceFabricMesh";

const OPERATIONS_PATH = `${PROVIDER}/operations`;
const APPLICATIONS_BY_SUBSCRIPTION = `${SUBSCRIPTION}${PROVIDER}/applications`;
const GATEWAYS_BY_SUBSCRIPTION = `${SUBSCRIPTION}${PROVIDER}/gateways`;
const NETWORKS_BY_SUBSCRIPTION = `${SUBSCRIPTION}${PROVIDER}/networks`;
const SECRETS_BY_SUBSCRIPTION = `${SUBSCRIPTION}${PROVIDER}/secrets`;
const VOLUMES_BY_SUBSCRIPTION = `${SUBSCRIPTION}${PROVIDER}/volumes`;

const APPLICATIONS = `${RESOURCE_GROUP}${PROVIDER}/applications`;
const APPLICATION = `${APPLICATIONS}/{applicationResourceName}`;
const SERVICES = `${APPLICATION}/services`;
const SERVICE = `${SERVICES}/{serviceResourceName}`;
const REPLICAS = `${SERVICE}/replicas`;
const REPLICA = `${REPLICAS}/{replicaName}`;
const CODE_PACKAGE_LOGS = `${REPLICA}/codePackages/{codePackageName}/logs`;

const GATEWAYS = `${RESOURCE_GROUP}${PROVIDER}/gateways`;
const GATEWAY = `${GATEWAYS}/{gatewayResourceName}`;
const NETWORKS = `${RESOURCE_GROUP}${PROVIDER}/networks`;
const NETWORK = `${NETWORKS}/{networkResourceName}`;
const SECRETS = `${RESOURCE_GROUP}${PROVIDER}/secrets`;
const SECRET = `${SECRETS}/{secretResourceName}`;
const SECRET_VALUES = `${SECRET}/values`;
const SECRET_VALUE = `${SECRET_VALUES}/{secretValueResourceName}`;
const SECRET_VALUE_LIST_VALUE = `${SECRET_VALUE}/list_value`;
const VOLUMES = `${RESOURCE_GROUP}${PROVIDER}/volumes`;
const VOLUME = `${VOLUMES}/{volumeResourceName}`;

/** 100% of the operations defined in the Service Fabric Mesh OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: OPERATIONS_PATH, operationId: "Operations_List" },
  { method: "GET", path: APPLICATIONS_BY_SUBSCRIPTION, operationId: "Application_ListBySubscription" },
  { method: "GET", path: GATEWAYS_BY_SUBSCRIPTION, operationId: "Gateway_ListBySubscription" },
  { method: "GET", path: NETWORKS_BY_SUBSCRIPTION, operationId: "Network_ListBySubscription" },
  { method: "GET", path: SECRETS_BY_SUBSCRIPTION, operationId: "Secret_ListBySubscription" },
  { method: "GET", path: VOLUMES_BY_SUBSCRIPTION, operationId: "Volume_ListBySubscription" },
  { method: "GET", path: APPLICATIONS, operationId: "Application_ListByResourceGroup" },
  { method: "DELETE", path: APPLICATION, operationId: "Application_Delete" },
  { method: "GET", path: APPLICATION, operationId: "Application_Get" },
  { method: "PUT", path: APPLICATION, operationId: "Application_Create" },
  { method: "GET", path: SERVICES, operationId: "Service_List" },
  { method: "GET", path: SERVICE, operationId: "Service_Get" },
  { method: "GET", path: REPLICAS, operationId: "ServiceReplica_List" },
  { method: "GET", path: REPLICA, operationId: "ServiceReplica_Get" },
  { method: "GET", path: CODE_PACKAGE_LOGS, operationId: "CodePackage_GetContainerLogs" },
  { method: "GET", path: GATEWAYS, operationId: "Gateway_ListByResourceGroup" },
  { method: "DELETE", path: GATEWAY, operationId: "Gateway_Delete" },
  { method: "GET", path: GATEWAY, operationId: "Gateway_Get" },
  { method: "PUT", path: GATEWAY, operationId: "Gateway_Create" },
  { method: "GET", path: NETWORKS, operationId: "Network_ListByResourceGroup" },
  { method: "DELETE", path: NETWORK, operationId: "Network_Delete" },
  { method: "GET", path: NETWORK, operationId: "Network_Get" },
  { method: "PUT", path: NETWORK, operationId: "Network_Create" },
  { method: "GET", path: SECRETS, operationId: "Secret_ListByResourceGroup" },
  { method: "DELETE", path: SECRET, operationId: "Secret_Delete" },
  { method: "GET", path: SECRET, operationId: "Secret_Get" },
  { method: "PUT", path: SECRET, operationId: "Secret_Create" },
  { method: "GET", path: SECRET_VALUES, operationId: "SecretValue_List" },
  { method: "DELETE", path: SECRET_VALUE, operationId: "SecretValue_Delete" },
  { method: "GET", path: SECRET_VALUE, operationId: "SecretValue_Get" },
  { method: "PUT", path: SECRET_VALUE, operationId: "SecretValue_Create" },
  { method: "POST", path: SECRET_VALUE_LIST_VALUE, operationId: "SecretValue_ListValue" },
  { method: "GET", path: VOLUMES, operationId: "Volume_ListByResourceGroup" },
  { method: "DELETE", path: VOLUME, operationId: "Volume_Delete" },
  { method: "GET", path: VOLUME, operationId: "Volume_Get" },
  { method: "PUT", path: VOLUME, operationId: "Volume_Create" },
];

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

/** Constructor options for {@link ServiceFabricMeshClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI `servers[0].url`. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-09-01-preview`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
const DEFAULT_API_VERSION = "2018-09-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly data: unknown;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function pathParamNames(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name.trim());
    }
  }
  return names;
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  let path = template;
  for (const key of pathParamNames(template)) {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    if (value === "." || value === ".." || value.includes("/") || value.includes("\\")) {
      throw new Error(`Unsafe path parameter: ${key}`);
    }
    path = path.split(`{${key}}`).join(encodeURIComponent(value));
  }
  return path;
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Service Fabric Mesh Management API.
 *
 * @example
 * const client = new ServiceFabricMeshClient({ token: process.env.AZURE_TOKEN });
 * const apps = await client.applicationListBySubscription("00000000-0000-0000-0000-000000000000");
 */
export class ServiceFabricMeshClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute any OpenAPI operation by method and path template. */
  async request<T>(method: string, pathTemplate: string, params: RequestParams = {}): Promise<T> {
    const path = fillPath(pathTemplate, params.pathParams ?? {});
    const result = await this.sendRaw(method, path, params);
    return result.data as T;
  }

  /** `GET /providers/Microsoft.ServiceFabricMesh/operations` - lists all available operations. */
  operationsList(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", OPERATIONS_PATH, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/applications`. */
  applicationListBySubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ApplicationResourceDescriptionList> {
    return this.request<ApplicationResourceDescriptionList>("GET", APPLICATIONS_BY_SUBSCRIPTION, {
      pathParams: { subscriptionId },
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/gateways`. */
  gatewayListBySubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<GatewayResourceDescriptionList> {
    return this.request<GatewayResourceDescriptionList>("GET", GATEWAYS_BY_SUBSCRIPTION, {
      pathParams: { subscriptionId },
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/networks`. */
  networkListBySubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<NetworkResourceDescriptionList> {
    return this.request<NetworkResourceDescriptionList>("GET", NETWORKS_BY_SUBSCRIPTION, {
      pathParams: { subscriptionId },
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/secrets`. */
  secretListBySubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<SecretResourceDescriptionList> {
    return this.request<SecretResourceDescriptionList>("GET", SECRETS_BY_SUBSCRIPTION, {
      pathParams: { subscriptionId },
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/volumes`. */
  volumeListBySubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<VolumeResourceDescriptionList> {
    return this.request<VolumeResourceDescriptionList>("GET", VOLUMES_BY_SUBSCRIPTION, {
      pathParams: { subscriptionId },
      signal: options.signal,
    });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications`. */
  applicationListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ApplicationResourceDescriptionList> {
    return this.request<ApplicationResourceDescriptionList>("GET", APPLICATIONS, {
      pathParams: { subscriptionId, resourceGroupName },
      signal: options.signal,
    });
  }

  /** `DELETE .../applications/{applicationResourceName}`. */
  applicationDelete(
    subscriptionId: string,
    resourceGroupName: string,
    applicationResourceName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", APPLICATION, {
      pathParams: { subscriptionId, resourceGroupName, applicationResourceName },
      signal: options.signal,
    });
  }

  /** `GET .../applications/{applicationResourceName}`. */
  applicationGet(
    subscriptionId: string,
    resourceGroupName: string,
    applicationResourceName: string,
    options: RequestOptions = {}
  ): Promise<ApplicationResourceDescription> {
    return this.request<ApplicationResourceDescription>("GET", APPLICATION, {
      pathParams: { subscriptionId, resourceGroupName, applicationResourceName },
      signal: options.signal,
    });
  }

  /** `PUT .../applications/{applicationResourceName}`. */
  applicationCreate(
    subscriptionId: string,
    resourceGroupName: string,
    applicationResourceName: string,
    body: ApplicationResourceDescription,
    options: RequestOptions = {}
  ): Promise<ApplicationResourceDescription> {
    return this.request<ApplicationResourceDescription>("PUT", APPLICATION, {
      pathParams: { subscriptionId, resourceGroupName, applicationResourceName },
      body,
      signal: options.signal,
    });
  }

  /** `GET .../applications/{applicationResourceName}/services`. */
  serviceList(
    subscriptionId: string,
    resourceGroupName: string,
    applicationResourceName: string,
    options: RequestOptions = {}
  ): Promise<ServiceResourceDescriptionList> {
    return this.request<ServiceResourceDescriptionList>("GET", SERVICES, {
      pathParams: { subscriptionId, resourceGroupName, applicationResourceName },
      signal: options.signal,
    });
  }

  /** `GET .../services/{serviceResourceName}`. */
  serviceGet(
    subscriptionId: string,
    resourceGroupName: string,
    applicationResourceName: string,
    serviceResourceName: string,
    options: RequestOptions = {}
  ): Promise<ServiceResourceDescription> {
    return this.request<ServiceResourceDescription>("GET", SERVICE, {
      pathParams: { subscriptionId, resourceGroupName, applicationResourceName, serviceResourceName },
      signal: options.signal,
    });
  }

  /** `GET .../services/{serviceResourceName}/replicas`. */
  serviceReplicaList(
    subscriptionId: string,
    resourceGroupName: string,
    applicationResourceName: string,
    serviceResourceName: string,
    options: RequestOptions = {}
  ): Promise<ServiceReplicaDescriptionList> {
    return this.request<ServiceReplicaDescriptionList>("GET", REPLICAS, {
      pathParams: { subscriptionId, resourceGroupName, applicationResourceName, serviceResourceName },
      signal: options.signal,
    });
  }

  /** `GET .../replicas/{replicaName}`. */
  serviceReplicaGet(
    subscriptionId: string,
    resourceGroupName: string,
    applicationResourceName: string,
    serviceResourceName: string,
    replicaName: string,
    options: RequestOptions = {}
  ): Promise<ServiceReplicaDescription> {
    return this.request<ServiceReplicaDescription>("GET", REPLICA, {
      pathParams: { subscriptionId, resourceGroupName, applicationResourceName, serviceResourceName, replicaName },
      signal: options.signal,
    });
  }

  /** `GET .../codePackages/{codePackageName}/logs` - gets the logs from the container. */
  codePackageGetContainerLogs(
    subscriptionId: string,
    resourceGroupName: string,
    applicationResourceName: string,
    serviceResourceName: string,
    replicaName: string,
    codePackageName: string,
    tail?: number,
    options: RequestOptions = {}
  ): Promise<ContainerLogs> {
    return this.request<ContainerLogs>("GET", CODE_PACKAGE_LOGS, {
      pathParams: {
        subscriptionId,
        resourceGroupName,
        applicationResourceName,
        serviceResourceName,
        replicaName,
        codePackageName,
      },
      query: { tail },
      signal: options.signal,
    });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/gateways`. */
  gatewayListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<GatewayResourceDescriptionList> {
    return this.request<GatewayResourceDescriptionList>("GET", GATEWAYS, {
      pathParams: { subscriptionId, resourceGroupName },
      signal: options.signal,
    });
  }

  /** `DELETE .../gateways/{gatewayResourceName}`. */
  gatewayDelete(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayResourceName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", GATEWAY, {
      pathParams: { subscriptionId, resourceGroupName, gatewayResourceName },
      signal: options.signal,
    });
  }

  /** `GET .../gateways/{gatewayResourceName}`. */
  gatewayGet(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayResourceName: string,
    options: RequestOptions = {}
  ): Promise<GatewayResourceDescription> {
    return this.request<GatewayResourceDescription>("GET", GATEWAY, {
      pathParams: { subscriptionId, resourceGroupName, gatewayResourceName },
      signal: options.signal,
    });
  }

  /** `PUT .../gateways/{gatewayResourceName}`. */
  gatewayCreate(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayResourceName: string,
    body: GatewayResourceDescription,
    options: RequestOptions = {}
  ): Promise<GatewayResourceDescription> {
    return this.request<GatewayResourceDescription>("PUT", GATEWAY, {
      pathParams: { subscriptionId, resourceGroupName, gatewayResourceName },
      body,
      signal: options.signal,
    });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/networks`. */
  networkListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<NetworkResourceDescriptionList> {
    return this.request<NetworkResourceDescriptionList>("GET", NETWORKS, {
      pathParams: { subscriptionId, resourceGroupName },
      signal: options.signal,
    });
  }

  /** `DELETE .../networks/{networkResourceName}`. */
  networkDelete(
    subscriptionId: string,
    resourceGroupName: string,
    networkResourceName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", NETWORK, {
      pathParams: { subscriptionId, resourceGroupName, networkResourceName },
      signal: options.signal,
    });
  }

  /** `GET .../networks/{networkResourceName}`. */
  networkGet(
    subscriptionId: string,
    resourceGroupName: string,
    networkResourceName: string,
    options: RequestOptions = {}
  ): Promise<NetworkResourceDescription> {
    return this.request<NetworkResourceDescription>("GET", NETWORK, {
      pathParams: { subscriptionId, resourceGroupName, networkResourceName },
      signal: options.signal,
    });
  }

  /** `PUT .../networks/{networkResourceName}`. */
  networkCreate(
    subscriptionId: string,
    resourceGroupName: string,
    networkResourceName: string,
    body: NetworkResourceDescription,
    options: RequestOptions = {}
  ): Promise<NetworkResourceDescription> {
    return this.request<NetworkResourceDescription>("PUT", NETWORK, {
      pathParams: { subscriptionId, resourceGroupName, networkResourceName },
      body,
      signal: options.signal,
    });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/secrets`. */
  secretListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<SecretResourceDescriptionList> {
    return this.request<SecretResourceDescriptionList>("GET", SECRETS, {
      pathParams: { subscriptionId, resourceGroupName },
      signal: options.signal,
    });
  }

  /** `DELETE .../secrets/{secretResourceName}`. */
  secretDelete(
    subscriptionId: string,
    resourceGroupName: string,
    secretResourceName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", SECRET, {
      pathParams: { subscriptionId, resourceGroupName, secretResourceName },
      signal: options.signal,
    });
  }

  /** `GET .../secrets/{secretResourceName}`. */
  secretGet(
    subscriptionId: string,
    resourceGroupName: string,
    secretResourceName: string,
    options: RequestOptions = {}
  ): Promise<SecretResourceDescription> {
    return this.request<SecretResourceDescription>("GET", SECRET, {
      pathParams: { subscriptionId, resourceGroupName, secretResourceName },
      signal: options.signal,
    });
  }

  /** `PUT .../secrets/{secretResourceName}`. */
  secretCreate(
    subscriptionId: string,
    resourceGroupName: string,
    secretResourceName: string,
    body: SecretResourceDescription,
    options: RequestOptions = {}
  ): Promise<SecretResourceDescription> {
    return this.request<SecretResourceDescription>("PUT", SECRET, {
      pathParams: { subscriptionId, resourceGroupName, secretResourceName },
      body,
      signal: options.signal,
    });
  }

  /** `GET .../secrets/{secretResourceName}/values`. */
  secretValueList(
    subscriptionId: string,
    resourceGroupName: string,
    secretResourceName: string,
    options: RequestOptions = {}
  ): Promise<SecretValueResourceDescriptionList> {
    return this.request<SecretValueResourceDescriptionList>("GET", SECRET_VALUES, {
      pathParams: { subscriptionId, resourceGroupName, secretResourceName },
      signal: options.signal,
    });
  }

  /** `DELETE .../values/{secretValueResourceName}`. */
  secretValueDelete(
    subscriptionId: string,
    resourceGroupName: string,
    secretResourceName: string,
    secretValueResourceName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", SECRET_VALUE, {
      pathParams: { subscriptionId, resourceGroupName, secretResourceName, secretValueResourceName },
      signal: options.signal,
    });
  }

  /** `GET .../values/{secretValueResourceName}`. */
  secretValueGet(
    subscriptionId: string,
    resourceGroupName: string,
    secretResourceName: string,
    secretValueResourceName: string,
    options: RequestOptions = {}
  ): Promise<SecretValueResourceDescription> {
    return this.request<SecretValueResourceDescription>("GET", SECRET_VALUE, {
      pathParams: { subscriptionId, resourceGroupName, secretResourceName, secretValueResourceName },
      signal: options.signal,
    });
  }

  /** `PUT .../values/{secretValueResourceName}`. */
  secretValueCreate(
    subscriptionId: string,
    resourceGroupName: string,
    secretResourceName: string,
    secretValueResourceName: string,
    body: SecretValueResourceDescription,
    options: RequestOptions = {}
  ): Promise<SecretValueResourceDescription> {
    return this.request<SecretValueResourceDescription>("PUT", SECRET_VALUE, {
      pathParams: { subscriptionId, resourceGroupName, secretResourceName, secretValueResourceName },
      body,
      signal: options.signal,
    });
  }

  /** `POST .../values/{secretValueResourceName}/list_value` - lists the decrypted value. */
  secretValueListValue(
    subscriptionId: string,
    resourceGroupName: string,
    secretResourceName: string,
    secretValueResourceName: string,
    options: RequestOptions = {}
  ): Promise<SecretValue> {
    return this.request<SecretValue>("POST", SECRET_VALUE_LIST_VALUE, {
      pathParams: { subscriptionId, resourceGroupName, secretResourceName, secretValueResourceName },
      signal: options.signal,
    });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/volumes`. */
  volumeListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<VolumeResourceDescriptionList> {
    return this.request<VolumeResourceDescriptionList>("GET", VOLUMES, {
      pathParams: { subscriptionId, resourceGroupName },
      signal: options.signal,
    });
  }

  /** `DELETE .../volumes/{volumeResourceName}`. */
  volumeDelete(
    subscriptionId: string,
    resourceGroupName: string,
    volumeResourceName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", VOLUME, {
      pathParams: { subscriptionId, resourceGroupName, volumeResourceName },
      signal: options.signal,
    });
  }

  /** `GET .../volumes/{volumeResourceName}`. */
  volumeGet(
    subscriptionId: string,
    resourceGroupName: string,
    volumeResourceName: string,
    options: RequestOptions = {}
  ): Promise<VolumeResourceDescription> {
    return this.request<VolumeResourceDescription>("GET", VOLUME, {
      pathParams: { subscriptionId, resourceGroupName, volumeResourceName },
      signal: options.signal,
    });
  }

  /** `PUT .../volumes/{volumeResourceName}`. */
  volumeCreate(
    subscriptionId: string,
    resourceGroupName: string,
    volumeResourceName: string,
    body: VolumeResourceDescription,
    options: RequestOptions = {}
  ): Promise<VolumeResourceDescription> {
    return this.request<VolumeResourceDescription>("PUT", VOLUME, {
      pathParams: { subscriptionId, resourceGroupName, volumeResourceName },
      body,
      signal: options.signal,
    });
  }

  private async sendRaw(method: string, path: string, params: RequestParams): Promise<RawResult> {
    const url = this.buildUrl(path, { ...params.query, "api-version": this.apiVersion });
    const bodyText = params.body === undefined ? undefined : JSON.stringify(params.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      params.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, data: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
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
        params.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new ServiceFabricMeshClient(options)`. */
export function createClient(options: ClientOptions = {}): ServiceFabricMeshClient {
  return new ServiceFabricMeshClient(options);
}
