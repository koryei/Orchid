/**
 * Zero-dependency TypeScript SDK for Amazon Kendra Intelligent Ranking
 * (`apisguru-apis-amazonaws.com-kendra-ranking-2022-10-19-openapi`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is an AWS JSON 1.1 style `POST` that carries its operation
 * name in the `X-Amz-Target` header.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** The `X-Amz-Target` prefix shared by every operation of this service. */
const TARGET_PREFIX = "AWSKendraRerankingFrontendService";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSKendraRerankingFrontendService.CreateRescoreExecutionPlan",
    operationId: "CreateRescoreExecutionPlan",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSKendraRerankingFrontendService.DeleteRescoreExecutionPlan",
    operationId: "DeleteRescoreExecutionPlan",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSKendraRerankingFrontendService.DescribeRescoreExecutionPlan",
    operationId: "DescribeRescoreExecutionPlan",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSKendraRerankingFrontendService.ListRescoreExecutionPlans",
    operationId: "ListRescoreExecutionPlans",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSKendraRerankingFrontendService.ListTagsForResource",
    operationId: "ListTagsForResource",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSKendraRerankingFrontendService.Rescore",
    operationId: "Rescore",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSKendraRerankingFrontendService.TagResource",
    operationId: "TagResource",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSKendraRerankingFrontendService.UntagResource",
    operationId: "UntagResource",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSKendraRerankingFrontendService.UpdateRescoreExecutionPlan",
    operationId: "UpdateRescoreExecutionPlan",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted inside a URL path template. */
export type PathParam = string | number;

/** A key-value pair that identifies or categorizes a rescore execution plan. */
export interface Tag {
  readonly Key: string;
  readonly Value: string;
}

/** Additional capacity configured for a rescore execution plan. */
export interface CapacityUnitsConfiguration {
  readonly RescoreCapacityUnits: number;
}

/** Lifecycle status of a rescore execution plan. */
export type RescoreExecutionPlanStatus =
  | "CREATING"
  | "UPDATING"
  | "ACTIVE"
  | "DELETING"
  | "FAILED";

/** A document from a search service, to be rescored. */
export interface Document {
  readonly Id: string;
  readonly GroupId?: string;
  readonly Title?: string;
  readonly Body?: string;
  readonly TokenizedTitle?: readonly string[];
  readonly TokenizedBody?: readonly string[];
  readonly OriginalScore: number;
}

/** Request body of `CreateRescoreExecutionPlan`. */
export interface CreateRescoreExecutionPlanRequest {
  readonly Name: string;
  readonly Description?: string;
  readonly CapacityUnits?: CapacityUnitsConfiguration;
  readonly Tags?: readonly Tag[];
  readonly ClientToken?: string;
}

/** Response of `CreateRescoreExecutionPlan`. */
export interface CreateRescoreExecutionPlanResponse {
  readonly Id: string;
  readonly Arn: string;
}

/** Request body of `DeleteRescoreExecutionPlan`. */
export interface DeleteRescoreExecutionPlanRequest {
  readonly Id: string;
}

/** Request body of `DescribeRescoreExecutionPlan`. */
export interface DescribeRescoreExecutionPlanRequest {
  readonly Id: string;
}

/** Response of `DescribeRescoreExecutionPlan`. */
export interface DescribeRescoreExecutionPlanResponse {
  readonly Id?: string;
  readonly Arn?: string;
  readonly Name?: string;
  readonly Description?: string;
  readonly CapacityUnits?: CapacityUnitsConfiguration;
  readonly CreatedAt?: string;
  readonly UpdatedAt?: string;
  readonly Status?: RescoreExecutionPlanStatus;
  readonly ErrorMessage?: string;
}

/** Summary information for a rescore execution plan. */
export interface RescoreExecutionPlanSummary {
  readonly Name?: string;
  readonly Id?: string;
  readonly CreatedAt?: string;
  readonly UpdatedAt?: string;
  readonly Status?: RescoreExecutionPlanStatus;
}

/** Request body of `ListRescoreExecutionPlans`. */
export interface ListRescoreExecutionPlansRequest {
  readonly NextToken?: string;
  readonly MaxResults?: number;
}

/** Response of `ListRescoreExecutionPlans`. */
export interface ListRescoreExecutionPlansResponse {
  readonly SummaryItems?: readonly RescoreExecutionPlanSummary[];
  readonly NextToken?: string;
}

/** Request body of `ListTagsForResource`. */
export interface ListTagsForResourceRequest {
  readonly ResourceARN: string;
}

/** Response of `ListTagsForResource`. */
export interface ListTagsForResourceResponse {
  readonly Tags?: readonly Tag[];
}

/** Request body of `Rescore`. */
export interface RescoreRequest {
  readonly RescoreExecutionPlanId: string;
  readonly SearchQuery: string;
  readonly Documents: readonly Document[];
}

/** A result item for a document with a new relevancy score. */
export interface RescoreResultItem {
  readonly DocumentId?: string;
  readonly Score?: number;
}

/** Response of `Rescore`. */
export interface RescoreResult {
  readonly RescoreId?: string;
  readonly ResultItems?: readonly RescoreResultItem[];
}

/** Request body of `TagResource`. */
export interface TagResourceRequest {
  readonly ResourceARN: string;
  readonly Tags: readonly Tag[];
}

/** Response of `TagResource` (empty HTTP body). */
export type TagResourceResponse = Record<string, never>;

/** Request body of `UntagResource`. */
export interface UntagResourceRequest {
  readonly ResourceARN: string;
  readonly TagKeys: readonly string[];
}

/** Response of `UntagResource` (empty HTTP body). */
export type UntagResourceResponse = Record<string, never>;

/** Request body of `UpdateRescoreExecutionPlan`. */
export interface UpdateRescoreExecutionPlanRequest {
  readonly Id: string;
  readonly Name?: string;
  readonly Description?: string;
  readonly CapacityUnits?: CapacityUnitsConfiguration;
}

/** Constructor options for {@link KendraRankingClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://kendra-ranking.{region}.api.aws`. */
  readonly baseUrl?: string;
  /** AWS region used to derive the default base URL (default `us-east-1`). */
  readonly region?: string;
  /** Extra headers merged into every request (e.g. cached SigV4 headers). */
  readonly headers?: Readonly<Record<string, string>>;
  /** Optional hook returning a fresh `Authorization` header per attempt. */
  readonly getAuthHeader?: () => string | undefined | Promise<string | undefined>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  /** Per-call headers, typically the `X-Amz-*` SigV4 values. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Caller-owned abort signal. */
  readonly signal?: AbortSignal;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string;

  constructor(message: string, status: number, body: unknown, code = "") {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

interface RequestInitInput {
  readonly target: string;
  readonly path: string;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: unknown;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
}

const DEFAULT_REGION = "us-east-1";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);
const PLAN_ID_LENGTH = 36;
const PLAN_ID_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9-]*$/;
const ARN_MAX_LENGTH = 1011;
const NAME_MAX_LENGTH = 1000;
const QUERY_MAX_LENGTH = 1000;
const MAX_RESULTS_LIMIT = 50;

function defaultBaseUrl(region: string): string {
  return `https://kendra-ranking.${region}.api.aws`;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathParam(value: PathParam): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (raw.includes("..") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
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

function errorCode(body: unknown): string {
  if (body && typeof body === "object") {
    const record = body as Record<string, unknown>;
    for (const key of ["__type", "code", "Code"]) {
      const value = record[key];
      if (typeof value === "string" && value.length > 0) {
        return value;
      }
    }
  }
  return "";
}

function assertPlanId(id: string, field: string): void {
  if (id.length !== PLAN_ID_LENGTH) {
    throw new RangeError(`${field} must be exactly ${PLAN_ID_LENGTH} characters`);
  }
  if (!PLAN_ID_PATTERN.test(id)) {
    throw new TypeError(`${field} must match [a-zA-Z0-9][a-zA-Z0-9-]*`);
  }
}

function assertArn(arn: string): void {
  if (arn.length < 1 || arn.length > ARN_MAX_LENGTH) {
    throw new RangeError(`ResourceARN must be 1-${ARN_MAX_LENGTH} characters`);
  }
}

function assertName(name: string): void {
  if (name.length < 1 || name.length > NAME_MAX_LENGTH) {
    throw new RangeError(`Name must be 1-${NAME_MAX_LENGTH} characters`);
  }
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(name)) {
    throw new TypeError("Name must match [a-zA-Z0-9][a-zA-Z0-9_-]*");
  }
}

function assertTags(tags: readonly Tag[]): void {
  if (tags.length > 200) {
    throw new RangeError("Tags must contain at most 200 entries");
  }
  for (const tag of tags) {
    if (tag.Key.length < 1 || tag.Key.length > 128) {
      throw new RangeError("Tag Key must be 1-128 characters");
    }
    if (tag.Value.length > 256) {
      throw new RangeError("Tag Value must be at most 256 characters");
    }
  }
}

function assertTagKeys(keys: readonly string[]): void {
  if (keys.length > 200) {
    throw new RangeError("TagKeys must contain at most 200 entries");
  }
  for (const key of keys) {
    if (key.length < 1 || key.length > 128) {
      throw new RangeError("TagKey must be 1-128 characters");
    }
  }
}

function assertMaxResults(maxResults: number | undefined): void {
  if (maxResults === undefined) {
    return;
  }
  if (!Number.isInteger(maxResults) || maxResults < 1 || maxResults > MAX_RESULTS_LIMIT) {
    throw new RangeError(`MaxResults must be an integer between 1 and ${MAX_RESULTS_LIMIT}`);
  }
}

function assertDocuments(documents: readonly Document[]): void {
  if (documents.length < 1) {
    throw new RangeError("Documents must contain at least one entry");
  }
  for (const doc of documents) {
    if (doc.Id.length < 1) {
      throw new RangeError("Document Id must not be empty");
    }
    if (!Number.isFinite(doc.OriginalScore)) {
      throw new TypeError("Document OriginalScore must be a finite number");
    }
  }
}

/**
 * Typed client for Amazon Kendra Intelligent Ranking.
 *
 * @example
 * const client = new KendraRankingClient({ region: "eu-west-1" });
 * const result = await client.rescore({
 *   RescoreExecutionPlanId: planId,
 *   SearchQuery: "open source sdk",
 *   Documents: [{ Id: "doc-1", Body: "Orchid", OriginalScore: 1.5 }],
 * });
 */
export class KendraRankingClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly getAuthHeader:
    | (() => string | undefined | Promise<string | undefined>)
    | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.region = options.region ?? DEFAULT_REGION;
    this.baseUrl = options.baseUrl ?? defaultBaseUrl(this.region);
    this.headers = options.headers ?? {};
    this.getAuthHeader = options.getAuthHeader;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    pathTemplate: string,
    pathParams: Readonly<Record<string, PathParam>> = {},
    query: Readonly<Record<string, QueryValue>> = {}
  ): URL {
    const origin = new URL(this.baseUrl);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathParam(value);
    });
    const hashIndex = resolved.indexOf("#");
    const pathPart = hashIndex >= 0 ? resolved.slice(0, hashIndex) : resolved;
    const hashPart = hashIndex >= 0 ? resolved.slice(hashIndex + 1) : "";
    const basePath = origin.pathname.replace(/\/+$/, "");
    const url = new URL(origin.origin);
    url.pathname = `${basePath}${pathPart.startsWith("/") ? pathPart : `/${pathPart}`}`;
    if (hashPart.length > 0) {
      url.hash = hashPart;
    }
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `CreateRescoreExecutionPlan` - create a rescore execution plan. */
  async createRescoreExecutionPlan(
    input: CreateRescoreExecutionPlanRequest,
    options: RequestOptions = {}
  ): Promise<CreateRescoreExecutionPlanResponse> {
    assertName(input.Name);
    if (input.Tags !== undefined) {
      assertTags(input.Tags);
    }
    if (
      input.ClientToken !== undefined &&
      (input.ClientToken.length < 1 || input.ClientToken.length > 64)
    ) {
      throw new RangeError("ClientToken must be 1-64 characters");
    }
    return this.request<CreateRescoreExecutionPlanResponse>("CreateRescoreExecutionPlan", {
      target: "CreateRescoreExecutionPlan",
      path: "/#X-Amz-Target=AWSKendraRerankingFrontendService.CreateRescoreExecutionPlan",
      body: input,
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `DeleteRescoreExecutionPlan` - delete a rescore execution plan. */
  async deleteRescoreExecutionPlan(
    input: DeleteRescoreExecutionPlanRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    assertPlanId(input.Id, "Id");
    await this.request<undefined>("DeleteRescoreExecutionPlan", {
      target: "DeleteRescoreExecutionPlan",
      path: "/#X-Amz-Target=AWSKendraRerankingFrontendService.DeleteRescoreExecutionPlan",
      body: input,
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `DescribeRescoreExecutionPlan` - get information about a plan. */
  async describeRescoreExecutionPlan(
    input: DescribeRescoreExecutionPlanRequest,
    options: RequestOptions = {}
  ): Promise<DescribeRescoreExecutionPlanResponse> {
    assertPlanId(input.Id, "Id");
    return this.request<DescribeRescoreExecutionPlanResponse>("DescribeRescoreExecutionPlan", {
      target: "DescribeRescoreExecutionPlan",
      path: "/#X-Amz-Target=AWSKendraRerankingFrontendService.DescribeRescoreExecutionPlan",
      body: input,
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `ListRescoreExecutionPlans` - list rescore execution plans. */
  async listRescoreExecutionPlans(
    input: ListRescoreExecutionPlansRequest = {},
    options: RequestOptions = {}
  ): Promise<ListRescoreExecutionPlansResponse> {
    assertMaxResults(input.MaxResults);
    return this.request<ListRescoreExecutionPlansResponse>("ListRescoreExecutionPlans", {
      target: "ListRescoreExecutionPlans",
      path: "/#X-Amz-Target=AWSKendraRerankingFrontendService.ListRescoreExecutionPlans",
      query: { MaxResults: input.MaxResults, NextToken: input.NextToken },
      body: input,
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `ListTagsForResource` - list the tags of a rescore execution plan. */
  async listTagsForResource(
    input: ListTagsForResourceRequest,
    options: RequestOptions = {}
  ): Promise<ListTagsForResourceResponse> {
    assertArn(input.ResourceARN);
    return this.request<ListTagsForResourceResponse>("ListTagsForResource", {
      target: "ListTagsForResource",
      path: "/#X-Amz-Target=AWSKendraRerankingFrontendService.ListTagsForResource",
      body: input,
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `Rescore` - re-rank the results of a search service. */
  async rescore(input: RescoreRequest, options: RequestOptions = {}): Promise<RescoreResult> {
    assertPlanId(input.RescoreExecutionPlanId, "RescoreExecutionPlanId");
    if (input.SearchQuery.length < 1 || input.SearchQuery.length > QUERY_MAX_LENGTH) {
      throw new RangeError(`SearchQuery must be 1-${QUERY_MAX_LENGTH} characters`);
    }
    assertDocuments(input.Documents);
    return this.request<RescoreResult>("Rescore", {
      target: "Rescore",
      path: "/#X-Amz-Target=AWSKendraRerankingFrontendService.Rescore",
      body: input,
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `TagResource` - add or replace tags on a rescore execution plan. */
  async tagResource(
    input: TagResourceRequest,
    options: RequestOptions = {}
  ): Promise<TagResourceResponse> {
    assertArn(input.ResourceARN);
    assertTags(input.Tags);
    return this.request<TagResourceResponse>("TagResource", {
      target: "TagResource",
      path: "/#X-Amz-Target=AWSKendraRerankingFrontendService.TagResource",
      body: input,
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `UntagResource` - remove tags from a rescore execution plan. */
  async untagResource(
    input: UntagResourceRequest,
    options: RequestOptions = {}
  ): Promise<UntagResourceResponse> {
    assertArn(input.ResourceARN);
    assertTagKeys(input.TagKeys);
    return this.request<UntagResourceResponse>("UntagResource", {
      target: "UntagResource",
      path: "/#X-Amz-Target=AWSKendraRerankingFrontendService.UntagResource",
      body: input,
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `UpdateRescoreExecutionPlan` - update a rescore execution plan. */
  async updateRescoreExecutionPlan(
    input: UpdateRescoreExecutionPlanRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    assertPlanId(input.Id, "Id");
    if (input.Name !== undefined) {
      assertName(input.Name);
    }
    await this.request<undefined>("UpdateRescoreExecutionPlan", {
      target: "UpdateRescoreExecutionPlan",
      path: "/#X-Amz-Target=AWSKendraRerankingFrontendService.UpdateRescoreExecutionPlan",
      body: input,
      headers: options.headers,
      signal: options.signal,
    });
  }

  private async request<T>(operation: string, init: RequestInitInput): Promise<T> {
    const url = this.buildUrl(init.path, {}, init.query);
    const payload = init.body === undefined ? undefined : JSON.stringify(init.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...(init.headers ?? {}) })) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("X-Amz-Target", `${TARGET_PREFIX}.${init.target}`);
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/x-amz-json-1.1");
        }
        if (this.getAuthHeader) {
          const auth = await this.getAuthHeader();
          if (auth) {
            headers.set("Authorization", sanitizeHeaderValue(auth));
          }
        }

        const response = await this.fetchFn(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const code = errorCode(parsed);
        throw new ApiError(
          `${operation} failed with HTTP ${response.status}${code ? ` (${code})` : ""}`,
          response.status,
          parsed,
          code
        );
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
        init.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${operation}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new KendraRankingClient(options)`. */
export function createClient(options: ClientOptions = {}): KendraRankingClient {
  return new KendraRankingClient(options);
}
