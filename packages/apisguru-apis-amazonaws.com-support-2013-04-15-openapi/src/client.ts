/**
 * Zero-dependency TypeScript SDK for AWS Support (API version 2013-04-15).
 *
 * Every operation is a JSON POST to the service root whose `X-Amz-Target`
 * header selects the Support action, exactly as described by the OpenAPI
 * document. Only Web Standards are used: fetch, URL, URLSearchParams, Headers
 * and AbortController.
 */

/** Loose JSON object shape used for free-form request and response payloads. */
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

/** Configuration for {@link SupportClient}. */
export interface SupportClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class SupportApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string;

  constructor(message: string, status: number, body: unknown, code: string) {
    super(message);
    this.name = "SupportApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const API_VERSION = "2013-04-15";
export const TARGET_PREFIX = "AWSSupport_20130415";
export const TARGET_PATH = `/#X-Amz-Target=${TARGET_PREFIX}.`;
export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://support.${DEFAULT_REGION}.amazonaws.com`;

/** Every Support action described by the OpenAPI document. */
export const OPERATION_IDS = [
  "AddAttachmentsToSet",
  "AddCommunicationToCase",
  "CreateCase",
  "DescribeAttachment",
  "DescribeCases",
  "DescribeCommunications",
  "DescribeCreateCaseOptions",
  "DescribeServices",
  "DescribeSeverityLevels",
  "DescribeSupportedLanguages",
  "DescribeTrustedAdvisorCheckRefreshStatuses",
  "DescribeTrustedAdvisorCheckResult",
  "DescribeTrustedAdvisorCheckSummaries",
  "DescribeTrustedAdvisorChecks",
  "RefreshTrustedAdvisorCheck",
  "ResolveCase",
] as const;

/** Name of any Support operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: `${TARGET_PATH}${operationId}`,
  operationId,
}));

/** An attachment: file name plus base64-encoded content. */
export interface Attachment {
  fileName?: string;
  data?: string;
}

/** Metadata about an attachment: its ID and file name. */
export interface AttachmentDetails {
  attachmentId?: string;
  fileName?: string;
}

/** A communication associated with a support case. */
export interface Communication {
  caseId?: string;
  body?: string;
  submittedBy?: string;
  timeCreated?: string;
  attachmentSet?: AttachmentDetails[];
}

/** Metadata for a support case. */
export interface CaseDetails {
  caseId?: string;
  displayId?: string;
  subject?: string;
  status?: string;
  serviceCode?: string;
  categoryCode?: string;
  severityCode?: string;
  submittedBy?: string;
  timeCreated?: string;
  recentCommunications?: {
    communications?: Communication[];
    nextToken?: string;
  };
  ccEmailAddresses?: string[];
  language?: string;
}

/** An AWS service with the category codes accepted by CreateCase. */
export interface Service {
  code?: string;
  name?: string;
  categories?: Array<{ code?: string; name?: string }>;
}

/** A severity level available for support cases. */
export interface SeverityLevel {
  code?: string;
  name?: string;
}

/** A Trusted Advisor check refresh status. */
export interface TrustedAdvisorCheckRefreshStatus {
  checkId?: string;
  status?: string;
  millisUntilNextRefreshable?: number;
}

const RETRYABLE_STATUS = new Set([429, 480, 481, 482, 483, 484, 485, 486, 487, 500, 502, 503, 504]);
const RETRYABLE_CODES = new Set([
  "InternalServerError",
  "ThrottlingException",
  "ServiceUnavailable",
  "RequestLimitExceeded",
]);

/** Query parameters documented per operation, forwarded from the request body. */
const QUERY_PARAMS: Record<string, string[]> = {
  DescribeCases: ["maxResults", "nextToken"],
  DescribeCommunications: ["maxResults", "nextToken"],
};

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

function errorCode(parsed: unknown, status: number): string {
  if (parsed !== null && typeof parsed === "object") {
    const record = parsed as Record<string, unknown>;
    const raw = record["__type"] ?? record["code"] ?? record["Code"];
    if (typeof raw === "string" && raw.length > 0) {
      const parts = raw.split("#");
      return parts[parts.length - 1] ?? raw;
    }
  }
  return `HttpStatus${status}`;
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
  return Math.min(25 * 2 ** attempt, 1000);
}

/**
 * Resolves `path` against the origin of `baseUrl`, refusing protocol-relative,
 * absolute or backslash-smuggled paths that would escape it (SSRF guard).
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
 * Appends query parameters to `path`, preserving any fragment. `undefined`
 * and empty values are dropped.
 */
export function appendQuery(
  path: string,
  params: Record<string, string | number | undefined>
): string {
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
  const separator = head.includes("?") ? "&" : "?";
  return `${head}${separator}${qs}${tail}`;
}

function queryValue(value: unknown): string | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return JSON.stringify(value);
}

function pickQuery(operationId: string, body: unknown): Record<string, string | undefined> {
  const names = QUERY_PARAMS[operationId];
  if (names === undefined) {
    return {};
  }
  const record =
    body !== null && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const out: Record<string, string | undefined> = {};
  for (const name of names) {
    out[name] = queryValue(record[name]);
  }
  return out;
}

/**
 * Client for AWS Support (2013-04-15).
 *
 * URL origin locking, timeouts, abort signals and retry with exponential
 * backoff live in {@link SupportClient.call} so each operation method stays a
 * thin, typed wrapper.
 */
export class SupportClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: SupportClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://support.${region}.amazonaws.com`).replace(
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

  /** Resolves an operation path against the configured base URL, locked to its origin. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Invokes any Support action by its operation id. */
  async call<T = JsonObject>(
    operationId: string,
    body: unknown = {},
    options?: RequestOptions
  ): Promise<T> {
    const path = appendQuery(`${TARGET_PATH}${operationId}`, pickQuery(operationId, body));
    const url = this.buildUrl(path);
    const payload = JSON.stringify(body ?? {});
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        const code = errorCode(parsed, response.status);
        const retryable = RETRYABLE_STATUS.has(response.status) || RETRYABLE_CODES.has(code);
        if (retryable && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new SupportApiError(
          `HTTP ${response.status} ${code} for ${operationId}`,
          response.status,
          parsed,
          code
        );
      } catch (error) {
        lastError = error;
        if (error instanceof SupportApiError) {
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

  /** Adds one or more attachments to an attachment set. */
  addAttachmentsToSet(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("AddAttachmentsToSet", body, options);
  }

  /** Adds a customer communication to a support case. */
  addCommunicationToCase(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("AddCommunicationToCase", body, options);
  }

  /** Creates a case in the AWS Support Center. */
  createCase(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateCase", body, options);
  }

  /** Returns the attachment with the specified ID. */
  describeAttachment(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeAttachment", body, options);
  }

  /** Returns cases selected by ID or by date range. */
  describeCases(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeCases", body, options);
  }

  /** Returns communications and attachments for one or more cases. */
  describeCommunications(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeCommunications", body, options);
  }

  /** Returns CreateCaseOption types with hours and language availability. */
  describeCreateCaseOptions(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeCreateCaseOptions", body, options);
  }

  /** Returns AWS services and their category codes. */
  describeServices(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeServices", body, options);
  }

  /** Returns the severity levels assignable to a support case. */
  describeSeverityLevels(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeSeverityLevels", body, options);
  }

  /** Returns the supported languages for a category, issue type and service. */
  describeSupportedLanguages(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DescribeSupportedLanguages", body, options);
  }

  /** Returns the refresh status of the specified Trusted Advisor checks. */
  describeTrustedAdvisorCheckRefreshStatuses(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DescribeTrustedAdvisorCheckRefreshStatuses", body, options);
  }

  /** Returns the results of the specified Trusted Advisor check. */
  describeTrustedAdvisorCheckResult(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DescribeTrustedAdvisorCheckResult", body, options);
  }

  /** Returns Trusted Advisor check summaries for the specified check IDs. */
  describeTrustedAdvisorCheckSummaries(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DescribeTrustedAdvisorCheckSummaries", body, options);
  }

  /** Returns information about all available Trusted Advisor checks. */
  describeTrustedAdvisorChecks(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DescribeTrustedAdvisorChecks", body, options);
  }

  /** Requests a refresh of the specified Trusted Advisor check. */
  refreshTrustedAdvisorCheck(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("RefreshTrustedAdvisorCheck", body, options);
  }

  /** Resolves a support case and returns its initial and final state. */
  resolveCase(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ResolveCase", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: SupportClientConfig = {}): SupportClient {
  return new SupportClient(config);
}
