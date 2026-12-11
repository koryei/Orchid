/**
 * Zero-dependency TypeScript SDK for the AWS RoboMaker API (2018-06-29).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation of the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-robomaker-2018-06-29-openapi.json`
 * is exposed as one typed method and listed in {@link SDK_ENDPOINTS}.
 *
 * The endpoint table is stored as a compact list of operation ids: the path of
 * an operation is its decapitalised id (`CreateFleet` -> `/createFleet`) and
 * only the tagging operations deviate from that rule.
 */
import {
  assertSafeHeaders,
  assertSafeInput,
  redactSecrets,
} from "./security";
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
const MAX_RETRY_AFTER_MS = 30_000;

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

/** Every operation exposed by this SDK, in OpenAPI document order. */
const OPERATIONS = [
  "BatchDeleteWorlds",
  "BatchDescribeSimulationJob",
  "CancelDeploymentJob",
  "CancelSimulationJob",
  "CancelSimulationJobBatch",
  "CancelWorldExportJob",
  "CancelWorldGenerationJob",
  "CreateDeploymentJob",
  "CreateFleet",
  "CreateRobot",
  "CreateRobotApplication",
  "CreateRobotApplicationVersion",
  "CreateSimulationApplication",
  "CreateSimulationApplicationVersion",
  "CreateSimulationJob",
  "CreateWorldExportJob",
  "CreateWorldGenerationJob",
  "CreateWorldTemplate",
  "DeleteFleet",
  "DeleteRobot",
  "DeleteRobotApplication",
  "DeleteSimulationApplication",
  "DeleteWorldTemplate",
  "DeregisterRobot",
  "DescribeDeploymentJob",
  "DescribeFleet",
  "DescribeRobot",
  "DescribeRobotApplication",
  "DescribeSimulationApplication",
  "DescribeSimulationJob",
  "DescribeSimulationJobBatch",
  "DescribeWorld",
  "DescribeWorldExportJob",
  "DescribeWorldGenerationJob",
  "DescribeWorldTemplate",
  "GetWorldTemplateBody",
  "ListDeploymentJobs",
  "ListFleets",
  "ListRobotApplications",
  "ListRobots",
  "ListSimulationApplications",
  "ListSimulationJobBatches",
  "ListSimulationJobs",
  "ListTagsForResource",
  "TagResource",
  "ListWorldExportJobs",
  "ListWorldGenerationJobs",
  "ListWorldTemplates",
  "ListWorlds",
  "RegisterRobot",
  "RestartSimulationJob",
  "StartSimulationJobBatch",
  "SyncDeploymentJob",
  "UntagResource",
  "UpdateRobotApplication",
  "UpdateSimulationApplication",
  "UpdateWorldTemplate",
] as const;

/** Operation id of every endpoint. */
type OperationId = (typeof OPERATIONS)[number];

/**
 * Calling convention of an operation:
 * 0 = `(body, options)`, 1 = `(body, query, options)`,
 * 2 = `(pathParam, options)`, 3 = `(pathParam, body, options)`,
 * 4 = `(pathParam, queryValues, options)`.
 */
interface Route {
  readonly method: string;
  readonly path: string;
  readonly kind: number;
}

const TAG_PATH = "/tags/{resourceArn}";

/** Operations that deviate from the `/<decapitalised id>` rule. */
const SPECIAL_ROUTES: Readonly<Record<string, Route>> = {
  ListTagsForResource: { method: "GET", path: TAG_PATH, kind: 2 },
  TagResource: { method: "POST", path: TAG_PATH, kind: 3 },
  UntagResource: { method: "DELETE", path: `${TAG_PATH}#tagKeys`, kind: 4 },
};

function route(operationId: string): Route {
  const special = SPECIAL_ROUTES[operationId];
  if (special !== undefined) {
    return special;
  }
  const tail = operationId.charAt(0).toLowerCase() + operationId.slice(1);
  return {
    method: "POST",
    path: `/${tail}`,
    kind: operationId.startsWith("List") ? 1 : 0,
  };
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map((operationId) => {
  const entry = route(operationId);
  return { method: entry.method, path: entry.path, operationId };
});

/** One declared endpoint entry. */
export type SdkEndpoint = EndpointSpec;

type QueryValue = string | number | readonly string[] | undefined;

interface RequestDescriptor {
  pathParams?: Record<string, string>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  options?: RequestOptions;
}

type MethodArgs = readonly unknown[];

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
    return Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for the AWS RoboMaker API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place; each endpoint method is a thin typed wrapper created from
 * {@link OPERATIONS}.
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
    assertSafeHeaders(this.defaultHeaders);
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    const target = this as unknown as Record<string, (...args: MethodArgs) => Promise<unknown>>;
    for (const operationId of OPERATIONS) {
      const name = operationId.charAt(0).toLowerCase() + operationId.slice(1);
      target[name] = (...args: MethodArgs): Promise<unknown> => this.dispatch(operationId, args);
    }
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

  private dispatch(operationId: string, args: MethodArgs): Promise<unknown> {
    const kind = route(operationId).kind;
    const descriptor: RequestDescriptor = {};
    if (kind === 0) {
      descriptor.body = args[0];
      descriptor.options = args[1] as RequestOptions | undefined;
    } else if (kind === 1) {
      descriptor.body = args[0];
      descriptor.query = args[1] as Record<string, QueryValue> | undefined;
      descriptor.options = args[2] as RequestOptions | undefined;
    } else if (kind === 2) {
      descriptor.pathParams = { resourceArn: String(args[0]) };
      descriptor.options = args[1] as RequestOptions | undefined;
    } else if (kind === 3) {
      descriptor.pathParams = { resourceArn: String(args[0]) };
      descriptor.body = args[1];
      descriptor.options = args[2] as RequestOptions | undefined;
    } else {
      descriptor.pathParams = { resourceArn: String(args[0]) };
      descriptor.query = { tagKeys: args[1] as readonly string[] };
      descriptor.options = args[2] as RequestOptions | undefined;
    }
    return this.invoke(operationId, descriptor);
  }

  /** Every configured header value, used to scrub secrets from errors. */
  private secrets(): string[] {
    return Object.values(this.defaultHeaders);
  }

  private async invoke<T>(operationId: string, spec: RequestDescriptor): Promise<T> {
    const endpoint = route(operationId);
    assertSafeInput(spec.body);
    assertSafeInput(spec.query);
    const url = this.buildRequestUrl({
      path: endpoint.path,
      pathParams: spec.pathParams,
      query: spec.query,
    });
    const payload = spec.body === undefined ? undefined : JSON.stringify(spec.body);
    const external = spec.options?.signal ?? this.signal;
    const extraHeaders = spec.options?.headers ?? {};
    assertSafeHeaders(extraHeaders);
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(extraHeaders)) {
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
        const parsed = parseBody(await response.text());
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
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(redactSecrets(`${operationId} request failed: ${message}`, this.secrets()));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }
}

/**
 * Typed surface of {@link RoboMakerClient}: one method per OpenAPI operation.
 *
 * The methods are installed by the constructor, so the declarations live in a
 * merged interface and cost nothing at runtime.
 */
export interface RoboMakerClient {
  batchDeleteWorlds(body: RequestOf<"BatchDeleteWorlds">, options?: RequestOptions): Promise<ResponseOf<"BatchDeleteWorlds">>;
  batchDescribeSimulationJob(body: RequestOf<"BatchDescribeSimulationJob">, options?: RequestOptions): Promise<ResponseOf<"BatchDescribeSimulationJob">>;
  cancelDeploymentJob(body: RequestOf<"CancelDeploymentJob">, options?: RequestOptions): Promise<ResponseOf<"CancelDeploymentJob">>;
  cancelSimulationJob(body: RequestOf<"CancelSimulationJob">, options?: RequestOptions): Promise<ResponseOf<"CancelSimulationJob">>;
  cancelSimulationJobBatch(body: RequestOf<"CancelSimulationJobBatch">, options?: RequestOptions): Promise<ResponseOf<"CancelSimulationJobBatch">>;
  cancelWorldExportJob(body: RequestOf<"CancelWorldExportJob">, options?: RequestOptions): Promise<ResponseOf<"CancelWorldExportJob">>;
  cancelWorldGenerationJob(body: RequestOf<"CancelWorldGenerationJob">, options?: RequestOptions): Promise<ResponseOf<"CancelWorldGenerationJob">>;
  createDeploymentJob(body: RequestOf<"CreateDeploymentJob">, options?: RequestOptions): Promise<ResponseOf<"CreateDeploymentJob">>;
  createFleet(body: RequestOf<"CreateFleet">, options?: RequestOptions): Promise<ResponseOf<"CreateFleet">>;
  createRobot(body: RequestOf<"CreateRobot">, options?: RequestOptions): Promise<ResponseOf<"CreateRobot">>;
  createRobotApplication(body: RequestOf<"CreateRobotApplication">, options?: RequestOptions): Promise<ResponseOf<"CreateRobotApplication">>;
  createRobotApplicationVersion(body: RequestOf<"CreateRobotApplicationVersion">, options?: RequestOptions): Promise<ResponseOf<"CreateRobotApplicationVersion">>;
  createSimulationApplication(body: RequestOf<"CreateSimulationApplication">, options?: RequestOptions): Promise<ResponseOf<"CreateSimulationApplication">>;
  createSimulationApplicationVersion(body: RequestOf<"CreateSimulationApplicationVersion">, options?: RequestOptions): Promise<ResponseOf<"CreateSimulationApplicationVersion">>;
  createSimulationJob(body: RequestOf<"CreateSimulationJob">, options?: RequestOptions): Promise<ResponseOf<"CreateSimulationJob">>;
  createWorldExportJob(body: RequestOf<"CreateWorldExportJob">, options?: RequestOptions): Promise<ResponseOf<"CreateWorldExportJob">>;
  createWorldGenerationJob(body: RequestOf<"CreateWorldGenerationJob">, options?: RequestOptions): Promise<ResponseOf<"CreateWorldGenerationJob">>;
  createWorldTemplate(body: RequestOf<"CreateWorldTemplate">, options?: RequestOptions): Promise<ResponseOf<"CreateWorldTemplate">>;
  deleteFleet(body: RequestOf<"DeleteFleet">, options?: RequestOptions): Promise<ResponseOf<"DeleteFleet">>;
  deleteRobot(body: RequestOf<"DeleteRobot">, options?: RequestOptions): Promise<ResponseOf<"DeleteRobot">>;
  deleteRobotApplication(body: RequestOf<"DeleteRobotApplication">, options?: RequestOptions): Promise<ResponseOf<"DeleteRobotApplication">>;
  deleteSimulationApplication(body: RequestOf<"DeleteSimulationApplication">, options?: RequestOptions): Promise<ResponseOf<"DeleteSimulationApplication">>;
  deleteWorldTemplate(body: RequestOf<"DeleteWorldTemplate">, options?: RequestOptions): Promise<ResponseOf<"DeleteWorldTemplate">>;
  deregisterRobot(body: RequestOf<"DeregisterRobot">, options?: RequestOptions): Promise<ResponseOf<"DeregisterRobot">>;
  describeDeploymentJob(body: RequestOf<"DescribeDeploymentJob">, options?: RequestOptions): Promise<ResponseOf<"DescribeDeploymentJob">>;
  describeFleet(body: RequestOf<"DescribeFleet">, options?: RequestOptions): Promise<ResponseOf<"DescribeFleet">>;
  describeRobot(body: RequestOf<"DescribeRobot">, options?: RequestOptions): Promise<ResponseOf<"DescribeRobot">>;
  describeRobotApplication(body: RequestOf<"DescribeRobotApplication">, options?: RequestOptions): Promise<ResponseOf<"DescribeRobotApplication">>;
  describeSimulationApplication(body: RequestOf<"DescribeSimulationApplication">, options?: RequestOptions): Promise<ResponseOf<"DescribeSimulationApplication">>;
  describeSimulationJob(body: RequestOf<"DescribeSimulationJob">, options?: RequestOptions): Promise<ResponseOf<"DescribeSimulationJob">>;
  describeSimulationJobBatch(body: RequestOf<"DescribeSimulationJobBatch">, options?: RequestOptions): Promise<ResponseOf<"DescribeSimulationJobBatch">>;
  describeWorld(body: RequestOf<"DescribeWorld">, options?: RequestOptions): Promise<ResponseOf<"DescribeWorld">>;
  describeWorldExportJob(body: RequestOf<"DescribeWorldExportJob">, options?: RequestOptions): Promise<ResponseOf<"DescribeWorldExportJob">>;
  describeWorldGenerationJob(body: RequestOf<"DescribeWorldGenerationJob">, options?: RequestOptions): Promise<ResponseOf<"DescribeWorldGenerationJob">>;
  describeWorldTemplate(body: RequestOf<"DescribeWorldTemplate">, options?: RequestOptions): Promise<ResponseOf<"DescribeWorldTemplate">>;
  getWorldTemplateBody(body: RequestOf<"GetWorldTemplateBody">, options?: RequestOptions): Promise<ResponseOf<"GetWorldTemplateBody">>;
  listDeploymentJobs(body: RequestOf<"ListDeploymentJobs">, query?: PageQuery, options?: RequestOptions): Promise<ResponseOf<"ListDeploymentJobs">>;
  listFleets(body: RequestOf<"ListFleets">, query?: PageQuery, options?: RequestOptions): Promise<ResponseOf<"ListFleets">>;
  listRobotApplications(body: RequestOf<"ListRobotApplications">, query?: PageQuery, options?: RequestOptions): Promise<ResponseOf<"ListRobotApplications">>;
  listRobots(body: RequestOf<"ListRobots">, query?: PageQuery, options?: RequestOptions): Promise<ResponseOf<"ListRobots">>;
  listSimulationApplications(body: RequestOf<"ListSimulationApplications">, query?: PageQuery, options?: RequestOptions): Promise<ResponseOf<"ListSimulationApplications">>;
  listSimulationJobBatches(body: RequestOf<"ListSimulationJobBatches">, query?: PageQuery, options?: RequestOptions): Promise<ResponseOf<"ListSimulationJobBatches">>;
  listSimulationJobs(body: RequestOf<"ListSimulationJobs">, query?: PageQuery, options?: RequestOptions): Promise<ResponseOf<"ListSimulationJobs">>;
  listTagsForResource(resourceArn: Arn, options?: RequestOptions): Promise<ResponseOf<"ListTagsForResource">>;
  tagResource(resourceArn: Arn, body: RequestOf<"TagResource">, options?: RequestOptions): Promise<ResponseOf<"TagResource">>;
  listWorldExportJobs(body: RequestOf<"ListWorldExportJobs">, query?: PageQuery, options?: RequestOptions): Promise<ResponseOf<"ListWorldExportJobs">>;
  listWorldGenerationJobs(body: RequestOf<"ListWorldGenerationJobs">, query?: PageQuery, options?: RequestOptions): Promise<ResponseOf<"ListWorldGenerationJobs">>;
  listWorldTemplates(body: RequestOf<"ListWorldTemplates">, query?: PageQuery, options?: RequestOptions): Promise<ResponseOf<"ListWorldTemplates">>;
  listWorlds(body: RequestOf<"ListWorlds">, query?: PageQuery, options?: RequestOptions): Promise<ResponseOf<"ListWorlds">>;
  registerRobot(body: RequestOf<"RegisterRobot">, options?: RequestOptions): Promise<ResponseOf<"RegisterRobot">>;
  restartSimulationJob(body: RequestOf<"RestartSimulationJob">, options?: RequestOptions): Promise<ResponseOf<"RestartSimulationJob">>;
  startSimulationJobBatch(body: RequestOf<"StartSimulationJobBatch">, options?: RequestOptions): Promise<ResponseOf<"StartSimulationJobBatch">>;
  syncDeploymentJob(body: RequestOf<"SyncDeploymentJob">, options?: RequestOptions): Promise<ResponseOf<"SyncDeploymentJob">>;
  untagResource(resourceArn: Arn, tagKeys: readonly TagKey[], options?: RequestOptions): Promise<ResponseOf<"UntagResource">>;
  updateRobotApplication(body: RequestOf<"UpdateRobotApplication">, options?: RequestOptions): Promise<ResponseOf<"UpdateRobotApplication">>;
  updateSimulationApplication(body: RequestOf<"UpdateSimulationApplication">, options?: RequestOptions): Promise<ResponseOf<"UpdateSimulationApplication">>;
  updateWorldTemplate(body: RequestOf<"UpdateWorldTemplate">, options?: RequestOptions): Promise<ResponseOf<"UpdateWorldTemplate">>;
}

/** Creates a client with the given configuration. */
export function createClient(config: RoboMakerClientConfig = {}): RoboMakerClient {
  return new RoboMakerClient(config);
}
