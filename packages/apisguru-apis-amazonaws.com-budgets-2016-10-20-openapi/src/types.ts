/**
 * Public types of the AWS Budgets SDK.
 *
 * Everything in this module is erased at compile time: the runtime lives in
 * `client.ts` (transport) and `mcp.ts` (semantic tool surface).
 */

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of the SDK endpoint manifest. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Alias of {@link EndpointSpec} kept for the public API. */
export type SdkEndpoint = EndpointSpec;

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for the Budgets client. */
export interface BudgetsClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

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
export type EventType =
  | "SYSTEM"
  | "CREATE_ACTION"
  | "DELETE_ACTION"
  | "UPDATE_ACTION"
  | "EXECUTE_ACTION";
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

/** Historical options of an auto-adjusting budget. */
export interface HistoricalOptions extends JsonObject {
  BudgetAdjustmentPeriod: number;
  LookBackAvailablePeriods?: number;
}

/** Parameters of an auto-adjusting budget. */
export interface AutoAdjustData extends JsonObject {
  AutoAdjustType: AutoAdjustType;
  HistoricalOptions?: HistoricalOptions;
  LastAutoAdjustTime?: GenericTimestamp;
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
