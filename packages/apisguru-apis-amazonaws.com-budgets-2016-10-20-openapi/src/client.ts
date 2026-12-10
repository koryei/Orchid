/**
 * Zero-dependency TypeScript SDK for the AWS Budgets API (2016-10-20).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a JSON POST whose path selects the
 * operation, matching the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-budgets-2016-10-20-openapi.json`.
 */
import { appendQuery, resolveSameOrigin } from "./url";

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

/** Configuration for {@link BudgetsClient}. */
export interface BudgetsClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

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

export const DEFAULT_BASE_URL = "https://budgets.amazonaws.com";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** 12 digit AWS account identifier. */
export type AccountId = string;
/** Budget name, unique within an account. */
export type BudgetName = string;
/** System generated UUID of a budget action. */
export type ActionId = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Page size, an integer between 1 and 100. */
export type MaxResults = number;
/** Generic non-empty string. */
export type GenericString = string;
/** ISO-8601 timestamp string. */
export type GenericTimestamp = string;

export type NotificationType = "ACTUAL" | "FORECASTED";
export type ComparisonOperator = "GREATER_THAN" | "LESS_THAN" | "EQUAL_TO";
export type ThresholdType = "PERCENTAGE" | "ABSOLUTE_VALUE";
export type TimeUnit = "DAILY" | "MONTHLY" | "QUARTERLY" | "ANNUALLY";
export type BudgetType =
  | "USAGE"
  | "COST"
  | "RI_UTILIZATION"
  | "RI_COVERAGE"
  | "SAVINGS_PLANS_UTILIZATION"
  | "SAVINGS_PLANS_COVERAGE";
export type SubscriptionType = "SNS" | "EMAIL";
export type ActionType = "APPLY_IAM_POLICY" | "APPLY_SCP_POLICY" | "RUN_SSM_DOCUMENTS";
export type ApprovalModel = "AUTOMATIC" | "MANUAL";
export type ActionStatus =
  | "STANDBY"
  | "PENDING"
  | "EXECUTION_IN_PROGRESS"
  | "EXECUTION_SUCCESS"
  | "EXECUTION_FAILURE"
  | "REVERSE_IN_PROGRESS"
  | "REVERSE_SUCCESS"
  | "REVERSE_FAILURE"
  | "RESET_IN_PROGRESS"
  | "RESET_FAILURE";
export type ExecutionType =
  | "APPROVE_BUDGET_ACTION"
  | "RETRY_BUDGET_ACTION"
  | "REVERSE_BUDGET_ACTION"
  | "RESET_BUDGET_ACTION";
export type EventType = "SYSTEM" | "CREATE_ACTION" | "DELETE_ACTION" | "UPDATE_ACTION" | "EXECUTE_ACTION";
export type NotificationState = "OK" | "ALARM";
export type ActionSubType = "STOP_EC2_INSTANCES" | "STOP_RDS_INSTANCES";
export type AutoAdjustType = "HISTORICAL" | "FORECAST";

/** Cost or usage amount with its unit, e.g. `50 USD`. */
export interface Spend extends JsonObject {
  Amount: string;
  Unit: string;
}

/** A period of time covered by a budget. */
export interface TimePeriod extends JsonObject {
  Start?: GenericTimestamp;
  End?: GenericTimestamp;
}

/** Which cost dimensions are included in a COST budget. */
export interface CostTypes extends JsonObject {
  IncludeTax?: boolean;
  IncludeSubscription?: boolean;
  UseBlended?: boolean;
  IncludeRefund?: boolean;
  IncludeCredit?: boolean;
  IncludeUpfront?: boolean;
  IncludeRecurring?: boolean;
  IncludeOtherSubscription?: boolean;
  IncludeSupport?: boolean;
  IncludeDiscount?: boolean;
  UseAmortized?: boolean;
}

/** Cost filters applied to a budget, keyed by dimension name. */
export interface CostFilters extends JsonObject {
  [dimension: string]: string[] | unknown;
}

/** A threshold notification attached to a budget. */
export interface Notification extends JsonObject {
  NotificationType: NotificationType;
  ComparisonOperator: ComparisonOperator;
  Threshold: number;
  ThresholdType?: ThresholdType;
  NotificationState?: NotificationState;
}

/** A subscriber to a budget notification. */
export interface Subscriber extends JsonObject {
  SubscriptionType: SubscriptionType;
  Address: string;
}

/** A notification together with its subscribers. */
export interface NotificationWithSubscribers extends JsonObject {
  Notification: Notification;
  Subscribers: Subscriber[];
}

/** The actual and forecasted spend of a budget. */
export interface CalculatedSpend extends JsonObject {
  ActualSpend: Spend;
  ForecastedSpend?: Spend;
}

/** Parameters of an auto-adjusting budget. */
export interface AutoAdjustData extends JsonObject {
  AutoAdjustType: AutoAdjustType;
  HistoricalOptions?: HistoricalOptions;
  LastAutoAdjustTime?: GenericTimestamp;
}

/** Historical options of an auto-adjusting budget. */
export interface HistoricalOptions extends JsonObject {
  BudgetAdjustmentPeriod: number;
  LookBackAvailablePeriods?: number;
}

/** A budget tracked by AWS Budgets. */
export interface Budget extends JsonObject {
  BudgetName: BudgetName;
  TimeUnit: TimeUnit;
  BudgetType: BudgetType;
  BudgetLimit?: Spend;
  PlannedBudgetLimits?: Record<string, Spend>;
  CostFilters?: CostFilters;
  CostTypes?: CostTypes;
  TimePeriod?: TimePeriod;
  CalculatedSpend?: CalculatedSpend;
  LastUpdatedTime?: GenericTimestamp;
  AutoAdjustData?: AutoAdjustData;
}

/** Trigger threshold of a budget action. */
export interface ActionThreshold extends JsonObject {
  ActionThresholdValue: number;
  ActionThresholdType: ThresholdType;
}

/** IAM policy action definition. */
export interface IamActionDefinition extends JsonObject {
  PolicyArn: string;
  Roles?: string[];
  Groups?: string[];
  Users?: string[];
}

/** SCP action definition. */
export interface ScpActionDefinition extends JsonObject {
  PolicyId: string;
  TargetIds: string[];
}

/** SSM action definition. */
export interface SsmActionDefinition extends JsonObject {
  ActionSubType: ActionSubType;
  Region: string;
  InstanceIds: string[];
}

/** Type-specific parameters of a budget action. */
export interface Definition extends JsonObject {
  IamActionDefinition?: IamActionDefinition;
  ScpActionDefinition?: ScpActionDefinition;
  SsmActionDefinition?: SsmActionDefinition;
}

/** A budget action resource. */
export interface Action extends JsonObject {
  ActionId: ActionId;
  BudgetName: BudgetName;
  NotificationType: NotificationType;
  ActionType: ActionType;
  ActionThreshold: ActionThreshold;
  Definition: Definition;
  ExecutionRoleArn: string;
  ApprovalModel: ApprovalModel;
  Status: ActionStatus;
  Subscribers: Subscriber[];
}

/** Details of one budget action history event. */
export interface ActionHistoryDetails extends JsonObject {
  Message: GenericString;
  Action: Action;
}

/** One historical record of a budget action. */
export interface ActionHistory extends JsonObject {
  Timestamp: GenericTimestamp;
  Status: ActionStatus;
  EventType: EventType;
  ActionHistoryDetails: ActionHistoryDetails;
}

/** A budget name with the notifications attached to it. */
export interface BudgetNotificationsForAccount extends JsonObject {
  Notifications?: Notification[];
  BudgetName?: BudgetName;
}

/** Budgeted versus actual amounts for one budget period. */
export interface BudgetedAndActualAmounts extends JsonObject {
  BudgetedAmount?: Spend;
  ActualAmount?: Spend;
  TimePeriod?: TimePeriod;
}

/** The history of a budget at the end of a time period. */
export interface BudgetPerformanceHistory extends JsonObject {
  BudgetName?: BudgetName;
  BudgetType?: BudgetType;
  CostFilters?: CostFilters;
  CostTypes?: CostTypes;
  TimeUnit?: TimeUnit;
  BudgetedAndActualAmountsList?: BudgetedAndActualAmounts[];
}

export interface CreateBudgetRequest extends JsonObject {
  AccountId: AccountId;
  Budget: Budget;
  NotificationsWithSubscribers?: NotificationWithSubscribers[];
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
  ActionHistories: ActionHistory[];
  NextToken?: GenericString;
}

export interface DescribeBudgetActionsForAccountRequest extends JsonObject {
  AccountId: AccountId;
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface DescribeBudgetActionsForAccountResponse extends JsonObject {
  Actions: Action[];
  NextToken?: GenericString;
}

export interface DescribeBudgetActionsForBudgetRequest extends JsonObject {
  AccountId: AccountId;
  BudgetName: BudgetName;
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface DescribeBudgetActionsForBudgetResponse extends JsonObject {
  Actions: Action[];
  NextToken?: GenericString;
}

export interface DescribeBudgetNotificationsForAccountRequest extends JsonObject {
  AccountId: AccountId;
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface DescribeBudgetNotificationsForAccountResponse extends JsonObject {
  BudgetNotificationsForAccount?: BudgetNotificationsForAccount[];
  NextToken?: GenericString;
}

export interface DescribeBudgetPerformanceHistoryRequest extends JsonObject {
  AccountId: AccountId;
  BudgetName: BudgetName;
  TimePeriod?: TimePeriod;
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface DescribeBudgetPerformanceHistoryResponse extends JsonObject {
  BudgetPerformanceHistory?: BudgetPerformanceHistory;
  NextToken?: GenericString;
}

export interface DescribeBudgetsRequest extends JsonObject {
  AccountId: AccountId;
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface DescribeBudgetsResponse extends JsonObject {
  Budgets?: Budget[];
  NextToken?: GenericString;
}

export interface DescribeNotificationsForBudgetRequest extends JsonObject {
  AccountId: AccountId;
  BudgetName: BudgetName;
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface DescribeNotificationsForBudgetResponse extends JsonObject {
  Notifications?: Notification[];
  NextToken?: GenericString;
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
  NextToken?: GenericString;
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

const TARGET_PREFIX = "/#X-Amz-Target=AWSBudgetServiceGateway.";

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: `${TARGET_PREFIX}CreateBudget`, operationId: "CreateBudget" },
  { method: "POST", path: `${TARGET_PREFIX}CreateBudgetAction`, operationId: "CreateBudgetAction" },
  { method: "POST", path: `${TARGET_PREFIX}CreateNotification`, operationId: "CreateNotification" },
  { method: "POST", path: `${TARGET_PREFIX}CreateSubscriber`, operationId: "CreateSubscriber" },
  { method: "POST", path: `${TARGET_PREFIX}DeleteBudget`, operationId: "DeleteBudget" },
  { method: "POST", path: `${TARGET_PREFIX}DeleteBudgetAction`, operationId: "DeleteBudgetAction" },
  { method: "POST", path: `${TARGET_PREFIX}DeleteNotification`, operationId: "DeleteNotification" },
  { method: "POST", path: `${TARGET_PREFIX}DeleteSubscriber`, operationId: "DeleteSubscriber" },
  { method: "POST", path: `${TARGET_PREFIX}DescribeBudget`, operationId: "DescribeBudget" },
  {
    method: "POST",
    path: `${TARGET_PREFIX}DescribeBudgetAction`,
    operationId: "DescribeBudgetAction",
  },
  {
    method: "POST",
    path: `${TARGET_PREFIX}DescribeBudgetActionHistories`,
    operationId: "DescribeBudgetActionHistories",
  },
  {
    method: "POST",
    path: `${TARGET_PREFIX}DescribeBudgetActionsForAccount`,
    operationId: "DescribeBudgetActionsForAccount",
  },
  {
    method: "POST",
    path: `${TARGET_PREFIX}DescribeBudgetActionsForBudget`,
    operationId: "DescribeBudgetActionsForBudget",
  },
  {
    method: "POST",
    path: `${TARGET_PREFIX}DescribeBudgetNotificationsForAccount`,
    operationId: "DescribeBudgetNotificationsForAccount",
  },
  {
    method: "POST",
    path: `${TARGET_PREFIX}DescribeBudgetPerformanceHistory`,
    operationId: "DescribeBudgetPerformanceHistory",
  },
  { method: "POST", path: `${TARGET_PREFIX}DescribeBudgets`, operationId: "DescribeBudgets" },
  {
    method: "POST",
    path: `${TARGET_PREFIX}DescribeNotificationsForBudget`,
    operationId: "DescribeNotificationsForBudget",
  },
  {
    method: "POST",
    path: `${TARGET_PREFIX}DescribeSubscribersForNotification`,
    operationId: "DescribeSubscribersForNotification",
  },
  {
    method: "POST",
    path: `${TARGET_PREFIX}ExecuteBudgetAction`,
    operationId: "ExecuteBudgetAction",
  },
  { method: "POST", path: `${TARGET_PREFIX}UpdateBudget`, operationId: "UpdateBudget" },
  {
    method: "POST",
    path: `${TARGET_PREFIX}UpdateBudgetAction`,
    operationId: "UpdateBudgetAction",
  },
  {
    method: "POST",
    path: `${TARGET_PREFIX}UpdateNotification`,
    operationId: "UpdateNotification",
  },
  { method: "POST", path: `${TARGET_PREFIX}UpdateSubscriber`, operationId: "UpdateSubscriber" },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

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
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for the AWS Budgets API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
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

  private async request<T>(
    operationId: string,
    path: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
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
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new BudgetsApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof BudgetsApiError) {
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

  /** Creates a budget and, if included, notifications and subscribers. */
  createBudget(
    body: CreateBudgetRequest,
    options?: RequestOptions
  ): Promise<CreateBudgetResponse> {
    return this.request<CreateBudgetResponse>(
      "CreateBudget",
      `${TARGET_PREFIX}CreateBudget`,
      body,
      options
    );
  }

  /** Creates a budget action. */
  createBudgetAction(
    body: CreateBudgetActionRequest,
    options?: RequestOptions
  ): Promise<CreateBudgetActionResponse> {
    return this.request<CreateBudgetActionResponse>(
      "CreateBudgetAction",
      `${TARGET_PREFIX}CreateBudgetAction`,
      body,
      options
    );
  }

  /** Creates a notification for an existing budget. */
  createNotification(
    body: CreateNotificationRequest,
    options?: RequestOptions
  ): Promise<CreateNotificationResponse> {
    return this.request<CreateNotificationResponse>(
      "CreateNotification",
      `${TARGET_PREFIX}CreateNotification`,
      body,
      options
    );
  }

  /** Creates a subscriber for an existing notification. */
  createSubscriber(
    body: CreateSubscriberRequest,
    options?: RequestOptions
  ): Promise<CreateSubscriberResponse> {
    return this.request<CreateSubscriberResponse>(
      "CreateSubscriber",
      `${TARGET_PREFIX}CreateSubscriber`,
      body,
      options
    );
  }

  /** Deletes a budget together with its notifications and subscribers. */
  deleteBudget(
    body: DeleteBudgetRequest,
    options?: RequestOptions
  ): Promise<DeleteBudgetResponse> {
    return this.request<DeleteBudgetResponse>(
      "DeleteBudget",
      `${TARGET_PREFIX}DeleteBudget`,
      body,
      options
    );
  }

  /** Deletes a budget action. */
  deleteBudgetAction(
    body: DeleteBudgetActionRequest,
    options?: RequestOptions
  ): Promise<DeleteBudgetActionResponse> {
    return this.request<DeleteBudgetActionResponse>(
      "DeleteBudgetAction",
      `${TARGET_PREFIX}DeleteBudgetAction`,
      body,
      options
    );
  }

  /** Deletes a notification and its subscribers. */
  deleteNotification(
    body: DeleteNotificationRequest,
    options?: RequestOptions
  ): Promise<DeleteNotificationResponse> {
    return this.request<DeleteNotificationResponse>(
      "DeleteNotification",
      `${TARGET_PREFIX}DeleteNotification`,
      body,
      options
    );
  }

  /** Deletes a subscriber, and the notification when it was the last one. */
  deleteSubscriber(
    body: DeleteSubscriberRequest,
    options?: RequestOptions
  ): Promise<DeleteSubscriberResponse> {
    return this.request<DeleteSubscriberResponse>(
      "DeleteSubscriber",
      `${TARGET_PREFIX}DeleteSubscriber`,
      body,
      options
    );
  }

  /** Describes a single budget. */
  describeBudget(
    body: DescribeBudgetRequest,
    options?: RequestOptions
  ): Promise<DescribeBudgetResponse> {
    return this.request<DescribeBudgetResponse>(
      "DescribeBudget",
      `${TARGET_PREFIX}DescribeBudget`,
      body,
      options
    );
  }

  /** Describes one budget action in detail. */
  describeBudgetAction(
    body: DescribeBudgetActionRequest,
    options?: RequestOptions
  ): Promise<DescribeBudgetActionResponse> {
    return this.request<DescribeBudgetActionResponse>(
      "DescribeBudgetAction",
      `${TARGET_PREFIX}DescribeBudgetAction`,
      body,
      options
    );
  }

  /** Lists the history of a budget action. */
  describeBudgetActionHistories(
    body: DescribeBudgetActionHistoriesRequest,
    options?: RequestOptions
  ): Promise<DescribeBudgetActionHistoriesResponse> {
    const path = appendQuery(`${TARGET_PREFIX}DescribeBudgetActionHistories`, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<DescribeBudgetActionHistoriesResponse>(
      "DescribeBudgetActionHistories",
      path,
      body,
      options
    );
  }

  /** Lists every budget action of an account. */
  describeBudgetActionsForAccount(
    body: DescribeBudgetActionsForAccountRequest,
    options?: RequestOptions
  ): Promise<DescribeBudgetActionsForAccountResponse> {
    const path = appendQuery(`${TARGET_PREFIX}DescribeBudgetActionsForAccount`, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<DescribeBudgetActionsForAccountResponse>(
      "DescribeBudgetActionsForAccount",
      path,
      body,
      options
    );
  }

  /** Lists every budget action of one budget. */
  describeBudgetActionsForBudget(
    body: DescribeBudgetActionsForBudgetRequest,
    options?: RequestOptions
  ): Promise<DescribeBudgetActionsForBudgetResponse> {
    const path = appendQuery(`${TARGET_PREFIX}DescribeBudgetActionsForBudget`, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<DescribeBudgetActionsForBudgetResponse>(
      "DescribeBudgetActionsForBudget",
      path,
      body,
      options
    );
  }

  /** Lists budget names and their notifications for an account. */
  describeBudgetNotificationsForAccount(
    body: DescribeBudgetNotificationsForAccountRequest,
    options?: RequestOptions
  ): Promise<DescribeBudgetNotificationsForAccountResponse> {
    const path = appendQuery(`${TARGET_PREFIX}DescribeBudgetNotificationsForAccount`, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<DescribeBudgetNotificationsForAccountResponse>(
      "DescribeBudgetNotificationsForAccount",
      path,
      body,
      options
    );
  }

  /** Describes the performance history of DAILY, MONTHLY and QUARTERLY budgets. */
  describeBudgetPerformanceHistory(
    body: DescribeBudgetPerformanceHistoryRequest,
    options?: RequestOptions
  ): Promise<DescribeBudgetPerformanceHistoryResponse> {
    const path = appendQuery(`${TARGET_PREFIX}DescribeBudgetPerformanceHistory`, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<DescribeBudgetPerformanceHistoryResponse>(
      "DescribeBudgetPerformanceHistory",
      path,
      body,
      options
    );
  }

  /** Lists the budgets associated with an account. */
  describeBudgets(
    body: DescribeBudgetsRequest,
    options?: RequestOptions
  ): Promise<DescribeBudgetsResponse> {
    const path = appendQuery(`${TARGET_PREFIX}DescribeBudgets`, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<DescribeBudgetsResponse>("DescribeBudgets", path, body, options);
  }

  /** Lists the notifications associated with a budget. */
  describeNotificationsForBudget(
    body: DescribeNotificationsForBudgetRequest,
    options?: RequestOptions
  ): Promise<DescribeNotificationsForBudgetResponse> {
    const path = appendQuery(`${TARGET_PREFIX}DescribeNotificationsForBudget`, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<DescribeNotificationsForBudgetResponse>(
      "DescribeNotificationsForBudget",
      path,
      body,
      options
    );
  }

  /** Lists the subscribers associated with a notification. */
  describeSubscribersForNotification(
    body: DescribeSubscribersForNotificationRequest,
    options?: RequestOptions
  ): Promise<DescribeSubscribersForNotificationResponse> {
    const path = appendQuery(`${TARGET_PREFIX}DescribeSubscribersForNotification`, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<DescribeSubscribersForNotificationResponse>(
      "DescribeSubscribersForNotification",
      path,
      body,
      options
    );
  }

  /** Executes a budget action. */
  executeBudgetAction(
    body: ExecuteBudgetActionRequest,
    options?: RequestOptions
  ): Promise<ExecuteBudgetActionResponse> {
    return this.request<ExecuteBudgetActionResponse>(
      "ExecuteBudgetAction",
      `${TARGET_PREFIX}ExecuteBudgetAction`,
      body,
      options
    );
  }

  /** Updates a budget. */
  updateBudget(
    body: UpdateBudgetRequest,
    options?: RequestOptions
  ): Promise<UpdateBudgetResponse> {
    return this.request<UpdateBudgetResponse>(
      "UpdateBudget",
      `${TARGET_PREFIX}UpdateBudget`,
      body,
      options
    );
  }

  /** Updates a budget action. */
  updateBudgetAction(
    body: UpdateBudgetActionRequest,
    options?: RequestOptions
  ): Promise<UpdateBudgetActionResponse> {
    return this.request<UpdateBudgetActionResponse>(
      "UpdateBudgetAction",
      `${TARGET_PREFIX}UpdateBudgetAction`,
      body,
      options
    );
  }

  /** Updates a notification. */
  updateNotification(
    body: UpdateNotificationRequest,
    options?: RequestOptions
  ): Promise<UpdateNotificationResponse> {
    return this.request<UpdateNotificationResponse>(
      "UpdateNotification",
      `${TARGET_PREFIX}UpdateNotification`,
      body,
      options
    );
  }

  /** Updates a subscriber. */
  updateSubscriber(
    body: UpdateSubscriberRequest,
    options?: RequestOptions
  ): Promise<UpdateSubscriberResponse> {
    return this.request<UpdateSubscriberResponse>(
      "UpdateSubscriber",
      `${TARGET_PREFIX}UpdateSubscriber`,
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: BudgetsClientConfig = {}): BudgetsClient {
  return new BudgetsClient(config);
}
