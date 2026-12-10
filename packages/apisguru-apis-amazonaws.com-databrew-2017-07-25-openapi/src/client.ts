/**
 * Zero-dependency TypeScript SDK for the AWS Glue DataBrew API (2017-07-25).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a plain REST call against
 * `https://databrew.{region}.amazonaws.com`; AWS Signature V4 headers are
 * supplied by the caller through the `Authorization` header.
 */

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

/** Configuration for {@link DataBrewClient}. */
export interface DataBrewClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Query string values accepted by list operations. */
export type QueryParams = Record<string, string | number | readonly string[] | undefined>;

/** Pagination parameters shared by the list operations. */
export type ListQuery = {
  maxResults?: number;
  nextToken?: string;
  MaxResults?: string;
  NextToken?: string;
};

/** Map of tag key to tag value. */
export type TagMap = Record<string, string>;

/** Error thrown for every non-2xx response. */
export class DataBrewApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "DataBrewApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";

/** Base URL for the default region. */
export const DEFAULT_BASE_URL = `https://databrew.${DEFAULT_REGION}.amazonaws.com`;

/** Common response envelope for the list operations. */
export interface ListResponse extends JsonObject {
  NextToken?: string;
}

/** Response returned by every operation that reports a resource name. */
export interface NameResponse extends JsonObject {
  Name?: string;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/recipes/{name}/batchDeleteRecipeVersion", operationId: "BatchDeleteRecipeVersion" },
  { method: "POST", path: "/datasets", operationId: "CreateDataset" },
  { method: "GET", path: "/datasets", operationId: "ListDatasets" },
  { method: "POST", path: "/profileJobs", operationId: "CreateProfileJob" },
  { method: "POST", path: "/projects", operationId: "CreateProject" },
  { method: "GET", path: "/projects", operationId: "ListProjects" },
  { method: "POST", path: "/recipes", operationId: "CreateRecipe" },
  { method: "GET", path: "/recipes", operationId: "ListRecipes" },
  { method: "POST", path: "/recipeJobs", operationId: "CreateRecipeJob" },
  { method: "POST", path: "/rulesets", operationId: "CreateRuleset" },
  { method: "GET", path: "/rulesets", operationId: "ListRulesets" },
  { method: "POST", path: "/schedules", operationId: "CreateSchedule" },
  { method: "GET", path: "/schedules", operationId: "ListSchedules" },
  { method: "DELETE", path: "/datasets/{name}", operationId: "DeleteDataset" },
  { method: "GET", path: "/datasets/{name}", operationId: "DescribeDataset" },
  { method: "PUT", path: "/datasets/{name}", operationId: "UpdateDataset" },
  { method: "DELETE", path: "/jobs/{name}", operationId: "DeleteJob" },
  { method: "GET", path: "/jobs/{name}", operationId: "DescribeJob" },
  { method: "DELETE", path: "/projects/{name}", operationId: "DeleteProject" },
  { method: "GET", path: "/projects/{name}", operationId: "DescribeProject" },
  { method: "PUT", path: "/projects/{name}", operationId: "UpdateProject" },
  { method: "DELETE", path: "/recipes/{name}/recipeVersion/{recipeVersion}", operationId: "DeleteRecipeVersion" },
  { method: "DELETE", path: "/rulesets/{name}", operationId: "DeleteRuleset" },
  { method: "GET", path: "/rulesets/{name}", operationId: "DescribeRuleset" },
  { method: "PUT", path: "/rulesets/{name}", operationId: "UpdateRuleset" },
  { method: "DELETE", path: "/schedules/{name}", operationId: "DeleteSchedule" },
  { method: "GET", path: "/schedules/{name}", operationId: "DescribeSchedule" },
  { method: "PUT", path: "/schedules/{name}", operationId: "UpdateSchedule" },
  { method: "GET", path: "/jobs/{name}/jobRun/{runId}", operationId: "DescribeJobRun" },
  { method: "GET", path: "/recipes/{name}", operationId: "DescribeRecipe" },
  { method: "PUT", path: "/recipes/{name}", operationId: "UpdateRecipe" },
  { method: "GET", path: "/jobs/{name}/jobRuns", operationId: "ListJobRuns" },
  { method: "GET", path: "/jobs", operationId: "ListJobs" },
  { method: "GET", path: "/recipeVersions#name", operationId: "ListRecipeVersions" },
  { method: "GET", path: "/tags/{ResourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{ResourceArn}", operationId: "TagResource" },
  { method: "POST", path: "/recipes/{name}/publishRecipe", operationId: "PublishRecipe" },
  { method: "PUT", path: "/projects/{name}/sendProjectSessionAction", operationId: "SendProjectSessionAction" },
  { method: "POST", path: "/jobs/{name}/startJobRun", operationId: "StartJobRun" },
  { method: "PUT", path: "/projects/{name}/startProjectSession", operationId: "StartProjectSession" },
  { method: "POST", path: "/jobs/{name}/jobRun/{runId}/stopJobRun", operationId: "StopJobRun" },
  { method: "DELETE", path: "/tags/{ResourceArn}#tagKeys", operationId: "UntagResource" },
  { method: "PUT", path: "/profileJobs/{name}", operationId: "UpdateProfileJob" },
  { method: "PUT", path: "/recipeJobs/{name}", operationId: "UpdateRecipeJob" },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

const TEMPLATE_PARAM = /\{([A-Za-z0-9_]+)\}/g;

/**
 * Substitutes `{name}` placeholders in a path template with URL-encoded values.
 *
 * @throws Error when a placeholder has no matching value.
 */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(TEMPLATE_PARAM, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Appends query parameters before the `#fragment` of `path`. Empty and
 * undefined values are dropped so callers can pass optional fields directly.
 * Array values are repeated once per item.
 */
export function appendQuery(path: string, params: object): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params as Record<string, unknown>)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value as unknown[]) {
        entries.push([key, String(item)]);
      }
      continue;
    }
    entries.push([key, String(value)]);
  }
  if (entries.length === 0) {
    return path;
  }
  const qs = new URLSearchParams(entries).toString();
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin (SSRF guard).
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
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

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for the AWS Glue DataBrew API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class DataBrewClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: DataBrewClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://databrew.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** The origin every request is locked to. */
  get origin(): string {
    return new URL(this.baseUrl).origin;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async request<T>(
    method: string,
    path: string,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      if (external?.aborted === true) {
        controller.abort();
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchImpl(url, init);
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new DataBrewApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof DataBrewApiError) {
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

  private send<T>(
    method: string,
    template: string,
    params: Record<string, string>,
    body: JsonObject | undefined,
    query: object = {},
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>(method, appendQuery(fillPath(template, params), query), body, options);
  }

  /** Deletes one or more versions of a recipe. */
  batchDeleteRecipeVersion(
    name: string,
    body: { RecipeVersions: readonly string[] },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send("POST", "/recipes/{name}/batchDeleteRecipeVersion", { name }, body, {}, options);
  }

  /** Creates a new DataBrew dataset. */
  createDataset(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.send("POST", "/datasets", {}, body, {}, options);
  }

  /** Lists all of the DataBrew datasets. */
  listDatasets(query: ListQuery = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.send("GET", "/datasets", {}, undefined, query, options);
  }

  /** Creates a new job to analyze a dataset and create its data profile. */
  createProfileJob(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.send("POST", "/profileJobs", {}, body, {}, options);
  }

  /** Creates a new DataBrew project. */
  createProject(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.send("POST", "/projects", {}, body, {}, options);
  }

  /** Lists all of the DataBrew projects that are defined. */
  listProjects(query: ListQuery = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.send("GET", "/projects", {}, undefined, query, options);
  }

  /** Creates a new DataBrew recipe. */
  createRecipe(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.send("POST", "/recipes", {}, body, {}, options);
  }

  /** Lists all of the DataBrew recipes that are defined. */
  listRecipes(
    query: ListQuery & { recipeVersion?: string } = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send("GET", "/recipes", {}, undefined, query, options);
  }

  /** Creates a new job to transform input data using recipe steps. */
  createRecipeJob(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.send("POST", "/recipeJobs", {}, body, {}, options);
  }

  /** Creates a new ruleset for data quality validation. */
  createRuleset(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.send("POST", "/rulesets", {}, body, {}, options);
  }

  /** Lists all rulesets in the account or for a specific resource. */
  listRulesets(
    query: ListQuery & { targetArn?: string } = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send("GET", "/rulesets", {}, undefined, query, options);
  }

  /** Creates a new schedule for one or more DataBrew jobs. */
  createSchedule(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.send("POST", "/schedules", {}, body, {}, options);
  }

  /** Lists the DataBrew schedules that are defined. */
  listSchedules(
    query: ListQuery & { jobName?: string } = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send("GET", "/schedules", {}, undefined, query, options);
  }

  /** Deletes a dataset from DataBrew. */
  deleteDataset(name: string, options?: RequestOptions): Promise<JsonObject> {
    return this.send("DELETE", "/datasets/{name}", { name }, undefined, {}, options);
  }

  /** Returns the definition of a specific DataBrew dataset. */
  describeDataset(name: string, options?: RequestOptions): Promise<JsonObject> {
    return this.send("GET", "/datasets/{name}", { name }, undefined, {}, options);
  }

  /** Modifies the definition of an existing DataBrew dataset. */
  updateDataset(name: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.send("PUT", "/datasets/{name}", { name }, body, {}, options);
  }

  /** Deletes the specified DataBrew job. */
  deleteJob(name: string, options?: RequestOptions): Promise<JsonObject> {
    return this.send("DELETE", "/jobs/{name}", { name }, undefined, {}, options);
  }

  /** Returns the definition of a specific DataBrew job. */
  describeJob(name: string, options?: RequestOptions): Promise<JsonObject> {
    return this.send("GET", "/jobs/{name}", { name }, undefined, {}, options);
  }

  /** Deletes an existing DataBrew project. */
  deleteProject(name: string, options?: RequestOptions): Promise<JsonObject> {
    return this.send("DELETE", "/projects/{name}", { name }, undefined, {}, options);
  }

  /** Returns the definition of a specific DataBrew project. */
  describeProject(name: string, options?: RequestOptions): Promise<JsonObject> {
    return this.send("GET", "/projects/{name}", { name }, undefined, {}, options);
  }

  /** Modifies the definition of an existing DataBrew project. */
  updateProject(name: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.send("PUT", "/projects/{name}", { name }, body, {}, options);
  }

  /** Deletes a single version of a DataBrew recipe. */
  deleteRecipeVersion(
    name: string,
    recipeVersion: string,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send(
      "DELETE",
      "/recipes/{name}/recipeVersion/{recipeVersion}",
      { name, recipeVersion },
      undefined,
      {},
      options
    );
  }

  /** Deletes a ruleset. */
  deleteRuleset(name: string, options?: RequestOptions): Promise<JsonObject> {
    return this.send("DELETE", "/rulesets/{name}", { name }, undefined, {}, options);
  }

  /** Retrieves detailed information about the ruleset. */
  describeRuleset(name: string, options?: RequestOptions): Promise<JsonObject> {
    return this.send("GET", "/rulesets/{name}", { name }, undefined, {}, options);
  }

  /** Updates the specified ruleset. */
  updateRuleset(name: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.send("PUT", "/rulesets/{name}", { name }, body, {}, options);
  }

  /** Deletes the specified DataBrew schedule. */
  deleteSchedule(name: string, options?: RequestOptions): Promise<JsonObject> {
    return this.send("DELETE", "/schedules/{name}", { name }, undefined, {}, options);
  }

  /** Returns the definition of a specific DataBrew schedule. */
  describeSchedule(name: string, options?: RequestOptions): Promise<JsonObject> {
    return this.send("GET", "/schedules/{name}", { name }, undefined, {}, options);
  }

  /** Modifies the definition of an existing DataBrew schedule. */
  updateSchedule(name: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.send("PUT", "/schedules/{name}", { name }, body, {}, options);
  }

  /** Represents one run of a DataBrew job. */
  describeJobRun(name: string, runId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.send("GET", "/jobs/{name}/jobRun/{runId}", { name, runId }, undefined, {}, options);
  }

  /** Returns the definition of a specific DataBrew recipe version. */
  describeRecipe(
    name: string,
    query: { recipeVersion?: string } = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send("GET", "/recipes/{name}", { name }, undefined, query, options);
  }

  /** Modifies the LATEST_WORKING version of a DataBrew recipe. */
  updateRecipe(name: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.send("PUT", "/recipes/{name}", { name }, body, {}, options);
  }

  /** Lists all of the previous runs of a particular DataBrew job. */
  listJobRuns(name: string, query: ListQuery = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.send("GET", "/jobs/{name}/jobRuns", { name }, undefined, query, options);
  }

  /** Lists all of the DataBrew jobs that are defined. */
  listJobs(
    query: ListQuery & { datasetName?: string; projectName?: string } = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send("GET", "/jobs", {}, undefined, query, options);
  }

  /** Lists the versions of a particular recipe, except LATEST_WORKING. */
  listRecipeVersions(name: string, query: ListQuery = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.send("GET", "/recipeVersions#name", {}, undefined, { ...query, name }, options);
  }

  /** Lists all the tags for a DataBrew resource. */
  listTagsForResource(resourceArn: string, options?: RequestOptions): Promise<JsonObject> {
    return this.send("GET", "/tags/{ResourceArn}", { ResourceArn: resourceArn }, undefined, {}, options);
  }

  /** Adds metadata tags to a DataBrew resource. */
  tagResource(
    resourceArn: string,
    body: { Tags: TagMap },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send("POST", "/tags/{ResourceArn}", { ResourceArn: resourceArn }, body, {}, options);
  }

  /** Publishes a new version of a DataBrew recipe. */
  publishRecipe(
    name: string,
    body: { Description?: string } = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send("POST", "/recipes/{name}/publishRecipe", { name }, body, {}, options);
  }

  /** Performs a recipe step within an interactive DataBrew session. */
  sendProjectSessionAction(name: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.send("PUT", "/projects/{name}/sendProjectSessionAction", { name }, body, {}, options);
  }

  /** Runs a DataBrew job. */
  startJobRun(name: string, options?: RequestOptions): Promise<JsonObject> {
    return this.send("POST", "/jobs/{name}/startJobRun", { name }, undefined, {}, options);
  }

  /** Creates an interactive session for a DataBrew project. */
  startProjectSession(
    name: string,
    body: { AssumeControl?: boolean } = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send("PUT", "/projects/{name}/startProjectSession", { name }, body, {}, options);
  }

  /** Stops a particular run of a job. */
  stopJobRun(name: string, runId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.send("POST", "/jobs/{name}/jobRun/{runId}/stopJobRun", { name, runId }, undefined, {}, options);
  }

  /** Removes metadata tags from a DataBrew resource. */
  untagResource(
    resourceArn: string,
    tagKeys: readonly string[],
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send(
      "DELETE",
      "/tags/{ResourceArn}#tagKeys",
      { ResourceArn: resourceArn },
      undefined,
      { tagKeys },
      options
    );
  }

  /** Modifies the definition of an existing profile job. */
  updateProfileJob(name: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.send("PUT", "/profileJobs/{name}", { name }, body, {}, options);
  }

  /** Modifies the definition of an existing DataBrew recipe job. */
  updateRecipeJob(name: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.send("PUT", "/recipeJobs/{name}", { name }, body, {}, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: DataBrewClientConfig = {}): DataBrewClient {
  return new DataBrewClient(config);
}
