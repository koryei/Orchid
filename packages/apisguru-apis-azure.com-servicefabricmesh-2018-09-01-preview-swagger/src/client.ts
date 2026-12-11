/**
 * Zero-dependency TypeScript SDK for the Azure Service Fabric Mesh Management API
 * (`apisguru-apis-azure.com-servicefabricmesh-2018-09-01-preview-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Security posture: request origin is pinned to the configured base URL,
 * path/query parameters are validated against traversal and injection,
 * payloads are de-polluted and depth/size limited, header values reject CRLF,
 * and bearer tokens are never echoed into error messages.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const MESH = "/providers/Microsoft.ServiceFabricMesh";
const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const SUB_MESH = `${SUB}${MESH}`;
const RG_MESH = `${RG}${MESH}`;

const OPERATIONS_PATH = `${MESH}/operations`;
const APPLICATIONS_BY_SUBSCRIPTION = `${SUB_MESH}/applications`;
const GATEWAYS_BY_SUBSCRIPTION = `${SUB_MESH}/gateways`;
const NETWORKS_BY_SUBSCRIPTION = `${SUB_MESH}/networks`;
const SECRETS_BY_SUBSCRIPTION = `${SUB_MESH}/secrets`;
const VOLUMES_BY_SUBSCRIPTION = `${SUB_MESH}/volumes`;

const APPLICATIONS = `${RG_MESH}/applications`;
const APPLICATION = `${APPLICATIONS}/{applicationResourceName}`;
const SERVICES = `${APPLICATION}/services`;
const SERVICE = `${SERVICES}/{serviceResourceName}`;
const REPLICAS = `${SERVICE}/replicas`;
const REPLICA = `${REPLICAS}/{replicaName}`;
const CODE_PACKAGE_LOGS = `${REPLICA}/codePackages/{codePackageName}/logs`;

const GATEWAYS = `${RG_MESH}/gateways`;
const GATEWAY = `${GATEWAYS}/{gatewayResourceName}`;
const NETWORKS = `${RG_MESH}/networks`;
const NETWORK = `${NETWORKS}/{networkResourceName}`;
const SECRETS = `${RG_MESH}/secrets`;
const SECRET = `${SECRETS}/{secretResourceName}`;
const SECRET_VALUES = `${SECRET}/values`;
const SECRET_VALUE = `${SECRET_VALUES}/{secretValueResourceName}`;
const SECRET_VALUE_LIST_VALUE = `${SECRET_VALUE}/list_value`;
const VOLUMES = `${RG_MESH}/volumes`;
const VOLUME = `${VOLUMES}/{volumeResourceName}`;

/**
 * Single source of truth for every operation: the SDK method name (also the
 * unique `operationId` of the endpoint), the HTTP verb, the OpenAPI path
 * template and an optional payload marker (`b` = JSON request body,
 * `q` = `tail` query parameter).
 *
 * Both the public `SDK_ENDPOINTS` manifest and the runtime method table are
 * derived from it, so no per-operation boilerplate is duplicated in the bundle.
 */
type Operation = readonly [name: string, verb: string, path: string, extra?: string];

const OPERATIONS: readonly Operation[] = [
  ["operationsList", "GET", OPERATIONS_PATH],
  ["applicationListBySubscription", "GET", APPLICATIONS_BY_SUBSCRIPTION],
  ["gatewayListBySubscription", "GET", GATEWAYS_BY_SUBSCRIPTION],
  ["networkListBySubscription", "GET", NETWORKS_BY_SUBSCRIPTION],
  ["secretListBySubscription", "GET", SECRETS_BY_SUBSCRIPTION],
  ["volumeListBySubscription", "GET", VOLUMES_BY_SUBSCRIPTION],
  ["applicationListByResourceGroup", "GET", APPLICATIONS],
  ["applicationDelete", "DELETE", APPLICATION],
  ["applicationGet", "GET", APPLICATION],
  ["applicationCreate", "PUT", APPLICATION, "b"],
  ["serviceList", "GET", SERVICES],
  ["serviceGet", "GET", SERVICE],
  ["serviceReplicaList", "GET", REPLICAS],
  ["serviceReplicaGet", "GET", REPLICA],
  ["codePackageGetContainerLogs", "GET", CODE_PACKAGE_LOGS, "q"],
  ["gatewayListByResourceGroup", "GET", GATEWAYS],
  ["gatewayDelete", "DELETE", GATEWAY],
  ["gatewayGet", "GET", GATEWAY],
  ["gatewayCreate", "PUT", GATEWAY, "b"],
  ["networkListByResourceGroup", "GET", NETWORKS],
  ["networkDelete", "DELETE", NETWORK],
  ["networkGet", "GET", NETWORK],
  ["networkCreate", "PUT", NETWORK, "b"],
  ["secretListByResourceGroup", "GET", SECRETS],
  ["secretDelete", "DELETE", SECRET],
  ["secretGet", "GET", SECRET],
  ["secretCreate", "PUT", SECRET, "b"],
  ["secretValueList", "GET", SECRET_VALUES],
  ["secretValueDelete", "DELETE", SECRET_VALUE],
  ["secretValueGet", "GET", SECRET_VALUE],
  ["secretValueCreate", "PUT", SECRET_VALUE, "b"],
  ["secretValueListValue", "POST", SECRET_VALUE_LIST_VALUE],
  ["volumeListByResourceGroup", "GET", VOLUMES],
  ["volumeDelete", "DELETE", VOLUME],
  ["volumeGet", "GET", VOLUME],
  ["volumeCreate", "PUT", VOLUME, "b"],
];

/** 100% of the operations defined in the Service Fabric Mesh OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map(([operationId, method, path]) => ({
  method,
  path,
  operationId,
}));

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

/** Maximum accepted path-parameter length (defensive DoS bound). */
const MAX_PATH = 512;
/** Maximum accepted request payload depth. */
const MAX_DEPTH = 24;
/** Maximum accepted request payload size in bytes. */
const MAX_BYTES = 1_048_576;

/** Keys that could pollute an object prototype when merged blindly. */
function unsafe(key: string): boolean {
  return key === "__proto__" || key === "constructor" || key === "prototype";
}

/** Reject control characters and CRLF sequences inside any header value. */
function safeHeader(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Replace every occurrence of a secret with a redaction marker. */
function redact(message: string, secrets: readonly (string | undefined)[]): string {
  for (const secret of secrets) {
    if (secret) {
      message = message.split(secret).join("[REDACTED]");
    }
  }
  return message;
}

function pause(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Ordered `{placeholder}` names of a path template. */
function paramNames(template: string): readonly string[] {
  return (template.match(/\{[^}]+\}/g) ?? []).map((name) => name.slice(1, -1));
}

/**
 * Reject traversal, encoded separators, control characters and oversized
 * values in a path parameter. The value is decoded up to three times so that
 * `%252e%252e` style double encoding cannot slip through.
 */
function assertSafePath(key: string, value: string): void {
  if (value.length > MAX_PATH) {
    throw new Error(`Path parameter too long: ${key}`);
  }
  let decoded = value;
  for (let round = 0; round < 3; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      break;
    }
    if (next === decoded) {
      break;
    }
    decoded = next;
  }
  if (
    decoded === "." ||
    decoded === ".." ||
    /[\/\\]/.test(decoded) ||
    /[\u0000-\u001f\u007f]/.test(decoded)
  ) {
    throw new Error(`Unsafe path parameter: ${key}`);
  }
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  let path = template;
  for (const key of paramNames(template)) {
    const value = params[key];
    if (!value) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    assertSafePath(key, value);
    path = path.replace(`{${key}}`, encodeURIComponent(value));
  }
  return path;
}

/**
 * Deep-copy a payload while dropping prototype-polluting keys and enforcing a
 * maximum nesting depth, so a hostile body cannot poison `Object.prototype`
 * or exhaust the stack.
 */
function sanitize(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitize(item, depth + 1));
  }
  const output: Record<string, unknown> = {};
  for (const [key, inner] of Object.entries(value)) {
    if (!unsafe(key)) {
      output[key] = sanitize(inner, depth + 1);
    }
  }
  return output;
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text, (key: string, value: unknown) => (unsafe(key) ? undefined : value));
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function encodePayload(body: unknown): string | undefined {
  if (body === undefined) {
    return undefined;
  }
  const text = JSON.stringify(sanitize(body));
  if (text === undefined) {
    return undefined;
  }
  if (new TextEncoder().encode(text).length > MAX_BYTES) {
    throw new Error("Payload too large");
  }
  return text;
}

/**
 * Typed façade of the Azure Service Fabric Mesh Management API.
 *
 * Every operation method below is installed at construction time from the
 * {@link OPERATIONS} table: the path-parameter names are read straight from the
 * path template, so the typed signatures cost nothing at runtime and there is
 * no per-operation request boilerplate in the bundle.
 *
 * @example
 * const client = new ServiceFabricMeshClient({ token: process.env.AZURE_TOKEN });
 * const apps = await client.applicationListBySubscription("00000000-0000-0000-0000-000000000000");
 */
export interface ServiceFabricMeshClient {
  /** `GET /providers/Microsoft.ServiceFabricMesh/operations` - lists all available operations. */
  operationsList(options?: RequestOptions): Promise<OperationListResult>;
  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/applications`. */
  applicationListBySubscription(
    subscriptionId: string,
    options?: RequestOptions
  ): Promise<ApplicationResourceDescriptionList>;
  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/gateways`. */
  gatewayListBySubscription(
    subscriptionId: string,
    options?: RequestOptions
  ): Promise<GatewayResourceDescriptionList>;
  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/networks`. */
  networkListBySubscription(
    subscriptionId: string,
    options?: RequestOptions
  ): Promise<NetworkResourceDescriptionList>;
  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/secrets`. */
  secretListBySubscription(
    subscriptionId: string,
    options?: RequestOptions
  ): Promise<SecretResourceDescriptionList>;
  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/volumes`. */
  volumeListBySubscription(
    subscriptionId: string,
    options?: RequestOptions
  ): Promise<VolumeResourceDescriptionList>;
  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications`. */
  applicationListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options?: RequestOptions
  ): Promise<ApplicationResourceDescriptionList>;
  /** `DELETE .../applications/{applicationResourceName}`. */
  applicationDelete(
    subscriptionId: string,
    resourceGroupName: string,
    applicationResourceName: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET .../applications/{applicationResourceName}`. */
  applicationGet(
    subscriptionId: string,
    resourceGroupName: string,
    applicationResourceName: string,
    options?: RequestOptions
  ): Promise<ApplicationResourceDescription>;
  /** `PUT .../applications/{applicationResourceName}`. */
  applicationCreate(
    subscriptionId: string,
    resourceGroupName: string,
    applicationResourceName: string,
    body: ApplicationResourceDescription,
    options?: RequestOptions
  ): Promise<ApplicationResourceDescription>;
  /** `GET .../applications/{applicationResourceName}/services`. */
  serviceList(
    subscriptionId: string,
    resourceGroupName: string,
    applicationResourceName: string,
    options?: RequestOptions
  ): Promise<ServiceResourceDescriptionList>;
  /** `GET .../services/{serviceResourceName}`. */
  serviceGet(
    subscriptionId: string,
    resourceGroupName: string,
    applicationResourceName: string,
    serviceResourceName: string,
    options?: RequestOptions
  ): Promise<ServiceResourceDescription>;
  /** `GET .../services/{serviceResourceName}/replicas`. */
  serviceReplicaList(
    subscriptionId: string,
    resourceGroupName: string,
    applicationResourceName: string,
    serviceResourceName: string,
    options?: RequestOptions
  ): Promise<ServiceReplicaDescriptionList>;
  /** `GET .../replicas/{replicaName}`. */
  serviceReplicaGet(
    subscriptionId: string,
    resourceGroupName: string,
    applicationResourceName: string,
    serviceResourceName: string,
    replicaName: string,
    options?: RequestOptions
  ): Promise<ServiceReplicaDescription>;
  /** `GET .../codePackages/{codePackageName}/logs` - gets the logs from the container. */
  codePackageGetContainerLogs(
    subscriptionId: string,
    resourceGroupName: string,
    applicationResourceName: string,
    serviceResourceName: string,
    replicaName: string,
    codePackageName: string,
    tail?: number,
    options?: RequestOptions
  ): Promise<ContainerLogs>;
  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/gateways`. */
  gatewayListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options?: RequestOptions
  ): Promise<GatewayResourceDescriptionList>;
  /** `DELETE .../gateways/{gatewayResourceName}`. */
  gatewayDelete(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayResourceName: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET .../gateways/{gatewayResourceName}`. */
  gatewayGet(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayResourceName: string,
    options?: RequestOptions
  ): Promise<GatewayResourceDescription>;
  /** `PUT .../gateways/{gatewayResourceName}`. */
  gatewayCreate(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayResourceName: string,
    body: GatewayResourceDescription,
    options?: RequestOptions
  ): Promise<GatewayResourceDescription>;
  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/networks`. */
  networkListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options?: RequestOptions
  ): Promise<NetworkResourceDescriptionList>;
  /** `DELETE .../networks/{networkResourceName}`. */
  networkDelete(
    subscriptionId: string,
    resourceGroupName: string,
    networkResourceName: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET .../networks/{networkResourceName}`. */
  networkGet(
    subscriptionId: string,
    resourceGroupName: string,
    networkResourceName: string,
    options?: RequestOptions
  ): Promise<NetworkResourceDescription>;
  /** `PUT .../networks/{networkResourceName}`. */
  networkCreate(
    subscriptionId: string,
    resourceGroupName: string,
    networkResourceName: string,
    body: NetworkResourceDescription,
    options?: RequestOptions
  ): Promise<NetworkResourceDescription>;
  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/secrets`. */
  secretListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options?: RequestOptions
  ): Promise<SecretResourceDescriptionList>;
  /** `DELETE .../secrets/{secretResourceName}`. */
  secretDelete(
    subscriptionId: string,
    resourceGroupName: string,
    secretResourceName: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET .../secrets/{secretResourceName}`. */
  secretGet(
    subscriptionId: string,
    resourceGroupName: string,
    secretResourceName: string,
    options?: RequestOptions
  ): Promise<SecretResourceDescription>;
  /** `PUT .../secrets/{secretResourceName}`. */
  secretCreate(
    subscriptionId: string,
    resourceGroupName: string,
    secretResourceName: string,
    body: SecretResourceDescription,
    options?: RequestOptions
  ): Promise<SecretResourceDescription>;
  /** `GET .../secrets/{secretResourceName}/values`. */
  secretValueList(
    subscriptionId: string,
    resourceGroupName: string,
    secretResourceName: string,
    options?: RequestOptions
  ): Promise<SecretValueResourceDescriptionList>;
  /** `DELETE .../values/{secretValueResourceName}`. */
  secretValueDelete(
    subscriptionId: string,
    resourceGroupName: string,
    secretResourceName: string,
    secretValueResourceName: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET .../values/{secretValueResourceName}`. */
  secretValueGet(
    subscriptionId: string,
    resourceGroupName: string,
    secretResourceName: string,
    secretValueResourceName: string,
    options?: RequestOptions
  ): Promise<SecretValueResourceDescription>;
  /** `PUT .../values/{secretValueResourceName}`. */
  secretValueCreate(
    subscriptionId: string,
    resourceGroupName: string,
    secretResourceName: string,
    secretValueResourceName: string,
    body: SecretValueResourceDescription,
    options?: RequestOptions
  ): Promise<SecretValueResourceDescription>;
  /** `POST .../values/{secretValueResourceName}/list_value` - lists the decrypted value. */
  secretValueListValue(
    subscriptionId: string,
    resourceGroupName: string,
    secretResourceName: string,
    secretValueResourceName: string,
    options?: RequestOptions
  ): Promise<SecretValue>;
  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/volumes`. */
  volumeListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options?: RequestOptions
  ): Promise<VolumeResourceDescriptionList>;
  /** `DELETE .../volumes/{volumeResourceName}`. */
  volumeDelete(
    subscriptionId: string,
    resourceGroupName: string,
    volumeResourceName: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET .../volumes/{volumeResourceName}`. */
  volumeGet(
    subscriptionId: string,
    resourceGroupName: string,
    volumeResourceName: string,
    options?: RequestOptions
  ): Promise<VolumeResourceDescription>;
  /** `PUT .../volumes/{volumeResourceName}`. */
  volumeCreate(
    subscriptionId: string,
    resourceGroupName: string,
    volumeResourceName: string,
    body: VolumeResourceDescription,
    options?: RequestOptions
  ): Promise<VolumeResourceDescription>;
}

export class ServiceFabricMeshClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly provider: (() => Promise<string>) | undefined;
  private readonly extra: Readonly<Record<string, string>>;
  private readonly timeout: number;
  private readonly retries: number;
  private readonly delay: number;
  private readonly sender: FetchLike;
  private pending: Promise<string> | null = null;
  private cached: string | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.provider = options.tokenProvider;
    this.extra = options.headers ?? {};
    this.timeout = options.timeoutMs ?? 15_000;
    this.retries = options.maxRetries ?? 2;
    this.delay = options.baseDelayMs ?? 50;
    this.sender = options.fetch ?? globalThis.fetch;

    const surfaces = this as unknown as Record<string, unknown>;
    for (const [name, verb, path, extra] of OPERATIONS) {
      const count = paramNames(path).length;
      const wide = extra === undefined ? 0 : 1;
      surfaces[name] = (...args: unknown[]): Promise<unknown> =>
        this.dispatch(
          verb,
          path,
          args,
          args.length > count + wide ? (args[args.length - 1] as RequestOptions) : undefined,
          extra === "b" ? args[count] : undefined,
          extra === "q" ? { tail: args[count] as QueryValue } : undefined
        );
    }
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    let base: URL;
    try {
      base = new URL(this.baseUrl);
    } catch {
      throw new Error("Invalid base URL");
    }
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username.length > 0 || base.password.length > 0) {
      throw new Error("Base URL must not embed credentials");
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.origin !== base.origin || url.host !== base.host) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (!unsafe(key) && value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute any OpenAPI operation by method and path template. */
  async request<T>(method: string, pathTemplate: string, params: RequestParams = {}): Promise<T> {
    const path = fillPath(pathTemplate, params.pathParams ?? {});
    const verb = method.toUpperCase();
    if (!/^[A-Z]+$/.test(verb)) {
      throw new Error(`Invalid HTTP method: ${verb.replace(/[\r\n]/g, "")}`);
    }
    return (await this.sendRaw(verb, path, params)) as T;
  }

  /**
   * Positional-argument dispatcher shared by every generated operation method:
   * the parameter names are read straight from the path template, so callers
   * only pass their typed arguments in template order.
   */
  private dispatch<T>(
    method: string,
    path: string,
    args: readonly unknown[],
    options?: RequestOptions,
    body?: unknown,
    query?: Readonly<Record<string, QueryValue>>
  ): Promise<T> {
    const pathParams: Record<string, string> = {};
    const names = paramNames(path);
    for (let index = 0; index < names.length; index += 1) {
      pathParams[names[index] as string] = args[index] as string;
    }
    return this.request<T>(method, path, { pathParams, body, query, signal: options?.signal });
  }

  /**
   * Resolve the bearer token, collapsing concurrent callers onto one in-flight
   * refresh so an OAuth refresh race cannot fan out into N provider calls.
   */
  private async resolveToken(): Promise<string | undefined> {
    if (this.provider === undefined) {
      return this.token;
    }
    if (this.cached !== undefined) {
      return this.cached;
    }
    if (this.pending === null) {
      this.pending = this.provider().finally(() => {
        this.pending = null;
      });
    }
    const token = await this.pending;
    this.cached = token;
    return token;
  }

  private async sendRaw(method: string, path: string, params: RequestParams): Promise<unknown> {
    const url = this.buildUrl(path, { ...params.query, "api-version": this.apiVersion });
    const body = encodePayload(params.body);
    const token = await this.resolveToken();

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeout);
      const forward = (): void => controller.abort();
      params.signal?.addEventListener("abort", forward, { once: true });
      try {
        if (params.signal?.aborted === true) {
          throw new Error("aborted");
        }
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.extra)) {
          if (!unsafe(key.toLowerCase())) {
            headers.set(key, safeHeader(value));
          }
        }
        headers.set("Accept", "application/json");
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${safeHeader(token)}`);
        }

        const response = await this.sender(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        const data = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return data;
        }
        const status = response.status;
        if ((status === 429 || status === 502 || status === 503 || status === 504) && attempt < this.retries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await pause(retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.delay * (attempt + 1));
          continue;
        }
        throw new ApiError(`HTTP ${status} for ${method} ${path}`, status, data);
      } catch (error) {
        if (error instanceof ApiError || controller.signal.aborted) {
          throw error;
        }
        if (attempt >= this.retries) {
          const message = error instanceof Error ? error.message : String(error);
          throw new Error(`Request failed: ${method} ${path}: ${redact(message, [token, this.token])}`);
        }
        await pause(this.delay * (attempt + 1));
      } finally {
        clearTimeout(timer);
        params.signal?.removeEventListener("abort", forward);
      }
    }
  }
}

/** Convenience factory mirroring `new ServiceFabricMeshClient(options)`. */
export function createClient(options: ClientOptions = {}): ServiceFabricMeshClient {
  return new ServiceFabricMeshClient(options);
}
