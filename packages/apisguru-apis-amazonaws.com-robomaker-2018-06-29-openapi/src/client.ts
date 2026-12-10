/**
 * Zero-dependency TypeScript SDK for the AWS RoboMaker API (2018-06-29).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation of the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-robomaker-2018-06-29-openapi.json`
 * is exposed as one typed method and listed in {@link SDK_ENDPOINTS}.
 */
import { appendQuery, fillPath, resolveSameOrigin } from "./url";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Request body type: known fields plus any additional OpenAPI property. */
export type Body<T extends object = object> = T & JsonObject;

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call transport options. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Query parameters common to the paginated list operations. */
export interface PageQuery {
  maxResults?: string | number;
  nextToken?: string;
}

/** Configuration for {@link RoboMakerClient}. */
export interface RoboMakerClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class RoboMakerApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "RoboMakerApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://robomaker.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Amazon Resource Name of a RoboMaker resource. */
export type Arn = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Client-side idempotency token, 1-64 characters. */
export type ClientRequestToken = string;
/** Map of tag keys to tag values. */
export type TagMap = Record<string, string>;
/** Key of one tag. */
export type TagKey = string;
/** Name of a RoboMaker resource. */
export type Name = string;
/** Filter applied by a list operation. */
export interface Filter {
  name?: Name;
  values?: string[];
}
/** Number of worlds to generate. */
export interface WorldCount {
  floorplanCount?: number;
  interiorCountPerFloorplan?: number;
}
/** S3 location for job output. */
export interface OutputLocation {
  s3Bucket?: string;
  s3Prefix?: string;
}
/** One application source bundle. */
export interface SourceConfig {
  s3Bucket?: string;
  s3Key?: string;
  architecture?: "X86_64" | "ARM64" | "ARMHF";
}
/** VPC configuration of a simulation job. */
export interface VpcConfig {
  subnets: string[];
  securityGroups?: string[];
  assignPublicIp?: boolean;
}

/**
 * Request/response types of every operation, keyed by operationId.
 *
 * `request` is the JSON body shape (path and query parameters are passed
 * positionally by the corresponding method).
 */
export interface ApiTypes {
  BatchDeleteWorlds: { request: Body<{ worlds: readonly Arn[] }>; response: JsonObject };
  BatchDescribeSimulationJob: { request: Body<{ jobs: readonly Arn[] }>; response: JsonObject };
  CancelDeploymentJob: { request: Body<{ job: Arn }>; response: JsonObject };
  CancelSimulationJob: { request: Body<{ job: Arn }>; response: JsonObject };
  CancelSimulationJobBatch: { request: Body<{ batch: Arn }>; response: JsonObject };
  CancelWorldExportJob: { request: Body<{ job: Arn }>; response: JsonObject };
  CancelWorldGenerationJob: { request: Body<{ job: Arn }>; response: JsonObject };
  CreateDeploymentJob: { request: Body<{ clientRequestToken: ClientRequestToken; fleet: Arn; deploymentApplicationConfigs: readonly JsonObject[] }>; response: JsonObject };
  CreateFleet: { request: Body<{ name: Name; tags?: TagMap }>; response: JsonObject };
  CreateRobot: { request: Body<{ name: Name; architecture: "X86_64" | "ARM64" | "ARMHF"; greengrassGroupId: string; tags?: TagMap }>; response: JsonObject };
  CreateRobotApplication: { request: Body<{ name: Name; sources?: readonly SourceConfig[]; robotSoftwareSuite: JsonObject; tags?: TagMap; environment?: JsonObject }>; response: JsonObject };
  CreateRobotApplicationVersion: { request: Body<{ application: Arn; currentRevisionId?: string; s3Etags?: readonly string[]; imageDigest?: string }>; response: JsonObject };
  CreateSimulationApplication: { request: Body<{ name: Name; sources?: readonly SourceConfig[]; simulationSoftwareSuite: JsonObject; robotSoftwareSuite: JsonObject; renderingEngine?: JsonObject; tags?: TagMap; environment?: JsonObject }>; response: JsonObject };
  CreateSimulationApplicationVersion: { request: Body<{ application: Arn; currentRevisionId?: string; s3Etags?: readonly string[]; imageDigest?: string }>; response: JsonObject };
  CreateSimulationJob: { request: Body<{ maxJobDurationInSeconds: number; iamRole: string; clientRequestToken?: ClientRequestToken; outputLocation?: OutputLocation; loggingConfig?: JsonObject; failureBehavior?: "Fail" | "Continue"; robotApplications?: readonly JsonObject[]; simulationApplications?: readonly JsonObject[]; dataSources?: readonly JsonObject[]; tags?: TagMap; vpcConfig?: VpcConfig; compute?: JsonObject }>; response: JsonObject };
  CreateWorldExportJob: { request: Body<{ worlds: readonly Arn[]; outputLocation: OutputLocation; iamRole: string; clientRequestToken?: ClientRequestToken; tags?: TagMap }>; response: JsonObject };
  CreateWorldGenerationJob: { request: Body<{ template: Arn; worldCount: WorldCount; clientRequestToken?: ClientRequestToken; tags?: TagMap; worldTags?: TagMap }>; response: JsonObject };
  CreateWorldTemplate: { request: Body<{ clientRequestToken?: ClientRequestToken; name?: string; templateBody?: string; templateLocation?: JsonObject; tags?: TagMap }>; response: JsonObject };
  DeleteFleet: { request: Body<{ fleet: Arn }>; response: JsonObject };
  DeleteRobot: { request: Body<{ robot: Arn }>; response: JsonObject };
  DeleteRobotApplication: { request: Body<{ application: Arn; applicationVersion?: string }>; response: JsonObject };
  DeleteSimulationApplication: { request: Body<{ application: Arn; applicationVersion?: string }>; response: JsonObject };
  DeleteWorldTemplate: { request: Body<{ template: Arn }>; response: JsonObject };
  DeregisterRobot: { request: Body<{ fleet: Arn; robot: Arn }>; response: JsonObject };
  DescribeDeploymentJob: { request: Body<{ job: Arn }>; response: JsonObject };
  DescribeFleet: { request: Body<{ fleet: Arn }>; response: JsonObject };
  DescribeRobot: { request: Body<{ robot: Arn }>; response: JsonObject };
  DescribeRobotApplication: { request: Body<{ application: Arn; applicationVersion?: string }>; response: JsonObject };
  DescribeSimulationApplication: { request: Body<{ application: Arn; applicationVersion?: string }>; response: JsonObject };
  DescribeSimulationJob: { request: Body<{ job: Arn }>; response: JsonObject };
  DescribeSimulationJobBatch: { request: Body<{ batch: Arn }>; response: JsonObject };
  DescribeWorld: { request: Body<{ world: Arn }>; response: JsonObject };
  DescribeWorldExportJob: { request: Body<{ job: Arn }>; response: JsonObject };
  DescribeWorldGenerationJob: { request: Body<{ job: Arn }>; response: JsonObject };
  DescribeWorldTemplate: { request: Body<{ template: Arn }>; response: JsonObject };
  GetWorldTemplateBody: { request: Body<{ template?: Arn; generationJob?: Arn }>; response: JsonObject };
  ListDeploymentJobs: { request: Body<{ filters?: readonly Filter[]; nextToken?: NextToken; maxResults?: number }>; response: JsonObject };
  ListFleets: { request: Body<{ nextToken?: NextToken; maxResults?: number; filters?: readonly Filter[] }>; response: JsonObject };
  ListRobotApplications: { request: Body<{ versionQualifier?: string; nextToken?: NextToken; maxResults?: number; filters?: readonly Filter[] }>; response: JsonObject };
  ListRobots: { request: Body<{ nextToken?: NextToken; maxResults?: number; filters?: readonly Filter[] }>; response: JsonObject };
  ListSimulationApplications: { request: Body<{ versionQualifier?: string; nextToken?: NextToken; maxResults?: number; filters?: readonly Filter[] }>; response: JsonObject };
  ListSimulationJobBatches: { request: Body<{ nextToken?: NextToken; maxResults?: number; filters?: readonly Filter[] }>; response: JsonObject };
  ListSimulationJobs: { request: Body<{ nextToken?: NextToken; maxResults?: number; filters?: readonly Filter[] }>; response: JsonObject };
  ListTagsForResource: { request: undefined; response: { tags?: TagMap } };
  TagResource: { request: Body<{ tags: TagMap }>; response: JsonObject };
  ListWorldExportJobs: { request: Body<{ nextToken?: NextToken; maxResults?: number; filters?: readonly Filter[] }>; response: JsonObject };
  ListWorldGenerationJobs: { request: Body<{ nextToken?: NextToken; maxResults?: number; filters?: readonly Filter[] }>; response: JsonObject };
  ListWorldTemplates: { request: Body<{ nextToken?: NextToken; maxResults?: number }>; response: JsonObject };
  ListWorlds: { request: Body<{ nextToken?: NextToken; maxResults?: number; filters?: readonly Filter[] }>; response: JsonObject };
  RegisterRobot: { request: Body<{ fleet: Arn; robot: Arn }>; response: JsonObject };
  RestartSimulationJob: { request: Body<{ job: Arn }>; response: JsonObject };
  StartSimulationJobBatch: { request: Body<{ createSimulationJobRequests: readonly JsonObject[]; clientRequestToken?: ClientRequestToken; batchPolicy?: JsonObject; tags?: TagMap }>; response: JsonObject };
  SyncDeploymentJob: { request: Body<{ clientRequestToken: ClientRequestToken; fleet: Arn }>; response: JsonObject };
  UntagResource: { request: undefined; response: JsonObject };
  UpdateRobotApplication: { request: Body<{ application: Arn; robotSoftwareSuite: JsonObject; sources?: readonly SourceConfig[]; currentRevisionId?: string; environment?: JsonObject }>; response: JsonObject };
  UpdateSimulationApplication: { request: Body<{ application: Arn; simulationSoftwareSuite: JsonObject; robotSoftwareSuite: JsonObject; sources?: readonly SourceConfig[]; renderingEngine?: JsonObject; currentRevisionId?: string; environment?: JsonObject }>; response: JsonObject };
  UpdateWorldTemplate: { request: Body<{ template: Arn; name?: string; templateBody?: string; templateLocation?: JsonObject }>; response: JsonObject };
}

/** JSON body type of the operation `K`. */
export type RequestOf<K extends keyof ApiTypes> = ApiTypes[K]["request"];
/** Response type of the operation `K`. */
export type ResponseOf<K extends keyof ApiTypes> = ApiTypes[K]["response"];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/batchDeleteWorlds", operationId: "BatchDeleteWorlds" },
  { method: "POST", path: "/batchDescribeSimulationJob", operationId: "BatchDescribeSimulationJob" },
  { method: "POST", path: "/cancelDeploymentJob", operationId: "CancelDeploymentJob" },
  { method: "POST", path: "/cancelSimulationJob", operationId: "CancelSimulationJob" },
  { method: "POST", path: "/cancelSimulationJobBatch", operationId: "CancelSimulationJobBatch" },
  { method: "POST", path: "/cancelWorldExportJob", operationId: "CancelWorldExportJob" },
  { method: "POST", path: "/cancelWorldGenerationJob", operationId: "CancelWorldGenerationJob" },
  { method: "POST", path: "/createDeploymentJob", operationId: "CreateDeploymentJob" },
  { method: "POST", path: "/createFleet", operationId: "CreateFleet" },
  { method: "POST", path: "/createRobot", operationId: "CreateRobot" },
  { method: "POST", path: "/createRobotApplication", operationId: "CreateRobotApplication" },
  { method: "POST", path: "/createRobotApplicationVersion", operationId: "CreateRobotApplicationVersion" },
  { method: "POST", path: "/createSimulationApplication", operationId: "CreateSimulationApplication" },
  { method: "POST", path: "/createSimulationApplicationVersion", operationId: "CreateSimulationApplicationVersion" },
  { method: "POST", path: "/createSimulationJob", operationId: "CreateSimulationJob" },
  { method: "POST", path: "/createWorldExportJob", operationId: "CreateWorldExportJob" },
  { method: "POST", path: "/createWorldGenerationJob", operationId: "CreateWorldGenerationJob" },
  { method: "POST", path: "/createWorldTemplate", operationId: "CreateWorldTemplate" },
  { method: "POST", path: "/deleteFleet", operationId: "DeleteFleet" },
  { method: "POST", path: "/deleteRobot", operationId: "DeleteRobot" },
  { method: "POST", path: "/deleteRobotApplication", operationId: "DeleteRobotApplication" },
  { method: "POST", path: "/deleteSimulationApplication", operationId: "DeleteSimulationApplication" },
  { method: "POST", path: "/deleteWorldTemplate", operationId: "DeleteWorldTemplate" },
  { method: "POST", path: "/deregisterRobot", operationId: "DeregisterRobot" },
  { method: "POST", path: "/describeDeploymentJob", operationId: "DescribeDeploymentJob" },
  { method: "POST", path: "/describeFleet", operationId: "DescribeFleet" },
  { method: "POST", path: "/describeRobot", operationId: "DescribeRobot" },
  { method: "POST", path: "/describeRobotApplication", operationId: "DescribeRobotApplication" },
  { method: "POST", path: "/describeSimulationApplication", operationId: "DescribeSimulationApplication" },
  { method: "POST", path: "/describeSimulationJob", operationId: "DescribeSimulationJob" },
  { method: "POST", path: "/describeSimulationJobBatch", operationId: "DescribeSimulationJobBatch" },
  { method: "POST", path: "/describeWorld", operationId: "DescribeWorld" },
  { method: "POST", path: "/describeWorldExportJob", operationId: "DescribeWorldExportJob" },
  { method: "POST", path: "/describeWorldGenerationJob", operationId: "DescribeWorldGenerationJob" },
  { method: "POST", path: "/describeWorldTemplate", operationId: "DescribeWorldTemplate" },
  { method: "POST", path: "/getWorldTemplateBody", operationId: "GetWorldTemplateBody" },
  { method: "POST", path: "/listDeploymentJobs", operationId: "ListDeploymentJobs" },
  { method: "POST", path: "/listFleets", operationId: "ListFleets" },
  { method: "POST", path: "/listRobotApplications", operationId: "ListRobotApplications" },
  { method: "POST", path: "/listRobots", operationId: "ListRobots" },
  { method: "POST", path: "/listSimulationApplications", operationId: "ListSimulationApplications" },
  { method: "POST", path: "/listSimulationJobBatches", operationId: "ListSimulationJobBatches" },
  { method: "POST", path: "/listSimulationJobs", operationId: "ListSimulationJobs" },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "POST", path: "/listWorldExportJobs", operationId: "ListWorldExportJobs" },
  { method: "POST", path: "/listWorldGenerationJobs", operationId: "ListWorldGenerationJobs" },
  { method: "POST", path: "/listWorldTemplates", operationId: "ListWorldTemplates" },
  { method: "POST", path: "/listWorlds", operationId: "ListWorlds" },
  { method: "POST", path: "/registerRobot", operationId: "RegisterRobot" },
  { method: "POST", path: "/restartSimulationJob", operationId: "RestartSimulationJob" },
  { method: "POST", path: "/startSimulationJobBatch", operationId: "StartSimulationJobBatch" },
  { method: "POST", path: "/syncDeploymentJob", operationId: "SyncDeploymentJob" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
  { method: "POST", path: "/updateRobotApplication", operationId: "UpdateRobotApplication" },
  { method: "POST", path: "/updateSimulationApplication", operationId: "UpdateSimulationApplication" },
  { method: "POST", path: "/updateWorldTemplate", operationId: "UpdateWorldTemplate" },
] as const satisfies readonly EndpointSpec[];

/** Union of the declared endpoint entries. */
export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

const ENDPOINT_BY_ID: Readonly<Record<string, EndpointSpec>> = Object.fromEntries(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

type QueryValue = string | number | readonly string[] | undefined;

interface RequestDescriptor {
  pathParams?: Record<string, string>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  options?: RequestOptions;
}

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
 * Client for the AWS RoboMaker API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class RoboMakerClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: RoboMakerClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://robomaker.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Builds the final request URL for a path template, path params and query. */
  buildRequestUrl(spec: {
    path: string;
    pathParams?: Record<string, string>;
    query?: Record<string, QueryValue>;
  }): string {
    const filled = spec.pathParams === undefined ? spec.path : fillPath(spec.path, spec.pathParams);
    const withQuery = spec.query === undefined ? filled : appendQuery(filled, spec.query);
    return this.buildUrl(withQuery);
  }

  private async invoke<T>(operationId: string, spec: RequestDescriptor): Promise<T> {
    const endpoint = ENDPOINT_BY_ID[operationId];
    if (endpoint === undefined) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const url = this.buildRequestUrl({
      path: endpoint.path,
      pathParams: spec.pathParams,
      query: spec.query,
    });
    const payload = spec.body === undefined ? undefined : JSON.stringify(spec.body);
    const external = spec.options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(spec.options?.headers ?? {})) {
          headers.set(key, value);
        }
        if (payload === undefined) {
          headers.delete("Content-Type");
        }
        const response = await this.fetchImpl(url, {
          method: endpoint.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new RoboMakerApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof RoboMakerApiError) {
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

  /** Deletes one or more worlds in a batch operation. */
  batchDeleteWorlds(body: RequestOf<"BatchDeleteWorlds">, options?: RequestOptions): Promise<ResponseOf<"BatchDeleteWorlds">> {
    return this.invoke("BatchDeleteWorlds", { body, options });
  }

  /** Describes one or more simulation jobs. */
  batchDescribeSimulationJob(body: RequestOf<"BatchDescribeSimulationJob">, options?: RequestOptions): Promise<ResponseOf<"BatchDescribeSimulationJob">> {
    return this.invoke("BatchDescribeSimulationJob", { body, options });
  }

  /** Cancels the specified deployment job. */
  cancelDeploymentJob(body: RequestOf<"CancelDeploymentJob">, options?: RequestOptions): Promise<ResponseOf<"CancelDeploymentJob">> {
    return this.invoke("CancelDeploymentJob", { body, options });
  }

  /** Cancels the specified simulation job. */
  cancelSimulationJob(body: RequestOf<"CancelSimulationJob">, options?: RequestOptions): Promise<ResponseOf<"CancelSimulationJob">> {
    return this.invoke("CancelSimulationJob", { body, options });
  }

  /** Cancels a simulation job batch. */
  cancelSimulationJobBatch(body: RequestOf<"CancelSimulationJobBatch">, options?: RequestOptions): Promise<ResponseOf<"CancelSimulationJobBatch">> {
    return this.invoke("CancelSimulationJobBatch", { body, options });
  }

  /** Cancels the specified world export job. */
  cancelWorldExportJob(body: RequestOf<"CancelWorldExportJob">, options?: RequestOptions): Promise<ResponseOf<"CancelWorldExportJob">> {
    return this.invoke("CancelWorldExportJob", { body, options });
  }

  /** Cancels the specified world generator job. */
  cancelWorldGenerationJob(body: RequestOf<"CancelWorldGenerationJob">, options?: RequestOptions): Promise<ResponseOf<"CancelWorldGenerationJob">> {
    return this.invoke("CancelWorldGenerationJob", { body, options });
  }

  /** Deploys a specific version of a robot application to robots in a fleet. */
  createDeploymentJob(body: RequestOf<"CreateDeploymentJob">, options?: RequestOptions): Promise<ResponseOf<"CreateDeploymentJob">> {
    return this.invoke("CreateDeploymentJob", { body, options });
  }

  /** Creates a fleet, a logical group of robots running the same robot application. */
  createFleet(body: RequestOf<"CreateFleet">, options?: RequestOptions): Promise<ResponseOf<"CreateFleet">> {
    return this.invoke("CreateFleet", { body, options });
  }

  /** Creates a robot. */
  createRobot(body: RequestOf<"CreateRobot">, options?: RequestOptions): Promise<ResponseOf<"CreateRobot">> {
    return this.invoke("CreateRobot", { body, options });
  }

  /** Creates a robot application. */
  createRobotApplication(body: RequestOf<"CreateRobotApplication">, options?: RequestOptions): Promise<ResponseOf<"CreateRobotApplication">> {
    return this.invoke("CreateRobotApplication", { body, options });
  }

  /** Creates a version of a robot application. */
  createRobotApplicationVersion(body: RequestOf<"CreateRobotApplicationVersion">, options?: RequestOptions): Promise<ResponseOf<"CreateRobotApplicationVersion">> {
    return this.invoke("CreateRobotApplicationVersion", { body, options });
  }

  /** Creates a simulation application. */
  createSimulationApplication(body: RequestOf<"CreateSimulationApplication">, options?: RequestOptions): Promise<ResponseOf<"CreateSimulationApplication">> {
    return this.invoke("CreateSimulationApplication", { body, options });
  }

  /** Creates a simulation application with a specific revision id. */
  createSimulationApplicationVersion(body: RequestOf<"CreateSimulationApplicationVersion">, options?: RequestOptions): Promise<ResponseOf<"CreateSimulationApplicationVersion">> {
    return this.invoke("CreateSimulationApplicationVersion", { body, options });
  }

  /** Creates a simulation job. */
  createSimulationJob(body: RequestOf<"CreateSimulationJob">, options?: RequestOptions): Promise<ResponseOf<"CreateSimulationJob">> {
    return this.invoke("CreateSimulationJob", { body, options });
  }

  /** Creates a world export job. */
  createWorldExportJob(body: RequestOf<"CreateWorldExportJob">, options?: RequestOptions): Promise<ResponseOf<"CreateWorldExportJob">> {
    return this.invoke("CreateWorldExportJob", { body, options });
  }

  /** Creates worlds using the specified template. */
  createWorldGenerationJob(body: RequestOf<"CreateWorldGenerationJob">, options?: RequestOptions): Promise<ResponseOf<"CreateWorldGenerationJob">> {
    return this.invoke("CreateWorldGenerationJob", { body, options });
  }

  /** Creates a world template. */
  createWorldTemplate(body: RequestOf<"CreateWorldTemplate">, options?: RequestOptions): Promise<ResponseOf<"CreateWorldTemplate">> {
    return this.invoke("CreateWorldTemplate", { body, options });
  }

  /** Deletes a fleet. */
  deleteFleet(body: RequestOf<"DeleteFleet">, options?: RequestOptions): Promise<ResponseOf<"DeleteFleet">> {
    return this.invoke("DeleteFleet", { body, options });
  }

  /** Deletes a robot. */
  deleteRobot(body: RequestOf<"DeleteRobot">, options?: RequestOptions): Promise<ResponseOf<"DeleteRobot">> {
    return this.invoke("DeleteRobot", { body, options });
  }

  /** Deletes a robot application. */
  deleteRobotApplication(body: RequestOf<"DeleteRobotApplication">, options?: RequestOptions): Promise<ResponseOf<"DeleteRobotApplication">> {
    return this.invoke("DeleteRobotApplication", { body, options });
  }

  /** Deletes a simulation application. */
  deleteSimulationApplication(body: RequestOf<"DeleteSimulationApplication">, options?: RequestOptions): Promise<ResponseOf<"DeleteSimulationApplication">> {
    return this.invoke("DeleteSimulationApplication", { body, options });
  }

  /** Deletes a world template. */
  deleteWorldTemplate(body: RequestOf<"DeleteWorldTemplate">, options?: RequestOptions): Promise<ResponseOf<"DeleteWorldTemplate">> {
    return this.invoke("DeleteWorldTemplate", { body, options });
  }

  /** Deregisters a robot. */
  deregisterRobot(body: RequestOf<"DeregisterRobot">, options?: RequestOptions): Promise<ResponseOf<"DeregisterRobot">> {
    return this.invoke("DeregisterRobot", { body, options });
  }

  /** Describes a deployment job. */
  describeDeploymentJob(body: RequestOf<"DescribeDeploymentJob">, options?: RequestOptions): Promise<ResponseOf<"DescribeDeploymentJob">> {
    return this.invoke("DescribeDeploymentJob", { body, options });
  }

  /** Describes a fleet. */
  describeFleet(body: RequestOf<"DescribeFleet">, options?: RequestOptions): Promise<ResponseOf<"DescribeFleet">> {
    return this.invoke("DescribeFleet", { body, options });
  }

  /** Describes a robot. */
  describeRobot(body: RequestOf<"DescribeRobot">, options?: RequestOptions): Promise<ResponseOf<"DescribeRobot">> {
    return this.invoke("DescribeRobot", { body, options });
  }

  /** Describes a robot application. */
  describeRobotApplication(body: RequestOf<"DescribeRobotApplication">, options?: RequestOptions): Promise<ResponseOf<"DescribeRobotApplication">> {
    return this.invoke("DescribeRobotApplication", { body, options });
  }

  /** Describes a simulation application. */
  describeSimulationApplication(body: RequestOf<"DescribeSimulationApplication">, options?: RequestOptions): Promise<ResponseOf<"DescribeSimulationApplication">> {
    return this.invoke("DescribeSimulationApplication", { body, options });
  }

  /** Describes a simulation job. */
  describeSimulationJob(body: RequestOf<"DescribeSimulationJob">, options?: RequestOptions): Promise<ResponseOf<"DescribeSimulationJob">> {
    return this.invoke("DescribeSimulationJob", { body, options });
  }

  /** Describes a simulation job batch. */
  describeSimulationJobBatch(body: RequestOf<"DescribeSimulationJobBatch">, options?: RequestOptions): Promise<ResponseOf<"DescribeSimulationJobBatch">> {
    return this.invoke("DescribeSimulationJobBatch", { body, options });
  }

  /** Describes a world. */
  describeWorld(body: RequestOf<"DescribeWorld">, options?: RequestOptions): Promise<ResponseOf<"DescribeWorld">> {
    return this.invoke("DescribeWorld", { body, options });
  }

  /** Describes a world export job. */
  describeWorldExportJob(body: RequestOf<"DescribeWorldExportJob">, options?: RequestOptions): Promise<ResponseOf<"DescribeWorldExportJob">> {
    return this.invoke("DescribeWorldExportJob", { body, options });
  }

  /** Describes a world generation job. */
  describeWorldGenerationJob(body: RequestOf<"DescribeWorldGenerationJob">, options?: RequestOptions): Promise<ResponseOf<"DescribeWorldGenerationJob">> {
    return this.invoke("DescribeWorldGenerationJob", { body, options });
  }

  /** Describes a world template. */
  describeWorldTemplate(body: RequestOf<"DescribeWorldTemplate">, options?: RequestOptions): Promise<ResponseOf<"DescribeWorldTemplate">> {
    return this.invoke("DescribeWorldTemplate", { body, options });
  }

  /** Gets the world template body. */
  getWorldTemplateBody(body: RequestOf<"GetWorldTemplateBody">, options?: RequestOptions): Promise<ResponseOf<"GetWorldTemplateBody">> {
    return this.invoke("GetWorldTemplateBody", { body, options });
  }

  /** Returns a list of deployment jobs for a fleet. */
  listDeploymentJobs(body: RequestOf<"ListDeploymentJobs">, query: PageQuery = {}, options?: RequestOptions): Promise<ResponseOf<"ListDeploymentJobs">> {
    return this.invoke("ListDeploymentJobs", { body, query: { ...query }, options });
  }

  /** Returns a list of fleets. */
  listFleets(body: RequestOf<"ListFleets">, query: PageQuery = {}, options?: RequestOptions): Promise<ResponseOf<"ListFleets">> {
    return this.invoke("ListFleets", { body, query: { ...query }, options });
  }

  /** Returns a list of robot applications. */
  listRobotApplications(body: RequestOf<"ListRobotApplications">, query: PageQuery = {}, options?: RequestOptions): Promise<ResponseOf<"ListRobotApplications">> {
    return this.invoke("ListRobotApplications", { body, query: { ...query }, options });
  }

  /** Returns a list of robots. */
  listRobots(body: RequestOf<"ListRobots">, query: PageQuery = {}, options?: RequestOptions): Promise<ResponseOf<"ListRobots">> {
    return this.invoke("ListRobots", { body, query: { ...query }, options });
  }

  /** Returns a list of simulation applications. */
  listSimulationApplications(body: RequestOf<"ListSimulationApplications">, query: PageQuery = {}, options?: RequestOptions): Promise<ResponseOf<"ListSimulationApplications">> {
    return this.invoke("ListSimulationApplications", { body, query: { ...query }, options });
  }

  /** Returns a list of simulation job batches. */
  listSimulationJobBatches(body: RequestOf<"ListSimulationJobBatches">, query: PageQuery = {}, options?: RequestOptions): Promise<ResponseOf<"ListSimulationJobBatches">> {
    return this.invoke("ListSimulationJobBatches", { body, query: { ...query }, options });
  }

  /** Returns a list of simulation jobs. */
  listSimulationJobs(body: RequestOf<"ListSimulationJobs">, query: PageQuery = {}, options?: RequestOptions): Promise<ResponseOf<"ListSimulationJobs">> {
    return this.invoke("ListSimulationJobs", { body, query: { ...query }, options });
  }

  /** Lists all tags on a RoboMaker resource. */
  listTagsForResource(resourceArn: Arn, options?: RequestOptions): Promise<ResponseOf<"ListTagsForResource">> {
    return this.invoke("ListTagsForResource", { pathParams: { resourceArn }, options });
  }

  /** Adds or edits tags for a RoboMaker resource. */
  tagResource(resourceArn: Arn, body: RequestOf<"TagResource">, options?: RequestOptions): Promise<ResponseOf<"TagResource">> {
    return this.invoke("TagResource", { pathParams: { resourceArn }, body, options });
  }

  /** Lists world export jobs. */
  listWorldExportJobs(body: RequestOf<"ListWorldExportJobs">, query: PageQuery = {}, options?: RequestOptions): Promise<ResponseOf<"ListWorldExportJobs">> {
    return this.invoke("ListWorldExportJobs", { body, query: { ...query }, options });
  }

  /** Lists world generator jobs. */
  listWorldGenerationJobs(body: RequestOf<"ListWorldGenerationJobs">, query: PageQuery = {}, options?: RequestOptions): Promise<ResponseOf<"ListWorldGenerationJobs">> {
    return this.invoke("ListWorldGenerationJobs", { body, query: { ...query }, options });
  }

  /** Lists world templates. */
  listWorldTemplates(body: RequestOf<"ListWorldTemplates">, query: PageQuery = {}, options?: RequestOptions): Promise<ResponseOf<"ListWorldTemplates">> {
    return this.invoke("ListWorldTemplates", { body, query: { ...query }, options });
  }

  /** Lists worlds. */
  listWorlds(body: RequestOf<"ListWorlds">, query: PageQuery = {}, options?: RequestOptions): Promise<ResponseOf<"ListWorlds">> {
    return this.invoke("ListWorlds", { body, query: { ...query }, options });
  }

  /** Registers a robot with a fleet. */
  registerRobot(body: RequestOf<"RegisterRobot">, options?: RequestOptions): Promise<ResponseOf<"RegisterRobot">> {
    return this.invoke("RegisterRobot", { body, options });
  }

  /** Restarts a running simulation job. */
  restartSimulationJob(body: RequestOf<"RestartSimulationJob">, options?: RequestOptions): Promise<ResponseOf<"RestartSimulationJob">> {
    return this.invoke("RestartSimulationJob", { body, options });
  }

  /** Starts a new simulation job batch. */
  startSimulationJobBatch(body: RequestOf<"StartSimulationJobBatch">, options?: RequestOptions): Promise<ResponseOf<"StartSimulationJobBatch">> {
    return this.invoke("StartSimulationJobBatch", { body, options });
  }

  /** Synchronizes robots in a fleet to the latest deployment. */
  syncDeploymentJob(body: RequestOf<"SyncDeploymentJob">, options?: RequestOptions): Promise<ResponseOf<"SyncDeploymentJob">> {
    return this.invoke("SyncDeploymentJob", { body, options });
  }

  /** Removes the specified tags from a RoboMaker resource. */
  untagResource(resourceArn: Arn, tagKeys: readonly TagKey[], options?: RequestOptions): Promise<ResponseOf<"UntagResource">> {
    return this.invoke("UntagResource", { pathParams: { resourceArn }, query: { tagKeys }, options });
  }

  /** Updates a robot application. */
  updateRobotApplication(body: RequestOf<"UpdateRobotApplication">, options?: RequestOptions): Promise<ResponseOf<"UpdateRobotApplication">> {
    return this.invoke("UpdateRobotApplication", { body, options });
  }

  /** Updates a simulation application. */
  updateSimulationApplication(body: RequestOf<"UpdateSimulationApplication">, options?: RequestOptions): Promise<ResponseOf<"UpdateSimulationApplication">> {
    return this.invoke("UpdateSimulationApplication", { body, options });
  }

  /** Updates a world template. */
  updateWorldTemplate(body: RequestOf<"UpdateWorldTemplate">, options?: RequestOptions): Promise<ResponseOf<"UpdateWorldTemplate">> {
    return this.invoke("UpdateWorldTemplate", { body, options });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: RoboMakerClientConfig = {}): RoboMakerClient {
  return new RoboMakerClient(config);
}
