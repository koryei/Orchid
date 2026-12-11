/**
 * Public TypeScript models for the Azure Container Instance SDK.
 *
 * All models mirror the OpenAPI document
 * (`apisguru-apis-azure.com-containerinstance-containerinstance-2018-10-01-swagger`).
 * This module is type-only and erases to zero runtime bytes.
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

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Parameters accepted by `ContainerInstanceClient.listLogs`. */
export interface ListLogsParams {
  /** Number of lines to show from the tail of the log. */
  readonly tail?: number;
}

/** Constructor options for `ContainerInstanceClient`. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-10-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /**
   * Optional OAuth2 token provider. Concurrent requests share a single
   * in-flight refresh so a token race can never issue duplicate refreshes.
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

/** The Resource model definition shared by ARM resources. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** The display information of an operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** An operation for the Azure Container Instance service. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
  readonly origin?: string;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** The operation list response. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** The port exposed on a container group or instance. */
export interface Port {
  readonly port?: number;
  readonly protocol?: string;
}

/** The GPU resource. */
export interface GpuResource {
  readonly count?: number;
  readonly sku?: string;
}

/** The resource requirements of a container. */
export interface ResourceRequirements {
  readonly limits?: { readonly cpu?: number; readonly gpu?: GpuResource; readonly memoryInGB?: number };
  readonly requests?: { readonly cpu?: number; readonly gpu?: GpuResource; readonly memoryInGB?: number };
}

/** The environment variable to set within the container instance. */
export interface EnvironmentVariable {
  readonly name?: string;
  readonly secureValue?: string;
  readonly value?: string;
}

/** The properties of the volume mount. */
export interface VolumeMount {
  readonly mountPath?: string;
  readonly name?: string;
  readonly readOnly?: boolean;
}

/** The properties of a volume. */
export interface Volume {
  readonly azureFile?: {
    readonly readOnly?: boolean;
    readonly shareName?: string;
    readonly storageAccountKey?: string;
    readonly storageAccountName?: string;
  };
  readonly emptyDir?: Record<string, never>;
  readonly gitRepo?: { readonly directory?: string; readonly repository?: string; readonly revision?: string };
  readonly name?: string;
  readonly secret?: Readonly<Record<string, string>>;
}

/** The container instance state. */
export interface ContainerState {
  readonly detailStatus?: string;
  readonly exitCode?: number;
  readonly finishTime?: string;
  readonly startTime?: string;
  readonly state?: string;
}

/** A container group or container instance event. */
export interface Event {
  readonly count?: number;
  readonly firstTimestamp?: string;
  readonly lastTimestamp?: string;
  readonly message?: string;
  readonly name?: string;
  readonly type?: string;
}

/** The container probe, for liveness or readiness. */
export interface ContainerProbe {
  readonly exec?: { readonly command?: readonly string[] };
  readonly failureThreshold?: number;
  readonly httpGet?: { readonly path?: string; readonly port?: number; readonly scheme?: string };
  readonly initialDelaySeconds?: number;
  readonly periodSeconds?: number;
  readonly successThreshold?: number;
  readonly timeoutSeconds?: number;
}

/** The container instance properties. */
export interface ContainerProperties {
  readonly command?: readonly string[];
  readonly environmentVariables?: readonly EnvironmentVariable[];
  readonly image?: string;
  readonly instanceView?: {
    readonly currentState?: ContainerState;
    readonly events?: readonly Event[];
    readonly previousState?: ContainerState;
    readonly restartCount?: number;
  };
  readonly livenessProbe?: ContainerProbe;
  readonly ports?: readonly Port[];
  readonly readinessProbe?: ContainerProbe;
  readonly resources?: ResourceRequirements;
  readonly volumeMounts?: readonly VolumeMount[];
}

/** A container instance. */
export interface Container {
  readonly name?: string;
  readonly properties?: ContainerProperties;
}

/** Image registry credential. */
export interface ImageRegistryCredential {
  readonly password?: string;
  readonly server?: string;
  readonly username?: string;
}

/** Identity for the container group. */
export interface ContainerGroupIdentity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type?: string;
  readonly userAssignedIdentities?: Readonly<Record<string, Readonly<Record<string, string>>>>;
}

/** The container group properties. */
export interface ContainerGroupProperties {
  readonly containers?: readonly Container[];
  readonly diagnostics?: {
    readonly logAnalytics?: {
      readonly logType?: string;
      readonly metadata?: Readonly<Record<string, string>>;
      readonly workspaceId?: string;
      readonly workspaceKey?: string;
    };
  };
  readonly dnsConfig?: {
    readonly nameServers?: readonly string[];
    readonly options?: string;
    readonly searchDomains?: string;
  };
  readonly imageRegistryCredentials?: readonly ImageRegistryCredential[];
  readonly instanceView?: { readonly events?: readonly Event[]; readonly state?: string };
  readonly ipAddress?: {
    readonly dnsNameLabel?: string;
    readonly fqdn?: string;
    readonly ip?: string;
    readonly ports?: readonly Port[];
    readonly type?: string;
  };
  readonly networkProfile?: { readonly id?: string };
  readonly osType?: string;
  readonly provisioningState?: string;
  readonly restartPolicy?: string;
  readonly volumes?: readonly Volume[];
}

/** A container group. */
export interface ContainerGroup extends Resource {
  readonly identity?: ContainerGroupIdentity;
  readonly properties?: ContainerGroupProperties;
}

/** The container group list response. */
export interface ContainerGroupListResult {
  readonly nextLink?: string;
  readonly value?: readonly ContainerGroup[];
}

/** The cached image and OS type. */
export interface CachedImages {
  readonly id?: string;
  readonly image?: string;
  readonly osType?: string;
}

/** The response containing cached images. */
export interface CachedImagesListResult {
  readonly nextLink?: string;
  readonly value?: readonly CachedImages[];
}

/** The supported capabilities of a region. */
export interface Capabilities {
  readonly capabilities?: {
    readonly maxCpu?: number;
    readonly maxGpuCount?: number;
    readonly maxMemoryInGB?: number;
  };
  readonly gpu?: string;
  readonly ipAddressType?: string;
  readonly location?: string;
  readonly osType?: string;
  readonly resourceType?: string;
}

/** The response containing list of capabilities. */
export interface CapabilitiesListResult {
  readonly nextLink?: string;
  readonly value?: readonly Capabilities[];
}

/** A single usage result. */
export interface Usage {
  readonly currentValue?: number;
  readonly limit?: number;
  readonly name?: { readonly localizedValue?: string; readonly value?: string };
  readonly unit?: string;
}

/** The response containing the usage data. */
export interface UsageListResult {
  readonly value?: readonly Usage[];
}

/** The terminal size of the exec request. */
export interface ContainerExecRequestTerminalSize {
  readonly cols?: number;
  readonly rows?: number;
}

/** The container exec request. */
export interface ContainerExecRequest {
  readonly command?: string;
  readonly terminalSize?: ContainerExecRequestTerminalSize;
}

/** The information for the container exec command. */
export interface ContainerExecResponse {
  readonly password?: string;
  readonly webSocketUri?: string;
}

/** The logs of a container instance. */
export interface Logs {
  readonly content?: string;
}
