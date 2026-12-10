/**
 * Zero-dependency TypeScript SDK for AWS OpsWorks Stacks
 * (`apisguru-apis-amazonaws.com-opsworks-2013-02-18-openapi`).
 *
 * Every operation of the AWS OpsWorks Stacks JSON API is a `POST` to the
 * service root carrying an `X-Amz-Target: OpsWorks_20130218.<Operation>`
 * header. Only Web Standards are used: `fetch`, `URL`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Service target prefix shared by every operation. */
export const TARGET_PREFIX = "OpsWorks_20130218";

/** OpenAPI path of an operation, e.g. `/#X-Amz-Target=OpsWorks_20130218.AssignInstance`. */
export function endpointPath(operationId: string): string {
  return `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`;
}

/** 100% of the `(METHOD, path)` pairs defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: endpointPath("AssignInstance"), operationId: "AssignInstance" },
  { method: "POST", path: endpointPath("AssignVolume"), operationId: "AssignVolume" },
  { method: "POST", path: endpointPath("AssociateElasticIp"), operationId: "AssociateElasticIp" },
  { method: "POST", path: endpointPath("AttachElasticLoadBalancer"), operationId: "AttachElasticLoadBalancer" },
  { method: "POST", path: endpointPath("CloneStack"), operationId: "CloneStack" },
  { method: "POST", path: endpointPath("CreateApp"), operationId: "CreateApp" },
  { method: "POST", path: endpointPath("CreateDeployment"), operationId: "CreateDeployment" },
  { method: "POST", path: endpointPath("CreateInstance"), operationId: "CreateInstance" },
  { method: "POST", path: endpointPath("CreateLayer"), operationId: "CreateLayer" },
  { method: "POST", path: endpointPath("CreateStack"), operationId: "CreateStack" },
  { method: "POST", path: endpointPath("CreateUserProfile"), operationId: "CreateUserProfile" },
  { method: "POST", path: endpointPath("DeleteApp"), operationId: "DeleteApp" },
  { method: "POST", path: endpointPath("DeleteInstance"), operationId: "DeleteInstance" },
  { method: "POST", path: endpointPath("DeleteLayer"), operationId: "DeleteLayer" },
  { method: "POST", path: endpointPath("DeleteStack"), operationId: "DeleteStack" },
  { method: "POST", path: endpointPath("DeleteUserProfile"), operationId: "DeleteUserProfile" },
  { method: "POST", path: endpointPath("DeregisterEcsCluster"), operationId: "DeregisterEcsCluster" },
  { method: "POST", path: endpointPath("DeregisterElasticIp"), operationId: "DeregisterElasticIp" },
  { method: "POST", path: endpointPath("DeregisterInstance"), operationId: "DeregisterInstance" },
  { method: "POST", path: endpointPath("DeregisterRdsDbInstance"), operationId: "DeregisterRdsDbInstance" },
  { method: "POST", path: endpointPath("DeregisterVolume"), operationId: "DeregisterVolume" },
  { method: "POST", path: endpointPath("DescribeAgentVersions"), operationId: "DescribeAgentVersions" },
  { method: "POST", path: endpointPath("DescribeApps"), operationId: "DescribeApps" },
  { method: "POST", path: endpointPath("DescribeCommands"), operationId: "DescribeCommands" },
  { method: "POST", path: endpointPath("DescribeDeployments"), operationId: "DescribeDeployments" },
  { method: "POST", path: endpointPath("DescribeEcsClusters"), operationId: "DescribeEcsClusters" },
  { method: "POST", path: endpointPath("DescribeElasticIps"), operationId: "DescribeElasticIps" },
  { method: "POST", path: endpointPath("DescribeElasticLoadBalancers"), operationId: "DescribeElasticLoadBalancers" },
  { method: "POST", path: endpointPath("DescribeInstances"), operationId: "DescribeInstances" },
  { method: "POST", path: endpointPath("DescribeLayers"), operationId: "DescribeLayers" },
  { method: "POST", path: endpointPath("DescribeLoadBasedAutoScaling"), operationId: "DescribeLoadBasedAutoScaling" },
  { method: "POST", path: endpointPath("DescribeMyUserProfile"), operationId: "DescribeMyUserProfile" },
  { method: "POST", path: endpointPath("DescribeOperatingSystems"), operationId: "DescribeOperatingSystems" },
  { method: "POST", path: endpointPath("DescribePermissions"), operationId: "DescribePermissions" },
  { method: "POST", path: endpointPath("DescribeRaidArrays"), operationId: "DescribeRaidArrays" },
  { method: "POST", path: endpointPath("DescribeRdsDbInstances"), operationId: "DescribeRdsDbInstances" },
  { method: "POST", path: endpointPath("DescribeServiceErrors"), operationId: "DescribeServiceErrors" },
  { method: "POST", path: endpointPath("DescribeStackProvisioningParameters"), operationId: "DescribeStackProvisioningParameters" },
  { method: "POST", path: endpointPath("DescribeStackSummary"), operationId: "DescribeStackSummary" },
  { method: "POST", path: endpointPath("DescribeStacks"), operationId: "DescribeStacks" },
  { method: "POST", path: endpointPath("DescribeTimeBasedAutoScaling"), operationId: "DescribeTimeBasedAutoScaling" },
  { method: "POST", path: endpointPath("DescribeUserProfiles"), operationId: "DescribeUserProfiles" },
  { method: "POST", path: endpointPath("DescribeVolumes"), operationId: "DescribeVolumes" },
  { method: "POST", path: endpointPath("DetachElasticLoadBalancer"), operationId: "DetachElasticLoadBalancer" },
  { method: "POST", path: endpointPath("DisassociateElasticIp"), operationId: "DisassociateElasticIp" },
  { method: "POST", path: endpointPath("GetHostnameSuggestion"), operationId: "GetHostnameSuggestion" },
  { method: "POST", path: endpointPath("GrantAccess"), operationId: "GrantAccess" },
  { method: "POST", path: endpointPath("ListTags"), operationId: "ListTags" },
  { method: "POST", path: endpointPath("RebootInstance"), operationId: "RebootInstance" },
  { method: "POST", path: endpointPath("RegisterEcsCluster"), operationId: "RegisterEcsCluster" },
  { method: "POST", path: endpointPath("RegisterElasticIp"), operationId: "RegisterElasticIp" },
  { method: "POST", path: endpointPath("RegisterInstance"), operationId: "RegisterInstance" },
  { method: "POST", path: endpointPath("RegisterRdsDbInstance"), operationId: "RegisterRdsDbInstance" },
  { method: "POST", path: endpointPath("RegisterVolume"), operationId: "RegisterVolume" },
  { method: "POST", path: endpointPath("SetLoadBasedAutoScaling"), operationId: "SetLoadBasedAutoScaling" },
  { method: "POST", path: endpointPath("SetPermission"), operationId: "SetPermission" },
  { method: "POST", path: endpointPath("SetTimeBasedAutoScaling"), operationId: "SetTimeBasedAutoScaling" },
  { method: "POST", path: endpointPath("StartInstance"), operationId: "StartInstance" },
  { method: "POST", path: endpointPath("StartStack"), operationId: "StartStack" },
  { method: "POST", path: endpointPath("StopInstance"), operationId: "StopInstance" },
  { method: "POST", path: endpointPath("StopStack"), operationId: "StopStack" },
  { method: "POST", path: endpointPath("TagResource"), operationId: "TagResource" },
  { method: "POST", path: endpointPath("UnassignInstance"), operationId: "UnassignInstance" },
  { method: "POST", path: endpointPath("UnassignVolume"), operationId: "UnassignVolume" },
  { method: "POST", path: endpointPath("UntagResource"), operationId: "UntagResource" },
  { method: "POST", path: endpointPath("UpdateApp"), operationId: "UpdateApp" },
  { method: "POST", path: endpointPath("UpdateElasticIp"), operationId: "UpdateElasticIp" },
  { method: "POST", path: endpointPath("UpdateInstance"), operationId: "UpdateInstance" },
  { method: "POST", path: endpointPath("UpdateLayer"), operationId: "UpdateLayer" },
  { method: "POST", path: endpointPath("UpdateMyUserProfile"), operationId: "UpdateMyUserProfile" },
  { method: "POST", path: endpointPath("UpdateRdsDbInstance"), operationId: "UpdateRdsDbInstance" },
  { method: "POST", path: endpointPath("UpdateStack"), operationId: "UpdateStack" },
  { method: "POST", path: endpointPath("UpdateUserProfile"), operationId: "UpdateUserProfile" },
  { method: "POST", path: endpointPath("UpdateVolume"), operationId: "UpdateVolume" },
];

/** Operation identifiers defined by the AWS OpsWorks Stacks API. */
export type OperationId = (typeof SDK_ENDPOINTS)[number]["operationId"];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** A JSON scalar. */
export type JsonScalar = string | number | boolean | null;

/** Any JSON value. */
export type JsonValue = JsonScalar | readonly JsonValue[] | { readonly [key: string]: JsonValue };

/** A JSON object payload. */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

/** String map used for stack, layer and app attributes. */
export type StringMap = Readonly<Record<string, string>>;

/** Extra headers supplied per call. */
export type HeadersInput = Readonly<Record<string, string>>;

/** Per-call options shared by every operation. */
export interface CallOptions {
  /** JSON request body (`application/x-amz-json-1.1`). */
  readonly body?: JsonValue;
  /** Query-string parameters (unused by OpsWorks, kept for parity). */
  readonly query?: Readonly<Record<string, string | number | boolean | undefined>>;
  /** Per-call headers merged over client headers. */
  readonly headers?: HeadersInput;
  /** Caller abort signal. */
  readonly signal?: AbortSignal;
}

/** Constructor options for {@link OpsWorksClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://opsworks.<region>.amazonaws.com`. */
  readonly baseUrl?: string;
  /** AWS region used to derive the default base URL (default `us-east-1`). */
  readonly region?: string;
  /** Extra headers merged into every request (e.g. `Authorization`). */
  readonly headers?: HeadersInput;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** A stack with its layers, instances and apps. */
export interface Stack {
  readonly StackId?: string;
  readonly Name?: string;
  readonly Arn?: string;
  readonly Region?: string;
  readonly VpcId?: string;
  readonly DefaultInstanceProfileArn?: string;
  readonly ServiceRoleArn?: string;
  readonly DefaultOs?: string;
  readonly HostnameTheme?: string;
  readonly DefaultAvailabilityZone?: string;
  readonly DefaultSubnetId?: string;
  readonly CustomJson?: string;
  readonly ConfigurationManager?: JsonObject;
  readonly ChefConfiguration?: JsonObject;
  readonly UseCustomCookbooks?: boolean;
  readonly UseOpsworksSecurityGroups?: boolean;
  readonly CustomCookbooksSource?: JsonObject;
  readonly DefaultSshKeyName?: string;
  readonly CreatedAt?: string;
  readonly DefaultRootDeviceType?: string;
  readonly AgentVersion?: string;
}

/** A layer of a stack. */
export interface Layer {
  readonly StackId?: string;
  readonly LayerId?: string;
  readonly Type?: string;
  readonly Name?: string;
  readonly Shortname?: string;
  readonly Arn?: string;
  readonly CreatedAt?: string;
  readonly Attributes?: StringMap;
  readonly CustomSecurityGroupIds?: readonly string[];
  readonly DefaultSecurityGroupNames?: readonly string[];
  readonly Packages?: readonly string[];
  readonly VolumeConfigurations?: readonly JsonObject[];
  readonly EnableAutoHealing?: boolean;
  readonly AutoAssignElasticIps?: boolean;
  readonly AutoAssignPublicIps?: boolean;
  readonly CustomRecipes?: JsonObject;
  readonly InstallUpdatesOnBoot?: boolean;
  readonly UseEbsOptimizedInstances?: boolean;
  readonly LifecycleEventConfiguration?: JsonObject;
}

/** An EC2 or registered instance of a stack. */
export interface Instance {
  readonly AgentVersion?: string;
  readonly AmiId?: string;
  readonly Architecture?: string;
  readonly Arn?: string;
  readonly AutoScalingType?: string;
  readonly AvailabilityZone?: string;
  readonly BlockDeviceMappings?: readonly JsonObject[];
  readonly CreatedAt?: string;
  readonly EbsOptimized?: boolean;
  readonly Ec2InstanceId?: string;
  readonly EcsClusterArn?: string;
  readonly ElasticIp?: string;
  readonly Hostname?: string;
  readonly InstallUpdatesOnBoot?: boolean;
  readonly InstanceId?: string;
  readonly InstanceProfileArn?: string;
  readonly InstanceType?: string;
  readonly LayerIds?: readonly string[];
  readonly Os?: string;
  readonly Platform?: string;
  readonly PrivateDns?: string;
  readonly PrivateIp?: string;
  readonly PublicDns?: string;
  readonly PublicIp?: string;
  readonly RootDeviceType?: string;
  readonly RootDeviceVolumeId?: string;
  readonly SecurityGroupIds?: readonly string[];
  readonly SshHostDsaKeyFingerprint?: string;
  readonly SshHostRsaKeyFingerprint?: string;
  readonly SshKeyName?: string;
  readonly StackId?: string;
  readonly Status?: string;
  readonly SubnetId?: string;
  readonly Tenancy?: string;
  readonly VirtualizationType?: string;
}

/** An application deployed on a stack. */
export interface App {
  readonly AppId?: string;
  readonly StackId?: string;
  readonly Shortname?: string;
  readonly Name?: string;
  readonly Description?: string;
  readonly DataSources?: readonly JsonObject[];
  readonly Type?: string;
  readonly AppSource?: JsonObject;
  readonly Domains?: readonly string[];
  readonly EnableSsl?: boolean;
  readonly SslConfiguration?: JsonObject;
  readonly Attributes?: StringMap;
  readonly CreatedAt?: string;
  readonly Environment?: readonly JsonObject[];
}

/** A deployment of an app or stack command. */
export interface Deployment {
  readonly DeploymentId?: string;
  readonly StackId?: string;
  readonly AppId?: string;
  readonly CreatedAt?: string;
  readonly Duration?: number;
  readonly Command?: JsonObject;
  readonly Status?: string;
  readonly CustomJson?: string;
  readonly InstanceIds?: readonly string[];
  readonly Comment?: string;
}

/** A command executed during a deployment. */
export interface Command {
  readonly CommandId?: string;
  readonly InstanceId?: string;
  readonly DeploymentId?: string;
  readonly CreatedAt?: string;
  readonly AcknowledgedAt?: string;
  readonly CompletedAt?: string;
  readonly Status?: string;
  readonly ExitCode?: number;
  readonly LogUrl?: string;
  readonly Type?: string;
}

/** A registered Amazon EBS volume. */
export interface Volume {
  readonly VolumeId?: string;
  readonly Ec2VolumeId?: string;
  readonly StackId?: string;
  readonly Name?: string;
  readonly RaidArrayId?: string;
  readonly InstanceId?: string;
  readonly Status?: string;
  readonly Size?: number;
  readonly Device?: string;
  readonly MountPoint?: string;
  readonly Region?: string;
  readonly AvailabilityZone?: string;
  readonly VolumeType?: string;
  readonly Iops?: number;
  readonly Encrypted?: boolean;
}

/** A registered user profile. */
export interface UserProfile {
  readonly IamUserArn?: string;
  readonly Name?: string;
  readonly SshUsername?: string;
  readonly SshPublicKey?: string;
  readonly AllowSelfManagement?: boolean;
}

/** A registered Elastic IP address. */
export interface ElasticIp {
  readonly Ip?: string;
  readonly Name?: string;
  readonly Domain?: string;
  readonly Region?: string;
  readonly InstanceId?: string;
}

/** A registered Amazon RDS instance. */
export interface RdsDbInstance {
  readonly RdsDbInstanceArn?: string;
  readonly DbInstanceIdentifier?: string;
  readonly DbUser?: string;
  readonly DbPassword?: string;
  readonly Region?: string;
  readonly Address?: string;
  readonly Engine?: string;
  readonly StackId?: string;
  readonly MissingOnRds?: boolean;
}

/** A registered Amazon ECS cluster. */
export interface EcsCluster {
  readonly EcsClusterArn?: string;
  readonly EcsClusterName?: string;
  readonly StackId?: string;
  readonly RegisteredAt?: string;
}

/** An agent version available to a stack or configuration manager. */
export interface AgentVersionInfo {
  readonly Version?: string;
  readonly ConfigurationManager?: JsonObject;
}

/** A supported operating system. */
export interface OperatingSystemInfo {
  readonly Name?: string;
  readonly Id?: string;
  readonly Type?: string;
  readonly ConfigurationManagers?: readonly JsonObject[];
  readonly ReportedName?: string;
  readonly ReportedVersion?: string;
  readonly Supported?: boolean;
}

/** A RAID array attached to an instance. */
export interface RaidArray {
  readonly RaidArrayId?: string;
  readonly InstanceId?: string;
  readonly Name?: string;
  readonly RaidLevel?: number;
  readonly NumberOfDisks?: number;
  readonly Size?: number;
  readonly Device?: string;
  readonly MountPoint?: string;
  readonly AvailabilityZone?: string;
  readonly CreatedAt?: string;
  readonly StackId?: string;
  readonly VolumeType?: string;
  readonly Iops?: number;
}

/** A service error reported by OpsWorks Stacks. */
export interface ServiceError {
  readonly ServiceErrorId?: string;
  readonly StackId?: string;
  readonly InstanceId?: string;
  readonly Type?: string;
  readonly Message?: string;
  readonly CreatedAt?: string;
}

/** A user permission on a stack. */
export interface Permission {
  readonly StackId?: string;
  readonly IamUserArn?: string;
  readonly Name?: string;
  readonly SshUsername?: string;
  readonly SshPublicKey?: string;
  readonly Level?: string;
  readonly AllowSsh?: boolean;
  readonly AllowSudo?: boolean;
  readonly HourlyRate?: string;
}

/** Temporary RDP credentials returned by `GrantAccess`. */
export interface TemporaryCredential {
  readonly Username?: string;
  readonly Password?: string;
  readonly ValidForInMinutes?: number;
  readonly InstanceId?: string;
}

/** Summary of a stack's layers, apps and instance states. */
export interface StackSummary {
  readonly StackId?: string;
  readonly Name?: string;
  readonly Arn?: string;
  readonly LayersCount?: number;
  readonly AppsCount?: number;
  readonly InstancesCount?: JsonObject;
}

/** A generated host name for a layer. */
export interface HostnameSuggestion {
  readonly LayerId?: string;
  readonly Hostname?: string;
}

/** A tag map attached to a stack or layer. */
export type TagMap = Readonly<Record<string, string>>;

/** Error thrown for non-2xx responses. */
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

const DEFAULT_REGION = "us-east-1";
const RETRYABLE = new Set<number>([429, 500, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function safeHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Typed client for AWS OpsWorks Stacks. */
export class OpsWorksClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: HeadersInput;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.region = options.region ?? DEFAULT_REGION;
    this.baseUrl = options.baseUrl ?? `https://opsworks.${this.region}.amazonaws.com`;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for an OpenAPI path (`#fragment` markers are dropped). */
  buildUrl(path: string, query?: CallOptions["query"]): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const template = path.split("#")[0] ?? path;
    const url = new URL(`${base}${template.startsWith("/") ? template : `/${template}`}`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined) continue;
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** Execute one operation by its AWS operation id. */
  async invoke<T = JsonValue>(operationId: string, options: CallOptions = {}): Promise<T> {
    const target = `${TARGET_PREFIX}.${operationId}`;
    const url = this.buildUrl(endpointPath(operationId), options.query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...options.headers })) {
          headers.set(key, safeHeader(value));
        }
        headers.set("Accept", "application/json");
        headers.set("Content-Type", "application/x-amz-json-1.1");
        headers.set("X-Amz-Target", target);
        const init: RequestInit = { method: "POST", headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await sleep(
            Number.isFinite(retryAfter) && retryAfter > 0
              ? Math.min(retryAfter * 1000, 2_000)
              : this.baseDelayMs * (attempt + 1)
          );
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${target}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
    throw new Error(`Request failed: ${target}`);
  }
}

/** Convenience factory mirroring `new OpsWorksClient(options)`. */
export function createClient(options: ClientOptions = {}): OpsWorksClient {
  return new OpsWorksClient(options);
}
