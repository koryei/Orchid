/**
 * Zero-dependency TypeScript SDK for the Amazon Inspector API (2016-02-16).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation declared in
 * `specs/valid/apisguru-apis-amazonaws.com-inspector-2016-02-16-openapi.json`
 * is exposed as a typed method and listed in {@link SDK_ENDPOINTS}.
 *
 * The runtime is table-driven: one compact manifest row per operation feeds
 * both the endpoint manifest and the installed dispatch methods, while every
 * request/response shape lives in `types.ts` and is erased at build time.
 * That keeps the minified bundle small without losing type safety.
 *
 * Every value that crosses a trust boundary (region, base URL, header names
 * and values, JSON payloads, operation ids) is validated by `guard.ts` first,
 * and every error message is scrubbed of credential material by `redact.ts`.
 */
import { appendQuery, resolveSameOrigin, type QueryValue } from "./url";
import { makeAbortError, throwIfAborted } from "./abort";
import {
  assertSafeHeader,
  assertSafeJson,
  assertSafeOperationId,
  assertSafeRegion,
  parseBaseUrl,
  UnsafeInputError,
} from "./guard";
import { redactUnknown, scrubError } from "./redact";
import type {
  AddAttributesToFindingsRequest,
  AddAttributesToFindingsResponse,
  CreateAssessmentTargetRequest,
  CreateAssessmentTargetResponse,
  CreateAssessmentTemplateRequest,
  CreateAssessmentTemplateResponse,
  CreateExclusionsPreviewRequest,
  CreateExclusionsPreviewResponse,
  CreateResourceGroupRequest,
  CreateResourceGroupResponse,
  DeleteAssessmentRunRequest,
  DeleteAssessmentTargetRequest,
  DeleteAssessmentTemplateRequest,
  DescribeAssessmentRunsRequest,
  DescribeAssessmentRunsResponse,
  DescribeAssessmentTargetsRequest,
  DescribeAssessmentTargetsResponse,
  DescribeAssessmentTemplatesRequest,
  DescribeAssessmentTemplatesResponse,
  DescribeCrossAccountAccessRoleResponse,
  DescribeExclusionsRequest,
  DescribeExclusionsResponse,
  DescribeFindingsRequest,
  DescribeFindingsResponse,
  DescribeResourceGroupsRequest,
  DescribeResourceGroupsResponse,
  DescribeRulesPackagesRequest,
  DescribeRulesPackagesResponse,
  EndpointSpec,
  GetAssessmentReportRequest,
  GetAssessmentReportResponse,
  GetExclusionsPreviewRequest,
  GetExclusionsPreviewResponse,
  GetTelemetryMetadataRequest,
  GetTelemetryMetadataResponse,
  InspectorClientConfig,
  JsonObject,
  ListAssessmentRunAgentsRequest,
  ListAssessmentRunAgentsResponse,
  ListAssessmentRunsRequest,
  ListAssessmentRunsResponse,
  ListAssessmentTargetsRequest,
  ListAssessmentTargetsResponse,
  ListAssessmentTemplatesRequest,
  ListAssessmentTemplatesResponse,
  ListEventSubscriptionsRequest,
  ListEventSubscriptionsResponse,
  ListExclusionsRequest,
  ListExclusionsResponse,
  ListFindingsRequest,
  ListFindingsResponse,
  ListRulesPackagesRequest,
  ListRulesPackagesResponse,
  ListTagsForResourceRequest,
  ListTagsForResourceResponse,
  PreviewAgentsRequest,
  PreviewAgentsResponse,
  RegisterCrossAccountAccessRoleRequest,
  RemoveAttributesFromFindingsRequest,
  RemoveAttributesFromFindingsResponse,
  RequestOptions,
  SetTagsForResourceRequest,
  StartAssessmentRunRequest,
  StartAssessmentRunResponse,
  StopAssessmentRunRequest,
  SubscribeToEventRequest,
  UnsubscribeFromEventRequest,
  UpdateAssessmentTargetRequest,
} from "./types";

export type * from "./types";

export const SERVICE_NAME = "inspector";
export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://inspector.${DEFAULT_REGION}.amazonaws.com`;
/** AWS JSON 1.1 wire protocol content type used by Amazon Inspector. */
export const CONTENT_TYPE = "application/x-amz-json-1.1";

const TARGET_PREFIX = "InspectorService.";
const RETRYABLE = new Set([429, 500, 502, 503, 504]);

/** Error thrown for every non-2xx response. */
export class InspectorApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly operationId: string;

  constructor(message: string, status: number, body: unknown, operationId: string) {
    super(message);
    this.name = "InspectorApiError";
    this.status = status;
    this.body = redactUnknown(body);
    this.operationId = operationId;
  }
}

/**
 * Operation manifest, one row per OpenAPI operation.
 *
 * A trailing `+` marks an operation whose `maxResults`/`nextToken` inputs
 * travel in the query string; a trailing `~` marks a bodyless operation whose
 * first argument is the request options.
 */
const OPS = [
  "AddAttributesToFindings",
  "CreateAssessmentTarget",
  "CreateAssessmentTemplate",
  "CreateExclusionsPreview",
  "CreateResourceGroup",
  "DeleteAssessmentRun",
  "DeleteAssessmentTarget",
  "DeleteAssessmentTemplate",
  "DescribeAssessmentRuns",
  "DescribeAssessmentTargets",
  "DescribeAssessmentTemplates",
  "DescribeCrossAccountAccessRole~",
  "DescribeExclusions",
  "DescribeFindings",
  "DescribeResourceGroups",
  "DescribeRulesPackages",
  "GetAssessmentReport",
  "GetExclusionsPreview+",
  "GetTelemetryMetadata",
  "ListAssessmentRunAgents+",
  "ListAssessmentRuns+",
  "ListAssessmentTargets+",
  "ListAssessmentTemplates+",
  "ListEventSubscriptions+",
  "ListExclusions+",
  "ListFindings+",
  "ListRulesPackages+",
  "ListTagsForResource",
  "PreviewAgents+",
  "RegisterCrossAccountAccessRole",
  "RemoveAttributesFromFindings",
  "SetTagsForResource",
  "StartAssessmentRun",
  "StopAssessmentRun",
  "SubscribeToEvent",
  "UnsubscribeFromEvent",
  "UpdateAssessmentTarget",
];

/** Strips the manifest markers from a row. */
const opId = (row: string): string => row.replace(/[^A-Za-z0-9]+$/, "");

/** Relative path of an Inspector JSON-RPC style operation. */
export function targetPath(operationId: string): string {
  assertSafeOperationId(operationId);
  return `/#X-Amz-Target=${TARGET_PREFIX}${operationId}`;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map((row) => {
  const operationId = opId(row);
  return { method: "POST", path: targetPath(operationId), operationId };
});

function parseBody(text: string): unknown {
  if (!text) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  return Number.isFinite(seconds) && seconds >= 0
    ? Math.min(seconds * 1000, 2000)
    : Math.min(50 * (attempt + 1), 2000);
}

/** Normalises a configured base URL, refusing query or fragment injection. */
function normaliseBaseUrl(raw: string): string {
  const parsed = parseBaseUrl(raw);
  if (parsed.search !== "" || parsed.hash !== "") {
    throw new UnsafeInputError("Unsafe base URL rejected: query or fragment");
  }
  return raw.replace(/\/+$/, "");
}

/** Typed SDK surface, one method per manifest operation. */
export interface InspectorClient {
  addAttributesToFindings(
    body: AddAttributesToFindingsRequest,
    options?: RequestOptions
  ): Promise<AddAttributesToFindingsResponse>;
  createAssessmentTarget(
    body: CreateAssessmentTargetRequest,
    options?: RequestOptions
  ): Promise<CreateAssessmentTargetResponse>;
  createAssessmentTemplate(
    body: CreateAssessmentTemplateRequest,
    options?: RequestOptions
  ): Promise<CreateAssessmentTemplateResponse>;
  createExclusionsPreview(
    body: CreateExclusionsPreviewRequest,
    options?: RequestOptions
  ): Promise<CreateExclusionsPreviewResponse>;
  createResourceGroup(
    body: CreateResourceGroupRequest,
    options?: RequestOptions
  ): Promise<CreateResourceGroupResponse>;
  deleteAssessmentRun(body: DeleteAssessmentRunRequest, options?: RequestOptions): Promise<void>;
  deleteAssessmentTarget(
    body: DeleteAssessmentTargetRequest,
    options?: RequestOptions
  ): Promise<void>;
  deleteAssessmentTemplate(
    body: DeleteAssessmentTemplateRequest,
    options?: RequestOptions
  ): Promise<void>;
  describeAssessmentRuns(
    body: DescribeAssessmentRunsRequest,
    options?: RequestOptions
  ): Promise<DescribeAssessmentRunsResponse>;
  describeAssessmentTargets(
    body: DescribeAssessmentTargetsRequest,
    options?: RequestOptions
  ): Promise<DescribeAssessmentTargetsResponse>;
  describeAssessmentTemplates(
    body: DescribeAssessmentTemplatesRequest,
    options?: RequestOptions
  ): Promise<DescribeAssessmentTemplatesResponse>;
  describeCrossAccountAccessRole(
    options?: RequestOptions
  ): Promise<DescribeCrossAccountAccessRoleResponse>;
  describeExclusions(
    body: DescribeExclusionsRequest,
    options?: RequestOptions
  ): Promise<DescribeExclusionsResponse>;
  describeFindings(
    body: DescribeFindingsRequest,
    options?: RequestOptions
  ): Promise<DescribeFindingsResponse>;
  describeResourceGroups(
    body: DescribeResourceGroupsRequest,
    options?: RequestOptions
  ): Promise<DescribeResourceGroupsResponse>;
  describeRulesPackages(
    body: DescribeRulesPackagesRequest,
    options?: RequestOptions
  ): Promise<DescribeRulesPackagesResponse>;
  getAssessmentReport(
    body: GetAssessmentReportRequest,
    options?: RequestOptions
  ): Promise<GetAssessmentReportResponse>;
  getExclusionsPreview(
    body: GetExclusionsPreviewRequest,
    options?: RequestOptions
  ): Promise<GetExclusionsPreviewResponse>;
  getTelemetryMetadata(
    body: GetTelemetryMetadataRequest,
    options?: RequestOptions
  ): Promise<GetTelemetryMetadataResponse>;
  listAssessmentRunAgents(
    body: ListAssessmentRunAgentsRequest,
    options?: RequestOptions
  ): Promise<ListAssessmentRunAgentsResponse>;
  listAssessmentRuns(
    body?: ListAssessmentRunsRequest,
    options?: RequestOptions
  ): Promise<ListAssessmentRunsResponse>;
  listAssessmentTargets(
    body?: ListAssessmentTargetsRequest,
    options?: RequestOptions
  ): Promise<ListAssessmentTargetsResponse>;
  listAssessmentTemplates(
    body?: ListAssessmentTemplatesRequest,
    options?: RequestOptions
  ): Promise<ListAssessmentTemplatesResponse>;
  listEventSubscriptions(
    body?: ListEventSubscriptionsRequest,
    options?: RequestOptions
  ): Promise<ListEventSubscriptionsResponse>;
  listExclusions(
    body: ListExclusionsRequest,
    options?: RequestOptions
  ): Promise<ListExclusionsResponse>;
  listFindings(body?: ListFindingsRequest, options?: RequestOptions): Promise<ListFindingsResponse>;
  listRulesPackages(
    body?: ListRulesPackagesRequest,
    options?: RequestOptions
  ): Promise<ListRulesPackagesResponse>;
  listTagsForResource(
    body: ListTagsForResourceRequest,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse>;
  previewAgents(body: PreviewAgentsRequest, options?: RequestOptions): Promise<PreviewAgentsResponse>;
  registerCrossAccountAccessRole(
    body: RegisterCrossAccountAccessRoleRequest,
    options?: RequestOptions
  ): Promise<void>;
  removeAttributesFromFindings(
    body: RemoveAttributesFromFindingsRequest,
    options?: RequestOptions
  ): Promise<RemoveAttributesFromFindingsResponse>;
  setTagsForResource(body: SetTagsForResourceRequest, options?: RequestOptions): Promise<void>;
  startAssessmentRun(
    body: StartAssessmentRunRequest,
    options?: RequestOptions
  ): Promise<StartAssessmentRunResponse>;
  stopAssessmentRun(body: StopAssessmentRunRequest, options?: RequestOptions): Promise<void>;
  subscribeToEvent(body: SubscribeToEventRequest, options?: RequestOptions): Promise<void>;
  unsubscribeFromEvent(body: UnsubscribeFromEventRequest, options?: RequestOptions): Promise<void>;
  updateAssessmentTarget(body: UpdateAssessmentTargetRequest, options?: RequestOptions): Promise<void>;
  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string;
  /** Sends one operation, retrying transient failures with capped backoff. */
  request<T>(
    operationId: string,
    body?: JsonObject,
    options?: RequestOptions,
    paginated?: boolean
  ): Promise<T>;
}

/**
 * Client for the Amazon Inspector API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so every endpoint method stays a thin dispatch entry.
 */
export class InspectorClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: InspectorClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    assertSafeRegion(region);
    this.baseUrl = normaliseBaseUrl(
      config.baseUrl ?? `https://inspector.${region}.amazonaws.com`
    );
    this.defaultHeaders = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      assertSafeHeader(key, value);
      this.defaultHeaders[key] = value;
    }
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Sends one operation, retrying transient failures with capped backoff. */
  async request<T>(
    operationId: string,
    body?: JsonObject,
    options?: RequestOptions,
    paginated = false
  ): Promise<T> {
    assertSafeOperationId(operationId);
    if (body !== undefined) assertSafeJson(body);
    const external = options?.signal ?? this.signal;
    const { maxResults, nextToken, ...rest } = body ?? {};
    const path = paginated
      ? appendQuery(targetPath(operationId), {
          maxResults: maxResults as QueryValue,
          nextToken: nextToken as QueryValue,
        })
      : targetPath(operationId);
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(paginated ? rest : body);
    const extraHeaders: Array<[string, string]> = [];
    for (const [key, value] of Object.entries(options?.headers ?? {})) {
      assertSafeHeader(key, value);
      extraHeaders.push([key, value]);
    }

    for (let attempt = 0; ; attempt += 1) {
      throwIfAborted(external);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${TARGET_PREFIX}${operationId}`);
        if (payload !== undefined) headers.set("Content-Type", CONTENT_TYPE);
        for (const [key, value] of extraHeaders) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) return parsed as T;
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new InspectorApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          operationId
        );
      } catch (error) {
        if (error instanceof InspectorApiError) throw error;
        if (error instanceof UnsafeInputError) throw error;
        if ((error as Error).name === "AbortError") {
          throw external?.aborted === true ? makeAbortError() : error;
        }
        if (attempt >= this.maxRetries) throw scrubError(error);
        await sleep(backoffMs(attempt, null));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
  }
}

const prototype = InspectorClient.prototype as unknown as JsonObject;
for (const row of OPS) {
  const operationId = opId(row);
  const name = operationId.charAt(0).toLowerCase() + operationId.slice(1);
  prototype[name] = function dispatch(
    this: InspectorClient,
    first?: JsonObject | RequestOptions,
    second?: RequestOptions
  ): Promise<unknown> {
    const bodyless = row.endsWith("~");
    return this.request(
      operationId,
      bodyless ? undefined : (first as JsonObject | undefined),
      bodyless ? (first as RequestOptions | undefined) : second,
      row.endsWith("+")
    );
  };
}

/** Creates a client with the given configuration. */
export function createClient(config: InspectorClientConfig = {}): InspectorClient {
  return new InspectorClient(config);
}
