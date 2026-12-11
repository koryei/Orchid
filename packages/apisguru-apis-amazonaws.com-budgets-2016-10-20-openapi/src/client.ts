/**
 * Zero-dependency TypeScript SDK for the AWS Budgets API (2016-10-20).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. The API is JSON-over-POST with one operation id per call, so
 * the whole surface is described by one compact table of operation ids and
 * served by one generic request function. The typed methods are installed on
 * the prototype from that table, which keeps the bundle tiny while the public
 * signatures stay fully typed (all of it erased at compile time).
 */
import { appendQuery, resolveSameOrigin } from "./url";
import type {
  Action,
  ActionId,
  AccountId,
  Budget,
  BudgetName,
  BudgetsClientConfig,
  EndpointSpec,
  ExecutionType,
  JsonObject,
  MaxResults,
  NextToken,
  Notification,
  NotificationType,
  RequestOptions,
  Subscriber,
  ActionThreshold,
  Definition,
  ApprovalModel,
  ActionType,
  TimePeriod,
} from "./types";

export type { JsonObject };

/** Default service origin of the AWS Budgets API. */
export const DEFAULT_BASE_URL = "https://budgets.amazonaws.com";

const TARGET_PREFIX = "/#X-Amz-Target=AWSBudgetServiceGateway.";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Every operation of the API, in spec order. */
export const OPERATION_IDS = [
  "CreateBudget",
  "CreateBudgetAction",
  "CreateNotification",
  "CreateSubscriber",
  "DeleteBudget",
  "DeleteBudgetAction",
  "DeleteNotification",
  "DeleteSubscriber",
  "DescribeBudget",
  "DescribeBudgetAction",
  "DescribeBudgetActionHistories",
  "DescribeBudgetActionsForAccount",
  "DescribeBudgetActionsForBudget",
  "DescribeBudgetNotificationsForAccount",
  "DescribeBudgetPerformanceHistory",
  "DescribeBudgets",
  "DescribeNotificationsForBudget",
  "DescribeSubscribersForNotification",
  "ExecuteBudgetAction",
  "UpdateBudget",
  "UpdateBudgetAction",
  "UpdateNotification",
  "UpdateSubscriber",
] as const;

/** Name of one API operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export type SdkEndpoint = EndpointSpec;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: `${TARGET_PREFIX}${operationId}`,
  operationId,
}));

/** Operations that accept `MaxResults` / `NextToken` as query parameters. */
const PAGINATED: ReadonlySet<string> = new Set([
  "DescribeBudgetActionHistories",
  "DescribeBudgetActionsForAccount",
  "DescribeBudgetActionsForBudget",
  "DescribeBudgetNotificationsForAccount",
  "DescribeBudgetPerformanceHistory",
  "DescribeBudgets",
  "DescribeNotificationsForBudget",
  "DescribeSubscribersForNotification",
]);

/** Error thrown for every non-2xx response. */
export class BudgetsApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "BudgetsApiError";
    this.status = status;
    this.body = body;
  }
}

export interface CreateBudgetRequest extends JsonObject {
  AccountId: AccountId;
  Budget: Budget;
  NotificationsWithSubscribers?: Array<{ Notification: Notification; Subscribers: Subscriber[] }>;
}
export type CreateBudgetResponse = JsonObject;

export interface CreateBudgetActionRequest extends JsonObject {
  AccountId: AccountId;
  BudgetName: BudgetName;
  NotificationType: NotificationType;
  ActionType: ActionType;
  ActionThreshold: ActionThreshold;
  Definition: Definition;
  ExecutionRoleArn: string;
  ApprovalModel: ApprovalModel;
  Subscribers: Subscriber[];
}
export interface CreateBudgetActionResponse extends JsonObject {
  AccountId: AccountId;
  BudgetName: BudgetName;
  ActionId: ActionId;
}

export interface CreateNotificationRequest extends JsonObject {
  AccountId: AccountId;
  BudgetName: BudgetName;
  Notification: Notification;
  Subscribers: Subscriber[];
}
export type CreateNotificationResponse = JsonObject;

export interface CreateSubscriberRequest extends JsonObject {
  AccountId: AccountId;
  BudgetName: BudgetName;
  Notification: Notification;
  Subscriber: Subscriber;
}
export type CreateSubscriberResponse = JsonObject;

export interface DeleteBudgetRequest extends JsonObject {
  AccountId: AccountId;
  BudgetName: BudgetName;
}
export type DeleteBudgetResponse = JsonObject;

export interface DeleteBudgetActionRequest extends JsonObject {
  AccountId: AccountId;
  BudgetName: BudgetName;
  ActionId: ActionId;
}
export interface DeleteBudgetActionResponse extends JsonObject {
  AccountId: AccountId;
  BudgetName: BudgetName;
  Action: Action;
}

export interface DeleteNotificationRequest extends JsonObject {
  AccountId: AccountId;
  BudgetName: BudgetName;
  Notification: Notification;
}
export type DeleteNotificationResponse = JsonObject;

export interface DeleteSubscriberRequest extends JsonObject {
  AccountId: AccountId;
  BudgetName: BudgetName;
  Notification: Notification;
  Subscriber: Subscriber;
}
export type DeleteSubscriberResponse = JsonObject;

export interface DescribeBudgetRequest extends JsonObject {
  AccountId: AccountId;
  BudgetName: BudgetName;
}
export interface DescribeBudgetResponse extends JsonObject {
  Budget?: Budget;
}

export interface DescribeBudgetActionRequest extends JsonObject {
  AccountId: AccountId;
  BudgetName: BudgetName;
  ActionId: ActionId;
}
export interface DescribeBudgetActionResponse extends JsonObject {
  AccountId: AccountId;
  BudgetName: BudgetName;
  Action: Action;
}

export interface DescribeBudgetActionHistoriesRequest extends JsonObject {
  AccountId: AccountId;
  BudgetName: BudgetName;
  ActionId: ActionId;
  TimePeriod?: TimePeriod;
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}
export interface DescribeBudgetActionHistoriesResponse extends JsonObject {
  ActionHistories: JsonObject[];
  NextToken?: string;
}

export interface DescribeBudgetActionsForAccountRequest extends JsonObject {
  AccountId: AccountId;
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}
export interface DescribeBudgetActionsForAccountResponse extends JsonObject {
  Actions: Action[];
  NextToken?: string;
}

export interface DescribeBudgetActionsForBudgetRequest extends JsonObject {
  AccountId: AccountId;
  BudgetName: BudgetName;
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}
export interface DescribeBudgetActionsForBudgetResponse extends JsonObject {
  Actions: Action[];
  NextToken?: string;
}

export interface DescribeBudgetNotificationsForAccountRequest extends JsonObject {
  AccountId: AccountId;
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}
export interface DescribeBudgetNotificationsForAccountResponse extends JsonObject {
  BudgetNotificationsForAccount?: JsonObject[];
  NextToken?: string;
}

export interface DescribeBudgetPerformanceHistoryRequest extends JsonObject {
  AccountId: AccountId;
  BudgetName: BudgetName;
  TimePeriod?: TimePeriod;
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}
export interface DescribeBudgetPerformanceHistoryResponse extends JsonObject {
  BudgetPerformanceHistory?: JsonObject;
  NextToken?: string;
}

export interface DescribeBudgetsRequest extends JsonObject {
  AccountId: AccountId;
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}
export interface DescribeBudgetsResponse extends JsonObject {
  Budgets?: Budget[];
  NextToken?: string;
}

export interface DescribeNotificationsForBudgetRequest extends JsonObject {
  AccountId: AccountId;
  BudgetName: BudgetName;
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}
export interface DescribeNotificationsForBudgetResponse extends JsonObject {
  Notifications?: Notification[];
  NextToken?: string;
}

export interface DescribeSubscribersForNotificationRequest extends JsonObject {
  AccountId: AccountId;
  BudgetName: BudgetName;
  Notification: Notification;
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}
export interface DescribeSubscribersForNotificationResponse extends JsonObject {
  Subscribers?: Subscriber[];
  NextToken?: string;
}

export interface ExecuteBudgetActionRequest extends JsonObject {
  AccountId: AccountId;
  BudgetName: BudgetName;
  ActionId: ActionId;
  ExecutionType: ExecutionType;
}
export interface ExecuteBudgetActionResponse extends JsonObject {
  AccountId: AccountId;
  BudgetName: BudgetName;
  ActionId: ActionId;
  ExecutionType: ExecutionType;
}

export interface UpdateBudgetRequest extends JsonObject {
  AccountId: AccountId;
  NewBudget: Budget;
}
export type UpdateBudgetResponse = JsonObject;

export interface UpdateBudgetActionRequest extends JsonObject {
  AccountId: AccountId;
  BudgetName: BudgetName;
  ActionId: ActionId;
  NotificationType?: NotificationType;
  ActionThreshold?: ActionThreshold;
  Definition?: Definition;
  ExecutionRoleArn?: string;
  ApprovalModel?: ApprovalModel;
  Subscribers?: Subscriber[];
}
export interface UpdateBudgetActionResponse extends JsonObject {
  AccountId: AccountId;
  BudgetName: BudgetName;
  OldAction: Action;
  NewAction: Action;
}

export interface UpdateNotificationRequest extends JsonObject {
  AccountId: AccountId;
  BudgetName: BudgetName;
  OldNotification: Notification;
  NewNotification: Notification;
}
export type UpdateNotificationResponse = JsonObject;

export interface UpdateSubscriberRequest extends JsonObject {
  AccountId: AccountId;
  BudgetName: BudgetName;
  Notification: Notification;
  OldSubscriber: Subscriber;
  NewSubscriber: Subscriber;
}
export type UpdateSubscriberResponse = JsonObject;

/** Typed surface of {@link BudgetsClient}, one method per operation. */
export interface BudgetsMethods {
  createBudget(body: CreateBudgetRequest, options?: RequestOptions): Promise<CreateBudgetResponse>;
  createBudgetAction(
    body: CreateBudgetActionRequest,
    options?: RequestOptions
  ): Promise<CreateBudgetActionResponse>;
  createNotification(
    body: CreateNotificationRequest,
    options?: RequestOptions
  ): Promise<CreateNotificationResponse>;
  createSubscriber(
    body: CreateSubscriberRequest,
    options?: RequestOptions
  ): Promise<CreateSubscriberResponse>;
  deleteBudget(body: DeleteBudgetRequest, options?: RequestOptions): Promise<DeleteBudgetResponse>;
  deleteBudgetAction(
    body: DeleteBudgetActionRequest,
    options?: RequestOptions
  ): Promise<DeleteBudgetActionResponse>;
  deleteNotification(
    body: DeleteNotificationRequest,
    options?: RequestOptions
  ): Promise<DeleteNotificationResponse>;
  deleteSubscriber(
    body: DeleteSubscriberRequest,
    options?: RequestOptions
  ): Promise<DeleteSubscriberResponse>;
  describeBudget(
    body: DescribeBudgetRequest,
    options?: RequestOptions
  ): Promise<DescribeBudgetResponse>;
  describeBudgetAction(
    body: DescribeBudgetActionRequest,
    options?: RequestOptions
  ): Promise<DescribeBudgetActionResponse>;
  describeBudgetActionHistories(
    body: DescribeBudgetActionHistoriesRequest,
    options?: RequestOptions
  ): Promise<DescribeBudgetActionHistoriesResponse>;
  describeBudgetActionsForAccount(
    body: DescribeBudgetActionsForAccountRequest,
    options?: RequestOptions
  ): Promise<DescribeBudgetActionsForAccountResponse>;
  describeBudgetActionsForBudget(
    body: DescribeBudgetActionsForBudgetRequest,
    options?: RequestOptions
  ): Promise<DescribeBudgetActionsForBudgetResponse>;
  describeBudgetNotificationsForAccount(
    body: DescribeBudgetNotificationsForAccountRequest,
    options?: RequestOptions
  ): Promise<DescribeBudgetNotificationsForAccountResponse>;
  describeBudgetPerformanceHistory(
    body: DescribeBudgetPerformanceHistoryRequest,
    options?: RequestOptions
  ): Promise<DescribeBudgetPerformanceHistoryResponse>;
  describeBudgets(
    body: DescribeBudgetsRequest,
    options?: RequestOptions
  ): Promise<DescribeBudgetsResponse>;
  describeNotificationsForBudget(
    body: DescribeNotificationsForBudgetRequest,
    options?: RequestOptions
  ): Promise<DescribeNotificationsForBudgetResponse>;
  describeSubscribersForNotification(
    body: DescribeSubscribersForNotificationRequest,
    options?: RequestOptions
  ): Promise<DescribeSubscribersForNotificationResponse>;
  executeBudgetAction(
    body: ExecuteBudgetActionRequest,
    options?: RequestOptions
  ): Promise<ExecuteBudgetActionResponse>;
  updateBudget(body: UpdateBudgetRequest, options?: RequestOptions): Promise<UpdateBudgetResponse>;
  updateBudgetAction(
    body: UpdateBudgetActionRequest,
    options?: RequestOptions
  ): Promise<UpdateBudgetActionResponse>;
  updateNotification(
    body: UpdateNotificationRequest,
    options?: RequestOptions
  ): Promise<UpdateNotificationResponse>;
  updateSubscriber(
    body: UpdateSubscriberRequest,
    options?: RequestOptions
  ): Promise<UpdateSubscriberResponse>;
}

function parseBody(text: string): unknown {
  if (text === "") return undefined;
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

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  return Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds * 1000, 2000) : 50 * (attempt + 1);
}

function queryValue(value: unknown): string | undefined {
  return typeof value === "string" || typeof value === "number" ? String(value) : undefined;
}

/**
 * Client for the AWS Budgets API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so every endpoint method stays a thin wrapper around {@link send}.
 */
export class BudgetsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: BudgetsClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/json",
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
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Sends one operation, retrying retryable failures with backoff. */
  async send<T>(operationId: string, body: JsonObject, options?: RequestOptions): Promise<T> {
    let path = `${TARGET_PREFIX}${operationId}`;
    if (PAGINATED.has(operationId)) {
      path = appendQuery(path, {
        MaxResults: queryValue(body.MaxResults),
        NextToken: queryValue(body.NextToken),
      });
    }
    const url = this.buildUrl(path);
    const payload = JSON.stringify(body);
    const external = options?.signal ?? this.signal;

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `AWSBudgetServiceGateway.${operationId}`);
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
        if (response.ok) return parsed as T;
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new BudgetsApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof BudgetsApiError) throw error;
        if (attempt >= this.maxRetries) throw error;
        await sleep(backoffMs(attempt, null));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
  }
}

// The typed methods above are declared once and installed from the table, so
// adding an operation is one row and no bundle growth.
export interface BudgetsClient extends BudgetsMethods {}

type ApiCall = (body: JsonObject, options?: RequestOptions) => Promise<unknown>;

const installed: Record<string, ApiCall> = {};
for (const operationId of OPERATION_IDS) {
  const name = operationId.charAt(0).toLowerCase() + operationId.slice(1);
  installed[name] = function (this: BudgetsClient, body, options) {
    return this.send(operationId, body, options);
  };
}
Object.assign(BudgetsClient.prototype, installed);

/** Creates a client with the given configuration. */
export function createClient(config: BudgetsClientConfig = {}): BudgetsClient {
  return new BudgetsClient(config);
}

export type {
  Action,
  ActionId,
  AccountId,
  Budget,
  BudgetName,
  BudgetsClientConfig,
  EndpointSpec,
  ExecutionType,
  MaxResults,
  NextToken,
  Notification,
  NotificationType,
  RequestOptions,
  Subscriber,
  TimePeriod,
} from "./types";
