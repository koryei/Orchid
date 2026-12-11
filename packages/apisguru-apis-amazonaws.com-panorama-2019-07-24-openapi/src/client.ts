/**
 * Zero-dependency TypeScript SDK for AWS Panorama (2019-07-24).
 *
 * Every operation is one short row of {@link ROWS}; a single generic request
 * function and a loop build both the prototype methods and SDK_ENDPOINTS, so
 * the bundle stays far below the 5 KB gzipped target.
 */
import {
  TokenProvider,
  assertSafeHeaderPart,
  redactSecrets,
  type TokenSource,
} from "./security";
import { appendQuery, fillPath, resolveSameOrigin } from "./url";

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

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link PanoramaClient}. */
export interface PanoramaClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  tokenSource?: TokenSource;
}

/** Identifier constrained to letters, digits, dash and underscore. */
export type ResourceId = string;
/** Map of tag key to tag value. */
export type TagMap = Record<string, string>;
/** Opaque pagination token. */
export type NextToken = string;
/** Semantic version of a node package, for example `1.0`. */
export type PackageVersion = string;
/** Patch version of a node package. */
export type PatchVersion = string;
/** Signal sent to a node instance. */
export type NodeSignalValue = "PAUSE" | "RESUME";
/** A signal that pauses or resumes a node instance. */
export interface NodeSignal {
  NodeInstanceId: ResourceId;
  Signal: NodeSignalValue;
}
/** Settings for one Ethernet port. */
export interface EthernetPayload {
  ConnectionType: "STATIC_IP" | "DHCP";
  StaticIpConnectionInfo?: StaticIpConnectionInfo;
}
/** Static IP settings for one Ethernet port. */
export interface StaticIpConnectionInfo {
  DefaultGateway: string;
  Dns: string[];
  IpAddress: string;
  Mask: string;
}
/** Network time protocol settings. */
export interface NtpPayload {
  NtpServers: string[];
}
/** A device's network configuration. */
export interface NetworkPayload {
  Ethernet0?: EthernetPayload;
  Ethernet1?: EthernetPayload;
  Ntp?: NtpPayload;
}
/** Pagination parameters shared by list operations. */
export interface PageParams {
  maxResults?: number;
  nextToken?: NextToken;
  MaxResults?: string | number;
  NextToken?: string;
}
/** A device registered in the account. */
export interface Device extends JsonObject {
  DeviceId?: ResourceId;
  Name?: string;
}
/** An application instance deployed to a device. */
export interface ApplicationInstance extends JsonObject {
  ApplicationInstanceId?: ResourceId;
  Name?: string;
}
/** A job created for a device. */
export interface Job extends JsonObject {
  DeviceId?: ResourceId;
  JobId?: ResourceId;
}
/** A job summary attached to a device. */
export interface DeviceJob extends JsonObject {
  DeviceId?: ResourceId;
  JobId?: ResourceId;
}
/** A job that creates a camera stream node from a template. */
export interface NodeFromTemplateJob extends JsonObject {
  JobId?: ResourceId;
}
/** A job that imports a package version. */
export interface PackageImportJob extends JsonObject {
  JobId?: ResourceId;
}
/** A package summary. */
export interface PackageListItem extends JsonObject {
  PackageId?: string;
  PackageName?: string;
}
/** Storage location allocated for one package. */
export interface StorageLocation {
  BinaryPrefixLocation: string;
  Bucket: string;
  GeneratedPrefixLocation: string;
  ManifestPrefixLocation: string;
  RepoPrefixLocation: string;
}
/** A package object referenced by an application instance. */
export interface PackageObject {
  Name: string;
  PackageVersion: PackageVersion;
  PatchVersion: PatchVersion;
}
/** A node instance inside an application instance. */
export interface NodeInstance extends JsonObject {
  NodeInstanceId?: ResourceId;
}
/** An application node. */
export interface Node extends JsonObject {
  NodeId: ResourceId;
}
/** Filter for listApplicationInstances. */
export type StatusFilter =
  | "DEPLOYMENT_SUCCEEDED"
  | "DEPLOYMENT_ERROR"
  | "REMOVAL_SUCCEEDED"
  | "REMOVAL_FAILED"
  | "PROCESSING_DEPLOYMENT"
  | "PROCESSING_REMOVAL"
  | "DEPLOYMENT_FAILED";
/** Aggregated status of a device. */
export type DeviceAggregatedStatus =
  | "ERROR"
  | "AWAITING_PROVISIONING"
  | "PENDING"
  | "FAILED"
  | "DELETING"
  | "ONLINE"
  | "OFFLINE"
  | "LEASE_EXPIRED"
  | "UPDATE_NEEDED"
  | "REBOOTING";
/** Column used to sort listDevices. */
export type ListDevicesSortBy = "DEVICE_ID" | "CREATED_TIME" | "NAME" | "DEVICE_AGGREGATED_STATUS";
/** Sort direction. */
export type SortOrder = "ASCENDING" | "DESCENDING";
/** Category of an application node. */
export type NodeCategory = "BUSINESS_LOGIC" | "ML_MODEL" | "MEDIA_SOURCE" | "MEDIA_SINK";
/** Kind of job that can run on a device. */
export type JobType = "OTA" | "REBOOT";
/** Configuration of a device job. */
export interface DeviceJobConfig {
  OTAJobConfig?: {
    AllowMajorVersionUpdate?: boolean;
    ImageVersion: string;
  };
}

/** Error thrown for every non-2xx response. */
export class PanoramaApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "PanoramaApiError";
    this.status = status;
    this.body = body;
  }
}

/** Default regional endpoint of the service. */
export const DEFAULT_BASE_URL = "https://panorama.us-east-1.amazonaws.com";

/**
 * One row per OpenAPI operation: `OperationId METHOD /path argKind`.
 * argKind: b=body, q=query, p=path, pb=path+body, pq=path+query, pk=path+tagKeys.
 */
export const ROWS = [
  "CreateApplicationInstance POST /application-instances b",
  "ListApplicationInstances GET /application-instances q",
  "CreateJobForDevices POST /jobs b",
  "ListDevicesJobs GET /jobs q",
  "CreateNodeFromTemplateJob POST /packages/template-job b",
  "ListNodeFromTemplateJobs GET /packages/template-job q",
  "CreatePackage POST /packages b",
  "ListPackages GET /packages q",
  "CreatePackageImportJob POST /packages/import-jobs b",
  "ListPackageImportJobs GET /packages/import-jobs q",
  "DeleteDevice DELETE /devices/{DeviceId} p",
  "DescribeDevice GET /devices/{DeviceId} p",
  "UpdateDeviceMetadata PUT /devices/{DeviceId} pb",
  "DeletePackage DELETE /packages/{PackageId} pq",
  "DeregisterPackageVersion DELETE /packages/{PackageId}/versions/{PackageVersion}/patch/{PatchVersion} pq",
  "RegisterPackageVersion PUT /packages/{PackageId}/versions/{PackageVersion}/patch/{PatchVersion} pb",
  "DescribeApplicationInstance GET /application-instances/{ApplicationInstanceId} p",
  "RemoveApplicationInstance DELETE /application-instances/{ApplicationInstanceId} p",
  "DescribeApplicationInstanceDetails GET /application-instances/{ApplicationInstanceId}/details p",
  "DescribeDeviceJob GET /jobs/{JobId} p",
  "DescribeNode GET /nodes/{NodeId} pq",
  "DescribeNodeFromTemplateJob GET /packages/template-job/{JobId} p",
  "DescribePackage GET /packages/metadata/{PackageId} p",
  "DescribePackageImportJob GET /packages/import-jobs/{JobId} p",
  "DescribePackageVersion GET /packages/metadata/{PackageId}/versions/{PackageVersion} pq",
  "ListApplicationInstanceDependencies GET /application-instances/{ApplicationInstanceId}/package-dependencies pq",
  "ListApplicationInstanceNodeInstances GET /application-instances/{ApplicationInstanceId}/node-instances pq",
  "ListDevices GET /devices q",
  "ProvisionDevice POST /devices b",
  "ListNodes GET /nodes q",
  "ListTagsForResource GET /tags/{ResourceArn} p",
  "TagResource POST /tags/{ResourceArn} pb",
  "SignalApplicationInstanceNodeInstances PUT /application-instances/{ApplicationInstanceId}/node-signals pb",
  "UntagResource DELETE /tags/{ResourceArn}#tagKeys pk",
];

interface Row {
  operationId: string;
  method: string;
  path: string;
  kind: string;
}

function parseRow(row: string): Row {
  const [operationId = "", method = "", path = "", kind = "p"] = row.split(" ");
  return { operationId, method, path, kind };
}

const PARSED = ROWS.map(parseRow);

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = PARSED.map((row) => ({
  method: row.method,
  path: row.path,
  operationId: row.operationId,
}));

interface SpecialResults {
  createApplicationInstance: { ApplicationInstanceId?: ResourceId };
  listDevices: { Devices?: Device[]; NextToken?: NextToken };
  signalApplicationInstanceNodeInstances: { ApplicationInstanceId?: ResourceId };
}

type MethodArgs = [a?: unknown, b?: unknown, c?: RequestOptions];

type MethodName =
  | "createApplicationInstance"
  | "listApplicationInstances"
  | "createJobForDevices"
  | "listDevicesJobs"
  | "createNodeFromTemplateJob"
  | "listNodeFromTemplateJobs"
  | "createPackage"
  | "listPackages"
  | "createPackageImportJob"
  | "listPackageImportJobs"
  | "deleteDevice"
  | "describeDevice"
  | "updateDeviceMetadata"
  | "deletePackage"
  | "deregisterPackageVersion"
  | "registerPackageVersion"
  | "describeApplicationInstance"
  | "removeApplicationInstance"
  | "describeApplicationInstanceDetails"
  | "describeDeviceJob"
  | "describeNode"
  | "describeNodeFromTemplateJob"
  | "describePackage"
  | "describePackageImportJob"
  | "describePackageVersion"
  | "listApplicationInstanceDependencies"
  | "listApplicationInstanceNodeInstances"
  | "listDevices"
  | "provisionDevice"
  | "listNodes"
  | "listTagsForResource"
  | "tagResource"
  | "signalApplicationInstanceNodeInstances"
  | "untagResource";

type ClientOps = {
  [K in MethodName]: (
    ...args: MethodArgs
  ) => Promise<K extends keyof SpecialResults ? SpecialResults[K] : JsonObject>;
};

/** Client interface: one typed method per operation row. */
export interface PanoramaClient extends ClientOps {}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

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

function firstPlaceholder(template: string): string {
  const match = /\{([^}]+)\}/.exec(template);
  return match?.[1] ?? "id";
}

/** Strips credential-shaped text from an error before it escapes the SDK. */
function redactError(error: unknown): unknown {
  if (!(error instanceof Error)) {
    return error;
  }
  const safe = redactSecrets(error.message);
  return safe === error.message ? error : new Error(safe);
}

/** Client for AWS Panorama. */
export class PanoramaClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly tokenProvider: TokenProvider | null;

  constructor(config: PanoramaClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    for (const [key, value] of Object.entries(this.defaultHeaders)) {
      assertSafeHeaderPart(key, value);
    }
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.tokenProvider = config.tokenSource === undefined ? null : new TokenProvider(config.tokenSource);
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Dispatches one operation row to the generic transport. */
  call(
    operationId: string,
    method: string,
    template: string,
    kind: string,
    a?: unknown,
    b?: unknown,
    c?: RequestOptions
  ): Promise<JsonObject> {
    let path = template;
    let query: Record<string, unknown> = {};
    let body: unknown;
    if (kind === "b") {
      body = a;
    } else if (kind === "q") {
      query = (a ?? {}) as Record<string, unknown>;
    } else {
      const params =
        typeof a === "object" && a !== null
          ? (a as Record<string, string | number | boolean>)
          : { [firstPlaceholder(template)]: a as string };
      path = fillPath(template, params);
      if (kind === "pb") {
        body = b;
      } else if (kind === "pq") {
        query = (b ?? {}) as Record<string, unknown>;
      } else if (kind === "pk") {
        query = { tagKeys: b };
      }
    }
    return this.request(operationId, method, appendQuery(path, query), body, c);
  }

  private async request(
    operationId: string,
    method: string,
    path: string,
    body?: unknown,
    options?: RequestOptions
  ): Promise<JsonObject> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    const extraHeaders = options?.headers ?? {};
    for (const [key, value] of Object.entries(extraHeaders)) {
      assertSafeHeaderPart(key, value);
    }
    let attempt = 0;
    let refreshed = false;

    for (;;) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (this.tokenProvider !== null) {
          headers.set("Authorization", await this.tokenProvider.getToken());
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
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as JsonObject;
        }
        if (response.status === 401 && this.tokenProvider !== null && !refreshed) {
          refreshed = true;
          this.tokenProvider.invalidate();
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          attempt += 1;
          await sleep(backoffMs(attempt - 1, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new PanoramaApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof PanoramaApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          attempt += 1;
          await sleep(backoffMs(attempt - 1, 50, null));
          continue;
        }
        throw redactError(error);
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
  }
}

const proto = PanoramaClient.prototype as unknown as Record<string, unknown>;
for (const row of PARSED) {
  const name = row.operationId.charAt(0).toLowerCase() + row.operationId.slice(1);
  proto[name] = function (
    this: PanoramaClient,
    a?: unknown,
    b?: unknown,
    c?: RequestOptions
  ): Promise<JsonObject> {
    return this.call(row.operationId, row.method, row.path, row.kind, a, b, c);
  };
}

/** Creates a client with the given configuration. */
export function createClient(config: PanoramaClientConfig = {}): PanoramaClient {
  return new PanoramaClient(config);
}
