import { appendQuery } from "./query";
import { resolveSameOrigin } from "./url";
import { redactSecrets, sanitizeHeaders, stripUnsafeKeys, UnsafeInputError } from "./security";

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

/** Configuration for {@link CostExplorerClient}. */
export interface CostExplorerClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response and every failed transport attempt. */
export class CostExplorerApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;
  readonly retryable: boolean;
  readonly retryAfterMs: number | undefined;
  readonly timedOut: boolean;

  constructor(
    message: string,
    status: number,
    body: unknown,
    code?: string,
    details: { retryable?: boolean; retryAfterMs?: number; timedOut?: boolean } = {}
  ) {
    super(redactSecrets(message));
    this.name = "CostExplorerApiError";
    this.status = status;
    this.body = body;
    this.code = code;
    this.retryable = details.retryable ?? RETRYABLE_STATUS.has(status);
    this.retryAfterMs = details.retryAfterMs;
    this.timedOut = details.timedOut ?? false;
  }

  /** True when the request never reached the service (network error or timeout). */
  get transportFailure(): boolean {
    return this.status === 0;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://ce.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_TARGET_PREFIX = "AWSInsightsIndexService";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const BASE_URL = /^https?:\/\/[^\s/\\?#]+(:\d{1,5})?(\/[^\s\\]*)?$/;

/** Validates a caller-supplied base URL so requests cannot be pointed elsewhere. */
function assertSafeBaseUrl(baseUrl: string): string {
  const trimmed = baseUrl.replace(/\/+$/, "");
  if (!BASE_URL.test(trimmed) || trimmed.includes("..")) {
    throw new UnsafeInputError("Refusing to use an invalid base URL");
  }
  const parsed = new URL(trimmed);
  if (parsed.username !== "" || parsed.password !== "") {
    throw new UnsafeInputError("Refusing to use a base URL with embedded credentials");
  }
  return trimmed;
}

/** Amazon Resource Name of an AWS resource. */
export type Arn = string;
/** Generic opaque string value. */
export type GenericString = string;
/** Floating point number. */
export type GenericDouble = number;
/** Non-negative integer. */
export type NonNegativeInteger = number;
/** ISO-8601 date or date-time, e.g. 2024-01-31T00:00:00Z. */
export type YearMonthDay = string;
/** Opaque pagination token. */
export type NextPageToken = string;
/** Page size for a paginated response. */
export type PageSize = number;
/** Maximum number of objects returned by a paginated call. */
export type MaxResults = number;
/** Search string used to filter names or values. */
export type SearchString = string;
/** Value of a filter dimension. */
export type Value = string;
/** Key of a tag or cost allocation tag. */
export type TagKey = string;
/** Name of a cost category. */
export type CostCategoryName = string;
/** Value of a cost category. */
export type CostCategoryValue = string;
/** Entity name such as a tag or dimension value. */
export type Entity = string;
/** Generic metric amount, serialized as a string by the service. */
export type MetricAmount = string;
/** Generic metric unit. */
export type MetricUnit = string;
/** Zoned ISO-8601 date-time, e.g. 2024-01-31T00:00:00Z. */
export type ZonedDateTime = string;

/** Granularity of cost and usage data. */
export type Granularity = "DAILY" | "MONTHLY" | "HOURLY";

/** Metric supported by forecast calls. */
export type Metric =
  | "BLENDED_COST"
  | "UNBLENDED_COST"
  | "AMORTIZED_COST"
  | "NET_UNBLENDED_COST"
  | "NET_AMORTIZED_COST"
  | "USAGE_QUANTITY"
  | "NORMALIZED_USAGE_AMOUNT";

/** Dimension name usable with GetDimensionValues. */
export type Dimension =
  | "AZ"
  | "INSTANCE_TYPE"
  | "LINKED_ACCOUNT"
  | "LINKED_ACCOUNT_NAME"
  | "OPERATION"
  | "PURCHASE_TYPE"
  | "REGION"
  | "SERVICE"
  | "SERVICE_CODE"
  | "USAGE_TYPE"
  | "USAGE_TYPE_GROUP"
  | "RECORD_TYPE"
  | "OPERATING_SYSTEM"
  | "TENANCY"
  | "SCOPE"
  | "PLATFORM"
  | "SUBSCRIPTION_ID"
  | "LEGAL_ENTITY_NAME"
  | "DEPLOYMENT_OPTION"
  | "DATABASE_ENGINE"
  | "CACHE_ENGINE"
  | "INSTANCE_TYPE_FAMILY"
  | "BILLING_ENTITY"
  | "RESERVATION_ID"
  | "RESOURCE_ID"
  | "RIGHTSIZING_TYPE"
  | "SAVINGS_PLANS_TYPE"
  | "SAVINGS_PLAN_ARN"
  | "PAYMENT_OPTION"
  | "AGREEMENT_END_DATE_TIME_AFTER"
  | "AGREEMENT_END_DATE_TIME_BEFORE"
  | "INVOICING_ENTITY"
  | "ANOMALY_TOTAL_IMPACT_ABSOLUTE"
  | "ANOMALY_TOTAL_IMPACT_PERCENTAGE";

/** Context in which dimension values are evaluated. */
export type Context = "COST_AND_USAGE" | "RESERVATIONS" | "SAVINGS_PLANS";

/** How a filter value is matched. */
export type MatchOption =
  | "EQUALS"
  | "ABSENT"
  | "STARTS_WITH"
  | "ENDS_WITH"
  | "CONTAINS"
  | "CASE_SENSITIVE"
  | "CASE_INSENSITIVE"
  | "GREATER_THAN_OR_EQUAL";

/** Order used when sorting results. */
export type SortOrder = "ASCENDING" | "DESCENDING";

/** Anomaly feedback value. */
export type AnomalyFeedbackType = "YES" | "NO" | "PLANNED_ACTIVITY";

/** Type of an anomaly monitor. */
export type MonitorType = "DIMENSIONAL" | "CUSTOM";

/** Dimension evaluated by an anomaly monitor. */
export type MonitorDimension = "SERVICE";

/** Frequency of anomaly notifications. */
export type AnomalySubscriptionFrequency = "DAILY" | "IMMEDIATE" | "WEEKLY";

/** Account scope of a recommendation. */
export type AccountScope = "PAYER" | "LINKED";

/** Lookback period in days for recommendations. */
export type LookbackPeriodInDays = "SEVEN_DAYS" | "THIRTY_DAYS" | "SIXTY_DAYS";

/** Term of a commitment. */
export type TermInYears = "ONE_YEAR" | "THREE_YEARS";

/** Payment option of a commitment. */
export type PaymentOption =
  | "NO_UPFRONT"
  | "PARTIAL_UPFRONT"
  | "ALL_UPFRONT"
  | "LIGHT_UTILIZATION"
  | "MEDIUM_UTILIZATION"
  | "HEAVY_UTILIZATION";

/** Savings Plans type. */
export type SupportedSavingsPlansType = "COMPUTE_SP" | "EC2_INSTANCE_SP" | "SAGEMAKER_SP";

/** Cost category rule schema version. */
export type CostCategoryRuleVersion = "CostCategoryExpression.v1";

/** Cost allocation tag type. */
export type CostAllocationTagType = "AWSGenerated" | "UserDefined";

/** Cost allocation tag status. */
export type CostAllocationTagStatus = "Active" | "Inactive";

/** Status of a cost category processing job. */
export type CostCategoryStatus = "PROCESSING" | "APPLIED";

/** Cost Management product that processes a cost category. */
export type CostCategoryStatusComponent = "COST_EXPLORER";

/** Numeric comparison operator used by impact filters. */
export type NumericOperator =
  | "EQUAL"
  | "GREATER_THAN_OR_EQUAL"
  | "LESS_THAN_OR_EQUAL"
  | "GREATER_THAN"
  | "LESS_THAN"
  | "BETWEEN";

/** Status of a recommendation generation. */
export type GenerationStatus = "SUCCEEDED" | "PROCESSING" | "FAILED";

/** Reservation offering class. */
export type OfferingClass = "STANDARD" | "CONVERTIBLE";

/** Recommendation target of a rightsizing call. */
export type RecommendationTarget = "SAME_INSTANCE_FAMILY" | "CROSS_INSTANCE_FAMILY";

/** Savings Plans data type filter. */
export type SavingsPlansDataType = "ATTRIBUTES" | "UTILIZATION" | "AMORTIZED_COMMITMENT" | "SAVINGS";

/** One key-value tag. */
export interface ResourceTag {
  Key: string;
  Value: string;
}

/** A list of resource tags. */
export type ResourceTagList = ResourceTag[];

/** Start and end of a time period; the end date is exclusive. */
export interface DateInterval {
  Start: YearMonthDay;
  End: YearMonthDay;
}

/** A dimension filter with optional match options. */
export interface DimensionValues {
  Key?: Dimension;
  Values?: Value[];
  MatchOptions?: MatchOption[];
}

/** A tag filter with optional match options. */
export interface TagValues {
  Key?: TagKey;
  Values?: Value[];
  MatchOptions?: MatchOption[];
}

/** A cost category filter with optional match options. */
export interface CostCategoryValues {
  Key?: CostCategoryName;
  Values?: Value[];
  MatchOptions?: MatchOption[];
}

/** Nested cost filter expression. */
export interface Expression {
  Or?: Expression[];
  And?: Expression[];
  Not?: Expression;
  Dimensions?: DimensionValues;
  Tags?: TagValues;
  CostCategories?: CostCategoryValues;
}

/** Key-value pair used when grouping results. */
export interface GroupDefinition {
  Type?: "DIMENSION" | "TAG" | "COST_CATEGORY";
  Key?: string;
}

/** Sort key and order for a request. */
export interface SortDefinition {
  Key: string;
  SortOrder?: SortOrder;
}

/** A metric value with its unit. */
export interface MetricValue {
  Amount?: MetricAmount;
  Unit?: MetricUnit;
}

/** One level of grouped results. */
export interface Group {
  Keys?: string[];
  Metrics?: Record<string, MetricValue>;
}

/** Results for one time period. */
export interface ResultByTime {
  TimePeriod?: DateInterval;
  Total?: Record<string, MetricValue>;
  Groups?: Group[];
  Estimated?: boolean;
}

/** A dimension value with its attributes. */
export interface DimensionValuesWithAttributes {
  Value?: Value;
  Attributes?: Record<string, string>;
}

/** Forecast for one time period. */
export interface ForecastResult {
  TimePeriod?: DateInterval;
  MeanValue?: GenericString;
  PredictionIntervalLowerBound?: GenericString;
  PredictionIntervalUpperBound?: GenericString;
}

/** Anomaly impact in dollars. */
export interface Impact {
  MaxImpact: GenericDouble;
  TotalImpact?: GenericDouble;
  TotalActualSpend?: number;
  TotalExpectedSpend?: number;
  TotalImpactPercentage?: number;
}

/** Score that quantifies how anomalous an anomaly is. */
export interface AnomalyScore {
  MaxScore: GenericDouble;
  CurrentScore: GenericDouble;
}

/** Root cause of an anomaly. */
export interface RootCause {
  Service?: string;
  Region?: string;
  LinkedAccount?: string;
  LinkedAccountName?: string;
  UsageType?: string;
}

/** An unusual cost pattern. */
export interface Anomaly {
  AnomalyId: GenericString;
  AnomalyScore: AnomalyScore;
  Impact: Impact;
  MonitorArn: GenericString;
  AnomalyStartDate?: YearMonthDay;
  AnomalyEndDate?: YearMonthDay;
  DimensionValue?: GenericString;
  RootCauses?: RootCause[];
  Feedback?: AnomalyFeedbackType;
}

/** Time period used when querying anomalies. */
export interface AnomalyDateInterval {
  StartDate: YearMonthDay;
  EndDate?: YearMonthDay;
}

/** Filter on the total impact of an anomaly. */
export interface TotalImpactFilter {
  NumericOperator: NumericOperator;
  StartValue: GenericDouble;
  EndValue?: GenericDouble;
}

/** A cost anomaly monitor. */
export interface AnomalyMonitor {
  MonitorName: GenericString;
  MonitorType: MonitorType;
  MonitorArn?: GenericString;
  CreationDate?: YearMonthDay;
  LastUpdatedDate?: YearMonthDay;
  LastEvaluatedDate?: YearMonthDay;
  MonitorDimension?: MonitorDimension;
  MonitorSpecification?: Expression;
  DimensionalValueCount?: NonNegativeInteger;
}

/** A subscriber notified about anomalies. */
export interface Subscriber {
  Address?: GenericString;
  Type?: "EMAIL" | "SNS";
  Status?: "CONFIRMED" | "DECLINED";
}

/** A cost anomaly subscription. */
export interface AnomalySubscription {
  MonitorArnList: Arn[];
  Subscribers: Subscriber[];
  Frequency: AnomalySubscriptionFrequency;
  SubscriptionName: GenericString;
  SubscriptionArn?: GenericString;
  AccountId?: GenericString;
  Threshold?: number;
  ThresholdExpression?: Expression;
}

/** A cost allocation tag with metadata. */
export interface CostAllocationTag {
  TagKey: TagKey;
  Type: CostAllocationTagType;
  Status: CostAllocationTagStatus;
}

/** Status update for one cost allocation tag. */
export interface CostAllocationTagStatusEntry {
  TagKey: TagKey;
  Status: CostAllocationTagStatus;
}

/** Error updating one cost allocation tag. */
export interface UpdateCostAllocationTagsStatusError {
  TagKey?: TagKey;
  Code?: GenericString;
  Message?: GenericString;
}

/** A cost category rule. */
export interface CostCategoryRule {
  Value?: CostCategoryValue;
  Rule?: Expression;
  InheritedValue?: {
    DimensionName?: "LINKED_ACCOUNT_NAME" | "TAG";
    DimensionKey?: GenericString;
  };
  Type?: "REGULAR" | "INHERITED_VALUE";
}

/** Parameter of a split charge rule. */
export interface CostCategorySplitChargeRuleParameter {
  Type: "ALLOCATION_PERCENTAGES";
  Values: GenericString[];
}

/** Split charge rule of a cost category. */
export interface CostCategorySplitChargeRule {
  Source: GenericString;
  Targets: GenericString[];
  Method: "FIXED" | "PROPORTIONAL" | "EVEN";
  Parameters?: CostCategorySplitChargeRuleParameter[];
}

/** Processing status of a cost category. */
export interface CostCategoryProcessingStatus {
  Component?: CostCategoryStatusComponent;
  Status?: CostCategoryStatus;
}

/** Full cost category definition. */
export interface CostCategory {
  CostCategoryArn: Arn;
  EffectiveStart: ZonedDateTime;
  Name: CostCategoryName;
  RuleVersion: CostCategoryRuleVersion;
  Rules: CostCategoryRule[];
  EffectiveEnd?: ZonedDateTime;
  SplitChargeRules?: CostCategorySplitChargeRule[];
  ProcessingStatus?: CostCategoryProcessingStatus[];
  DefaultValue?: CostCategoryValue;
}

/** Reference to a cost category. */
export interface CostCategoryReference {
  CostCategoryArn?: Arn;
  Name?: CostCategoryName;
  EffectiveStart?: ZonedDateTime;
  EffectiveEnd?: ZonedDateTime;
  NumberOfRules?: NonNegativeInteger;
  ProcessingStatus?: CostCategoryProcessingStatus[];
  Values?: CostCategoryValue[];
  DefaultValue?: CostCategoryValue;
}

/** Generation summary of a Savings Plans recommendation run. */
export interface GenerationSummary {
  RecommendationId?: string;
  GenerationStatus?: GenerationStatus;
  GenerationStartedTime?: ZonedDateTime;
  GenerationCompletionTime?: ZonedDateTime;
  EstimatedCompletionTime?: ZonedDateTime;
}

/** Hourly metrics for a recommendation detail. */
export interface RecommendationDetailHourlyMetrics {
  StartTime?: ZonedDateTime;
  EstimatedOnDemandCost?: GenericString;
  CurrentCoverage?: GenericString;
  EstimatedCoverage?: GenericString;
  EstimatedNewCommitmentUtilization?: GenericString;
}

/** Detailed data for one Savings Plans recommendation. */
export interface RecommendationDetailData {
  AccountScope?: AccountScope;
  LookbackPeriodInDays?: LookbackPeriodInDays;
  SavingsPlansType?: SupportedSavingsPlansType;
  TermInYears?: TermInYears;
  PaymentOption?: PaymentOption;
  AccountId?: GenericString;
  CurrencyCode?: GenericString;
  InstanceFamily?: GenericString;
  Region?: GenericString;
  OfferingId?: GenericString;
  GenerationTimestamp?: ZonedDateTime;
  LatestUsageTimestamp?: ZonedDateTime;
  CurrentAverageHourlyOnDemandSpend?: GenericString;
  CurrentMaximumHourlyOnDemandSpend?: GenericString;
  CurrentMinimumHourlyOnDemandSpend?: GenericString;
  EstimatedAverageUtilization?: GenericString;
  EstimatedMonthlySavingsAmount?: GenericString;
  EstimatedOnDemandCost?: GenericString;
  EstimatedOnDemandCostWithCurrentCommitment?: GenericString;
  EstimatedROI?: GenericString;
  EstimatedSPCost?: GenericString;
  EstimatedSavingsAmount?: GenericString;
  EstimatedSavingsPercentage?: GenericString;
  ExistingHourlyCommitment?: GenericString;
  HourlyCommitmentToPurchase?: GenericString;
  UpfrontCost?: GenericString;
  CurrentAverageCoverage?: GenericString;
  EstimatedAverageCoverage?: GenericString;
  MetricsOverLookbackPeriod?: RecommendationDetailHourlyMetrics[];
}

/** Request body types, one per operation that accepts a body. */
export interface CreateAnomalyMonitorRequest extends JsonObject {
  AnomalyMonitor: AnomalyMonitor;
  ResourceTags?: ResourceTagList;
}

export interface CreateAnomalySubscriptionRequest extends JsonObject {
  AnomalySubscription: AnomalySubscription;
  ResourceTags?: ResourceTagList;
}

export interface CreateCostCategoryDefinitionRequest extends JsonObject {
  Name: CostCategoryName;
  RuleVersion: CostCategoryRuleVersion;
  Rules: CostCategoryRule[];
  EffectiveStart?: ZonedDateTime;
  DefaultValue?: CostCategoryValue;
  SplitChargeRules?: CostCategorySplitChargeRule[];
  ResourceTags?: ResourceTagList;
}

export interface DeleteAnomalyMonitorRequest extends JsonObject {
  MonitorArn: GenericString;
}

export interface DeleteAnomalySubscriptionRequest extends JsonObject {
  SubscriptionArn: GenericString;
}

export interface DeleteCostCategoryDefinitionRequest extends JsonObject {
  CostCategoryArn: Arn;
}

export interface DescribeCostCategoryDefinitionRequest extends JsonObject {
  CostCategoryArn: Arn;
  EffectiveOn?: ZonedDateTime;
}

export interface GetAnomaliesRequest extends JsonObject {
  DateInterval: AnomalyDateInterval;
  MonitorArn?: GenericString;
  Feedback?: AnomalyFeedbackType;
  TotalImpact?: TotalImpactFilter;
  NextPageToken?: NextPageToken;
  MaxResults?: PageSize;
}

export interface GetAnomalyMonitorsRequest extends JsonObject {
  MonitorArnList?: Arn[];
  NextPageToken?: NextPageToken;
  MaxResults?: PageSize;
}

export interface GetAnomalySubscriptionsRequest extends JsonObject {
  SubscriptionArnList?: Arn[];
  MonitorArn?: GenericString;
  NextPageToken?: NextPageToken;
  MaxResults?: PageSize;
}

export interface GetCostAndUsageRequest extends JsonObject {
  TimePeriod: DateInterval;
  Granularity: Granularity;
  Metrics: string[];
  Filter?: Expression;
  GroupBy?: GroupDefinition[];
  NextPageToken?: NextPageToken;
}

export interface GetCostAndUsageWithResourcesRequest extends JsonObject {
  TimePeriod: DateInterval;
  Granularity: Granularity;
  Filter: Expression;
  Metrics?: string[];
  GroupBy?: GroupDefinition[];
  NextPageToken?: NextPageToken;
}

export interface GetCostCategoriesRequest extends JsonObject {
  TimePeriod: DateInterval;
  SearchString?: SearchString;
  CostCategoryName?: CostCategoryName;
  Filter?: Expression;
  SortBy?: SortDefinition[];
  MaxResults?: MaxResults;
  NextPageToken?: NextPageToken;
}

export interface GetCostForecastRequest extends JsonObject {
  TimePeriod: DateInterval;
  Metric: Metric;
  Granularity: Granularity;
  Filter?: Expression;
  PredictionIntervalLevel?: number;
}

export interface GetDimensionValuesRequest extends JsonObject {
  TimePeriod: DateInterval;
  Dimension: Dimension;
  SearchString?: SearchString;
  Context?: Context;
  Filter?: Expression;
  SortBy?: SortDefinition[];
  MaxResults?: MaxResults;
  NextPageToken?: NextPageToken;
}

export interface GetReservationCoverageRequest extends JsonObject {
  TimePeriod: DateInterval;
  GroupBy?: GroupDefinition[];
  Granularity?: Granularity;
  Filter?: Expression;
  Metrics?: string[];
  NextPageToken?: NextPageToken;
  SortBy?: SortDefinition;
  MaxResults?: MaxResults;
}

export interface GetReservationPurchaseRecommendationRequest extends JsonObject {
  Service: GenericString;
  AccountId?: GenericString;
  Filter?: Expression;
  AccountScope?: AccountScope;
  LookbackPeriodInDays?: LookbackPeriodInDays;
  TermInYears?: TermInYears;
  PaymentOption?: PaymentOption;
  ServiceSpecification?: JsonObject;
  PageSize?: NonNegativeInteger;
  NextPageToken?: NextPageToken;
}

export interface GetReservationUtilizationRequest extends JsonObject {
  TimePeriod: DateInterval;
  GroupBy?: GroupDefinition[];
  Granularity?: Granularity;
  Filter?: Expression;
  SortBy?: SortDefinition;
  NextPageToken?: NextPageToken;
  MaxResults?: MaxResults;
}

export interface GetRightsizingRecommendationRequest extends JsonObject {
  Service: GenericString;
  Filter?: Expression;
  Configuration?: {
    RecommendationTarget: RecommendationTarget;
    BenefitsConsidered: boolean;
  };
  PageSize?: NonNegativeInteger;
  NextPageToken?: NextPageToken;
}

export interface GetSavingsPlanPurchaseRecommendationDetailsRequest extends JsonObject {
  RecommendationDetailId: string;
}

export interface GetSavingsPlansCoverageRequest extends JsonObject {
  TimePeriod: DateInterval;
  GroupBy?: GroupDefinition[];
  Granularity?: Granularity;
  Filter?: Expression;
  Metrics?: string[];
  NextToken?: NextPageToken;
  MaxResults?: MaxResults;
  SortBy?: SortDefinition;
}

export interface GetSavingsPlansPurchaseRecommendationRequest extends JsonObject {
  SavingsPlansType: SupportedSavingsPlansType;
  TermInYears: TermInYears;
  PaymentOption: PaymentOption;
  LookbackPeriodInDays: LookbackPeriodInDays;
  AccountScope?: AccountScope;
  NextPageToken?: NextPageToken;
  PageSize?: NonNegativeInteger;
  Filter?: Expression;
}

export interface GetSavingsPlansUtilizationRequest extends JsonObject {
  TimePeriod: DateInterval;
  Granularity?: Granularity;
  Filter?: Expression;
  SortBy?: SortDefinition;
}

export interface GetSavingsPlansUtilizationDetailsRequest extends JsonObject {
  TimePeriod: DateInterval;
  Filter?: Expression;
  DataType?: SavingsPlansDataType[];
  NextToken?: NextPageToken;
  MaxResults?: MaxResults;
  SortBy?: SortDefinition;
}

export interface GetTagsRequest extends JsonObject {
  TimePeriod: DateInterval;
  SearchString?: SearchString;
  TagKey?: TagKey;
  Filter?: Expression;
  SortBy?: SortDefinition[];
  MaxResults?: MaxResults;
  NextPageToken?: NextPageToken;
}

export interface GetUsageForecastRequest extends JsonObject {
  TimePeriod: DateInterval;
  Metric: Metric;
  Granularity: Granularity;
  Filter?: Expression;
  PredictionIntervalLevel?: number;
}

export interface ListCostAllocationTagsRequest extends JsonObject {
  Status?: CostAllocationTagStatus;
  TagKeys?: TagKey[];
  Type?: CostAllocationTagType;
  NextToken?: NextPageToken;
  MaxResults?: number;
}

export interface ListCostCategoryDefinitionsRequest extends JsonObject {
  EffectiveOn?: ZonedDateTime;
  NextToken?: NextPageToken;
  MaxResults?: number;
}

export interface ListSavingsPlansPurchaseRecommendationGenerationRequest extends JsonObject {
  GenerationStatus?: GenerationStatus;
  RecommendationIds?: string[];
  PageSize?: NonNegativeInteger;
  NextPageToken?: NextPageToken;
}

export interface ListTagsForResourceRequest extends JsonObject {
  ResourceArn: Arn;
}

export interface ProvideAnomalyFeedbackRequest extends JsonObject {
  AnomalyId: GenericString;
  Feedback: AnomalyFeedbackType;
}

export interface StartSavingsPlansPurchaseRecommendationGenerationRequest extends JsonObject {
  [key: string]: never;
}

export interface TagResourceRequest extends JsonObject {
  ResourceArn: Arn;
  ResourceTags: ResourceTagList;
}

export interface UntagResourceRequest extends JsonObject {
  ResourceArn: Arn;
  ResourceTagKeys: string[];
}

export interface UpdateAnomalyMonitorRequest extends JsonObject {
  MonitorArn: GenericString;
  MonitorName?: GenericString;
}

export interface UpdateAnomalySubscriptionRequest extends JsonObject {
  SubscriptionArn: GenericString;
  Threshold?: number;
  Frequency?: AnomalySubscriptionFrequency;
  MonitorArnList?: Arn[];
  Subscribers?: Subscriber[];
  SubscriptionName?: GenericString;
  ThresholdExpression?: Expression;
}

export interface UpdateCostAllocationTagsStatusRequest extends JsonObject {
  CostAllocationTagsStatus: CostAllocationTagStatusEntry[];
}

export interface UpdateCostCategoryDefinitionRequest extends JsonObject {
  CostCategoryArn: Arn;
  RuleVersion: CostCategoryRuleVersion;
  Rules: CostCategoryRule[];
  EffectiveStart?: ZonedDateTime;
  DefaultValue?: CostCategoryValue;
  SplitChargeRules?: CostCategorySplitChargeRule[];
}

/** Response bodies, one per operation that returns typed data. */
export interface OperationResponse extends JsonObject {
  Anomalies?: Anomaly[];
  AnomalyMonitors?: AnomalyMonitor[];
  AnomalySubscriptions?: AnomalySubscription[];
  AnomalyId?: GenericString;
  MonitorArn?: GenericString;
  SubscriptionArn?: GenericString;
  CostCategoryArn?: Arn;
  CostCategory?: CostCategory;
  CostCategoryNames?: CostCategoryName[];
  CostCategoryValues?: CostCategoryValue[];
  CostCategoryReferences?: CostCategoryReference[];
  CostAllocationTags?: CostAllocationTag[];
  EffectiveStart?: ZonedDateTime;
  EffectiveEnd?: ZonedDateTime;
  NextPageToken?: NextPageToken;
  NextToken?: NextPageToken;
  ReturnSize?: PageSize;
  TotalSize?: PageSize;
  Tags?: Entity[];
  ResourceTags?: ResourceTagList;
  Errors?: UpdateCostAllocationTagsStatusError[];
  RecommendationId?: string;
  GenerationStartedTime?: ZonedDateTime;
  EstimatedCompletionTime?: ZonedDateTime;
  RecommendationDetailId?: string;
  RecommendationDetailData?: RecommendationDetailData;
  GenerationSummaryList?: GenerationSummary[];
  GroupDefinitions?: GroupDefinition[];
  ResultsByTime?: ResultByTime[];
  DimensionValues?: DimensionValuesWithAttributes[];
  DimensionValueAttributes?: DimensionValuesWithAttributes[];
  CoveragesByTime?: JsonObject[];
  UtilizationsByTime?: JsonObject[];
  SavingsPlansCoverages?: JsonObject[];
  SavingsPlansUtilizationsByTime?: JsonObject[];
  SavingsPlansUtilizationDetails?: JsonObject[];
  Recommendations?: JsonObject[];
  RightsizingRecommendations?: JsonObject[];
  SavingsPlansPurchaseRecommendation?: JsonObject;
  Total?: JsonObject;
  TimePeriod?: DateInterval;
  Metadata?: JsonObject;
  Summary?: JsonObject;
  Configuration?: JsonObject;
  ForecastResultsByTime?: ForecastResult[];
}

/** Result of an operation whose OpenAPI response carries no body. */
export type EmptyResult = JsonObject;

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "CreateAnomalyMonitor",
  "CreateAnomalySubscription",
  "CreateCostCategoryDefinition",
  "DeleteAnomalyMonitor",
  "DeleteAnomalySubscription",
  "DeleteCostCategoryDefinition",
  "DescribeCostCategoryDefinition",
  "GetAnomalies",
  "GetAnomalyMonitors",
  "GetAnomalySubscriptions",
  "GetCostAndUsage",
  "GetCostAndUsageWithResources",
  "GetCostCategories",
  "GetCostForecast",
  "GetDimensionValues",
  "GetReservationCoverage",
  "GetReservationPurchaseRecommendation",
  "GetReservationUtilization",
  "GetRightsizingRecommendation",
  "GetSavingsPlanPurchaseRecommendationDetails",
  "GetSavingsPlansCoverage",
  "GetSavingsPlansPurchaseRecommendation",
  "GetSavingsPlansUtilization",
  "GetSavingsPlansUtilizationDetails",
  "GetTags",
  "GetUsageForecast",
  "ListCostAllocationTags",
  "ListCostCategoryDefinitions",
  "ListSavingsPlansPurchaseRecommendationGeneration",
  "ListTagsForResource",
  "ProvideAnomalyFeedback",
  "StartSavingsPlansPurchaseRecommendationGeneration",
  "TagResource",
  "UntagResource",
  "UpdateAnomalyMonitor",
  "UpdateAnomalySubscription",
  "UpdateCostAllocationTagsStatus",
  "UpdateCostCategoryDefinition",
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`,
  operationId,
}));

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

/** Upper bound on any single backoff so a hostile Retry-After cannot stall a run. */
const MAX_BACKOFF_MS = 2000;

function retryAfterMs(header: string | null): number | undefined {
  if (header === null) {
    return undefined;
  }
  const trimmed = header.trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, MAX_BACKOFF_MS);
  }
  const at = Date.parse(trimmed);
  if (Number.isNaN(at)) {
    return undefined;
  }
  return Math.min(Math.max(at - Date.now(), 0), MAX_BACKOFF_MS);
}

function backoffMs(attempt: number, baseDelayMs: number, hinted: number | undefined): number {
  if (hinted !== undefined) {
    return hinted;
  }
  return Math.min(baseDelayMs * (attempt + 1), MAX_BACKOFF_MS);
}

/**
 * Client for AWS Cost Explorer Service.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff, header and
 * payload hardening) live in one place so each endpoint method stays a thin,
 * typed wrapper.
 */
export class CostExplorerClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly retryBaseDelayMs: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: CostExplorerClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    if (!/^[a-z0-9-]+$/.test(region)) {
      throw new UnsafeInputError("Refusing to use an invalid region");
    }
    this.baseUrl = assertSafeBaseUrl(config.baseUrl ?? `https://ce.${region}.amazonaws.com`);
    this.defaultHeaders = {
      "Content-Type": "application/x-amz-json-1.1",
      Accept: "application/json",
      ...sanitizeHeaders(config.headers ?? {}),
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.retryBaseDelayMs = 50;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Path of one operation, including its `X-Amz-Target` selector. */
  operationPath(operationId: OperationId): string {
    return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
  }

  private async invoke<T>(
    operationId: OperationId,
    body: JsonObject | undefined,
    options?: RequestOptions,
    query?: Record<string, string | number | undefined>
  ): Promise<T> {
    const path = appendQuery(this.operationPath(operationId), query ?? {});
    const url = this.buildUrl(path);
    const payload =
      body === undefined ? undefined : JSON.stringify(stripUnsafeKeys(body) as JsonObject);
    const extraHeaders = sanitizeHeaders(options?.headers ?? {});
    const external = options?.signal ?? this.signal;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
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
        for (const [key, value] of Object.entries(extraHeaders)) {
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
          return parsed as T;
        }
        const hinted = retryAfterMs(response.headers.get("Retry-After"));
        const retryable = RETRYABLE_STATUS.has(response.status);
        const error = new CostExplorerApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed),
          { retryable, retryAfterMs: hinted }
        );
        if (retryable && attempt < this.maxRetries && external?.aborted !== true) {
          await sleep(backoffMs(attempt, this.retryBaseDelayMs, hinted));
          continue;
        }
        throw error;
      } catch (error) {
        if (error instanceof CostExplorerApiError) {
          throw error;
        }
        if (error instanceof UnsafeInputError || external?.aborted === true) {
          throw error;
        }
        const transportError = new CostExplorerApiError(
          timedOut
            ? `Request for ${operationId} timed out after ${this.timeoutMs}ms`
            : `Transport failure for ${operationId}: ${error instanceof Error ? error.message : String(error)}`,
          0,
          undefined,
          undefined,
          { retryable: true, timedOut }
        );
        if (attempt < this.maxRetries) {
          const hinted = timedOut ? undefined : retryAfterMs(null);
          await sleep(backoffMs(attempt, this.retryBaseDelayMs, hinted));
          continue;
        }
        throw transportError;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw new CostExplorerApiError(`Request for ${operationId} exhausted its retries`, 0, undefined);
  }

  /** Creates a cost anomaly monitor. */
  createAnomalyMonitor(body: CreateAnomalyMonitorRequest, options?: RequestOptions): Promise<OperationResponse> {
    return this.invoke<OperationResponse>("CreateAnomalyMonitor", body, options);
  }

  /** Adds an alert subscription to a cost anomaly monitor. */
  createAnomalySubscription(body: CreateAnomalySubscriptionRequest, options?: RequestOptions): Promise<OperationResponse> {
    return this.invoke<OperationResponse>("CreateAnomalySubscription", body, options);
  }

  /** Creates a new Cost Category. */
  createCostCategoryDefinition(body: CreateCostCategoryDefinitionRequest, options?: RequestOptions): Promise<OperationResponse> {
    return this.invoke<OperationResponse>("CreateCostCategoryDefinition", body, options);
  }

  /** Deletes a cost anomaly monitor. */
  deleteAnomalyMonitor(body: DeleteAnomalyMonitorRequest, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DeleteAnomalyMonitor", body, options);
  }

  /** Deletes a cost anomaly subscription. */
  deleteAnomalySubscription(body: DeleteAnomalySubscriptionRequest, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DeleteAnomalySubscription", body, options);
  }

  /** Deletes a Cost Category. */
  deleteCostCategoryDefinition(body: DeleteCostCategoryDefinitionRequest, options?: RequestOptions): Promise<OperationResponse> {
    return this.invoke<OperationResponse>("DeleteCostCategoryDefinition", body, options);
  }

  /** Returns the definition of an existing Cost Category. */
  describeCostCategoryDefinition(body: DescribeCostCategoryDefinitionRequest, options?: RequestOptions): Promise<OperationResponse> {
    return this.invoke<OperationResponse>("DescribeCostCategoryDefinition", body, options);
  }

  /** Retrieves cost anomalies detected during a time period. */
  getAnomalies(body: GetAnomaliesRequest, options?: RequestOptions): Promise<OperationResponse> {
    return this.invoke<OperationResponse>("GetAnomalies", body, options);
  }

  /** Retrieves cost anomaly monitor definitions. */
  getAnomalyMonitors(body: GetAnomalyMonitorsRequest = {}, options?: RequestOptions): Promise<OperationResponse> {
    return this.invoke<OperationResponse>("GetAnomalyMonitors", body, options);
  }

  /** Retrieves cost anomaly subscription objects. */
  getAnomalySubscriptions(body: GetAnomalySubscriptionsRequest = {}, options?: RequestOptions): Promise<OperationResponse> {
    return this.invoke<OperationResponse>("GetAnomalySubscriptions", body, options);
  }

  /** Retrieves cost and usage metrics for a time period. */
  getCostAndUsage(body: GetCostAndUsageRequest, options?: RequestOptions): Promise<OperationResponse> {
    return this.invoke<OperationResponse>("GetCostAndUsage", body, options);
  }

  /** Retrieves cost and usage metrics with resource identifiers. */
  getCostAndUsageWithResources(body: GetCostAndUsageWithResourcesRequest, options?: RequestOptions): Promise<OperationResponse> {
    return this.invoke<OperationResponse>("GetCostAndUsageWithResources", body, options);
  }

  /** Retrieves cost category names and values incurred in a time period. */
  getCostCategories(body: GetCostCategoriesRequest, options?: RequestOptions): Promise<OperationResponse> {
    return this.invoke<OperationResponse>("GetCostCategories", body, options);
  }

  /** Retrieves a forecast of how much you will spend over a time period. */
  getCostForecast(body: GetCostForecastRequest, options?: RequestOptions): Promise<OperationResponse> {
    return this.invoke<OperationResponse>("GetCostForecast", body, options);
  }

  /** Retrieves available filter values for a dimension over a time period. */
  getDimensionValues(body: GetDimensionValuesRequest, options?: RequestOptions): Promise<OperationResponse> {
    return this.invoke<OperationResponse>("GetDimensionValues", body, options);
  }

  /** Retrieves reservation coverage for your account. */
  getReservationCoverage(body: GetReservationCoverageRequest, options?: RequestOptions): Promise<OperationResponse> {
    return this.invoke<OperationResponse>("GetReservationCoverage", body, options);
  }

  /** Gets recommendations for reservation purchases. */
  getReservationPurchaseRecommendation(body: GetReservationPurchaseRecommendationRequest, options?: RequestOptions): Promise<OperationResponse> {
    return this.invoke<OperationResponse>("GetReservationPurchaseRecommendation", body, options);
  }

  /** Retrieves reservation utilization for your account. */
  getReservationUtilization(body: GetReservationUtilizationRequest, options?: RequestOptions): Promise<OperationResponse> {
    return this.invoke<OperationResponse>("GetReservationUtilization", body, options);
  }

  /** Creates rightsizing recommendations for idle or underutilized instances. */
  getRightsizingRecommendation(body: GetRightsizingRecommendationRequest, options?: RequestOptions): Promise<OperationResponse> {
    return this.invoke<OperationResponse>("GetRightsizingRecommendation", body, options);
  }

  /** Retrieves details for a Savings Plan recommendation. */
  getSavingsPlanPurchaseRecommendationDetails(body: GetSavingsPlanPurchaseRecommendationDetailsRequest, options?: RequestOptions): Promise<OperationResponse> {
    return this.invoke<OperationResponse>("GetSavingsPlanPurchaseRecommendationDetails", body, options);
  }

  /** Retrieves Savings Plans coverage for your account. */
  getSavingsPlansCoverage(body: GetSavingsPlansCoverageRequest, options?: RequestOptions): Promise<OperationResponse> {
    return this.invoke<OperationResponse>("GetSavingsPlansCoverage", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Retrieves Savings Plans purchase recommendations. */
  getSavingsPlansPurchaseRecommendation(body: GetSavingsPlansPurchaseRecommendationRequest, options?: RequestOptions): Promise<OperationResponse> {
    return this.invoke<OperationResponse>("GetSavingsPlansPurchaseRecommendation", body, options);
  }

  /** Retrieves Savings Plans utilization for your account. */
  getSavingsPlansUtilization(body: GetSavingsPlansUtilizationRequest, options?: RequestOptions): Promise<OperationResponse> {
    return this.invoke<OperationResponse>("GetSavingsPlansUtilization", body, options);
  }

  /** Retrieves Savings Plans utilization details for your account. */
  getSavingsPlansUtilizationDetails(body: GetSavingsPlansUtilizationDetailsRequest, options?: RequestOptions): Promise<OperationResponse> {
    return this.invoke<OperationResponse>("GetSavingsPlansUtilizationDetails", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Queries available tag keys and values for a time period. */
  getTags(body: GetTagsRequest, options?: RequestOptions): Promise<OperationResponse> {
    return this.invoke<OperationResponse>("GetTags", body, options);
  }

  /** Retrieves a forecast of how much you will use over a time period. */
  getUsageForecast(body: GetUsageForecastRequest, options?: RequestOptions): Promise<OperationResponse> {
    return this.invoke<OperationResponse>("GetUsageForecast", body, options);
  }

  /** Lists cost allocation tags. */
  listCostAllocationTags(body: ListCostAllocationTagsRequest = {}, options?: RequestOptions): Promise<OperationResponse> {
    return this.invoke<OperationResponse>("ListCostAllocationTags", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Lists all Cost Categories defined in the account. */
  listCostCategoryDefinitions(body: ListCostCategoryDefinitionsRequest = {}, options?: RequestOptions): Promise<OperationResponse> {
    return this.invoke<OperationResponse>("ListCostCategoryDefinitions", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Lists historical Savings Plans recommendation generations. */
  listSavingsPlansPurchaseRecommendationGeneration(body: ListSavingsPlansPurchaseRecommendationGenerationRequest = {}, options?: RequestOptions): Promise<OperationResponse> {
    return this.invoke<OperationResponse>("ListSavingsPlansPurchaseRecommendationGeneration", body, options);
  }

  /** Lists resource tags for a resource ARN. */
  listTagsForResource(body: ListTagsForResourceRequest, options?: RequestOptions): Promise<OperationResponse> {
    return this.invoke<OperationResponse>("ListTagsForResource", body, options);
  }

  /** Modifies the feedback property of a cost anomaly. */
  provideAnomalyFeedback(body: ProvideAnomalyFeedbackRequest, options?: RequestOptions): Promise<OperationResponse> {
    return this.invoke<OperationResponse>("ProvideAnomalyFeedback", body, options);
  }

  /** Requests a fresh Savings Plans recommendation generation. */
  startSavingsPlansPurchaseRecommendationGeneration(body: StartSavingsPlansPurchaseRecommendationGenerationRequest = {}, options?: RequestOptions): Promise<OperationResponse> {
    return this.invoke<OperationResponse>("StartSavingsPlansPurchaseRecommendationGeneration", body, options);
  }

  /** Adds tags to a resource. */
  tagResource(body: TagResourceRequest, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("TagResource", body, options);
  }

  /** Removes tags from a resource. */
  untagResource(body: UntagResourceRequest, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("UntagResource", body, options);
  }

  /** Updates an existing cost anomaly monitor. */
  updateAnomalyMonitor(body: UpdateAnomalyMonitorRequest, options?: RequestOptions): Promise<OperationResponse> {
    return this.invoke<OperationResponse>("UpdateAnomalyMonitor", body, options);
  }

  /** Updates an existing cost anomaly subscription. */
  updateAnomalySubscription(body: UpdateAnomalySubscriptionRequest, options?: RequestOptions): Promise<OperationResponse> {
    return this.invoke<OperationResponse>("UpdateAnomalySubscription", body, options);
  }

  /** Updates status for cost allocation tags in bulk. */
  updateCostAllocationTagsStatus(body: UpdateCostAllocationTagsStatusRequest, options?: RequestOptions): Promise<OperationResponse> {
    return this.invoke<OperationResponse>("UpdateCostAllocationTagsStatus", body, options);
  }

  /** Updates an existing Cost Category. */
  updateCostCategoryDefinition(body: UpdateCostCategoryDefinitionRequest, options?: RequestOptions): Promise<OperationResponse> {
    return this.invoke<OperationResponse>("UpdateCostCategoryDefinition", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: CostExplorerClientConfig = {}): CostExplorerClient {
  return new CostExplorerClient(config);
}
