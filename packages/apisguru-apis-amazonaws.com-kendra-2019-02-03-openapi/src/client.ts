/**
 * Zero-dependency TypeScript SDK for Amazon Kendra
 * (`apisguru-apis-amazonaws.com-kendra-2019-02-03-openapi`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is an AWS JSON 1.1 style `POST` that carries its operation
 * name in the `X-Amz-Target` header, so the SDK implements one shared request
 * core and exposes a typed method per OpenAPI operation.
 */

import {
  assertHeaderSafe,
  assertSafeBaseUrl,
  encodePathParam,
  isJsonObject,
  redactSecrets,
  sanitizeJson,
} from "./guard";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A JSON request body or response payload (AWS JSON 1.1 protocol). */
export type JsonObject = Readonly<Record<string, unknown>>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted inside a URL path template. */
export type PathParam = string | number;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Result of an operation: the parsed body, or `undefined` for empty responses. */
export type KendraResult = JsonObject | undefined;

/** The `X-Amz-Target` prefix shared by every operation of this service. */
export const TARGET_PREFIX = "AWSKendraFrontendService";

/** 100% of the operations defined in the OpenAPI document, in document order. */
export const OPERATION_IDS: readonly string[] = [
  "AssociateEntitiesToExperience",
  "AssociatePersonasToEntities",
  "BatchDeleteDocument",
  "BatchDeleteFeaturedResultsSet",
  "BatchGetDocumentStatus",
  "BatchPutDocument",
  "ClearQuerySuggestions",
  "CreateAccessControlConfiguration",
  "CreateDataSource",
  "CreateExperience",
  "CreateFaq",
  "CreateFeaturedResultsSet",
  "CreateIndex",
  "CreateQuerySuggestionsBlockList",
  "CreateThesaurus",
  "DeleteAccessControlConfiguration",
  "DeleteDataSource",
  "DeleteExperience",
  "DeleteFaq",
  "DeleteIndex",
  "DeletePrincipalMapping",
  "DeleteQuerySuggestionsBlockList",
  "DeleteThesaurus",
  "DescribeAccessControlConfiguration",
  "DescribeDataSource",
  "DescribeExperience",
  "DescribeFaq",
  "DescribeFeaturedResultsSet",
  "DescribeIndex",
  "DescribePrincipalMapping",
  "DescribeQuerySuggestionsBlockList",
  "DescribeQuerySuggestionsConfig",
  "DescribeThesaurus",
  "DisassociateEntitiesFromExperience",
  "DisassociatePersonasFromEntities",
  "GetQuerySuggestions",
  "GetSnapshots",
  "ListAccessControlConfigurations",
  "ListDataSourceSyncJobs",
  "ListDataSources",
  "ListEntityPersonas",
  "ListExperienceEntities",
  "ListExperiences",
  "ListFaqs",
  "ListFeaturedResultsSets",
  "ListGroupsOlderThanOrderingId",
  "ListIndices",
  "ListQuerySuggestionsBlockLists",
  "ListTagsForResource",
  "ListThesauri",
  "PutPrincipalMapping",
  "Query",
  "Retrieve",
  "StartDataSourceSyncJob",
  "StopDataSourceSyncJob",
  "SubmitFeedback",
  "TagResource",
  "UntagResource",
  "UpdateAccessControlConfiguration",
  "UpdateDataSource",
  "UpdateExperience",
  "UpdateFeaturedResultsSet",
  "UpdateIndex",
  "UpdateQuerySuggestionsBlockList",
  "UpdateQuerySuggestionsConfig",
  "UpdateThesaurus",
];

/** Operations whose `MaxResults` / `NextToken` members are also query parameters. */
const PAGINATED: ReadonlySet<string> = new Set([
  "GetSnapshots",
  "ListAccessControlConfigurations",
  "ListDataSourceSyncJobs",
  "ListDataSources",
  "ListEntityPersonas",
  "ListExperienceEntities",
  "ListExperiences",
  "ListFaqs",
  "ListGroupsOlderThanOrderingId",
  "ListIndices",
  "ListQuerySuggestionsBlockLists",
  "ListThesauri",
]);

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`,
  operationId,
}));

/** Constructor options for {@link KendraClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://kendra.{region}.amazonaws.com`. */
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
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

interface RequestInitInput {
  readonly operationId: string;
  readonly body: JsonObject;
  readonly query: Readonly<Record<string, QueryValue>>;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
}

const DEFAULT_REGION = "us-east-1";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);
const MAX_RESULTS_LIMIT = 1000;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const ERROR_CODE = /^[A-Za-z0-9_.-]{1,128}$/;

function defaultBaseUrl(region: string): string {
  return `https://kendra.${region}.amazonaws.com`;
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
      if (!Object.hasOwn(record, key)) {
        continue;
      }
      const value = record[key];
      if (typeof value === "string" && ERROR_CODE.test(value)) {
        return value;
      }
    }
  }
  return "";
}

function assertMaxResults(value: unknown): void {
  if (value === undefined) {
    return;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_RESULTS_LIMIT
  ) {
    throw new RangeError(`MaxResults must be an integer between 1 and ${MAX_RESULTS_LIMIT}`);
  }
}

/** Re-throw an error with any credential-shaped text removed. */
function safeError(error: unknown): Error {
  if (error instanceof ApiError) {
    return error;
  }
  const message = error instanceof Error ? error.message : "Request failed";
  const redacted = redactSecrets(message);
  if (error instanceof Error && redacted === error.message) {
    return error;
  }
  return new Error(redacted);
}

/**
 * Typed client for Amazon Kendra.
 *
 * @example
 * const client = new KendraClient({ region: "eu-west-1" });
 * const index = await client.createIndex({ Name: "docs", RoleArn: roleArn });
 */
export class KendraClient {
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
  private authInFlight: Promise<string | undefined> | null = null;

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

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * The origin is pinned to the configured base URL, so a path parameter or a
   * query value can never redirect the request to another host.
   */
  buildUrl(
    pathTemplate: string,
    pathParams: Readonly<Record<string, PathParam>> = {},
    query: Readonly<Record<string, QueryValue>> = {}
  ): URL {
    const origin = assertSafeBaseUrl(this.baseUrl);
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
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return url;
  }

  /**
   * Invoke any operation by its OpenAPI `operationId`.
   *
   * The `input` object is copied into a fresh prototype-free structure before
   * it is sent, so `__proto__` / `constructor.prototype` members are refused
   * instead of polluting anything. For paginated operations `MaxResults` and
   * `NextToken` are mirrored into the query string.
   */
  async invoke(
    operationId: string,
    input: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<KendraResult> {
    if (!OPERATION_IDS.includes(operationId)) {
      throw new Error("Unknown operation");
    }
    const body = sanitizeJson(input);
    if (!isJsonObject(body)) {
      throw new TypeError("Request body must be a JSON object");
    }
    const query: Record<string, QueryValue> = {};
    if (PAGINATED.has(operationId)) {
      assertMaxResults(body["MaxResults"]);
      const maxResults = body["MaxResults"];
      const nextToken = body["NextToken"];
      if (typeof maxResults === "number") {
        query["MaxResults"] = maxResults;
      }
      if (typeof nextToken === "string") {
        query["NextToken"] = nextToken;
      }
    }
    return this.request({
      operationId,
      body,
      query,
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `AssociateEntitiesToExperience` - grants users or groups access to an experience. */
  associateEntitiesToExperience(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("AssociateEntitiesToExperience", input, options);
  }

  /** `AssociatePersonasToEntities` - defines the permissions of users or groups in an experience. */
  associatePersonasToEntities(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("AssociatePersonasToEntities", input, options);
  }

  /** `BatchDeleteDocument` - removes one or more documents from an index. */
  batchDeleteDocument(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("BatchDeleteDocument", input, options);
  }

  /** `BatchDeleteFeaturedResultsSet` - removes one or more sets of featured results. */
  batchDeleteFeaturedResultsSet(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("BatchDeleteFeaturedResultsSet", input, options);
  }

  /** `BatchGetDocumentStatus` - returns the indexing status for one or more documents. */
  batchGetDocumentStatus(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("BatchGetDocumentStatus", input, options);
  }

  /** `BatchPutDocument` - adds one or more documents to an index. */
  batchPutDocument(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("BatchPutDocument", input, options);
  }

  /** `ClearQuerySuggestions` - clears existing query suggestions from an index. */
  clearQuerySuggestions(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("ClearQuerySuggestions", input, options);
  }

  /** `CreateAccessControlConfiguration` - creates an access configuration for documents. */
  createAccessControlConfiguration(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("CreateAccessControlConfiguration", input, options);
  }

  /** `CreateDataSource` - creates a data source connector for an index. */
  createDataSource(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("CreateDataSource", input, options);
  }

  /** `CreateExperience` - creates a search application experience. */
  createExperience(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("CreateExperience", input, options);
  }

  /** `CreateFaq` - creates a set of frequently asked questions from an S3 file. */
  createFaq(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("CreateFaq", input, options);
  }

  /** `CreateFeaturedResultsSet` - creates a set of featured results. */
  createFeaturedResultsSet(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("CreateFeaturedResultsSet", input, options);
  }

  /** `CreateIndex` - creates an Amazon Kendra index. */
  createIndex(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("CreateIndex", input, options);
  }

  /** `CreateQuerySuggestionsBlockList` - creates a block list for query suggestions. */
  createQuerySuggestionsBlockList(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("CreateQuerySuggestionsBlockList", input, options);
  }

  /** `CreateThesaurus` - creates a thesaurus for an index. */
  createThesaurus(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("CreateThesaurus", input, options);
  }

  /** `DeleteAccessControlConfiguration` - deletes an access control configuration. */
  deleteAccessControlConfiguration(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("DeleteAccessControlConfiguration", input, options);
  }

  /** `DeleteDataSource` - deletes a data source connector. */
  deleteDataSource(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("DeleteDataSource", input, options);
  }

  /** `DeleteExperience` - deletes a search application experience. */
  deleteExperience(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("DeleteExperience", input, options);
  }

  /** `DeleteFaq` - removes an FAQ from an index. */
  deleteFaq(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("DeleteFaq", input, options);
  }

  /** `DeleteIndex` - deletes an existing index. */
  deleteIndex(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("DeleteIndex", input, options);
  }

  /** `DeletePrincipalMapping` - deletes a group from an index. */
  deletePrincipalMapping(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("DeletePrincipalMapping", input, options);
  }

  /** `DeleteQuerySuggestionsBlockList` - deletes a block list for query suggestions. */
  deleteQuerySuggestionsBlockList(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("DeleteQuerySuggestionsBlockList", input, options);
  }

  /** `DeleteThesaurus` - deletes an existing thesaurus. */
  deleteThesaurus(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("DeleteThesaurus", input, options);
  }

  /** `DescribeAccessControlConfiguration` - gets information about an access control configuration. */
  describeAccessControlConfiguration(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("DescribeAccessControlConfiguration", input, options);
  }

  /** `DescribeDataSource` - gets information about a data source connector. */
  describeDataSource(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("DescribeDataSource", input, options);
  }

  /** `DescribeExperience` - gets information about an experience. */
  describeExperience(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("DescribeExperience", input, options);
  }

  /** `DescribeFaq` - gets information about an FAQ list. */
  describeFaq(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("DescribeFaq", input, options);
  }

  /** `DescribeFeaturedResultsSet` - gets information about a set of featured results. */
  describeFeaturedResultsSet(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("DescribeFeaturedResultsSet", input, options);
  }

  /** `DescribeIndex` - gets information about an existing index. */
  describeIndex(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("DescribeIndex", input, options);
  }

  /** `DescribePrincipalMapping` - describes the processing of PUT and DELETE group actions. */
  describePrincipalMapping(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("DescribePrincipalMapping", input, options);
  }

  /** `DescribeQuerySuggestionsBlockList` - gets information about a block list. */
  describeQuerySuggestionsBlockList(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("DescribeQuerySuggestionsBlockList", input, options);
  }

  /** `DescribeQuerySuggestionsConfig` - gets the query suggestion settings of an index. */
  describeQuerySuggestionsConfig(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("DescribeQuerySuggestionsConfig", input, options);
  }

  /** `DescribeThesaurus` - gets information about an existing thesaurus. */
  describeThesaurus(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("DescribeThesaurus", input, options);
  }

  /** `DisassociateEntitiesFromExperience` - prevents users or groups from accessing an experience. */
  disassociateEntitiesFromExperience(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("DisassociateEntitiesFromExperience", input, options);
  }

  /** `DisassociatePersonasFromEntities` - removes the permissions of users or groups in an experience. */
  disassociatePersonasFromEntities(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("DisassociatePersonasFromEntities", input, options);
  }

  /** `GetQuerySuggestions` - fetches the queries suggested to your users. */
  getQuerySuggestions(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("GetQuerySuggestions", input, options);
  }

  /** `GetSnapshots` - retrieves search metrics data. */
  getSnapshots(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("GetSnapshots", input, options);
  }

  /** `ListAccessControlConfigurations` - lists the access control configurations of an index. */
  listAccessControlConfigurations(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("ListAccessControlConfigurations", input, options);
  }

  /** `ListDataSourceSyncJobs` - gets statistics about synchronizing a data source connector. */
  listDataSourceSyncJobs(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("ListDataSourceSyncJobs", input, options);
  }

  /** `ListDataSources` - lists the data source connectors you have created. */
  listDataSources(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("ListDataSources", input, options);
  }

  /** `ListEntityPersonas` - lists the permissions of users and groups in an experience. */
  listEntityPersonas(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("ListEntityPersonas", input, options);
  }

  /** `ListExperienceEntities` - lists the users or groups granted access to an experience. */
  listExperienceEntities(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("ListExperienceEntities", input, options);
  }

  /** `ListExperiences` - lists one or more experiences. */
  listExperiences(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("ListExperiences", input, options);
  }

  /** `ListFaqs` - gets a list of FAQ lists associated with an index. */
  listFaqs(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("ListFaqs", input, options);
  }

  /** `ListFeaturedResultsSets` - lists the featured results sets of an index. */
  listFeaturedResultsSets(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("ListFeaturedResultsSets", input, options);
  }

  /** `ListGroupsOlderThanOrderingId` - lists groups mapped to users before an ordering id. */
  listGroupsOlderThanOrderingId(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("ListGroupsOlderThanOrderingId", input, options);
  }

  /** `ListIndices` - lists the indexes you created. */
  listIndices(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("ListIndices", input, options);
  }

  /** `ListQuerySuggestionsBlockLists` - lists the block lists used for query suggestions. */
  listQuerySuggestionsBlockLists(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("ListQuerySuggestionsBlockLists", input, options);
  }

  /** `ListTagsForResource` - gets the tags associated with a resource. */
  listTagsForResource(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("ListTagsForResource", input, options);
  }

  /** `ListThesauri` - lists the thesauri of an index. */
  listThesauri(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("ListThesauri", input, options);
  }

  /** `PutPrincipalMapping` - maps users to their groups. */
  putPrincipalMapping(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("PutPrincipalMapping", input, options);
  }

  /** `Query` - searches an index given an input query. */
  query(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("Query", input, options);
  }

  /** `Retrieve` - retrieves relevant passages or text excerpts for a query. */
  retrieve(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("Retrieve", input, options);
  }

  /** `StartDataSourceSyncJob` - starts a synchronization job for a data source connector. */
  startDataSourceSyncJob(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("StartDataSourceSyncJob", input, options);
  }

  /** `StopDataSourceSyncJob` - stops a running synchronization job. */
  stopDataSourceSyncJob(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("StopDataSourceSyncJob", input, options);
  }

  /** `SubmitFeedback` - provides feedback to improve the performance of an index. */
  submitFeedback(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("SubmitFeedback", input, options);
  }

  /** `TagResource` - adds the specified tag to a resource. */
  tagResource(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("TagResource", input, options);
  }

  /** `UntagResource` - removes a tag from a resource. */
  untagResource(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("UntagResource", input, options);
  }

  /** `UpdateAccessControlConfiguration` - updates an access control configuration. */
  updateAccessControlConfiguration(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("UpdateAccessControlConfiguration", input, options);
  }

  /** `UpdateDataSource` - updates an existing data source connector. */
  updateDataSource(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("UpdateDataSource", input, options);
  }

  /** `UpdateExperience` - updates an experience. */
  updateExperience(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("UpdateExperience", input, options);
  }

  /** `UpdateFeaturedResultsSet` - updates a set of featured results. */
  updateFeaturedResultsSet(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("UpdateFeaturedResultsSet", input, options);
  }

  /** `UpdateIndex` - updates an existing index. */
  updateIndex(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("UpdateIndex", input, options);
  }

  /** `UpdateQuerySuggestionsBlockList` - updates a block list used for query suggestions. */
  updateQuerySuggestionsBlockList(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("UpdateQuerySuggestionsBlockList", input, options);
  }

  /** `UpdateQuerySuggestionsConfig` - updates the query suggestion settings of an index. */
  updateQuerySuggestionsConfig(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("UpdateQuerySuggestionsConfig", input, options);
  }

  /** `UpdateThesaurus` - updates a thesaurus for an index. */
  updateThesaurus(input: JsonObject = {}, options: RequestOptions = {}): Promise<KendraResult> {
    return this.invoke("UpdateThesaurus", input, options);
  }

  /**
   * Resolve the auth header once per concurrent burst.
   *
   * Parallel requests share a single in-flight refresh, so N concurrent calls
   * cannot race N refreshes against each other.
   */
  private async authHeader(): Promise<string | undefined> {
    if (!this.getAuthHeader) {
      return undefined;
    }
    if (this.authInFlight === null) {
      this.authInFlight = Promise.resolve()
        .then(() => this.getAuthHeader?.())
        .finally(() => {
          this.authInFlight = null;
        });
    }
    return this.authInFlight;
  }

  private async request(init: RequestInitInput): Promise<KendraResult> {
    const url = this.buildUrl(`/#X-Amz-Target=${TARGET_PREFIX}.${init.operationId}`, {}, init.query);
    const payload = JSON.stringify(init.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...(init.headers ?? {}) })) {
          if (!HEADER_NAME.test(key)) {
            throw new Error("Invalid header name");
          }
          headers.set(key, assertHeaderSafe(value, "header value"));
        }
        headers.set("X-Amz-Target", `${TARGET_PREFIX}.${init.operationId}`);
        headers.set("Accept", "application/json");
        headers.set("Content-Type", "application/x-amz-json-1.1");
        const auth = await this.authHeader();
        if (auth) {
          headers.set("Authorization", assertHeaderSafe(auth, "header value"));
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
          return parsed as KendraResult;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const code = errorCode(parsed);
        throw new ApiError(
          `${init.operationId} failed with HTTP ${response.status}${code ? ` (${code})` : ""}`,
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
        throw safeError(error);
      } finally {
        clearTimeout(timer);
        init.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw safeError(lastError);
    }
    throw new Error(`Request failed: ${init.operationId}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new KendraClient(options)`. */
export function createClient(options: ClientOptions = {}): KendraClient {
  return new KendraClient(options);
}
