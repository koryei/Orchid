/**
 * Zero-dependency TypeScript SDK for Amazon Mechanical Turk
 * (`apisguru-apis-amazonaws.com-mturk-requester-2017-01-17-openapi`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 * Mechanical Turk speaks the AWS JSON 1.1 protocol: every operation is a
 * `POST` to the service root selected by the `X-Amz-Target` header.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A JSON object value. */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

/** Any JSON-encodable value. */
export type JsonValue = string | number | boolean | null | JsonObject | JsonValue[];

/** Service target prefix used in the `X-Amz-Target` header. */
const TARGET_PREFIX = "MTurkRequesterServiceV20170117.";

/** Build the OpenAPI path (an `X-Amz-Target` URI fragment) for an operation. */
function targetPath(operationId: string): string {
  return `/#X-Amz-Target=${TARGET_PREFIX}${operationId}`;
}

/** Every operation ID defined by the Mechanical Turk OpenAPI document. */
export const OPERATION_IDS = [
  "AcceptQualificationRequest",
  "ApproveAssignment",
  "AssociateQualificationWithWorker",
  "CreateAdditionalAssignmentsForHIT",
  "CreateHIT",
  "CreateHITType",
  "CreateHITWithHITType",
  "CreateQualificationType",
  "CreateWorkerBlock",
  "DeleteHIT",
  "DeleteQualificationType",
  "DeleteWorkerBlock",
  "DisassociateQualificationFromWorker",
  "GetAccountBalance",
  "GetAssignment",
  "GetFileUploadURL",
  "GetHIT",
  "GetQualificationScore",
  "GetQualificationType",
  "ListAssignmentsForHIT",
  "ListBonusPayments",
  "ListHITs",
  "ListHITsForQualificationType",
  "ListQualificationRequests",
  "ListQualificationTypes",
  "ListReviewPolicyResultsForHIT",
  "ListReviewableHITs",
  "ListWorkerBlocks",
  "ListWorkersWithQualificationType",
  "NotifyWorkers",
  "RejectAssignment",
  "RejectQualificationRequest",
  "SendBonus",
  "SendTestEventNotification",
  "UpdateExpirationForHIT",
  "UpdateHITReviewStatus",
  "UpdateHITTypeOfHIT",
  "UpdateNotificationSettings",
  "UpdateQualificationType",
] as const;

/** Union of all Mechanical Turk operation IDs. */
export type MturkOperationId = (typeof OPERATION_IDS)[number];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: targetPath(operationId),
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Assignment lifecycle state. */
export type AssignmentStatus = "Submitted" | "Approved" | "Rejected";

/** Comparison operator of a Qualification requirement. */
export type Comparator =
  | "LessThan"
  | "LessThanOrEqualTo"
  | "GreaterThan"
  | "GreaterThanOrEqualTo"
  | "EqualTo"
  | "NotEqualTo"
  | "Exists"
  | "DoesNotExist"
  | "In"
  | "NotIn";

/** Action a Qualification requirement can guard. */
export type HITAccessActions = "Accept" | "PreviewAndAccept" | "DiscoverPreviewAndAccept";

/** Status of a Qualification type. */
export type QualificationTypeStatus = "Active" | "Inactive";

/** Status of a Qualification granted to a Worker. */
export type QualificationStatus = "Granted" | "Revoked";

/** Reviewable HIT status filter. */
export type ReviewableHITStatus = "Reviewable" | "Reviewing";

/** Review Policy level. */
export type ReviewPolicyLevel = "Assignment" | "HIT";

/** HIT event notification type. */
export type EventType =
  | "AssignmentAccepted"
  | "AssignmentAbandoned"
  | "AssignmentReturned"
  | "AssignmentSubmitted"
  | "AssignmentRejected"
  | "AssignmentApproved"
  | "HITCreated"
  | "HITExpired"
  | "HITReviewable"
  | "HITExtended"
  | "HITDisposed"
  | "Ping";

/** A geographical region used by locale Qualification requirements. */
export interface Locale {
  readonly Country: string;
  readonly Subdivision?: string;
}

/** A Qualification a Worker must hold to accept (or preview) a HIT. */
export interface QualificationRequirement {
  readonly QualificationTypeId: string;
  readonly Comparator: Comparator;
  readonly IntegerValues?: readonly number[];
  readonly LocaleValues?: readonly Locale[];
  readonly RequiredToPreview?: boolean;
  readonly ActionsGuarded?: HITAccessActions;
}

/** A named parameter of a Review Policy. */
export interface PolicyParameter {
  readonly Key?: string;
  readonly Values?: readonly string[];
  readonly MapEntries?: readonly ParameterMapEntry[];
}

/** Answer-key entry of the `ScoreMyKnownAnswers/2011-09-01` Review Policy. */
export interface ParameterMapEntry {
  readonly Key?: string;
  readonly Values?: readonly string[];
}

/** A HIT Review Policy, applied at HIT or Assignment level. */
export interface ReviewPolicy {
  readonly PolicyName: string;
  readonly Parameters?: readonly PolicyParameter[];
}

/** Placeholder value substituted into a HIT Layout. */
export interface HITLayoutParameter {
  readonly Name: string;
  readonly Value: string;
}

/** Notification specification for HIT type events. */
export interface NotificationSpecification {
  readonly Destination: string;
  readonly Transport: "Email" | "SQS" | "SNS";
  readonly Version: string;
  readonly EventTypes: readonly EventType[];
}

/**
 * Union of every field accepted by any Mechanical Turk request body.
 *
 * Each operation narrows this shape through {@link MturkInput}, which makes the
 * documented required members mandatory.
 */
export interface RequestParams {
  readonly Active?: boolean;
  readonly AnswerKey?: string;
  readonly AssignmentDurationInSeconds?: number;
  readonly AssignmentId?: string;
  readonly AssignmentReviewPolicy?: ReviewPolicy;
  readonly AssignmentStatuses?: readonly AssignmentStatus[];
  readonly AutoApprovalDelayInSeconds?: number;
  readonly AutoGranted?: boolean;
  readonly AutoGrantedValue?: number;
  readonly BonusAmount?: string;
  readonly Description?: string;
  readonly ExpireAt?: string;
  readonly HITId?: string;
  readonly HITLayoutId?: string;
  readonly HITLayoutParameters?: readonly HITLayoutParameter[];
  readonly HITReviewPolicy?: ReviewPolicy;
  readonly HITTypeId?: string;
  readonly IntegerValue?: number;
  readonly Keywords?: string;
  readonly LifetimeInSeconds?: number;
  readonly MaxAssignments?: number;
  readonly MaxResults?: number;
  readonly MessageText?: string;
  readonly MustBeOwnedByCaller?: boolean;
  readonly MustBeRequestable?: boolean;
  readonly Name?: string;
  readonly NextToken?: string;
  readonly Notification?: NotificationSpecification;
  readonly NumberOfAdditionalAssignments?: number;
  readonly OverrideRejection?: boolean;
  readonly PolicyLevels?: readonly ReviewPolicyLevel[];
  readonly QualificationRequestId?: string;
  readonly QualificationRequirements?: readonly QualificationRequirement[];
  readonly QualificationTypeId?: string;
  readonly QualificationTypeStatus?: QualificationTypeStatus;
  readonly Query?: string;
  readonly Question?: string;
  readonly QuestionIdentifier?: string;
  readonly Reason?: string;
  readonly RequesterAnnotation?: string;
  readonly RequesterFeedback?: string;
  readonly RetrieveActions?: boolean;
  readonly RetrieveResults?: boolean;
  readonly RetryDelayInSeconds?: number;
  readonly Revert?: boolean;
  readonly Reward?: string;
  readonly SendNotification?: boolean;
  readonly Status?: ReviewableHITStatus | QualificationStatus;
  readonly Subject?: string;
  readonly Test?: string;
  readonly TestDurationInSeconds?: number;
  readonly TestEventType?: EventType;
  readonly Title?: string;
  readonly UniqueRequestToken?: string;
  readonly WorkerId?: string;
  readonly WorkerIds?: readonly string[];
}

/** Documented required request members, per operation. */
export interface RequiredFields {
  AcceptQualificationRequest: "QualificationRequestId";
  ApproveAssignment: "AssignmentId";
  AssociateQualificationWithWorker: "QualificationTypeId" | "WorkerId";
  CreateAdditionalAssignmentsForHIT: "HITId" | "NumberOfAdditionalAssignments";
  CreateHIT: "LifetimeInSeconds" | "AssignmentDurationInSeconds" | "Reward" | "Title" | "Description";
  CreateHITType: "AssignmentDurationInSeconds" | "Reward" | "Title" | "Description";
  CreateHITWithHITType: "HITTypeId" | "LifetimeInSeconds";
  CreateQualificationType: "Name" | "Description" | "QualificationTypeStatus";
  CreateWorkerBlock: "WorkerId" | "Reason";
  DeleteHIT: "HITId";
  DeleteQualificationType: "QualificationTypeId";
  DeleteWorkerBlock: "WorkerId";
  DisassociateQualificationFromWorker: "WorkerId" | "QualificationTypeId";
  GetAccountBalance: never;
  GetAssignment: "AssignmentId";
  GetFileUploadURL: "AssignmentId" | "QuestionIdentifier";
  GetHIT: "HITId";
  GetQualificationScore: "QualificationTypeId" | "WorkerId";
  GetQualificationType: "QualificationTypeId";
  ListAssignmentsForHIT: "HITId";
  ListBonusPayments: never;
  ListHITs: never;
  ListHITsForQualificationType: "QualificationTypeId";
  ListQualificationRequests: never;
  ListQualificationTypes: "MustBeRequestable";
  ListReviewPolicyResultsForHIT: "HITId";
  ListReviewableHITs: never;
  ListWorkerBlocks: never;
  ListWorkersWithQualificationType: "QualificationTypeId";
  NotifyWorkers: "Subject" | "MessageText" | "WorkerIds";
  RejectAssignment: "AssignmentId" | "RequesterFeedback";
  RejectQualificationRequest: "QualificationRequestId";
  SendBonus: "WorkerId" | "BonusAmount" | "AssignmentId" | "Reason";
  SendTestEventNotification: "Notification" | "TestEventType";
  UpdateExpirationForHIT: "HITId" | "ExpireAt";
  UpdateHITReviewStatus: "HITId";
  UpdateHITTypeOfHIT: "HITId" | "HITTypeId";
  UpdateNotificationSettings: "HITTypeId";
  UpdateQualificationType: "QualificationTypeId";
}

/** Typed request body of an operation, with documented required members enforced. */
export type MturkInput<K extends MturkOperationId> = RequestParams &
  Required<Pick<RequestParams, RequiredFields[K]>>;

/** Constructor options for {@link MturkClient}. */
export interface ClientOptions {
  /** API root, defaults to the regional Mechanical Turk endpoint. */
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
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly headers?: Readonly<Record<string, string>>;
  readonly query?: Readonly<Record<string, string | number | boolean>>;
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

const DEFAULT_REGION = "us-east-1";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

function defaultBaseUrl(region: string): string {
  return `https://mturk-requester.${region}.amazonaws.com`;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): JsonObject {
  if (text.length === 0) {
    return {};
  }
  try {
    const parsed: unknown = JSON.parse(text);
    if (parsed !== null && typeof parsed === "object") {
      return parsed as JsonObject;
    }
    return { value: parsed as JsonValue };
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return { message: text };
  }
}

/**
 * Typed client for the Amazon Mechanical Turk Requester API.
 *
 * @example
 * const client = new MturkClient({ region: "us-east-1" });
 * const balance = await client.getAccountBalance({});
 */
export class MturkClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.region = options.region ?? DEFAULT_REGION;
    this.baseUrl = options.baseUrl ?? defaultBaseUrl(this.region);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * The OpenAPI path carries a `#X-Amz-Target=...` fragment; it is dropped from
   * the request target because the operation travels in the `X-Amz-Target` header.
   */
  buildUrl(path: string, query?: Readonly<Record<string, string | number | boolean>>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const rawPath = path.split("#")[0] ?? path;
    const relative = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;
    const url = new URL(`${base}${relative}`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** Typed entry point: invoke one operation with its documented input shape. */
  call<K extends MturkOperationId>(
    operationId: K,
    input: MturkInput<K>,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.invoke(operationId, input, options);
  }

  /** Invoke an operation with a raw JSON payload. */
  async invoke(
    operationId: MturkOperationId,
    body: unknown = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    const url = this.buildUrl(targetPath(operationId), options.query);
    const payload = JSON.stringify(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...options.headers })) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        headers.set("Content-Type", "application/x-amz-json-1.1");
        headers.set("X-Amz-Target", `${TARGET_PREFIX}${operationId}`);

        const response = await this.fetchFn(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for POST ${operationId}`,
          response.status,
          parsed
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
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: POST ${operationId}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  acceptQualificationRequest(input: MturkInput<"AcceptQualificationRequest">): Promise<JsonObject> {
    return this.call("AcceptQualificationRequest", input);
  }

  approveAssignment(input: MturkInput<"ApproveAssignment">): Promise<JsonObject> {
    return this.call("ApproveAssignment", input);
  }

  associateQualificationWithWorker(
    input: MturkInput<"AssociateQualificationWithWorker">
  ): Promise<JsonObject> {
    return this.call("AssociateQualificationWithWorker", input);
  }

  createAdditionalAssignmentsForHIT(
    input: MturkInput<"CreateAdditionalAssignmentsForHIT">
  ): Promise<JsonObject> {
    return this.call("CreateAdditionalAssignmentsForHIT", input);
  }

  createHIT(input: MturkInput<"CreateHIT">): Promise<JsonObject> {
    return this.call("CreateHIT", input);
  }

  createHITType(input: MturkInput<"CreateHITType">): Promise<JsonObject> {
    return this.call("CreateHITType", input);
  }

  createHITWithHITType(input: MturkInput<"CreateHITWithHITType">): Promise<JsonObject> {
    return this.call("CreateHITWithHITType", input);
  }

  createQualificationType(input: MturkInput<"CreateQualificationType">): Promise<JsonObject> {
    return this.call("CreateQualificationType", input);
  }

  createWorkerBlock(input: MturkInput<"CreateWorkerBlock">): Promise<JsonObject> {
    return this.call("CreateWorkerBlock", input);
  }

  deleteHIT(input: MturkInput<"DeleteHIT">): Promise<JsonObject> {
    return this.call("DeleteHIT", input);
  }

  deleteQualificationType(input: MturkInput<"DeleteQualificationType">): Promise<JsonObject> {
    return this.call("DeleteQualificationType", input);
  }

  deleteWorkerBlock(input: MturkInput<"DeleteWorkerBlock">): Promise<JsonObject> {
    return this.call("DeleteWorkerBlock", input);
  }

  disassociateQualificationFromWorker(
    input: MturkInput<"DisassociateQualificationFromWorker">
  ): Promise<JsonObject> {
    return this.call("DisassociateQualificationFromWorker", input);
  }

  getAccountBalance(input: MturkInput<"GetAccountBalance">): Promise<JsonObject> {
    return this.call("GetAccountBalance", input);
  }

  getAssignment(input: MturkInput<"GetAssignment">): Promise<JsonObject> {
    return this.call("GetAssignment", input);
  }

  getFileUploadURL(input: MturkInput<"GetFileUploadURL">): Promise<JsonObject> {
    return this.call("GetFileUploadURL", input);
  }

  getHIT(input: MturkInput<"GetHIT">): Promise<JsonObject> {
    return this.call("GetHIT", input);
  }

  getQualificationScore(input: MturkInput<"GetQualificationScore">): Promise<JsonObject> {
    return this.call("GetQualificationScore", input);
  }

  getQualificationType(input: MturkInput<"GetQualificationType">): Promise<JsonObject> {
    return this.call("GetQualificationType", input);
  }

  listAssignmentsForHIT(input: MturkInput<"ListAssignmentsForHIT">): Promise<JsonObject> {
    return this.call("ListAssignmentsForHIT", input);
  }

  listBonusPayments(input: MturkInput<"ListBonusPayments">): Promise<JsonObject> {
    return this.call("ListBonusPayments", input);
  }

  listHITs(input: MturkInput<"ListHITs">): Promise<JsonObject> {
    return this.call("ListHITs", input);
  }

  listHITsForQualificationType(
    input: MturkInput<"ListHITsForQualificationType">
  ): Promise<JsonObject> {
    return this.call("ListHITsForQualificationType", input);
  }

  listQualificationRequests(input: MturkInput<"ListQualificationRequests">): Promise<JsonObject> {
    return this.call("ListQualificationRequests", input);
  }

  listQualificationTypes(input: MturkInput<"ListQualificationTypes">): Promise<JsonObject> {
    return this.call("ListQualificationTypes", input);
  }

  listReviewPolicyResultsForHIT(
    input: MturkInput<"ListReviewPolicyResultsForHIT">
  ): Promise<JsonObject> {
    return this.call("ListReviewPolicyResultsForHIT", input);
  }

  listReviewableHITs(input: MturkInput<"ListReviewableHITs">): Promise<JsonObject> {
    return this.call("ListReviewableHITs", input);
  }

  listWorkerBlocks(input: MturkInput<"ListWorkerBlocks">): Promise<JsonObject> {
    return this.call("ListWorkerBlocks", input);
  }

  listWorkersWithQualificationType(
    input: MturkInput<"ListWorkersWithQualificationType">
  ): Promise<JsonObject> {
    return this.call("ListWorkersWithQualificationType", input);
  }

  notifyWorkers(input: MturkInput<"NotifyWorkers">): Promise<JsonObject> {
    return this.call("NotifyWorkers", input);
  }

  rejectAssignment(input: MturkInput<"RejectAssignment">): Promise<JsonObject> {
    return this.call("RejectAssignment", input);
  }

  rejectQualificationRequest(input: MturkInput<"RejectQualificationRequest">): Promise<JsonObject> {
    return this.call("RejectQualificationRequest", input);
  }

  sendBonus(input: MturkInput<"SendBonus">): Promise<JsonObject> {
    return this.call("SendBonus", input);
  }

  sendTestEventNotification(input: MturkInput<"SendTestEventNotification">): Promise<JsonObject> {
    return this.call("SendTestEventNotification", input);
  }

  updateExpirationForHIT(input: MturkInput<"UpdateExpirationForHIT">): Promise<JsonObject> {
    return this.call("UpdateExpirationForHIT", input);
  }

  updateHITReviewStatus(input: MturkInput<"UpdateHITReviewStatus">): Promise<JsonObject> {
    return this.call("UpdateHITReviewStatus", input);
  }

  updateHITTypeOfHIT(input: MturkInput<"UpdateHITTypeOfHIT">): Promise<JsonObject> {
    return this.call("UpdateHITTypeOfHIT", input);
  }

  updateNotificationSettings(input: MturkInput<"UpdateNotificationSettings">): Promise<JsonObject> {
    return this.call("UpdateNotificationSettings", input);
  }

  updateQualificationType(input: MturkInput<"UpdateQualificationType">): Promise<JsonObject> {
    return this.call("UpdateQualificationType", input);
  }
}

/** Convenience factory mirroring `new MturkClient(options)`. */
export function createClient(options: ClientOptions = {}): MturkClient {
  return new MturkClient(options);
}
