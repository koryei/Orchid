/**
 * Zero-dependency TypeScript SDK for AWS CodeCommit (2015-04-13).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. CodeCommit speaks the AWS JSON 1.1 protocol: every
 * operation is a POST to the service root carrying an `X-Amz-Target` header
 * that names the operation, plus a JSON request body.
 */

/** Loose JSON object shape used for free-form AWS payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** One entry of {@link SDK_ENDPOINTS}. */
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

/** Configuration for {@link CodeCommitClient}. */
export interface CodeCommitClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class CodeCommitApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "CodeCommitApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

/** Prefix of every `X-Amz-Target` selector for this service. */
export const SERVICE_TARGET_PREFIX = "CodeCommit_20150413";
export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://codecommit.${DEFAULT_REGION}.amazonaws.com`;

/** Merge strategies accepted by the merge operations. */
export type MergeOption = "FAST_FORWARD_MERGE" | "SQUASH_MERGE" | "THREE_WAY_MERGE";
/** Conflict detail level for merge evaluations. */
export type ConflictDetailLevel = "FILE_LEVEL" | "LINE_LEVEL";
/** Conflict resolution strategy for merges. */
export type ConflictResolutionStrategy = "NONE" | "ACCEPT_SOURCE" | "ACCEPT_DESTINATION" | "AUTOMERGE";
/** Pull request lifecycle status. */
export type PullRequestStatus = "OPEN" | "CLOSED";
/** Extrapolated file mode permissions. */
export type FileMode = "EXECUTABLE" | "NORMAL" | "SYMLINK";

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "AssociateApprovalRuleTemplateWithRepository",
  "BatchAssociateApprovalRuleTemplateWithRepositories",
  "BatchDescribeMergeConflicts",
  "BatchDisassociateApprovalRuleTemplateFromRepositories",
  "BatchGetCommits",
  "BatchGetRepositories",
  "CreateApprovalRuleTemplate",
  "CreateBranch",
  "CreateCommit",
  "CreatePullRequest",
  "CreatePullRequestApprovalRule",
  "CreateRepository",
  "CreateUnreferencedMergeCommit",
  "DeleteApprovalRuleTemplate",
  "DeleteBranch",
  "DeleteCommentContent",
  "DeleteFile",
  "DeletePullRequestApprovalRule",
  "DeleteRepository",
  "DescribeMergeConflicts",
  "DescribePullRequestEvents",
  "DisassociateApprovalRuleTemplateFromRepository",
  "EvaluatePullRequestApprovalRules",
  "GetApprovalRuleTemplate",
  "GetBlob",
  "GetBranch",
  "GetComment",
  "GetCommentReactions",
  "GetCommentsForComparedCommit",
  "GetCommentsForPullRequest",
  "GetCommit",
  "GetDifferences",
  "GetFile",
  "GetFolder",
  "GetMergeCommit",
  "GetMergeConflicts",
  "GetMergeOptions",
  "GetPullRequest",
  "GetPullRequestApprovalStates",
  "GetPullRequestOverrideState",
  "GetRepository",
  "GetRepositoryTriggers",
  "ListApprovalRuleTemplates",
  "ListAssociatedApprovalRuleTemplatesForRepository",
  "ListBranches",
  "ListPullRequests",
  "ListRepositories",
  "ListRepositoriesForApprovalRuleTemplate",
  "ListTagsForResource",
  "MergeBranchesByFastForward",
  "MergeBranchesBySquash",
  "MergeBranchesByThreeWay",
  "MergePullRequestByFastForward",
  "MergePullRequestBySquash",
  "MergePullRequestByThreeWay",
  "OverridePullRequestApprovalRules",
  "PostCommentForComparedCommit",
  "PostCommentForPullRequest",
  "PostCommentReply",
  "PutCommentReaction",
  "PutFile",
  "PutRepositoryTriggers",
  "TagResource",
  "TestRepositoryTriggers",
  "UntagResource",
  "UpdateApprovalRuleTemplateContent",
  "UpdateApprovalRuleTemplateDescription",
  "UpdateApprovalRuleTemplateName",
  "UpdateComment",
  "UpdateDefaultBranch",
  "UpdatePullRequestApprovalRuleContent",
  "UpdatePullRequestApprovalState",
  "UpdatePullRequestDescription",
  "UpdatePullRequestStatus",
  "UpdatePullRequestTitle",
  "UpdateRepositoryDescription",
  "UpdateRepositoryName",
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`,
  operationId,
}));

function appendQuery(path: string, params: Record<string, string | number | undefined>): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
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
  return `${head}${head.includes("?") ? "&" : "?"}${qs}${tail}`;
}

function parseBody(text: string): unknown {
  if (text.trim().length === 0) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function errorCode(body: unknown): string | undefined {
  if (body !== null && typeof body === "object" && "__type" in body) {
    const raw = (body as Record<string, unknown>)["__type"];
    if (typeof raw === "string") {
      const at = raw.indexOf("#");
      return at < 0 ? raw : raw.slice(at + 1);
    }
  }
  return undefined;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return 50 * (attempt + 1);
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/**
 * Client for AWS CodeCommit.
 *
 * Transport concerns (origin locking, timeouts, abort signals and retry with
 * backoff) live in {@link CodeCommitClient.request}; every operation method is
 * a thin typed wrapper around it.
 */
export class CodeCommitClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: CodeCommitClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://codecommit.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      "Content-Type": "application/x-amz-json-1.1",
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
    const base = new URL(this.baseUrl);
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

  /** Path of one operation, including its `X-Amz-Target` selector. */
  operationPath(operationId: OperationId): string {
    return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
  }

  /** Executes one operation, applying timeouts, aborts and retry with backoff. */
  async request(
    operationId: OperationId,
    body: JsonObject = {},
    options?: RequestOptions,
    query: Record<string, string | number | undefined> = {}
  ): Promise<JsonObject> {
    const url = this.buildUrl(appendQuery(this.operationPath(operationId), query));
    const payload = JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        if (external.aborted) {
          controller.abort();
        }
        external.addEventListener("abort", onAbort);
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${SERVICE_TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as JsonObject;
        }
        if (
          external?.aborted !== true &&
          RETRYABLE_STATUS.has(response.status) &&
          attempt < this.maxRetries
        ) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new CodeCommitApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof CodeCommitApiError || external?.aborted === true) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, null));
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

  associateApprovalRuleTemplateWithRepository(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("AssociateApprovalRuleTemplateWithRepository", body, options);
  }

  batchAssociateApprovalRuleTemplateWithRepositories(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("BatchAssociateApprovalRuleTemplateWithRepositories", body, options);
  }

  batchDescribeMergeConflicts(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("BatchDescribeMergeConflicts", body, options);
  }

  batchDisassociateApprovalRuleTemplateFromRepositories(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("BatchDisassociateApprovalRuleTemplateFromRepositories", body, options);
  }

  batchGetCommits(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("BatchGetCommits", body, options);
  }

  batchGetRepositories(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("BatchGetRepositories", body, options);
  }

  createApprovalRuleTemplate(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("CreateApprovalRuleTemplate", body, options);
  }

  createBranch(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("CreateBranch", body, options);
  }

  createCommit(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("CreateCommit", body, options);
  }

  createPullRequest(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("CreatePullRequest", body, options);
  }

  createPullRequestApprovalRule(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("CreatePullRequestApprovalRule", body, options);
  }

  createRepository(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("CreateRepository", body, options);
  }

  createUnreferencedMergeCommit(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("CreateUnreferencedMergeCommit", body, options);
  }

  deleteApprovalRuleTemplate(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("DeleteApprovalRuleTemplate", body, options);
  }

  deleteBranch(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("DeleteBranch", body, options);
  }

  deleteCommentContent(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("DeleteCommentContent", body, options);
  }

  deleteFile(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("DeleteFile", body, options);
  }

  deletePullRequestApprovalRule(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("DeletePullRequestApprovalRule", body, options);
  }

  deleteRepository(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("DeleteRepository", body, options);
  }

  describeMergeConflicts(
    body: JsonObject,
    options?: RequestOptions,
    query: { maxMergeHunks?: number; nextToken?: string } = {}
  ): Promise<JsonObject> {
    return this.request("DescribeMergeConflicts", body, options, query);
  }

  describePullRequestEvents(
    body: JsonObject,
    options?: RequestOptions,
    query: { maxResults?: number; nextToken?: string } = {}
  ): Promise<JsonObject> {
    return this.request("DescribePullRequestEvents", body, options, query);
  }

  disassociateApprovalRuleTemplateFromRepository(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("DisassociateApprovalRuleTemplateFromRepository", body, options);
  }

  evaluatePullRequestApprovalRules(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("EvaluatePullRequestApprovalRules", body, options);
  }

  getApprovalRuleTemplate(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GetApprovalRuleTemplate", body, options);
  }

  getBlob(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GetBlob", body, options);
  }

  getBranch(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GetBranch", body, options);
  }

  getComment(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GetComment", body, options);
  }

  getCommentReactions(
    body: JsonObject,
    options?: RequestOptions,
    query: { maxResults?: number; nextToken?: string } = {}
  ): Promise<JsonObject> {
    return this.request("GetCommentReactions", body, options, query);
  }

  getCommentsForComparedCommit(
    body: JsonObject,
    options?: RequestOptions,
    query: { maxResults?: number; nextToken?: string } = {}
  ): Promise<JsonObject> {
    return this.request("GetCommentsForComparedCommit", body, options, query);
  }

  getCommentsForPullRequest(
    body: JsonObject,
    options?: RequestOptions,
    query: { maxResults?: number; nextToken?: string } = {}
  ): Promise<JsonObject> {
    return this.request("GetCommentsForPullRequest", body, options, query);
  }

  getCommit(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GetCommit", body, options);
  }

  getDifferences(
    body: JsonObject,
    options?: RequestOptions,
    query: { MaxResults?: number; NextToken?: string } = {}
  ): Promise<JsonObject> {
    return this.request("GetDifferences", body, options, query);
  }

  getFile(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GetFile", body, options);
  }

  getFolder(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GetFolder", body, options);
  }

  getMergeCommit(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GetMergeCommit", body, options);
  }

  getMergeConflicts(
    body: JsonObject,
    options?: RequestOptions,
    query: { maxConflictFiles?: number; nextToken?: string } = {}
  ): Promise<JsonObject> {
    return this.request("GetMergeConflicts", body, options, query);
  }

  getMergeOptions(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GetMergeOptions", body, options);
  }

  getPullRequest(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GetPullRequest", body, options);
  }

  getPullRequestApprovalStates(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GetPullRequestApprovalStates", body, options);
  }

  getPullRequestOverrideState(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GetPullRequestOverrideState", body, options);
  }

  getRepository(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GetRepository", body, options);
  }

  getRepositoryTriggers(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GetRepositoryTriggers", body, options);
  }

  listApprovalRuleTemplates(
    body: JsonObject = {},
    options?: RequestOptions,
    query: { maxResults?: number; nextToken?: string } = {}
  ): Promise<JsonObject> {
    return this.request("ListApprovalRuleTemplates", body, options, query);
  }

  listAssociatedApprovalRuleTemplatesForRepository(
    body: JsonObject,
    options?: RequestOptions,
    query: { maxResults?: number; nextToken?: string } = {}
  ): Promise<JsonObject> {
    return this.request("ListAssociatedApprovalRuleTemplatesForRepository", body, options, query);
  }

  listBranches(
    body: JsonObject,
    options?: RequestOptions,
    query: { nextToken?: string } = {}
  ): Promise<JsonObject> {
    return this.request("ListBranches", body, options, query);
  }

  listPullRequests(
    body: JsonObject,
    options?: RequestOptions,
    query: { maxResults?: number; nextToken?: string } = {}
  ): Promise<JsonObject> {
    return this.request("ListPullRequests", body, options, query);
  }

  listRepositories(
    body: JsonObject = {},
    options?: RequestOptions,
    query: { nextToken?: string } = {}
  ): Promise<JsonObject> {
    return this.request("ListRepositories", body, options, query);
  }

  listRepositoriesForApprovalRuleTemplate(
    body: JsonObject,
    options?: RequestOptions,
    query: { maxResults?: number; nextToken?: string } = {}
  ): Promise<JsonObject> {
    return this.request("ListRepositoriesForApprovalRuleTemplate", body, options, query);
  }

  listTagsForResource(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("ListTagsForResource", body, options);
  }

  mergeBranchesByFastForward(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("MergeBranchesByFastForward", body, options);
  }

  mergeBranchesBySquash(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("MergeBranchesBySquash", body, options);
  }

  mergeBranchesByThreeWay(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("MergeBranchesByThreeWay", body, options);
  }

  mergePullRequestByFastForward(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("MergePullRequestByFastForward", body, options);
  }

  mergePullRequestBySquash(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("MergePullRequestBySquash", body, options);
  }

  mergePullRequestByThreeWay(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("MergePullRequestByThreeWay", body, options);
  }

  overridePullRequestApprovalRules(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("OverridePullRequestApprovalRules", body, options);
  }

  postCommentForComparedCommit(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("PostCommentForComparedCommit", body, options);
  }

  postCommentForPullRequest(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("PostCommentForPullRequest", body, options);
  }

  postCommentReply(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("PostCommentReply", body, options);
  }

  putCommentReaction(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("PutCommentReaction", body, options);
  }

  putFile(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("PutFile", body, options);
  }

  putRepositoryTriggers(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("PutRepositoryTriggers", body, options);
  }

  tagResource(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("TagResource", body, options);
  }

  testRepositoryTriggers(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("TestRepositoryTriggers", body, options);
  }

  untagResource(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("UntagResource", body, options);
  }

  updateApprovalRuleTemplateContent(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("UpdateApprovalRuleTemplateContent", body, options);
  }

  updateApprovalRuleTemplateDescription(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("UpdateApprovalRuleTemplateDescription", body, options);
  }

  updateApprovalRuleTemplateName(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("UpdateApprovalRuleTemplateName", body, options);
  }

  updateComment(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("UpdateComment", body, options);
  }

  updateDefaultBranch(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("UpdateDefaultBranch", body, options);
  }

  updatePullRequestApprovalRuleContent(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("UpdatePullRequestApprovalRuleContent", body, options);
  }

  updatePullRequestApprovalState(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("UpdatePullRequestApprovalState", body, options);
  }

  updatePullRequestDescription(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("UpdatePullRequestDescription", body, options);
  }

  updatePullRequestStatus(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("UpdatePullRequestStatus", body, options);
  }

  updatePullRequestTitle(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("UpdatePullRequestTitle", body, options);
  }

  updateRepositoryDescription(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("UpdateRepositoryDescription", body, options);
  }

  updateRepositoryName(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("UpdateRepositoryName", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: CodeCommitClientConfig = {}): CodeCommitClient {
  return new CodeCommitClient(config);
}
