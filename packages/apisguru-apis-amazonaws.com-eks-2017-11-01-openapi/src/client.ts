/**
 * Zero-dependency TypeScript SDK for the Amazon Elastic Kubernetes Service
 * (EKS) API (2017-11-01).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a thin typed wrapper over one shared
 * transport that resolves the OpenAPI path template, query parameters and
 * optional JSON body described by
 * `specs/valid/apisguru-apis-amazonaws.com-eks-2017-11-01-openapi.json`.
 */
import { appendQuery, fillPath, resolveSameOrigin, splitTemplate, type QueryParams } from "./url";
import { assertSafeHeaders, serializeJson } from "./security";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link EksClient}. */
export interface EksClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class EksApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "EksApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://eks.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Map of tag key to tag value. */
export type TagMap = Record<string, string>;

/** Cluster name, `^[0-9A-Za-z][A-Za-z0-9\-_]*` between 1 and 100 characters. */
export type ClusterName = string;

/** Kubernetes taint applied to managed node group nodes. */
export interface Taint {
  key?: string;
  value?: string;
  effect?: "NO_SCHEDULE" | "NO_EXECUTE" | "PREFER_NO_SCHEDULE";
}

/** Scaling configuration for a managed node group Auto Scaling group. */
export interface NodegroupScalingConfig {
  minSize?: number;
  maxSize?: number;
  desiredSize?: number;
}

/** VPC configuration for a cluster request. */
export interface VpcConfigRequest {
  subnetIds?: string[];
  securityGroupIds?: string[];
  endpointPublicAccess?: boolean;
  endpointPrivateAccess?: boolean;
  publicAccessCidrs?: string[];
}

/** Launch template specification for a node group. */
export interface LaunchTemplateSpecification {
  name?: string;
  version?: string;
  id?: string;
}

/** Encryption configuration entry for a cluster. */
export interface EncryptionConfig {
  resources?: string[];
  provider?: { keyArn?: string };
}

/** One control plane log type toggle. */
export interface LogSetup {
  types?: Array<"api" | "audit" | "authenticator" | "controllerManager" | "scheduler">;
  enabled?: boolean;
}

/** Asynchronous update record returned by mutating operations. */
export interface Update {
  id?: string;
  status?: "InProgress" | "Failed" | "Cancelled" | "Successful";
  type?: string;
  params?: Array<{ type?: string; value?: string }>;
  createdAt?: string;
  errors?: Array<{ errorCode?: string; errorMessage?: string; resourceIds?: string[] }>;
}

/** An Amazon EKS cluster. */
export interface Cluster {
  name?: string;
  arn?: string;
  createdAt?: string;
  version?: string;
  endpoint?: string;
  roleArn?: string;
  status?: "CREATING" | "ACTIVE" | "DELETING" | "FAILED" | "UPDATING" | "PENDING";
  platformVersion?: string;
  tags?: TagMap;
  certificateAuthority?: { data?: string };
  resourcesVpcConfig?: JsonObject;
  kubernetesNetworkConfig?: JsonObject;
  identity?: JsonObject;
  logging?: JsonObject;
  health?: JsonObject;
  outpostConfig?: JsonObject;
  encryptionConfig?: EncryptionConfig[];
  connectorConfig?: JsonObject;
}

/** An Amazon EKS add-on. */
export interface Addon {
  addonName?: string;
  clusterName?: string;
  status?: string;
  addonVersion?: string;
  addonArn?: string;
  serviceAccountRoleArn?: string;
  createdAt?: string;
  modifiedAt?: string;
  tags?: TagMap;
  publisher?: string;
  owner?: string;
  configurationValues?: string;
  health?: JsonObject;
  marketplaceInformation?: JsonObject;
}

/** Information about an add-on and its versions. */
export interface AddonInfo {
  addonName?: string;
  type?: string;
  publisher?: string;
  owner?: string;
  addonVersions?: JsonObject[];
  marketplaceInformation?: JsonObject;
}

/** An Amazon EKS Fargate profile. */
export interface FargateProfile {
  fargateProfileName?: string;
  fargateProfileArn?: string;
  clusterName?: string;
  createdAt?: string;
  podExecutionRoleArn?: string;
  subnets?: string[];
  selectors?: Array<{ namespace?: string; labels?: Record<string, string> }>;
  status?: "CREATING" | "ACTIVE" | "DELETING" | "CREATE_FAILED" | "DELETE_FAILED";
  tags?: TagMap;
}

/** An Amazon EKS managed node group. */
export interface Nodegroup {
  nodegroupName?: string;
  nodegroupArn?: string;
  clusterName?: string;
  version?: string;
  releaseVersion?: string;
  createdAt?: string;
  modifiedAt?: string;
  status?: "CREATING" | "ACTIVE" | "UPDATING" | "DELETING" | "CREATE_FAILED" | "DELETE_FAILED" | "DEGRADED";
  capacityType?: "ON_DEMAND" | "SPOT";
  scalingConfig?: NodegroupScalingConfig;
  instanceTypes?: string[];
  subnets?: string[];
  amiType?: string;
  nodeRole?: string;
  labels?: Record<string, string>;
  taints?: Taint[];
  diskSize?: number;
  tags?: TagMap;
  health?: JsonObject;
  resources?: JsonObject;
  launchTemplate?: LaunchTemplateSpecification;
  updateConfig?: { maxUnavailable?: number; maxUnavailablePercentage?: number };
  remoteAccess?: { ec2SshKey?: string; sourceSecurityGroups?: string[] };
}

interface CallOptions {
  pathParams?: Record<string, string | number | boolean | undefined>;
  query?: QueryParams;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: "/clusters/{name}/encryption-config/associate",
    operationId: "AssociateEncryptionConfig",
  },
  {
    method: "POST",
    path: "/clusters/{name}/identity-provider-configs/associate",
    operationId: "AssociateIdentityProviderConfig",
  },
  { method: "POST", path: "/clusters/{name}/addons", operationId: "CreateAddon" },
  { method: "GET", path: "/clusters/{name}/addons", operationId: "ListAddons" },
  { method: "POST", path: "/clusters", operationId: "CreateCluster" },
  { method: "GET", path: "/clusters", operationId: "ListClusters" },
  {
    method: "POST",
    path: "/clusters/{name}/fargate-profiles",
    operationId: "CreateFargateProfile",
  },
  {
    method: "GET",
    path: "/clusters/{name}/fargate-profiles",
    operationId: "ListFargateProfiles",
  },
  { method: "POST", path: "/clusters/{name}/node-groups", operationId: "CreateNodegroup" },
  { method: "GET", path: "/clusters/{name}/node-groups", operationId: "ListNodegroups" },
  {
    method: "DELETE",
    path: "/clusters/{name}/addons/{addonName}",
    operationId: "DeleteAddon",
  },
  {
    method: "GET",
    path: "/clusters/{name}/addons/{addonName}",
    operationId: "DescribeAddon",
  },
  { method: "DELETE", path: "/clusters/{name}", operationId: "DeleteCluster" },
  { method: "GET", path: "/clusters/{name}", operationId: "DescribeCluster" },
  {
    method: "DELETE",
    path: "/clusters/{name}/fargate-profiles/{fargateProfileName}",
    operationId: "DeleteFargateProfile",
  },
  {
    method: "GET",
    path: "/clusters/{name}/fargate-profiles/{fargateProfileName}",
    operationId: "DescribeFargateProfile",
  },
  {
    method: "DELETE",
    path: "/clusters/{name}/node-groups/{nodegroupName}",
    operationId: "DeleteNodegroup",
  },
  {
    method: "GET",
    path: "/clusters/{name}/node-groups/{nodegroupName}",
    operationId: "DescribeNodegroup",
  },
  { method: "DELETE", path: "/cluster-registrations/{name}", operationId: "DeregisterCluster" },
  {
    method: "GET",
    path: "/addons/configuration-schemas#addonName&addonVersion",
    operationId: "DescribeAddonConfiguration",
  },
  {
    method: "GET",
    path: "/addons/supported-versions",
    operationId: "DescribeAddonVersions",
  },
  {
    method: "POST",
    path: "/clusters/{name}/identity-provider-configs/describe",
    operationId: "DescribeIdentityProviderConfig",
  },
  {
    method: "GET",
    path: "/clusters/{name}/updates/{updateId}",
    operationId: "DescribeUpdate",
  },
  {
    method: "POST",
    path: "/clusters/{name}/identity-provider-configs/disassociate",
    operationId: "DisassociateIdentityProviderConfig",
  },
  {
    method: "GET",
    path: "/clusters/{name}/identity-provider-configs",
    operationId: "ListIdentityProviderConfigs",
  },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "GET", path: "/clusters/{name}/updates", operationId: "ListUpdates" },
  { method: "POST", path: "/clusters/{name}/updates", operationId: "UpdateClusterVersion" },
  { method: "POST", path: "/cluster-registrations", operationId: "RegisterCluster" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
  {
    method: "POST",
    path: "/clusters/{name}/addons/{addonName}/update",
    operationId: "UpdateAddon",
  },
  {
    method: "POST",
    path: "/clusters/{name}/update-config",
    operationId: "UpdateClusterConfig",
  },
  {
    method: "POST",
    path: "/clusters/{name}/node-groups/{nodegroupName}/update-config",
    operationId: "UpdateNodegroupConfig",
  },
  {
    method: "POST",
    path: "/clusters/{name}/node-groups/{nodegroupName}/update-version",
    operationId: "UpdateNodegroupVersion",
  },
];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for the Amazon EKS API.
 *
 * Transport concerns (origin locking, header validation, payload limits,
 * timeouts, abort signals, retry with backoff) live in one place so each
 * endpoint method stays a thin, typed wrapper.
 */
export class EksClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: EksClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://eks.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    assertSafeHeaders(this.defaultHeaders);
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  private async request<T>(
    method: string,
    operationId: string,
    template: string,
    options: CallOptions = {}
  ): Promise<T> {
    const parts = splitTemplate(template);
    const query: QueryParams = { ...options.query };
    for (const key of parts.fragmentKeys) {
      const value = query[key];
      if (value === undefined || value === null) {
        throw new Error(`Missing required query parameter: ${key}`);
      }
    }
    const url = this.buildUrl(fillPath(parts.path, options.pathParams ?? {}), query);
    const payload = options.body === undefined ? undefined : serializeJson(options.body);
    const extraHeaders = options.headers ?? {};
    assertSafeHeaders(extraHeaders);
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(extraHeaders)) {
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
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new EksApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof EksApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Associates an encryption configuration with an existing cluster. */
  associateEncryptionConfig(
    input: { name: string; encryptionConfig: EncryptionConfig[]; clientRequestToken?: string },
    options?: RequestOptions
  ): Promise<{ update?: Update }> {
    const { name, ...body } = input;
    return this.request(
      "POST",
      "AssociateEncryptionConfig",
      "/clusters/{name}/encryption-config/associate",
      { pathParams: { name }, body, ...options }
    );
  }

  /** Associates an OIDC identity provider configuration with a cluster. */
  associateIdentityProviderConfig(
    input: { name: string; oidc: JsonObject; tags?: TagMap; clientRequestToken?: string },
    options?: RequestOptions
  ): Promise<{ update?: Update; tags?: TagMap }> {
    const { name, ...body } = input;
    return this.request(
      "POST",
      "AssociateIdentityProviderConfig",
      "/clusters/{name}/identity-provider-configs/associate",
      { pathParams: { name }, body, ...options }
    );
  }

  /** Creates an Amazon EKS add-on. */
  createAddon(
    input: {
      name: string;
      addonName: string;
      addonVersion?: string;
      serviceAccountRoleArn?: string;
      resolveConflicts?: "OVERWRITE" | "NONE" | "PRESERVE";
      clientRequestToken?: string;
      tags?: TagMap;
      configurationValues?: string;
    },
    options?: RequestOptions
  ): Promise<{ addon?: Addon }> {
    const { name, ...body } = input;
    return this.request("POST", "CreateAddon", "/clusters/{name}/addons", {
      pathParams: { name },
      body,
      ...options
    });
  }

  /** Lists the add-ons installed on a cluster. */
  listAddons(
    input: { name: string; maxResults?: number; nextToken?: string },
    options?: RequestOptions
  ): Promise<{ addons?: string[]; nextToken?: string }> {
    const { name, ...query } = input;
    return this.request("GET", "ListAddons", "/clusters/{name}/addons", {
      pathParams: { name },
      query,
      ...options
    });
  }

  /** Creates an Amazon EKS control plane. */
  createCluster(
    input: {
      name: string;
      roleArn: string;
      resourcesVpcConfig: VpcConfigRequest;
      version?: string;
      kubernetesNetworkConfig?: JsonObject;
      logging?: JsonObject;
      clientRequestToken?: string;
      tags?: TagMap;
      encryptionConfig?: EncryptionConfig[];
      outpostConfig?: JsonObject;
    },
    options?: RequestOptions
  ): Promise<{ cluster?: Cluster }> {
    return this.request("POST", "CreateCluster", "/clusters", { body: input, ...options });
  }

  /** Lists the Amazon EKS clusters in the account and Region. */
  listClusters(
    input: { maxResults?: number; nextToken?: string; include?: string[] } = {},
    options?: RequestOptions
  ): Promise<{ clusters?: string[]; nextToken?: string }> {
    return this.request("GET", "ListClusters", "/clusters", { query: input, ...options });
  }

  /** Creates a Fargate profile for a cluster. */
  createFargateProfile(
    input: {
      name: string;
      fargateProfileName: string;
      podExecutionRoleArn: string;
      subnets?: string[];
      selectors?: Array<{ namespace?: string; labels?: Record<string, string> }>;
      clientRequestToken?: string;
      tags?: TagMap;
    },
    options?: RequestOptions
  ): Promise<{ fargateProfile?: FargateProfile }> {
    const { name, ...body } = input;
    return this.request("POST", "CreateFargateProfile", "/clusters/{name}/fargate-profiles", {
      pathParams: { name },
      body,
      ...options
    });
  }

  /** Lists the Fargate profiles associated with a cluster. */
  listFargateProfiles(
    input: { name: string; maxResults?: number; nextToken?: string },
    options?: RequestOptions
  ): Promise<{ fargateProfileNames?: string[]; nextToken?: string }> {
    const { name, ...query } = input;
    return this.request("GET", "ListFargateProfiles", "/clusters/{name}/fargate-profiles", {
      pathParams: { name },
      query,
      ...options
    });
  }

  /** Creates a managed node group for a cluster. */
  createNodegroup(
    input: {
      name: string;
      nodegroupName: string;
      subnets: string[];
      nodeRole: string;
      scalingConfig?: NodegroupScalingConfig;
      diskSize?: number;
      instanceTypes?: string[];
      amiType?: string;
      remoteAccess?: { ec2SshKey?: string; sourceSecurityGroups?: string[] };
      labels?: Record<string, string>;
      taints?: Taint[];
      tags?: TagMap;
      clientRequestToken?: string;
      launchTemplate?: LaunchTemplateSpecification;
      updateConfig?: { maxUnavailable?: number; maxUnavailablePercentage?: number };
      capacityType?: "ON_DEMAND" | "SPOT";
      version?: string;
      releaseVersion?: string;
    },
    options?: RequestOptions
  ): Promise<{ nodegroup?: Nodegroup }> {
    const { name, ...body } = input;
    return this.request("POST", "CreateNodegroup", "/clusters/{name}/node-groups", {
      pathParams: { name },
      body,
      ...options
    });
  }

  /** Lists the managed node groups associated with a cluster. */
  listNodegroups(
    input: { name: string; maxResults?: number; nextToken?: string },
    options?: RequestOptions
  ): Promise<{ nodegroups?: string[]; nextToken?: string }> {
    const { name, ...query } = input;
    return this.request("GET", "ListNodegroups", "/clusters/{name}/node-groups", {
      pathParams: { name },
      query,
      ...options
    });
  }

  /** Deletes an add-on from a cluster. */
  deleteAddon(
    input: { name: string; addonName: string; preserve?: boolean },
    options?: RequestOptions
  ): Promise<{ addon?: Addon }> {
    const { name, addonName, preserve } = input;
    return this.request("DELETE", "DeleteAddon", "/clusters/{name}/addons/{addonName}", {
      pathParams: { name, addonName },
      query: { preserve },
      ...options
    });
  }

  /** Describes an add-on installed on a cluster. */
  describeAddon(
    input: { name: string; addonName: string },
    options?: RequestOptions
  ): Promise<{ addon?: Addon }> {
    return this.request("GET", "DescribeAddon", "/clusters/{name}/addons/{addonName}", {
      pathParams: input,
      ...options
    });
  }

  /** Deletes a cluster control plane. */
  deleteCluster(input: { name: string }, options?: RequestOptions): Promise<{ cluster?: Cluster }> {
    return this.request("DELETE", "DeleteCluster", "/clusters/{name}", {
      pathParams: input,
      ...options
    });
  }

  /** Returns descriptive information about a cluster. */
  describeCluster(
    input: { name: string },
    options?: RequestOptions
  ): Promise<{ cluster?: Cluster }> {
    return this.request("GET", "DescribeCluster", "/clusters/{name}", {
      pathParams: input,
      ...options
    });
  }

  /** Deletes a Fargate profile. */
  deleteFargateProfile(
    input: { name: string; fargateProfileName: string },
    options?: RequestOptions
  ): Promise<{ fargateProfile?: FargateProfile }> {
    return this.request(
      "DELETE",
      "DeleteFargateProfile",
      "/clusters/{name}/fargate-profiles/{fargateProfileName}",
      { pathParams: input, ...options }
    );
  }

  /** Describes a Fargate profile. */
  describeFargateProfile(
    input: { name: string; fargateProfileName: string },
    options?: RequestOptions
  ): Promise<{ fargateProfile?: FargateProfile }> {
    return this.request(
      "GET",
      "DescribeFargateProfile",
      "/clusters/{name}/fargate-profiles/{fargateProfileName}",
      { pathParams: input, ...options }
    );
  }

  /** Deletes a managed node group. */
  deleteNodegroup(
    input: { name: string; nodegroupName: string },
    options?: RequestOptions
  ): Promise<{ nodegroup?: Nodegroup }> {
    return this.request(
      "DELETE",
      "DeleteNodegroup",
      "/clusters/{name}/node-groups/{nodegroupName}",
      { pathParams: input, ...options }
    );
  }

  /** Describes a managed node group. */
  describeNodegroup(
    input: { name: string; nodegroupName: string },
    options?: RequestOptions
  ): Promise<{ nodegroup?: Nodegroup }> {
    return this.request(
      "GET",
      "DescribeNodegroup",
      "/clusters/{name}/node-groups/{nodegroupName}",
      { pathParams: input, ...options }
    );
  }

  /** Deregisters a connected cluster from the Amazon EKS control plane. */
  deregisterCluster(
    input: { name: string },
    options?: RequestOptions
  ): Promise<{ cluster?: Cluster }> {
    return this.request("DELETE", "DeregisterCluster", "/cluster-registrations/{name}", {
      pathParams: input,
      ...options
    });
  }

  /** Returns the configuration schema of an add-on version. */
  describeAddonConfiguration(
    input: { addonName: string; addonVersion: string },
    options?: RequestOptions
  ): Promise<{ addonName?: string; addonVersion?: string; configurationSchema?: string }> {
    return this.request(
      "GET",
      "DescribeAddonConfiguration",
      "/addons/configuration-schemas#addonName&addonVersion",
      { query: input, ...options }
    );
  }

  /** Describes the versions available for an add-on. */
  describeAddonVersions(
    input: {
      kubernetesVersion?: string;
      maxResults?: number;
      nextToken?: string;
      addonName?: string;
      types?: string[];
      publishers?: string[];
      owners?: string[];
    } = {},
    options?: RequestOptions
  ): Promise<{ addons?: AddonInfo[]; nextToken?: string }> {
    return this.request("GET", "DescribeAddonVersions", "/addons/supported-versions", {
      query: input,
      ...options
    });
  }

  /** Describes an identity provider configuration. */
  describeIdentityProviderConfig(
    input: { name: string; identityProviderConfig: { type: string; name: string } },
    options?: RequestOptions
  ): Promise<{ identityProviderConfig?: JsonObject }> {
    const { name, ...body } = input;
    return this.request(
      "POST",
      "DescribeIdentityProviderConfig",
      "/clusters/{name}/identity-provider-configs/describe",
      { pathParams: { name }, body, ...options }
    );
  }

  /** Describes an update against a cluster, node group or add-on. */
  describeUpdate(
    input: { name: string; updateId: string; nodegroupName?: string; addonName?: string },
    options?: RequestOptions
  ): Promise<{ update?: Update }> {
    const { name, updateId, ...query } = input;
    return this.request("GET", "DescribeUpdate", "/clusters/{name}/updates/{updateId}", {
      pathParams: { name, updateId },
      query,
      ...options
    });
  }

  /** Disassociates an identity provider configuration from a cluster. */
  disassociateIdentityProviderConfig(
    input: {
      name: string;
      identityProviderConfig: { type: string; name: string };
      clientRequestToken?: string;
    },
    options?: RequestOptions
  ): Promise<{ update?: Update }> {
    const { name, ...body } = input;
    return this.request(
      "POST",
      "DisassociateIdentityProviderConfig",
      "/clusters/{name}/identity-provider-configs/disassociate",
      { pathParams: { name }, body, ...options }
    );
  }

  /** Lists the identity provider configurations for a cluster. */
  listIdentityProviderConfigs(
    input: { name: string; maxResults?: number; nextToken?: string },
    options?: RequestOptions
  ): Promise<{ identityProviderConfigs?: JsonObject[]; nextToken?: string }> {
    const { name, ...query } = input;
    return this.request(
      "GET",
      "ListIdentityProviderConfigs",
      "/clusters/{name}/identity-provider-configs",
      { pathParams: { name }, query, ...options }
    );
  }

  /** Lists the tags for an Amazon EKS resource. */
  listTagsForResource(
    input: { resourceArn: string },
    options?: RequestOptions
  ): Promise<{ tags?: TagMap }> {
    return this.request("GET", "ListTagsForResource", "/tags/{resourceArn}", {
      pathParams: input,
      ...options
    });
  }

  /** Associates tags with an Amazon EKS resource. */
  tagResource(
    input: { resourceArn: string; tags: TagMap },
    options?: RequestOptions
  ): Promise<JsonObject> {
    const { resourceArn, ...body } = input;
    return this.request<JsonObject>("POST", "TagResource", "/tags/{resourceArn}", {
      pathParams: { resourceArn },
      body,
      ...options
    });
  }

  /** Lists the updates associated with a cluster or node group. */
  listUpdates(
    input: {
      name: string;
      nodegroupName?: string;
      addonName?: string;
      nextToken?: string;
      maxResults?: number;
    },
    options?: RequestOptions
  ): Promise<{ updateIds?: string[]; nextToken?: string }> {
    const { name, ...query } = input;
    return this.request("GET", "ListUpdates", "/clusters/{name}/updates", {
      pathParams: { name },
      query,
      ...options
    });
  }

  /** Updates a cluster to the specified Kubernetes version. */
  updateClusterVersion(
    input: { name: string; version: string; clientRequestToken?: string },
    options?: RequestOptions
  ): Promise<{ update?: Update }> {
    const { name, ...body } = input;
    return this.request("POST", "UpdateClusterVersion", "/clusters/{name}/updates", {
      pathParams: { name },
      body,
      ...options
    });
  }

  /** Connects a Kubernetes cluster to the Amazon EKS control plane. */
  registerCluster(
    input: {
      name: string;
      connectorConfig: { roleArn: string; provider?: string };
      clientRequestToken?: string;
      tags?: TagMap;
    },
    options?: RequestOptions
  ): Promise<{ cluster?: Cluster }> {
    return this.request("POST", "RegisterCluster", "/cluster-registrations", {
      body: input,
      ...options
    });
  }

  /** Deletes specified tags from a resource. */
  untagResource(
    input: { resourceArn: string; tagKeys: string[] },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("DELETE", "UntagResource", "/tags/{resourceArn}#tagKeys", {
      pathParams: { resourceArn: input.resourceArn },
      query: { tagKeys: input.tagKeys },
      ...options
    });
  }

  /** Updates an Amazon EKS add-on. */
  updateAddon(
    input: {
      name: string;
      addonName: string;
      addonVersion?: string;
      serviceAccountRoleArn?: string;
      resolveConflicts?: "OVERWRITE" | "NONE" | "PRESERVE";
      clientRequestToken?: string;
      configurationValues?: string;
    },
    options?: RequestOptions
  ): Promise<{ update?: Update }> {
    const { name, addonName, ...body } = input;
    return this.request("POST", "UpdateAddon", "/clusters/{name}/addons/{addonName}/update", {
      pathParams: { name, addonName },
      body,
      ...options
    });
  }

  /** Updates an Amazon EKS cluster configuration. */
  updateClusterConfig(
    input: {
      name: string;
      resourcesVpcConfig?: VpcConfigRequest;
      logging?: { clusterLogging?: LogSetup[] };
      clientRequestToken?: string;
    },
    options?: RequestOptions
  ): Promise<{ update?: Update }> {
    const { name, ...body } = input;
    return this.request("POST", "UpdateClusterConfig", "/clusters/{name}/update-config", {
      pathParams: { name },
      body,
      ...options
    });
  }

  /** Updates a managed node group configuration. */
  updateNodegroupConfig(
    input: {
      name: string;
      nodegroupName: string;
      labels?: { addOrUpdateLabels?: Record<string, string>; removeLabels?: string[] };
      taints?: { addOrUpdateTaints?: Taint[]; removeTaints?: Taint[] };
      scalingConfig?: NodegroupScalingConfig;
      updateConfig?: { maxUnavailable?: number; maxUnavailablePercentage?: number };
      clientRequestToken?: string;
    },
    options?: RequestOptions
  ): Promise<{ update?: Update }> {
    const { name, nodegroupName, ...body } = input;
    return this.request(
      "POST",
      "UpdateNodegroupConfig",
      "/clusters/{name}/node-groups/{nodegroupName}/update-config",
      { pathParams: { name, nodegroupName }, body, ...options }
    );
  }

  /** Updates the Kubernetes or AMI version of a managed node group. */
  updateNodegroupVersion(
    input: {
      name: string;
      nodegroupName: string;
      version?: string;
      releaseVersion?: string;
      launchTemplate?: LaunchTemplateSpecification;
      force?: boolean;
      clientRequestToken?: string;
    },
    options?: RequestOptions
  ): Promise<{ update?: Update }> {
    const { name, nodegroupName, ...body } = input;
    return this.request(
      "POST",
      "UpdateNodegroupVersion",
      "/clusters/{name}/node-groups/{nodegroupName}/update-version",
      { pathParams: { name, nodegroupName }, body, ...options }
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: EksClientConfig = {}): EksClient {
  return new EksClient(config);
}
