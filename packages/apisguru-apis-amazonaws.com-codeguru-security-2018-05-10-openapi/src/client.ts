/**
 * Zero-dependency TypeScript SDK for Amazon CodeGuru Security (2018-05-10).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation maps 1:1 to an entry of
 * {@link SDK_ENDPOINTS}, matching the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-codeguru-security-2018-05-10-openapi.json`.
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

/** Configuration for {@link CodeGuruSecurityClient}. */
export interface CodeGuruSecurityClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  retryBaseMs?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class CodeGuruSecurityApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "CodeGuruSecurityApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://codeguru-security.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** UUID identifying a scan run or code artifact. */
export type Uuid = string;
/** Unique name tracking revisions of one scanned resource. */
export type ScanName = string;
/** ARN of a scan name. */
export type ScanNameArn = string;
/** ARN of a KMS key used for encryption. */
export type KmsKeyArn = string;
/** Value of a resource tag. */
export type TagValue = string;
/** Key of a resource tag. */
export type TagKey = string;
/** ISO-8601 timestamp. */
export type Timestamp = string;

/** Type of analysis performed by a scan. */
export type AnalysisType = "Security" | "All";
/** Scan execution mode. */
export type ScanType = "Standard" | "Express";
/** Current state of a scan. */
export type ScanState = "InProgress" | "Successful" | "Failed";
/** Severity of a finding. */
export type Severity = "Critical" | "High" | "Medium" | "Low" | "Info";
/** Status filter of a finding. */
export type Status = "Closed" | "Open" | "All";
/** Error code returned for a finding that could not be fetched. */
export type ErrorCode =
  | "DUPLICATE_IDENTIFIER"
  | "ITEM_DOES_NOT_EXIST"
  | "INTERNAL_ERROR"
  | "INVALID_FINDING_ID"
  | "INVALID_SCAN_NAME";

/** Identifier of a code resource. */
export interface ResourceId {
  codeArtifactId?: Uuid;
}

/** Key/value tag map attached to a scan. */
export type TagMap = Record<string, TagValue>;

/** Account-level encryption configuration. */
export interface EncryptionConfig {
  kmsKeyArn?: KmsKeyArn;
}

/** Pair of a scan name and a finding id. */
export interface FindingIdentifier {
  findingId: string;
  scanName: string;
}

/** Error returned for one finding that could not be fetched. */
export interface BatchGetFindingsError {
  errorCode: ErrorCode;
  findingId: string;
  message: string;
  scanName: ScanName;
}

/** Number of findings per severity. */
export interface FindingMetricsValuePerSeverity {
  critical?: number;
  high?: number;
  info?: number;
  low?: number;
  medium?: number;
}

/** One line of a code snippet. */
export interface CodeLine {
  content?: string;
  number?: number;
}

/** Location of a detected vulnerability inside a file. */
export interface FilePath {
  codeSnippet?: CodeLine[];
  endLine?: number;
  name?: string;
  path?: string;
  startLine?: number;
}

/** Recommended course of action for a finding. */
export interface Recommendation {
  text?: string;
  url?: string;
}

/** Suggested code change remediating a finding. */
export interface SuggestedFix {
  code?: string;
  description?: string;
}

/** Remediation details of a finding. */
export interface Remediation {
  recommendation?: Recommendation;
  suggestedFixes?: SuggestedFix[];
}

/** Resource that contains a finding. */
export interface Resource {
  id?: string;
  subResourceId?: string;
}

/** Detected security vulnerability. */
export interface Vulnerability {
  filePath?: FilePath;
  id?: string;
  itemCount?: number;
  referenceUrls?: string[];
  relatedVulnerabilities?: string[];
}

/** A finding detected in code. */
export interface Finding {
  createdAt?: Timestamp;
  description?: string;
  detectorId?: string;
  detectorName?: string;
  detectorTags?: string[];
  generatorId?: string;
  id?: string;
  remediation?: Remediation;
  resource?: Resource;
  ruleId?: string;
  severity?: Severity;
  status?: Status;
  title?: string;
  type?: string;
  updatedAt?: Timestamp;
  vulnerability?: Vulnerability;
}

/** Category with a number of open findings. */
export interface CategoryWithFindingNum {
  categoryName?: string;
  findingNumber?: number;
}

/** Scan name with a number of open findings. */
export interface ScanNameWithFindingNum {
  findingNumber?: number;
  scanName?: string;
}

/** Summary metrics of an account. */
export interface MetricsSummary {
  categoriesWithMostFindings?: CategoryWithFindingNum[];
  date?: Timestamp;
  openFindings?: FindingMetricsValuePerSeverity;
  scansWithMostOpenCriticalFindings?: ScanNameWithFindingNum[];
  scansWithMostOpenFindings?: ScanNameWithFindingNum[];
}

/** Findings metrics for one day in an account. */
export interface AccountFindingsMetric {
  closedFindings?: FindingMetricsValuePerSeverity;
  date?: Timestamp;
  meanTimeToClose?: FindingMetricsValuePerSeverity;
  newFindings?: FindingMetricsValuePerSeverity;
  openFindings?: FindingMetricsValuePerSeverity;
}

/** Summary of one scan. */
export interface ScanSummary {
  createdAt: Timestamp;
  runId: Uuid;
  scanName: ScanName;
  scanNameArn?: ScanNameArn;
  scanState: ScanState;
  updatedAt?: Timestamp;
}

export interface BatchGetFindingsInput {
  findingIdentifiers: FindingIdentifier[];
}

export interface BatchGetFindingsOutput {
  failedFindings: BatchGetFindingsError[];
  findings: Finding[];
}

export interface CreateScanInput {
  analysisType?: AnalysisType;
  clientToken?: string;
  resourceId: ResourceId;
  scanName: ScanName;
  scanType?: ScanType;
  tags?: TagMap;
}

export interface CreateScanOutput {
  resourceId: ResourceId;
  runId: Uuid;
  scanName: ScanName;
  scanNameArn?: ScanNameArn;
  scanState: ScanState;
}

export interface ListScansInput {
  maxResults?: number;
  nextToken?: string;
}

export interface ListScansOutput {
  nextToken?: string;
  summaries?: ScanSummary[];
}

export interface CreateUploadUrlInput {
  scanName: ScanName;
}

export interface CreateUploadUrlOutput {
  codeArtifactId: Uuid;
  requestHeaders: Record<string, string>;
  s3Url: string;
}

export interface GetAccountConfigurationOutput {
  encryptionConfig: EncryptionConfig;
}

export interface UpdateAccountConfigurationInput {
  encryptionConfig: EncryptionConfig;
}

export interface UpdateAccountConfigurationOutput {
  encryptionConfig: EncryptionConfig;
}

export interface GetFindingsInput {
  maxResults?: number;
  nextToken?: string;
  scanName: ScanName;
  status?: Status;
}

export interface GetFindingsOutput {
  findings?: Finding[];
  nextToken?: string;
}

export interface GetMetricsSummaryInput {
  date: Timestamp;
}

export interface GetMetricsSummaryOutput {
  metricsSummary?: MetricsSummary;
}

export interface GetScanInput {
  runId?: Uuid;
  scanName: ScanName;
}

export interface GetScanOutput {
  analysisType: AnalysisType;
  createdAt: Timestamp;
  numberOfRevisions?: number;
  runId: Uuid;
  scanName: ScanName;
  scanNameArn?: ScanNameArn;
  scanState: ScanState;
  updatedAt?: Timestamp;
}

export interface ListFindingsMetricsInput {
  endDate: Timestamp;
  maxResults?: number;
  nextToken?: string;
  startDate: Timestamp;
}

export interface ListFindingsMetricsOutput {
  findingsMetrics?: AccountFindingsMetric[];
  nextToken?: string;
}

export interface ResourceArnInput {
  resourceArn: string;
}

export interface ListTagsForResourceOutput {
  tags?: TagMap;
}

export interface TagResourceInput {
  resourceArn: string;
  tags: TagMap;
}

export interface UntagResourceInput {
  resourceArn: string;
  tagKeys: TagKey[];
}

/** Response body of an operation that returns no payload. */
export type EmptyResponse = JsonObject | undefined;

/** Value accepted for a query string parameter. */
export type QueryValue =
  | string
  | number
  | boolean
  | readonly (string | number)[]
  | undefined;

const P_BATCH_GET_FINDINGS = "/batchGetFindings";
const P_SCANS = "/scans";
const P_SCAN = "/scans/{scanName}";
const P_UPLOAD_URL = "/uploadUrl";
const P_ACCOUNT_CONFIGURATION = "/accountConfiguration/get";
const P_UPDATE_ACCOUNT_CONFIGURATION = "/updateAccountConfiguration";
const P_FINDINGS = "/findings/{scanName}";
const P_METRICS_SUMMARY = "/metrics/summary#date";
const P_FINDINGS_METRICS = "/metrics/findings#endDate&startDate";
const P_TAGS = "/tags/{resourceArn}";
const P_TAG_KEYS = "/tags/{resourceArn}#tagKeys";

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: P_BATCH_GET_FINDINGS, operationId: "BatchGetFindings" },
  { method: "POST", path: P_SCANS, operationId: "CreateScan" },
  { method: "GET", path: P_SCANS, operationId: "ListScans" },
  { method: "POST", path: P_UPLOAD_URL, operationId: "CreateUploadUrl" },
  { method: "GET", path: P_ACCOUNT_CONFIGURATION, operationId: "GetAccountConfiguration" },
  { method: "GET", path: P_FINDINGS, operationId: "GetFindings" },
  { method: "GET", path: P_METRICS_SUMMARY, operationId: "GetMetricsSummary" },
  { method: "GET", path: P_SCAN, operationId: "GetScan" },
  { method: "GET", path: P_FINDINGS_METRICS, operationId: "ListFindingsMetrics" },
  { method: "GET", path: P_TAGS, operationId: "ListTagsForResource" },
  { method: "POST", path: P_TAGS, operationId: "TagResource" },
  { method: "DELETE", path: P_TAG_KEYS, operationId: "UntagResource" },
  {
    method: "PUT",
    path: P_UPDATE_ACCOUNT_CONFIGURATION,
    operationId: "UpdateAccountConfiguration",
  },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/**
 * Drops the `#fragment` used by the OpenAPI document to disambiguate
 * equivalent paths; fragments are never sent over the wire.
 */
export function stripFragment(path: string): string {
  const hashAt = path.indexOf("#");
  return hashAt < 0 ? path : path.slice(0, hashAt);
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

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined` and
 * empty values are dropped; array values are repeated per item.
 */
export function appendQuery(path: string, params: Record<string, QueryValue>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, String(item));
      }
      continue;
    }
    search.append(key, String(value));
  }
  const qs = search.toString();
  if (qs.length === 0) {
    return path;
  }
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
}

/** Percent-encodes path parameters and rejects missing ones. */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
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
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

interface OperationInit {
  query?: Record<string, QueryValue>;
  body?: unknown;
}

/**
 * Client for the Amazon CodeGuru Security API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class CodeGuruSecurityClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly retryBaseMs: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: CodeGuruSecurityClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://codeguru-security.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.retryBaseMs = config.retryBaseMs ?? 50;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async request<T>(
    operationId: string,
    method: string,
    path: string,
    init: OperationInit = {},
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(appendQuery(stripFragment(path), init.query ?? {}));
    const payload = init.body === undefined ? undefined : JSON.stringify(init.body);
    const external = options?.signal ?? this.signal;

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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, this.retryBaseMs, response.headers.get("Retry-After")));
          continue;
        }
        throw new CodeGuruSecurityApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof CodeGuruSecurityApiError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(backoffMs(attempt, this.retryBaseMs, null));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw new CodeGuruSecurityApiError(
      `Request exhausted retries for ${operationId}`,
      0,
      undefined
    );
  }

  /** Returns a list of all requested findings. */
  batchGetFindings(
    input: BatchGetFindingsInput,
    options?: RequestOptions
  ): Promise<BatchGetFindingsOutput> {
    return this.request<BatchGetFindingsOutput>(
      "BatchGetFindings",
      "POST",
      P_BATCH_GET_FINDINGS,
      { body: { findingIdentifiers: input.findingIdentifiers } },
      options
    );
  }

  /** Creates a scan using code uploaded to an S3 bucket. */
  createScan(input: CreateScanInput, options?: RequestOptions): Promise<CreateScanOutput> {
    return this.request<CreateScanOutput>("CreateScan", "POST", P_SCANS, { body: input }, options);
  }

  /** Returns a list of all standard scans in an account. */
  listScans(input: ListScansInput = {}, options?: RequestOptions): Promise<ListScansOutput> {
    return this.request<ListScansOutput>(
      "ListScans",
      "GET",
      P_SCANS,
      { query: { maxResults: input.maxResults, nextToken: input.nextToken } },
      options
    );
  }

  /** Generates a pre-signed URL and request headers to upload a code resource. */
  createUploadUrl(
    input: CreateUploadUrlInput,
    options?: RequestOptions
  ): Promise<CreateUploadUrlOutput> {
    return this.request<CreateUploadUrlOutput>(
      "CreateUploadUrl",
      "POST",
      P_UPLOAD_URL,
      { body: { scanName: input.scanName } },
      options
    );
  }

  /** Returns account-level configuration. */
  getAccountConfiguration(options?: RequestOptions): Promise<GetAccountConfigurationOutput> {
    return this.request<GetAccountConfigurationOutput>(
      "GetAccountConfiguration",
      "GET",
      P_ACCOUNT_CONFIGURATION,
      {},
      options
    );
  }

  /** Returns all findings generated by a particular scan. */
  getFindings(input: GetFindingsInput, options?: RequestOptions): Promise<GetFindingsOutput> {
    const path = fillPath(P_FINDINGS, { scanName: input.scanName });
    return this.request<GetFindingsOutput>(
      "GetFindings",
      "GET",
      path,
      {
        query: {
          maxResults: input.maxResults,
          nextToken: input.nextToken,
          status: input.status,
        },
      },
      options
    );
  }

  /** Returns top-level metrics for an account from a specified date. */
  getMetricsSummary(
    input: GetMetricsSummaryInput,
    options?: RequestOptions
  ): Promise<GetMetricsSummaryOutput> {
    return this.request<GetMetricsSummaryOutput>(
      "GetMetricsSummary",
      "GET",
      P_METRICS_SUMMARY,
      { query: { date: input.date } },
      options
    );
  }

  /** Returns details about a scan, including whether it has completed. */
  getScan(input: GetScanInput, options?: RequestOptions): Promise<GetScanOutput> {
    const path = fillPath(P_SCAN, { scanName: input.scanName });
    return this.request<GetScanOutput>(
      "GetScan",
      "GET",
      path,
      { query: { runId: input.runId } },
      options
    );
  }

  /** Returns metrics about all findings in an account within a time range. */
  listFindingsMetrics(
    input: ListFindingsMetricsInput,
    options?: RequestOptions
  ): Promise<ListFindingsMetricsOutput> {
    return this.request<ListFindingsMetricsOutput>(
      "ListFindingsMetrics",
      "GET",
      P_FINDINGS_METRICS,
      {
        query: {
          endDate: input.endDate,
          maxResults: input.maxResults,
          nextToken: input.nextToken,
          startDate: input.startDate,
        },
      },
      options
    );
  }

  /** Returns all tags associated with a scan. */
  listTagsForResource(
    input: ResourceArnInput,
    options?: RequestOptions
  ): Promise<ListTagsForResourceOutput> {
    const path = fillPath(P_TAGS, { resourceArn: input.resourceArn });
    return this.request<ListTagsForResourceOutput>(
      "ListTagsForResource",
      "GET",
      path,
      {},
      options
    );
  }

  /** Adds one or more tags to an existing scan. */
  tagResource(input: TagResourceInput, options?: RequestOptions): Promise<EmptyResponse> {
    const path = fillPath(P_TAGS, { resourceArn: input.resourceArn });
    return this.request<EmptyResponse>(
      "TagResource",
      "POST",
      path,
      { body: { tags: input.tags } },
      options
    );
  }

  /** Removes one or more tags from an existing scan. */
  untagResource(input: UntagResourceInput, options?: RequestOptions): Promise<EmptyResponse> {
    const path = fillPath(P_TAG_KEYS, { resourceArn: input.resourceArn });
    return this.request<EmptyResponse>(
      "UntagResource",
      "DELETE",
      path,
      { query: { tagKeys: input.tagKeys } },
      options
    );
  }

  /** Updates account-level configuration with an encryption key. */
  updateAccountConfiguration(
    input: UpdateAccountConfigurationInput,
    options?: RequestOptions
  ): Promise<UpdateAccountConfigurationOutput> {
    return this.request<UpdateAccountConfigurationOutput>(
      "UpdateAccountConfiguration",
      "PUT",
      P_UPDATE_ACCOUNT_CONFIGURATION,
      { body: { encryptionConfig: input.encryptionConfig } },
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: CodeGuruSecurityClientConfig = {}
): CodeGuruSecurityClient {
  return new CodeGuruSecurityClient(config);
}
