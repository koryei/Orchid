/**
 * Zero-dependency TypeScript SDK for AWS Route 53 Recovery Readiness
 * (`apisguru-apis-amazonaws.com-route53-recovery-readiness-2019-12-02-openapi`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ROUTES: readonly (readonly [string, string, string])[] = [
  ["POST", "/cells", "CreateCell"],
  ["GET", "/cells", "ListCells"],
  ["POST", "/crossaccountauthorizations", "CreateCrossAccountAuthorization"],
  ["GET", "/crossaccountauthorizations", "ListCrossAccountAuthorizations"],
  ["POST", "/readinesschecks", "CreateReadinessCheck"],
  ["GET", "/readinesschecks", "ListReadinessChecks"],
  ["POST", "/recoverygroups", "CreateRecoveryGroup"],
  ["GET", "/recoverygroups", "ListRecoveryGroups"],
  ["POST", "/resourcesets", "CreateResourceSet"],
  ["GET", "/resourcesets", "ListResourceSets"],
  ["DELETE", "/cells/{cellName}", "DeleteCell"],
  ["GET", "/cells/{cellName}", "GetCell"],
  ["PUT", "/cells/{cellName}", "UpdateCell"],
  ["DELETE", "/crossaccountauthorizations/{crossAccountAuthorization}", "DeleteCrossAccountAuthorization"],
  ["DELETE", "/readinesschecks/{readinessCheckName}", "DeleteReadinessCheck"],
  ["GET", "/readinesschecks/{readinessCheckName}", "GetReadinessCheck"],
  ["PUT", "/readinesschecks/{readinessCheckName}", "UpdateReadinessCheck"],
  ["DELETE", "/recoverygroups/{recoveryGroupName}", "DeleteRecoveryGroup"],
  ["GET", "/recoverygroups/{recoveryGroupName}", "GetRecoveryGroup"],
  ["PUT", "/recoverygroups/{recoveryGroupName}", "UpdateRecoveryGroup"],
  ["DELETE", "/resourcesets/{resourceSetName}", "DeleteResourceSet"],
  ["GET", "/resourcesets/{resourceSetName}", "GetResourceSet"],
  ["PUT", "/resourcesets/{resourceSetName}", "UpdateResourceSet"],
  ["GET", "/recoverygroups/{recoveryGroupName}/architectureRecommendations", "GetArchitectureRecommendations"],
  ["GET", "/cellreadiness/{cellName}", "GetCellReadinessSummary"],
  [
    "GET",
    "/readinesschecks/{readinessCheckName}/resource/{resourceIdentifier}/status",
    "GetReadinessCheckResourceStatus",
  ],
  ["GET", "/readinesschecks/{readinessCheckName}/status", "GetReadinessCheckStatus"],
  ["GET", "/recoverygroupreadiness/{recoveryGroupName}", "GetRecoveryGroupReadinessSummary"],
  ["GET", "/rules", "ListRules"],
  ["GET", "/tags/{resource-arn}", "ListTagsForResources"],
  ["POST", "/tags/{resource-arn}", "TagResource"],
  ["DELETE", "/tags/{resource-arn}#tagKeys", "UntagResource"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly string[] | null | undefined;

/** Value accepted inside a URL path template. */
export type PathParam = string | number;

/** Collection of tags associated with a resource. */
export type Tags = Readonly<Record<string, string>>;

/** The readiness status of a resource, check, or rule. */
export type Readiness = "READY" | "NOT_READY" | "UNKNOWN" | "NOT_AUTHORIZED";

/** The Network Load Balancer resource that a DNS target resource points to. */
export interface NLBResource {
  readonly Arn?: string;
}

/** The Route 53 resource that a DNS target resource record points to. */
export interface R53ResourceRecord {
  readonly DomainName?: string;
  readonly RecordSetId?: string;
}

/** The target resource that the Route 53 record points to. */
export interface TargetResource {
  readonly NLBResource?: NLBResource;
  readonly R53Resource?: R53ResourceRecord;
}

/** A component for DNS/routing control readiness checks and architecture checks. */
export interface DNSTargetResource {
  readonly DomainName?: string;
  readonly HostedZoneArn?: string;
  readonly RecordSetId?: string;
  readonly RecordType?: string;
  readonly TargetResource?: TargetResource;
}

/** The resource element of a resource set. */
export interface Resource {
  readonly ComponentId?: string;
  readonly DnsTargetResource?: DNSTargetResource;
  readonly ReadinessScopes?: readonly string[];
  readonly ResourceArn?: string;
}

/** Information about a cell. */
export interface Cell {
  readonly CellArn?: string;
  readonly CellName?: string;
  readonly Cells?: readonly string[];
  readonly ParentReadinessScopes?: readonly string[];
  readonly Tags?: Tags;
}

/** A readiness check. */
export interface ReadinessCheck {
  readonly ReadinessCheckArn?: string;
  readonly ReadinessCheckName?: string;
  readonly ResourceSet?: string;
  readonly Tags?: Tags;
}

/** A representation of the application, typically containing multiple cells. */
export interface RecoveryGroup {
  readonly Cells?: readonly string[];
  readonly RecoveryGroupArn?: string;
  readonly RecoveryGroupName?: string;
  readonly Tags?: Tags;
}

/** A collection of resources of the same type. */
export interface ResourceSet {
  readonly ResourceSetArn?: string;
  readonly ResourceSetName?: string;
  readonly ResourceSetType?: string;
  readonly Resources?: readonly Resource[];
  readonly Tags?: Tags;
}

/** Information relating to readiness check status. */
export interface Message {
  readonly MessageText?: string;
}

/** Summary of a readiness check status inside a recovery group or cell. */
export interface ReadinessCheckSummary {
  readonly Readiness?: Readiness;
  readonly ReadinessCheckName?: string;
}

/** The result of a successful Resource request, with status for an individual resource. */
export interface ResourceResult {
  readonly ComponentId?: string;
  readonly LastCheckedTimestamp?: string;
  readonly Readiness?: Readiness;
  readonly ResourceArn?: string;
}

/** The result of a successful Rule request, with status for an individual rule. */
export interface RuleResult {
  readonly LastCheckedTimestamp?: string;
  readonly Messages?: readonly Message[];
  readonly Readiness?: Readiness;
  readonly RuleId?: string;
}

/** Readiness rule information, including the resource type, rule ID, and rule description. */
export interface ListRulesOutput {
  readonly ResourceType?: string;
  readonly RuleDescription?: string;
  readonly RuleId?: string;
}

/** Recommendations that are provided to make an application more recovery resilient. */
export interface Recommendation {
  readonly RecommendationText?: string;
}

/** Response of `ListCells`. */
export interface ListCellsResponse {
  readonly Cells?: readonly Cell[];
  readonly NextToken?: string;
}

/** Response of `ListCrossAccountAuthorizations`. */
export interface ListCrossAccountAuthorizationsResponse {
  readonly CrossAccountAuthorizations?: readonly string[];
  readonly NextToken?: string;
}

/** Response of `ListReadinessChecks`. */
export interface ListReadinessChecksResponse {
  readonly NextToken?: string;
  readonly ReadinessChecks?: readonly ReadinessCheck[];
}

/** Response of `ListRecoveryGroups`. */
export interface ListRecoveryGroupsResponse {
  readonly NextToken?: string;
  readonly RecoveryGroups?: readonly RecoveryGroup[];
}

/** Response of `ListResourceSets`. */
export interface ListResourceSetsResponse {
  readonly NextToken?: string;
  readonly ResourceSets?: readonly ResourceSet[];
}

/** Response of `ListRules`. */
export interface ListRulesResponse {
  readonly NextToken?: string;
  readonly Rules?: readonly ListRulesOutput[];
}

/** Response of `ListTagsForResources`. */
export interface ListTagsForResourcesResponse {
  readonly Tags?: Tags;
}

/** Response of `GetArchitectureRecommendations`. */
export interface GetArchitectureRecommendationsResponse {
  readonly LastAuditTimestamp?: string;
  readonly NextToken?: string;
  readonly Recommendations?: readonly Recommendation[];
}

/** Response of `GetCellReadinessSummary`. */
export interface GetCellReadinessSummaryResponse {
  readonly NextToken?: string;
  readonly Readiness?: Readiness;
  readonly ReadinessChecks?: readonly ReadinessCheckSummary[];
}

/** Response of `GetRecoveryGroupReadinessSummary`. */
export interface GetRecoveryGroupReadinessSummaryResponse {
  readonly NextToken?: string;
  readonly Readiness?: Readiness;
  readonly ReadinessChecks?: readonly ReadinessCheckSummary[];
}

/** Response of `GetReadinessCheckResourceStatus`. */
export interface GetReadinessCheckResourceStatusResponse {
  readonly NextToken?: string;
  readonly Readiness?: Readiness;
  readonly Rules?: readonly RuleResult[];
}

/** Response of `GetReadinessCheckStatus`. */
export interface GetReadinessCheckStatusResponse {
  readonly Messages?: readonly Message[];
  readonly NextToken?: string;
  readonly Readiness?: Readiness;
  readonly Resources?: readonly ResourceResult[];
}

/** Response of `DeleteCrossAccountAuthorization`. */
export interface DeleteCrossAccountAuthorizationResponse {
  readonly [key: string]: unknown;
}

/** Constructor options for {@link RecoveryReadinessClient}. */
export interface ClientOptions {
  /** API root, defaults to the regional Recovery Readiness endpoint. */
  readonly baseUrl?: string;
  /** AWS region used to derive the default base URL (default `us-east-1`). */
  readonly region?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
  /**
   * Extra hostnames trusted in addition to the AWS Recovery Readiness
   * endpoints, for private gateways or test doubles.
   */
  readonly allowedHosts?: readonly string[];
}

/** Shared per-call fields for every operation. */
export interface CallOptions {
  /** Per-call headers, typically the `X-Amz-*` SigV4 values. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Caller-owned abort signal. */
  readonly signal?: AbortSignal;
}

/** Pagination fields shared by the list and status operations. */
export interface PagedParams extends CallOptions {
  readonly maxResults?: number;
  readonly nextToken?: string;
  readonly MaxResults?: string;
  readonly NextToken?: string;
}

/** Parameters of `CreateCell`. */
export interface CreateCellParams extends CallOptions {
  readonly cellName: string;
  readonly cells?: readonly string[];
  readonly tags?: Tags;
}

/** Parameters of `CreateCrossAccountAuthorization`. */
export interface CreateCrossAccountAuthorizationParams extends CallOptions {
  readonly crossAccountAuthorization: string;
}

/** Parameters of `CreateReadinessCheck`. */
export interface CreateReadinessCheckParams extends CallOptions {
  readonly readinessCheckName: string;
  readonly resourceSetName: string;
  readonly tags?: Tags;
}

/** Parameters of `CreateRecoveryGroup`. */
export interface CreateRecoveryGroupParams extends CallOptions {
  readonly recoveryGroupName: string;
  readonly cells?: readonly string[];
  readonly tags?: Tags;
}

/** Parameters of `CreateResourceSet`. */
export interface CreateResourceSetParams extends CallOptions {
  readonly resourceSetName: string;
  readonly resourceSetType: string;
  readonly resources: readonly Resource[];
  readonly tags?: Tags;
}

/** Parameters of `DeleteCell`, `GetCell` and `GetCellReadinessSummary`. */
export interface CellNameParams extends CallOptions {
  readonly cellName: string;
}

/** Parameters of `UpdateCell`. */
export interface UpdateCellParams extends CallOptions {
  readonly cellName: string;
  readonly cells: readonly string[];
}

/** Parameters of `DeleteCrossAccountAuthorization`. */
export interface DeleteCrossAccountAuthorizationParams extends CallOptions {
  readonly crossAccountAuthorization: string;
}

/** Parameters of `DeleteReadinessCheck`, `GetReadinessCheck` and `GetReadinessCheckStatus`. */
export interface ReadinessCheckNameParams extends PagedParams {
  readonly readinessCheckName: string;
}

/** Parameters of `UpdateReadinessCheck`. */
export interface UpdateReadinessCheckParams extends CallOptions {
  readonly readinessCheckName: string;
  readonly resourceSetName: string;
}

/** Parameters of `DeleteRecoveryGroup`, `GetRecoveryGroup` and `GetRecoveryGroupReadinessSummary`. */
export interface RecoveryGroupNameParams extends PagedParams {
  readonly recoveryGroupName: string;
}

/** Parameters of `UpdateRecoveryGroup`. */
export interface UpdateRecoveryGroupParams extends CallOptions {
  readonly recoveryGroupName: string;
  readonly cells: readonly string[];
}

/** Parameters of `DeleteResourceSet` and `GetResourceSet`. */
export interface ResourceSetNameParams extends CallOptions {
  readonly resourceSetName: string;
}

/** Parameters of `UpdateResourceSet`. */
export interface UpdateResourceSetParams extends CallOptions {
  readonly resourceSetName: string;
  readonly resourceSetType: string;
  readonly resources: readonly Resource[];
}

/** Parameters of `GetArchitectureRecommendations`. */
export interface GetArchitectureRecommendationsParams extends CallOptions {
  readonly recoveryGroupName: string;
  readonly maxResults?: number;
  readonly nextToken?: string;
}

/** Parameters of `GetReadinessCheckResourceStatus`. */
export interface GetReadinessCheckResourceStatusParams extends PagedParams {
  readonly readinessCheckName: string;
  readonly resourceIdentifier: string;
}

/** Parameters of `ListRules`. */
export interface ListRulesParams extends PagedParams {
  readonly resourceType?: string;
}

/** Parameters of `ListTagsForResources`. */
export interface ListTagsForResourcesParams extends CallOptions {
  readonly resourceArn: string;
}

/** Parameters of `TagResource`. */
export interface TagResourceParams extends CallOptions {
  readonly resourceArn: string;
  readonly tags: Tags;
}

/** Parameters of `UntagResource`. */
export interface UntagResourceParams extends CallOptions {
  readonly resourceArn: string;
  readonly tagKeys: readonly string[];
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Error thrown when a request target, header or payload fails a security check. */
export class SecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SecurityError";
  }
}

/** Error thrown when a request is aborted by the caller or by the timeout. */
export class AbortError extends Error {
  readonly timedOut: boolean;

  constructor(message: string, timedOut: boolean) {
    super(message);
    this.name = "AbortError";
    this.timedOut = timedOut;
  }
}

interface SendOptions extends CallOptions {
  readonly path?: Readonly<Record<string, PathParam>>;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: unknown;
}

interface BaseInfo {
  readonly origin: string;
  readonly prefix: string;
}

interface CompiledTemplate {
  readonly parts: readonly string[];
  readonly params: readonly string[];
}

const CELLS = "/cells";
const CHECKS = "/readinesschecks";
const GROUPS = "/recoverygroups";
const SETS = "/resourcesets";
const TAGS = "/tags/{resource-arn}";
const RETRYABLE = new Set([429, 500, 502, 503, 504]);

const DEFAULT_HOST_SUFFIX = ".amazonaws.com";
const DEFAULT_HOST_SUFFIX_CN = ".amazonaws.com.cn";
const READINESS_HOST_PREFIX = "route53-recovery-readiness.";
const REGION_PATTERN = /^[a-z]{2}(?:-gov|-iso[a-z]?)?-[a-z]+-\d$/;
const CRLF_PATTERN = /[\r\n\0]/;
const ENCODED_TRAVERSAL_PATTERN = /(?:%2e|%2f|%5c|\.\.)/i;
const HEADER_NAME_PATTERN = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const MAX_NESTING = 16;
const MAX_BODY_BYTES = 1_048_576;
const MAX_TEXT_PREVIEW = 512;
const MAX_QUERY_VALUE = 2_048;
const MAX_RETRY_AFTER_MS = 2_000;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const SENSITIVE_KEY_PATTERN =
  /(token|secret|password|passwd|credential|authorization|signature|api[-_]?key|cookie)/i;
const REDACTED = "[REDACTED]";
const TEMPLATES = new Map<string, CompiledTemplate>();
const KEYS = new Map<string, string>();

function encodedKey(key: string): string {
  const cached = KEYS.get(key);
  if (cached !== undefined) {
    return cached;
  }
  const encoded = encodeURIComponent(key);
  KEYS.set(key, encoded);
  return encoded;
}

function compileTemplate(template: string): CompiledTemplate {
  const hash = template.indexOf("#");
  const raw = hash >= 0 ? template.slice(0, hash) : template;
  const parts: string[] = [];
  const params: string[] = [];
  let last = 0;
  let index = 0;
  while (index < raw.length) {
    if (raw.charCodeAt(index) === 123) {
      const close = raw.indexOf("}", index + 1);
      if (close > index) {
        parts.push(raw.slice(last, index));
        params.push(raw.slice(index + 1, close));
        last = close + 1;
        index = close + 1;
        continue;
      }
    }
    index += 1;
  }
  parts.push(raw.slice(last));
  return { parts, params };
}

function templateFor(template: string): CompiledTemplate {
  const cached = TEMPLATES.get(template);
  if (cached !== undefined) {
    return cached;
  }
  const compiled = compileTemplate(template);
  TEMPLATES.set(template, compiled);
  return compiled;
}

function isDefaultHost(host: string): boolean {
  const name = host.toLowerCase();
  if (!name.endsWith(DEFAULT_HOST_SUFFIX) && !name.endsWith(DEFAULT_HOST_SUFFIX_CN)) {
    return false;
  }
  const suffix = name.endsWith(DEFAULT_HOST_SUFFIX_CN) ? DEFAULT_HOST_SUFFIX_CN : DEFAULT_HOST_SUFFIX;
  const label = name.slice(0, name.length - suffix.length);
  if (!label.startsWith(READINESS_HOST_PREFIX)) {
    return false;
  }
  const region = label.slice(READINESS_HOST_PREFIX.length);
  return region.length > 0 && REGION_PATTERN.test(region);
}

function hostAllowed(host: string, extra: readonly string[]): boolean {
  if (isDefaultHost(host)) {
    return true;
  }
  const name = host.toLowerCase();
  for (const entry of extra) {
    if (entry.toLowerCase() === name) {
      return true;
    }
  }
  return false;
}

function regionCheck(region: string): string {
  if (!REGION_PATTERN.test(region)) {
    throw new SecurityError(`Invalid AWS region: ${region}`);
  }
  return region;
}

function keySafe(key: string): void {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new SecurityError(`Prototype pollution attempt blocked: ${key}`);
  }
}

function checkHeader(name: string, value: string): void {
  if (CRLF_PATTERN.test(name) || CRLF_PATTERN.test(value)) {
    throw new SecurityError("Invalid CRLF sequence in header value");
  }
  if (!HEADER_NAME_PATTERN.test(name)) {
    throw new SecurityError(`Invalid header name: ${name}`);
  }
}

/** Replace credential-bearing fields of a parsed response with a marker. */
function redact(value: unknown, depth = 0): unknown {
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (depth > 4) {
    return REDACTED;
  }
  if (Array.isArray(value)) {
    return value.slice(0, 32).map((item) => redact(item, depth + 1));
  }
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    out[key] = SENSITIVE_KEY_PATTERN.test(key) ? REDACTED : redact(item, depth + 1);
  }
  return out;
}

/** Scrub credentials from free-form text, then truncate what is left. */
function redactText(text: string): string {
  const scrubbed = text
    .replace(/(X-Amz-(?:Security-Token|Credential|Signature)=?)[^\s&,;"']+/gi, `$1${REDACTED}`)
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/-]+=*/gi, `$1${REDACTED}`)
    .replace(/(AKIA[0-9A-Z]{12})[0-9A-Z]{4}/g, `$1${REDACTED}`)
    .replace(
      /("\w*(?:token|secret|password|credential|authorization|signature)\w*"\s*:\s*)"?[^",}]*/gi,
      `$1"${REDACTED}"`
    );
  return scrubbed.length > MAX_TEXT_PREVIEW
    ? `${scrubbed.slice(0, MAX_TEXT_PREVIEW)}[TRUNCATED ${scrubbed.length - MAX_TEXT_PREVIEW}]`
    : scrubbed;
}

function deepKeys(value: unknown, depth = 0): void {
  if (depth > MAX_NESTING) {
    throw new SecurityError(`Payload nesting exceeds ${MAX_NESTING} levels`);
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (let index = 0; index < value.length; index += 1) {
      deepKeys(value[index], depth + 1);
    }
    return;
  }
  for (const key in value as Record<string, unknown>) {
    keySafe(key);
    deepKeys((value as Record<string, unknown>)[key], depth + 1);
  }
}

function bodyOf(body: unknown): string | undefined {
  if (body === undefined) {
    return undefined;
  }
  deepKeys(body);
  const text = JSON.stringify(body);
  if (text.length > MAX_BODY_BYTES) {
    throw new RangeError(`Request payload exceeds ${MAX_BODY_BYTES} bytes`);
  }
  return text;
}

function segment(key: string, value: PathParam): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new TypeError(`${key} is required`);
  }
  if (key.endsWith("Name") && raw.length > 64) {
    throw new RangeError(`${key} must be at most 64 characters`);
  }
  if (CRLF_PATTERN.test(raw)) {
    throw new SecurityError("Invalid CRLF sequence in path parameter");
  }
  if (raw.indexOf("\\") >= 0 || ENCODED_TRAVERSAL_PATTERN.test(raw)) {
    throw new SecurityError(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function queryValue(key: string, value: string): string {
  if (CRLF_PATTERN.test(value)) {
    throw new SecurityError(`Invalid CRLF sequence in query parameter: ${key}`);
  }
  if (value.length > MAX_QUERY_VALUE) {
    throw new RangeError(`Query parameter ${key} is too long`);
  }
  return value;
}

function required(label: string, value: string, max = 0): void {
  if (value.length === 0) {
    throw new TypeError(`${label} is required`);
  }
  if (max > 0 && value.length > max) {
    throw new RangeError(`${label} must be at most ${max} characters`);
  }
}

function setType(value: string): void {
  if (!/^AWS::[A-Za-z0-9]+::[A-Za-z0-9]+$/.test(value)) {
    throw new TypeError("resourceSetType must match AWS::<service>::<type>");
  }
}

function tagQuery(tagKeys: readonly string[]): Record<string, QueryValue> {
  if (tagKeys.length === 0) {
    throw new TypeError("tagKeys is required");
  }
  return { tagKeys };
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new AbortError("Request aborted during backoff", false));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new AbortError("Request aborted during backoff", false));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function payload(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, redactText(text));
    }
    return redactText(text);
  }
}

function checkPage(p: PagedParams): void {
  if (p.maxResults !== undefined && (!Number.isInteger(p.maxResults) || p.maxResults < 1 || p.maxResults > 1e3)) {
    throw new RangeError("maxResults must be an integer between 1 and 1000");
  }
}

function appendQuery(target: string, key: string, value: QueryValue): string {
  if (value === undefined || value === null || value === "") {
    return target;
  }
  keySafe(key);
  const separator = target.indexOf("?") >= 0 ? "&" : "?";
  const name = encodedKey(key);
  if (Array.isArray(value)) {
    let next = target;
    for (const item of value) {
      next += `${next.indexOf("?") >= 0 ? "&" : "?"}${name}=${encodeURIComponent(
        queryValue(key, String(item))
      )}`;
    }
    return next;
  }
  return `${target}${separator}${name}=${encodeURIComponent(queryValue(key, String(value)))}`;
}

/** Per-call options: paging query (validated), path parameters, headers and signal. */
function opts(p: PagedParams, path?: Readonly<Record<string, PathParam>>): SendOptions {
  checkPage(p);
  return {
    path,
    query: {
      maxResults: p.maxResults,
      nextToken: p.nextToken,
      MaxResults: p.MaxResults,
      NextToken: p.NextToken,
    },
    headers: p.headers,
    signal: p.signal,
  };
}

/**
 * Typed client for AWS Route 53 Recovery Readiness.
 *
 * @example
 * const client = new RecoveryReadinessClient({ region: "eu-west-1" });
 * const cells = await client.listCells();
 */
export class RecoveryReadinessClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly allowedHosts: readonly string[];
  private baseInfoCache: BaseInfo | undefined;
  private headerCache: Record<string, string> | undefined;
  private headerCacheWithBody: Record<string, string> | undefined;

  constructor(options: ClientOptions = {}) {
    this.region = regionCheck(options.region ?? "us-east-1");
    this.baseUrl = options.baseUrl ?? `https://route53-recovery-readiness.${this.region}.amazonaws.com`;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.allowedHosts = options.allowedHosts ?? [];
  }

  private baseInfo(): BaseInfo {
    const cached = this.baseInfoCache;
    if (cached !== undefined) {
      return cached;
    }
    const trimmed = this.baseUrl.replace(/\/+$/, "");
    const origin = new URL(trimmed);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new SecurityError(`Unsupported protocol: ${origin.protocol}`);
    }
    if (origin.username || origin.password) {
      throw new SecurityError("Userinfo in base URL is not allowed");
    }
    if (!hostAllowed(origin.hostname, this.allowedHosts)) {
      throw new SecurityError(`Untrusted host blocked (SSRF): ${origin.hostname}`);
    }
    const info: BaseInfo = { origin: origin.origin, prefix: origin.pathname.replace(/\/+$/, "") };
    this.baseInfoCache = info;
    return info;
  }

  private baseHeaders(): Record<string, string> {
    const cached = this.headerCache;
    if (cached !== undefined) {
      return cached;
    }
    const out: Record<string, string> = {};
    for (const key in this.headers) {
      const value = this.headers[key];
      if (value === undefined) {
        continue;
      }
      checkHeader(key, value);
      out[key] = value;
    }
    out.Accept = "application/json";
    this.headerCache = out;
    return out;
  }

  private headersFor(
    extra: Readonly<Record<string, string>> | undefined,
    hasBody: boolean
  ): Record<string, string> {
    if (extra === undefined) {
      if (!hasBody) {
        return this.baseHeaders();
      }
      let cached = this.headerCacheWithBody;
      if (cached === undefined) {
        cached = { ...this.baseHeaders(), "Content-Type": "application/json" };
        this.headerCacheWithBody = cached;
      }
      return cached;
    }
    const merged: Record<string, string> = { ...this.baseHeaders() };
    for (const key in extra) {
      const value = extra[key];
      if (value === undefined) {
        continue;
      }
      checkHeader(key, value);
      merged[key] = value;
    }
    if (hasBody) {
      merged["Content-Type"] = "application/json";
    }
    return merged;
  }

  private target(
    pathTemplate: string,
    path: Readonly<Record<string, PathParam>>,
    query: Readonly<Record<string, QueryValue>>
  ): string {
    const base = this.baseInfo();
    const template = templateFor(pathTemplate);
    const parts = template.parts;
    const params = template.params;
    let rel = parts[0] ?? "";
    for (let index = 0; index < params.length; index += 1) {
      const key = params[index] ?? "";
      const value = path[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      rel += segment(key, value) + (parts[index + 1] ?? "");
    }
    if (!rel.startsWith("/")) {
      rel = `/${rel}`;
    }
    if (rel.charCodeAt(1) === 47) {
      throw new SecurityError("URL origin mismatch (SSRF blocked)");
    }
    let target = `${base.origin}${base.prefix}${rel}`;
    for (const key in query) {
      target = appendQuery(target, key, query[key]);
    }
    return target;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    pathTemplate: string,
    path: Readonly<Record<string, PathParam>> = {},
    query: Readonly<Record<string, QueryValue>> = {}
  ): URL {
    return new URL(this.target(pathTemplate, path, query));
  }

  /** `POST /cells` - creates a cell in an account. */
  async createCell(p: CreateCellParams): Promise<Cell> {
    required("cellName", p.cellName);
    return this.send<Cell>("POST", CELLS, {
      ...opts(p),
      body: { cellName: p.cellName, cells: p.cells, tags: p.tags },
    });
  }

  /** `GET /cells` - lists the cells for an account. */
  async listCells(p: PagedParams = {}): Promise<ListCellsResponse> {
    return this.send<ListCellsResponse>("GET", CELLS, opts(p));
  }

  /** `POST /crossaccountauthorizations` - creates a cross-account readiness authorization. */
  async createCrossAccountAuthorization(
    p: CreateCrossAccountAuthorizationParams
  ): Promise<{ readonly CrossAccountAuthorization?: string }> {
    required("crossAccountAuthorization", p.crossAccountAuthorization);
    return this.send<{ readonly CrossAccountAuthorization?: string }>(
      "POST",
      "/crossaccountauthorizations",
      { ...opts(p), body: { crossAccountAuthorization: p.crossAccountAuthorization } }
    );
  }

  /** `GET /crossaccountauthorizations` - lists the cross-account readiness authorizations. */
  async listCrossAccountAuthorizations(
    p: PagedParams = {}
  ): Promise<ListCrossAccountAuthorizationsResponse> {
    return this.send<ListCrossAccountAuthorizationsResponse>(
      "GET",
      "/crossaccountauthorizations",
      opts(p)
    );
  }

  /** `POST /readinesschecks` - creates a readiness check in an account. */
  async createReadinessCheck(p: CreateReadinessCheckParams): Promise<ReadinessCheck> {
    required("readinessCheckName", p.readinessCheckName);
    required("resourceSetName", p.resourceSetName);
    return this.send<ReadinessCheck>("POST", CHECKS, {
      ...opts(p),
      body: { readinessCheckName: p.readinessCheckName, resourceSetName: p.resourceSetName, tags: p.tags },
    });
  }

  /** `GET /readinesschecks` - lists the readiness checks for an account. */
  async listReadinessChecks(p: PagedParams = {}): Promise<ListReadinessChecksResponse> {
    return this.send<ListReadinessChecksResponse>("GET", CHECKS, opts(p));
  }

  /** `POST /recoverygroups` - creates a recovery group in an account. */
  async createRecoveryGroup(p: CreateRecoveryGroupParams): Promise<RecoveryGroup> {
    required("recoveryGroupName", p.recoveryGroupName);
    return this.send<RecoveryGroup>("POST", GROUPS, {
      ...opts(p),
      body: { recoveryGroupName: p.recoveryGroupName, cells: p.cells, tags: p.tags },
    });
  }

  /** `GET /recoverygroups` - lists the recovery groups in an account. */
  async listRecoveryGroups(p: PagedParams = {}): Promise<ListRecoveryGroupsResponse> {
    return this.send<ListRecoveryGroupsResponse>("GET", GROUPS, opts(p));
  }

  /** `POST /resourcesets` - creates a resource set. */
  async createResourceSet(p: CreateResourceSetParams): Promise<ResourceSet> {
    required("resourceSetName", p.resourceSetName);
    setType(p.resourceSetType);
    return this.send<ResourceSet>("POST", SETS, {
      ...opts(p),
      body: {
        resourceSetName: p.resourceSetName,
        resourceSetType: p.resourceSetType,
        resources: p.resources,
        tags: p.tags,
      },
    });
  }

  /** `GET /resourcesets` - lists the resource sets in an account. */
  async listResourceSets(p: PagedParams = {}): Promise<ListResourceSetsResponse> {
    return this.send<ListResourceSetsResponse>("GET", SETS, opts(p));
  }

  /** `DELETE /cells/{cellName}` - deletes a cell. */
  async deleteCell(p: CellNameParams): Promise<void> {
    await this.send<unknown>("DELETE", `${CELLS}/{cellName}`, opts(p, { cellName: p.cellName }));
  }

  /** `GET /cells/{cellName}` - gets information about a cell. */
  async getCell(p: CellNameParams): Promise<Cell> {
    return this.send<Cell>("GET", `${CELLS}/{cellName}`, opts(p, { cellName: p.cellName }));
  }

  /** `PUT /cells/{cellName}` - replaces the nested cells of a cell. */
  async updateCell(p: UpdateCellParams): Promise<Cell> {
    return this.send<Cell>("PUT", `${CELLS}/{cellName}`, {
      ...opts(p, { cellName: p.cellName }),
      body: { cells: p.cells },
    });
  }

  /** `DELETE /crossaccountauthorizations/{crossAccountAuthorization}` - deletes an authorization. */
  async deleteCrossAccountAuthorization(
    p: DeleteCrossAccountAuthorizationParams
  ): Promise<DeleteCrossAccountAuthorizationResponse> {
    return this.send<DeleteCrossAccountAuthorizationResponse>(
      "DELETE",
      "/crossaccountauthorizations/{crossAccountAuthorization}",
      opts(p, { crossAccountAuthorization: p.crossAccountAuthorization })
    );
  }

  /** `DELETE /readinesschecks/{readinessCheckName}` - deletes a readiness check. */
  async deleteReadinessCheck(p: ReadinessCheckNameParams): Promise<void> {
    await this.send<unknown>(
      "DELETE",
      `${CHECKS}/{readinessCheckName}`,
      opts(p, { readinessCheckName: p.readinessCheckName })
    );
  }

  /** `GET /readinesschecks/{readinessCheckName}` - gets details about a readiness check. */
  async getReadinessCheck(p: ReadinessCheckNameParams): Promise<ReadinessCheck> {
    return this.send<ReadinessCheck>(
      "GET",
      `${CHECKS}/{readinessCheckName}`,
      opts(p, { readinessCheckName: p.readinessCheckName })
    );
  }

  /** `PUT /readinesschecks/{readinessCheckName}` - updates a readiness check. */
  async updateReadinessCheck(p: UpdateReadinessCheckParams): Promise<ReadinessCheck> {
    required("resourceSetName", p.resourceSetName);
    return this.send<ReadinessCheck>("PUT", `${CHECKS}/{readinessCheckName}`, {
      ...opts(p, { readinessCheckName: p.readinessCheckName }),
      body: { resourceSetName: p.resourceSetName },
    });
  }

  /** `DELETE /recoverygroups/{recoveryGroupName}` - deletes a recovery group. */
  async deleteRecoveryGroup(p: RecoveryGroupNameParams): Promise<void> {
    await this.send<unknown>(
      "DELETE",
      `${GROUPS}/{recoveryGroupName}`,
      opts(p, { recoveryGroupName: p.recoveryGroupName })
    );
  }

  /** `GET /recoverygroups/{recoveryGroupName}` - gets details about a recovery group. */
  async getRecoveryGroup(p: RecoveryGroupNameParams): Promise<RecoveryGroup> {
    return this.send<RecoveryGroup>(
      "GET",
      `${GROUPS}/{recoveryGroupName}`,
      opts(p, { recoveryGroupName: p.recoveryGroupName })
    );
  }

  /** `PUT /recoverygroups/{recoveryGroupName}` - updates a recovery group. */
  async updateRecoveryGroup(p: UpdateRecoveryGroupParams): Promise<RecoveryGroup> {
    return this.send<RecoveryGroup>("PUT", `${GROUPS}/{recoveryGroupName}`, {
      ...opts(p, { recoveryGroupName: p.recoveryGroupName }),
      body: { cells: p.cells },
    });
  }

  /** `DELETE /resourcesets/{resourceSetName}` - deletes a resource set. */
  async deleteResourceSet(p: ResourceSetNameParams): Promise<void> {
    await this.send<unknown>(
      "DELETE",
      `${SETS}/{resourceSetName}`,
      opts(p, { resourceSetName: p.resourceSetName })
    );
  }

  /** `GET /resourcesets/{resourceSetName}` - displays the details about a resource set. */
  async getResourceSet(p: ResourceSetNameParams): Promise<ResourceSet> {
    return this.send<ResourceSet>(
      "GET",
      `${SETS}/{resourceSetName}`,
      opts(p, { resourceSetName: p.resourceSetName })
    );
  }

  /** `PUT /resourcesets/{resourceSetName}` - updates a resource set. */
  async updateResourceSet(p: UpdateResourceSetParams): Promise<ResourceSet> {
    setType(p.resourceSetType);
    return this.send<ResourceSet>("PUT", `${SETS}/{resourceSetName}`, {
      ...opts(p, { resourceSetName: p.resourceSetName }),
      body: { resourceSetType: p.resourceSetType, resources: p.resources },
    });
  }

  /** `GET /recoverygroups/{recoveryGroupName}/architectureRecommendations`. */
  async getArchitectureRecommendations(
    p: GetArchitectureRecommendationsParams
  ): Promise<GetArchitectureRecommendationsResponse> {
    return this.send<GetArchitectureRecommendationsResponse>(
      "GET",
      `${GROUPS}/{recoveryGroupName}/architectureRecommendations`,
      {
        ...opts(p, { recoveryGroupName: p.recoveryGroupName }),
        query: { maxResults: p.maxResults, nextToken: p.nextToken },
      }
    );
  }

  /** `GET /cellreadiness/{cellName}` - gets the aggregate readiness of a cell. */
  async getCellReadinessSummary(
    p: CellNameParams & PagedParams
  ): Promise<GetCellReadinessSummaryResponse> {
    return this.send<GetCellReadinessSummaryResponse>(
      "GET",
      "/cellreadiness/{cellName}",
      opts(p, { cellName: p.cellName })
    );
  }

  /** `GET /readinesschecks/{readinessCheckName}/resource/{resourceIdentifier}/status`. */
  async getReadinessCheckResourceStatus(
    p: GetReadinessCheckResourceStatusParams
  ): Promise<GetReadinessCheckResourceStatusResponse> {
    return this.send<GetReadinessCheckResourceStatusResponse>(
      "GET",
      `${CHECKS}/{readinessCheckName}/resource/{resourceIdentifier}/status`,
      opts(p, {
        readinessCheckName: p.readinessCheckName,
        resourceIdentifier: p.resourceIdentifier,
      })
    );
  }

  /** `GET /readinesschecks/{readinessCheckName}/status` - readiness status of a check. */
  async getReadinessCheckStatus(
    p: ReadinessCheckNameParams
  ): Promise<GetReadinessCheckStatusResponse> {
    return this.send<GetReadinessCheckStatusResponse>(
      "GET",
      `${CHECKS}/{readinessCheckName}/status`,
      opts(p, { readinessCheckName: p.readinessCheckName })
    );
  }

  /** `GET /recoverygroupreadiness/{recoveryGroupName}` - summary of a recovery group. */
  async getRecoveryGroupReadinessSummary(
    p: RecoveryGroupNameParams
  ): Promise<GetRecoveryGroupReadinessSummaryResponse> {
    return this.send<GetRecoveryGroupReadinessSummaryResponse>(
      "GET",
      "/recoverygroupreadiness/{recoveryGroupName}",
      opts(p, { recoveryGroupName: p.recoveryGroupName })
    );
  }

  /** `GET /rules` - lists all readiness rules, or those for a resource type. */
  async listRules(p: ListRulesParams = {}): Promise<ListRulesResponse> {
    checkPage(p);
    return this.send<ListRulesResponse>("GET", "/rules", {
      query: {
        maxResults: p.maxResults,
        nextToken: p.nextToken,
        MaxResults: p.MaxResults,
        NextToken: p.NextToken,
        resourceType: p.resourceType,
      },
      headers: p.headers,
      signal: p.signal,
    });
  }

  /** `GET /tags/{resource-arn}` - lists the tags for a resource. */
  async listTagsForResources(p: ListTagsForResourcesParams): Promise<ListTagsForResourcesResponse> {
    return this.send<ListTagsForResourcesResponse>(
      "GET",
      TAGS,
      opts(p, { "resource-arn": p.resourceArn })
    );
  }

  /** `POST /tags/{resource-arn}` - adds a tag to a resource. */
  async tagResource(p: TagResourceParams): Promise<{ readonly [key: string]: unknown }> {
    return this.send<{ readonly [key: string]: unknown }>("POST", TAGS, {
      ...opts(p, { "resource-arn": p.resourceArn }),
      body: { tags: p.tags },
    });
  }

  /** `DELETE /tags/{resource-arn}#tagKeys` - removes tags from a resource. */
  async untagResource(p: UntagResourceParams): Promise<void> {
    await this.send<unknown>("DELETE", `${TAGS}#tagKeys`, {
      ...opts(p, { "resource-arn": p.resourceArn }),
      query: tagQuery(p.tagKeys),
    });
  }

  private async send<T>(method: string, path: string, o: SendOptions = {}): Promise<T> {
    const target = this.target(path, o.path ?? EMPTY_PATH, o.query ?? EMPTY_QUERY);
    const body = bodyOf(o.body);
    const headers = this.headersFor(o.headers, body !== undefined);
    if (o.signal?.aborted) {
      throw new AbortError("Request aborted before dispatch", false);
    }

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(onTimeout, this.timeoutMs);
      function onTimeout(): void {
        timedOut = true;
        controller.abort();
      }
      const forward = (): void => controller.abort();
      o.signal?.addEventListener("abort", forward, { once: true });
      try {
        const response = await this.fetchFn(target, {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        const data = payload(await response.text(), response.ok);
        if (response.ok) {
          return data as T;
        }
        if (attempt < this.maxRetries && RETRYABLE.has(response.status)) {
          const after = Number(response.headers.get("Retry-After") ?? "0");
          await sleep(
            Number.isFinite(after) && after > 0
              ? Math.min(after * 1e3, MAX_RETRY_AFTER_MS)
              : this.baseDelayMs * (attempt + 1),
            o.signal
          );
          continue;
        }
        throw new ApiError(
          redactText(`HTTP ${response.status} for ${method} ${path}`),
          response.status,
          redact(data)
        );
      } catch (error) {
        if (
          error instanceof ApiError ||
          error instanceof SecurityError ||
          error instanceof AbortError ||
          attempt >= this.maxRetries
        ) {
          throw error;
        }
        if (o.signal?.aborted) {
          throw new AbortError("Request aborted by caller", false);
        }
        if (timedOut && attempt >= this.maxRetries) {
          throw new AbortError(`Request timed out after ${this.timeoutMs}ms`, true);
        }
        await sleep(this.baseDelayMs * (attempt + 1), o.signal);
      } finally {
        clearTimeout(timer);
        o.signal?.removeEventListener("abort", forward);
      }
    }
  }
}

const EMPTY_PATH: Readonly<Record<string, PathParam>> = Object.freeze({});
const EMPTY_QUERY: Readonly<Record<string, QueryValue>> = Object.freeze({});

/** Convenience factory mirroring `new RecoveryReadinessClient(options)`. */
export function createClient(options: ClientOptions = {}): RecoveryReadinessClient {
  return new RecoveryReadinessClient(options);
}
