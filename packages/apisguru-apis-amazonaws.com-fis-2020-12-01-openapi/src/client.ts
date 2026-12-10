/**
 * Zero-dependency TypeScript SDK for AWS Fault Injection Simulator (FIS).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. Every operation of
 * `specs/valid/apisguru-apis-amazonaws.com-fis-2020-12-01-openapi.json` is
 * exposed as a typed method and listed in {@link SDK_ENDPOINTS}.
 */

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** One entry of {@link SDK_ENDPOINTS}. */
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

/** Query string values used by the paginated and tag operations. */
export interface QueryOptions {
  maxResults?: string | number;
  nextToken?: string;
  tagKeys?: string[];
}

/** A request handed to an optional signer hook (for example AWS SigV4). */
export interface SignableRequest {
  method: string;
  url: string;
  headers: Record<string, string>;
  body: string | undefined;
}

/** Returns extra headers, such as an `Authorization` signature, for a request. */
export type Signer = (
  request: SignableRequest
) => Record<string, string> | Promise<Record<string, string>>;

/** Configuration for {@link FisClient}. */
export interface FisClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  signer?: Signer;
}

/** Error thrown for every non-2xx response. */
export class FisApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "FisApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://fis.${DEFAULT_REGION}.amazonaws.com`;

/** Map of tag key to tag value. */
export type TagMap = Record<string, string>;
/** Opaque pagination token. */
export type NextToken = string;
/** Amazon Resource Name. */
export type ResourceArn = string;
/** ISO-8601 timestamp string. */
export type IsoTimestamp = string;
/** Experiment template identifier. */
export type ExperimentTemplateId = string;
/** Experiment identifier. */
export type ExperimentId = string;
/** Action identifier, for example `aws:ec2:stop-instances`. */
export type ActionId = string;
/** Target resource type identifier, for example `aws:ec2:instance`. */
export type TargetResourceTypeId = string;

/** Lifecycle state of an experiment. */
export type ExperimentStatus =
  | "pending"
  | "initiating"
  | "running"
  | "completed"
  | "stopping"
  | "stopped"
  | "failed";

/** Lifecycle state of a single experiment action. */
export type ExperimentActionStatus =
  | "pending"
  | "initiating"
  | "running"
  | "completed"
  | "cancelled"
  | "stopping"
  | "stopped"
  | "failed";

/** Describes the state of an experiment. */
export interface ExperimentState {
  status?: ExperimentStatus;
  reason?: string;
}

/** Describes the state of an experiment action. */
export interface ExperimentActionState {
  status?: ExperimentActionStatus;
  reason?: string;
}

/** A stop condition of an experiment template. */
export interface ExperimentTemplateStopCondition {
  source?: string;
  value?: string;
}

/** A filter applied to target resources. */
export interface ExperimentTemplateTargetFilter {
  path?: string;
  values?: string[];
}

/** A target of an experiment template. */
export interface ExperimentTemplateTarget extends JsonObject {
  resourceType?: TargetResourceTypeId;
  resourceArns?: ResourceArn[];
  resourceTags?: TagMap;
  filters?: ExperimentTemplateTargetFilter[];
  selectionMode?: string;
  parameters?: Record<string, string>;
}

/** An action of an experiment template. */
export interface ExperimentTemplateAction extends JsonObject {
  actionId?: ActionId;
  description?: string;
  parameters?: Record<string, string>;
  targets?: Record<string, string>;
  startAfter?: string[];
}

/** Logging configuration of an experiment template. */
export interface ExperimentTemplateLogConfiguration extends JsonObject {
  cloudWatchLogsConfiguration?: { logGroupArn?: ResourceArn };
  s3Configuration?: { bucketName?: string; prefix?: string };
  logSchemaVersion?: number;
}

/** Describes an experiment template. */
export interface ExperimentTemplate extends JsonObject {
  id?: ExperimentTemplateId;
  description?: string;
  targets?: Record<string, ExperimentTemplateTarget>;
  actions?: Record<string, ExperimentTemplateAction>;
  stopConditions?: ExperimentTemplateStopCondition[];
  creationTime?: IsoTimestamp;
  lastUpdateTime?: IsoTimestamp;
  roleArn?: ResourceArn;
  tags?: TagMap;
  logConfiguration?: ExperimentTemplateLogConfiguration;
}

/** Provides a summary of an experiment template. */
export interface ExperimentTemplateSummary extends JsonObject {
  id?: ExperimentTemplateId;
  description?: string;
  creationTime?: IsoTimestamp;
  lastUpdateTime?: IsoTimestamp;
  tags?: TagMap;
}

/** Describes a target for an action. */
export interface ActionTarget {
  resourceType?: TargetResourceTypeId;
}

/** A parameter of an action. */
export interface ActionParameter {
  description?: string;
  required?: boolean;
}

/** Describes an action. */
export interface Action extends JsonObject {
  id?: ActionId;
  description?: string;
  parameters?: Record<string, ActionParameter>;
  targets?: Record<string, ActionTarget>;
  tags?: TagMap;
}

/** Provides a summary of an action. */
export interface ActionSummary extends JsonObject {
  id?: ActionId;
  description?: string;
  targets?: Record<string, ActionTarget>;
  tags?: TagMap;
}

/** Describes a parameter of a target resource type. */
export interface TargetResourceTypeParameter {
  description?: string;
  required?: boolean;
}

/** Describes a resource type. */
export interface TargetResourceType extends JsonObject {
  resourceType?: TargetResourceTypeId;
  description?: string;
  parameters?: Record<string, TargetResourceTypeParameter>;
}

/** Summarizes a resource type. */
export interface TargetResourceTypeSummary extends JsonObject {
  resourceType?: TargetResourceTypeId;
  description?: string;
}

/** Describes a stop condition of an experiment. */
export interface ExperimentStopCondition {
  source?: string;
  value?: string;
}

/** Describes a filter of experiment target resources. */
export interface ExperimentTargetFilter {
  path?: string;
  values?: string[];
}

/** Describes a target for an experiment. */
export interface ExperimentTarget extends JsonObject {
  resourceType?: TargetResourceTypeId;
  resourceArns?: ResourceArn[];
  resourceTags?: TagMap;
  filters?: ExperimentTargetFilter[];
  selectionMode?: string;
  parameters?: Record<string, string>;
}

/** Describes an action of an experiment. */
export interface ExperimentAction extends JsonObject {
  actionId?: ActionId;
  description?: string;
  parameters?: Record<string, string>;
  targets?: Record<string, string>;
  startAfter?: string[];
  state?: ExperimentActionState;
  startTime?: IsoTimestamp;
  endTime?: IsoTimestamp;
}

/** Logging configuration of an experiment. */
export interface ExperimentLogConfiguration extends JsonObject {
  cloudWatchLogsConfiguration?: { logGroupArn?: ResourceArn };
  s3Configuration?: { bucketName?: string; prefix?: string };
  logSchemaVersion?: number;
}

/** Describes an experiment. */
export interface Experiment extends JsonObject {
  id?: ExperimentId;
  experimentTemplateId?: ExperimentTemplateId;
  roleArn?: ResourceArn;
  state?: ExperimentState;
  targets?: Record<string, ExperimentTarget>;
  actions?: Record<string, ExperimentAction>;
  stopConditions?: ExperimentStopCondition[];
  creationTime?: IsoTimestamp;
  startTime?: IsoTimestamp;
  endTime?: IsoTimestamp;
  tags?: TagMap;
  logConfiguration?: ExperimentLogConfiguration;
}

/** Provides a summary of an experiment. */
export interface ExperimentSummary extends JsonObject {
  id?: ExperimentId;
  experimentTemplateId?: ExperimentTemplateId;
  state?: ExperimentState;
  creationTime?: IsoTimestamp;
  tags?: TagMap;
}

/** A stop condition supplied when creating an experiment template. */
export interface CreateExperimentTemplateStopConditionInput {
  source: string;
  value?: string;
}

/** A target supplied when creating an experiment template. */
export interface CreateExperimentTemplateTargetInput extends JsonObject {
  resourceType: TargetResourceTypeId;
  selectionMode: string;
  resourceArns?: ResourceArn[];
  resourceTags?: TagMap;
  filters?: ExperimentTemplateTargetFilter[];
  parameters?: Record<string, string>;
}

/** An action supplied when creating an experiment template. */
export interface CreateExperimentTemplateActionInput extends JsonObject {
  actionId: ActionId;
  description?: string;
  parameters?: Record<string, string>;
  targets?: Record<string, string>;
  startAfter?: string[];
}

/** Logging configuration supplied when creating an experiment template. */
export interface CreateExperimentTemplateLogConfigurationInput extends JsonObject {
  cloudWatchLogsConfiguration?: { logGroupArn: ResourceArn };
  s3Configuration?: { bucketName: string; prefix?: string };
  logSchemaVersion?: number;
}

/** Request body of `CreateExperimentTemplate`. */
export interface CreateExperimentTemplateRequest extends JsonObject {
  clientToken: string;
  description: string;
  stopConditions: CreateExperimentTemplateStopConditionInput[];
  actions: Record<string, CreateExperimentTemplateActionInput>;
  roleArn: ResourceArn;
  targets?: Record<string, CreateExperimentTemplateTargetInput>;
  tags?: TagMap;
  logConfiguration?: CreateExperimentTemplateLogConfigurationInput;
}

/** A stop condition supplied when updating an experiment template. */
export interface UpdateExperimentTemplateStopConditionInput {
  source: string;
  value?: string;
}

/** A target supplied when updating an experiment template. */
export interface UpdateExperimentTemplateTargetInput extends JsonObject {
  resourceType: TargetResourceTypeId;
  selectionMode: string;
  resourceArns?: ResourceArn[];
  resourceTags?: TagMap;
  filters?: ExperimentTemplateTargetFilter[];
  parameters?: Record<string, string>;
}

/** An action supplied when updating an experiment template. */
export interface UpdateExperimentTemplateActionInputItem extends JsonObject {
  actionId?: ActionId;
  description?: string;
  parameters?: Record<string, string>;
  targets?: Record<string, string>;
  startAfter?: string[];
}

/** Request body of `UpdateExperimentTemplate`. */
export interface UpdateExperimentTemplateRequest extends JsonObject {
  description?: string;
  stopConditions?: UpdateExperimentTemplateStopConditionInput[];
  targets?: Record<string, UpdateExperimentTemplateTargetInput>;
  actions?: Record<string, UpdateExperimentTemplateActionInputItem>;
  roleArn?: ResourceArn;
  logConfiguration?: CreateExperimentTemplateLogConfigurationInput;
}

/** Request body of `StartExperiment`. */
export interface StartExperimentRequest extends JsonObject {
  clientToken: string;
  experimentTemplateId: ExperimentTemplateId;
  tags?: TagMap;
}

/** Request body of `TagResource`. */
export interface TagResourceRequest extends JsonObject {
  tags: TagMap;
}

export interface CreateExperimentTemplateResponse extends JsonObject {
  experimentTemplate?: ExperimentTemplate;
}

export interface UpdateExperimentTemplateResponse extends JsonObject {
  experimentTemplate?: ExperimentTemplate;
}

export interface DeleteExperimentTemplateResponse extends JsonObject {
  experimentTemplate?: ExperimentTemplate;
}

export interface GetExperimentTemplateResponse extends JsonObject {
  experimentTemplate?: ExperimentTemplate;
}

export interface ListExperimentTemplatesResponse extends JsonObject {
  experimentTemplates?: ExperimentTemplateSummary[];
  nextToken?: NextToken;
}

export interface GetActionResponse extends JsonObject {
  action?: Action;
}

export interface ListActionsResponse extends JsonObject {
  actions?: ActionSummary[];
  nextToken?: NextToken;
}

export interface GetExperimentResponse extends JsonObject {
  experiment?: Experiment;
}

export interface StartExperimentResponse extends JsonObject {
  experiment?: Experiment;
}

export interface StopExperimentResponse extends JsonObject {
  experiment?: Experiment;
}

export interface ListExperimentsResponse extends JsonObject {
  experiments?: ExperimentSummary[];
  nextToken?: NextToken;
}

export interface GetTargetResourceTypeResponse extends JsonObject {
  targetResourceType?: TargetResourceType;
}

export interface ListTargetResourceTypesResponse extends JsonObject {
  targetResourceTypes?: TargetResourceTypeSummary[];
  nextToken?: NextToken;
}

export interface ListTagsForResourceResponse extends JsonObject {
  tags?: TagMap;
}

export interface TagResourceResponse extends JsonObject {
  tags?: TagMap;
}

export interface UntagResourceResponse extends JsonObject {
  tags?: TagMap;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/experimentTemplates", operationId: "CreateExperimentTemplate" },
  { method: "GET", path: "/experimentTemplates", operationId: "ListExperimentTemplates" },
  { method: "DELETE", path: "/experimentTemplates/{id}", operationId: "DeleteExperimentTemplate" },
  { method: "GET", path: "/experimentTemplates/{id}", operationId: "GetExperimentTemplate" },
  { method: "PATCH", path: "/experimentTemplates/{id}", operationId: "UpdateExperimentTemplate" },
  { method: "GET", path: "/actions/{id}", operationId: "GetAction" },
  { method: "GET", path: "/experiments/{id}", operationId: "GetExperiment" },
  { method: "DELETE", path: "/experiments/{id}", operationId: "StopExperiment" },
  { method: "GET", path: "/targetResourceTypes/{resourceType}", operationId: "GetTargetResourceType" },
  { method: "GET", path: "/actions", operationId: "ListActions" },
  { method: "GET", path: "/experiments", operationId: "ListExperiments" },
  { method: "POST", path: "/experiments", operationId: "StartExperiment" },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "DELETE", path: "/tags/{resourceArn}", operationId: "UntagResource" },
  { method: "GET", path: "/targetResourceTypes", operationId: "ListTargetResourceTypes" },
];

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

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

function fillPath(path: string, params: Record<string, string> | undefined): string {
  const filled = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params?.[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
  const relative = filled.startsWith("/") ? filled : `/${filled}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return relative;
}

function appendQuery(url: URL, query: QueryOptions | undefined): void {
  if (query === undefined) {
    return;
  }
  if (query.maxResults !== undefined) {
    url.searchParams.set("maxResults", String(query.maxResults));
  }
  if (query.nextToken !== undefined && query.nextToken !== "") {
    url.searchParams.set("nextToken", query.nextToken);
  }
  for (const key of query.tagKeys ?? []) {
    url.searchParams.append("tagKeys", key);
  }
}

/**
 * Builds an absolute request URL, refusing anything that escapes the
 * configured origin so a hostile path parameter cannot cause SSRF.
 */
export function buildRequestUrl(
  baseUrl: string,
  path: string,
  pathParams?: Record<string, string>,
  query?: QueryOptions
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const relative = fillPath(path, pathParams);
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  appendQuery(url, query);
  return url.toString();
}

interface SendOptions {
  pathParams?: Record<string, string>;
  query?: QueryOptions;
  body?: JsonObject;
}

/**
 * Client for AWS Fault Injection Simulator.
 *
 * Transport concerns (origin locking, timeouts, abort signals and retry with
 * backoff) live in one place so every endpoint method stays a thin typed
 * wrapper.
 */
export class FisClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly signer: Signer | undefined;

  constructor(config: FisClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://fis.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.signer = config.signer;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string, pathParams?: Record<string, string>, query?: QueryOptions): string {
    return buildRequestUrl(this.baseUrl, path, pathParams, query);
  }

  private async send<T>(
    operationId: string,
    method: string,
    path: string,
    sendOptions?: SendOptions,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, sendOptions?.pathParams, sendOptions?.query);
    const payload = sendOptions?.body === undefined ? undefined : JSON.stringify(sendOptions.body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headerRecord: Record<string, string> = { ...this.defaultHeaders };
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headerRecord[key] = value;
        }
        if (this.signer !== undefined) {
          const signed = await this.signer({ method, url, headers: headerRecord, body: payload });
          for (const [key, value] of Object.entries(signed)) {
            headerRecord[key] = value;
          }
        }
        const response = await this.fetchImpl(url, {
          method,
          headers: new Headers(headerRecord),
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
        throw new FisApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof FisApiError) {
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

  /** Creates an experiment template. */
  createExperimentTemplate(
    body: CreateExperimentTemplateRequest,
    options?: RequestOptions
  ): Promise<CreateExperimentTemplateResponse> {
    return this.send<CreateExperimentTemplateResponse>("CreateExperimentTemplate", "POST", "/experimentTemplates", { body }, options);
  }

  /** Lists your experiment templates. */
  listExperimentTemplates(
    query?: QueryOptions,
    options?: RequestOptions
  ): Promise<ListExperimentTemplatesResponse> {
    return this.send<ListExperimentTemplatesResponse>("ListExperimentTemplates", "GET", "/experimentTemplates", { query }, options);
  }

  /** Deletes the specified experiment template. */
  deleteExperimentTemplate(
    id: ExperimentTemplateId,
    options?: RequestOptions
  ): Promise<DeleteExperimentTemplateResponse> {
    return this.send<DeleteExperimentTemplateResponse>("DeleteExperimentTemplate", "DELETE", "/experimentTemplates/{id}", { pathParams: { id } }, options);
  }

  /** Gets information about the specified experiment template. */
  getExperimentTemplate(
    id: ExperimentTemplateId,
    options?: RequestOptions
  ): Promise<GetExperimentTemplateResponse> {
    return this.send<GetExperimentTemplateResponse>("GetExperimentTemplate", "GET", "/experimentTemplates/{id}", { pathParams: { id } }, options);
  }

  /** Updates the specified experiment template. */
  updateExperimentTemplate(
    id: ExperimentTemplateId,
    body: UpdateExperimentTemplateRequest,
    options?: RequestOptions
  ): Promise<UpdateExperimentTemplateResponse> {
    return this.send<UpdateExperimentTemplateResponse>("UpdateExperimentTemplate", "PATCH", "/experimentTemplates/{id}", { pathParams: { id }, body }, options);
  }

  /** Gets information about the specified FIS action. */
  getAction(id: ActionId, options?: RequestOptions): Promise<GetActionResponse> {
    return this.send<GetActionResponse>("GetAction", "GET", "/actions/{id}", { pathParams: { id } }, options);
  }

  /** Gets information about the specified experiment. */
  getExperiment(id: ExperimentId, options?: RequestOptions): Promise<GetExperimentResponse> {
    return this.send<GetExperimentResponse>("GetExperiment", "GET", "/experiments/{id}", { pathParams: { id } }, options);
  }

  /** Stops the specified experiment. */
  stopExperiment(id: ExperimentId, options?: RequestOptions): Promise<StopExperimentResponse> {
    return this.send<StopExperimentResponse>("StopExperiment", "DELETE", "/experiments/{id}", { pathParams: { id } }, options);
  }

  /** Gets information about the specified resource type. */
  getTargetResourceType(
    resourceType: TargetResourceTypeId,
    options?: RequestOptions
  ): Promise<GetTargetResourceTypeResponse> {
    return this.send<GetTargetResourceTypeResponse>("GetTargetResourceType", "GET", "/targetResourceTypes/{resourceType}", { pathParams: { resourceType } }, options);
  }

  /** Lists the available FIS actions. */
  listActions(query?: QueryOptions, options?: RequestOptions): Promise<ListActionsResponse> {
    return this.send<ListActionsResponse>("ListActions", "GET", "/actions", { query }, options);
  }

  /** Lists your experiments. */
  listExperiments(query?: QueryOptions, options?: RequestOptions): Promise<ListExperimentsResponse> {
    return this.send<ListExperimentsResponse>("ListExperiments", "GET", "/experiments", { query }, options);
  }

  /** Starts running an experiment from the specified experiment template. */
  startExperiment(
    body: StartExperimentRequest,
    options?: RequestOptions
  ): Promise<StartExperimentResponse> {
    return this.send<StartExperimentResponse>("StartExperiment", "POST", "/experiments", { body }, options);
  }

  /** Lists the tags for the specified resource. */
  listTagsForResource(
    resourceArn: ResourceArn,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.send<ListTagsForResourceResponse>("ListTagsForResource", "GET", "/tags/{resourceArn}", { pathParams: { resourceArn } }, options);
  }

  /** Applies the specified tags to the specified resource. */
  tagResource(
    resourceArn: ResourceArn,
    body: TagResourceRequest,
    options?: RequestOptions
  ): Promise<TagResourceResponse> {
    return this.send<TagResourceResponse>("TagResource", "POST", "/tags/{resourceArn}", { pathParams: { resourceArn }, body }, options);
  }

  /** Removes the specified tags from the specified resource. */
  untagResource(
    resourceArn: ResourceArn,
    tagKeys: string[],
    options?: RequestOptions
  ): Promise<UntagResourceResponse> {
    return this.send<UntagResourceResponse>("UntagResource", "DELETE", "/tags/{resourceArn}", { pathParams: { resourceArn }, query: { tagKeys } }, options);
  }

  /** Lists the target resource types. */
  listTargetResourceTypes(
    query?: QueryOptions,
    options?: RequestOptions
  ): Promise<ListTargetResourceTypesResponse> {
    return this.send<ListTargetResourceTypesResponse>("ListTargetResourceTypes", "GET", "/targetResourceTypes", { query }, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: FisClientConfig = {}): FisClient {
  return new FisClient(config);
}
