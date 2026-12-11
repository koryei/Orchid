/**
 * Zero-dependency TypeScript SDK for the AWS Billing Conductor API (2021-07-30).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation talks to
 * `billingconductor.{region}.amazonaws.com`, matching the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-billingconductor-2021-07-30-openapi.json`.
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

/** One row of the service operation table. */
export interface OperationSpec extends EndpointSpec {
  readonly pathParams: readonly string[];
  readonly queryParams: readonly string[];
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link BillingConductorClient}. */
export interface BillingConductorClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  /** Supplies a short-lived bearer/security token; concurrent callers share one refresh. */
  tokenProvider?: (staleToken?: string) => Promise<string>;
  /** Header the token is written to. Defaults to `Authorization`. */
  authHeader?: string;
}

/** Error thrown for every non-2xx response. */
export class BillingConductorApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "BillingConductorApiError";
    this.status = status;
    this.body = body;
  }
}

/** Query values accepted by the paginated operations. */
export type QueryValue = string | number | readonly string[] | undefined;

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://billingconductor.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** 12 digit AWS account identifier. */
export type AccountId = string;
/** Billing period formatted as `YYYY-MM`. */
export type BillingPeriod = string;
/** Opaque pagination token. */
export type Token = string;
/** Amazon Resource Name of any Billing Conductor resource. */
export type ResourceArn = string;
/** Amazon Resource Name of a billing group. */
export type BillingGroupArn = string;
/** Amazon Resource Name of a pricing plan. */
export type PricingPlanArn = string;
/** Amazon Resource Name of a pricing rule. */
export type PricingRuleArn = string;
/** Amazon Resource Name of a custom line item. */
export type CustomLineItemArn = string;
/** Fully qualified pricing plan ARN. */
export type PricingPlanFullArn = string;
/** Tag key/value map attached to a resource. */
export type TagMap = Record<string, string>;

/** Status of a billing group. */
export type BillingGroupStatus = "ACTIVE" | "PRIMARY_ACCOUNT_MISSING";
/** Scope a pricing rule applies to. */
export type PricingRuleScope = "GLOBAL" | "SERVICE" | "BILLING_ENTITY" | "SKU";
/** Kind of modifier a pricing rule applies. */
export type PricingRuleType = "MARKUP" | "DISCOUNT" | "TIERING";
/** Whether a custom line item is a fee or a credit. */
export type CustomLineItemType = "CREDIT" | "FEE";
/** Currency of a custom line item charge. */
export type CurrencyCode = "USD" | "CNY";
/** Relationship between a custom line item and a resource. */
export type CustomLineItemRelationship = "PARENT" | "CHILD";
/** Reason a resource association failed. */
export type AssociateResourceErrorReason =
  | "INVALID_ARN"
  | "SERVICE_LIMIT_EXCEEDED"
  | "ILLEGAL_CUSTOMLINEITEM"
  | "INTERNAL_SERVER_EXCEPTION"
  | "INVALID_BILLING_PERIOD_RANGE";

/** Billing period window a mutation applies to. */
export interface CustomLineItemBillingPeriodRange {
  InclusiveStartBillingPeriod: BillingPeriod;
  ExclusiveEndBillingPeriod?: BillingPeriod;
}

/** Preferences used to compute charges for a billing group. */
export interface ComputationPreference {
  PricingPlanArn: PricingPlanFullArn;
}

/** Accounts grouped under a billing group. */
export interface AccountGrouping {
  LinkedAccountIds: AccountId[];
  AutoAssociate?: boolean;
}

/** Account grouping flags reported for an existing billing group. */
export interface ListBillingGroupAccountGrouping {
  AutoAssociate?: boolean;
}

/** Free tier configuration of a tiering rule. */
export interface FreeTierConfig {
  Activated: boolean;
}

/** Tiering configuration of a pricing rule. */
export interface Tiering {
  FreeTier: FreeTierConfig;
}

/** Charge details shared by custom line item reads and writes. */
export interface ListCustomLineItemChargeDetails {
  Flat?: { ChargeValue?: number };
  Percentage?: { PercentageValue?: number };
  Type: CustomLineItemType;
}

/** Charge details supplied when creating a custom line item. */
export interface CustomLineItemChargeDetails {
  Flat?: { ChargeValue: number };
  Percentage?: { PercentageValue: number; AssociatedValues?: string[] };
  Type: CustomLineItemType;
}

/** Charge details supplied when updating a custom line item. */
export interface UpdateCustomLineItemChargeDetails {
  Flat?: { ChargeValue: number };
  Percentage?: { PercentageValue: number };
}

/** A linked account together with its billing group. */
export interface AccountAssociationsListElement {
  AccountId?: AccountId;
  BillingGroupArn?: BillingGroupArn;
  AccountName?: string;
  AccountEmail?: string;
}

/** Filter applied to {@link BillingConductorClient.listAccountAssociations}. */
export interface ListAccountAssociationsFilter {
  Association?: string;
  AccountId?: AccountId;
  AccountIds?: AccountId[];
}

/** Cost report row for one billing group. */
export interface BillingGroupCostReportElement {
  Arn?: BillingGroupArn;
  AWSCost?: string;
  ProformaCost?: string;
  Margin?: string;
  MarginPercentage?: string;
  Currency?: string;
}

/** Filter applied to {@link BillingConductorClient.listBillingGroupCostReports}. */
export interface ListBillingGroupCostReportsFilter {
  BillingGroupArns?: BillingGroupArn[];
}

/** Billing group summary row. */
export interface BillingGroupListElement {
  Name?: string;
  Arn?: BillingGroupArn;
  Description?: string;
  PrimaryAccountId?: AccountId;
  ComputationPreference?: ComputationPreference;
  Size?: number;
  CreationTime?: number;
  LastModifiedTime?: number;
  Status?: BillingGroupStatus;
  StatusReason?: string;
  AccountGrouping?: ListBillingGroupAccountGrouping;
}

/** Filter applied to {@link BillingConductorClient.listBillingGroups}. */
export interface ListBillingGroupsFilter {
  Arns?: BillingGroupArn[];
  PricingPlan?: PricingPlanFullArn;
  Statuses?: BillingGroupStatus[];
  AutoAssociate?: boolean;
}

/** Filter applied when listing custom line item versions. */
export interface ListCustomLineItemVersionsFilter {
  BillingPeriodRange?: { StartBillingPeriod?: BillingPeriod; EndBillingPeriod?: BillingPeriod };
}

/** Custom line item version row. */
export interface CustomLineItemVersionListElement {
  Name?: string;
  ChargeDetails?: ListCustomLineItemChargeDetails;
  CurrencyCode?: CurrencyCode;
  Description?: string;
  ProductCode?: string;
  BillingGroupArn?: BillingGroupArn;
  CreationTime?: number;
  LastModifiedTime?: number;
  AssociationSize?: number;
  StartBillingPeriod?: BillingPeriod;
  EndBillingPeriod?: BillingPeriod;
  Arn?: CustomLineItemArn;
  StartTime?: number;
}

/** Filter applied to {@link BillingConductorClient.listCustomLineItems}. */
export interface ListCustomLineItemsFilter {
  Names?: string[];
  BillingGroups?: BillingGroupArn[];
  Arns?: CustomLineItemArn[];
}

/** Custom line item summary row. */
export interface CustomLineItemListElement {
  Arn?: CustomLineItemArn;
  Name?: string;
  ChargeDetails?: ListCustomLineItemChargeDetails;
  CurrencyCode?: CurrencyCode;
  Description?: string;
  ProductCode?: string;
  BillingGroupArn?: BillingGroupArn;
  CreationTime?: number;
  LastModifiedTime?: number;
  AssociationSize?: number;
}

/** Filter applied to {@link BillingConductorClient.listPricingPlans}. */
export interface ListPricingPlansFilter {
  Arns?: PricingPlanArn[];
}

/** Pricing plan summary row. */
export interface PricingPlanListElement {
  Name?: string;
  Arn?: PricingPlanArn;
  Description?: string;
  Size?: number;
  CreationTime?: number;
  LastModifiedTime?: number;
}

/** Filter applied to {@link BillingConductorClient.listPricingRules}. */
export interface ListPricingRulesFilter {
  Arns?: PricingRuleArn[];
}

/** Pricing rule summary row. */
export interface PricingRuleListElement {
  Name?: string;
  Arn?: PricingRuleArn;
  Description?: string;
  Scope?: PricingRuleScope;
  Type?: PricingRuleType;
  ModifierPercentage?: number;
  Service?: string;
  AssociatedPricingPlanCount?: number;
  CreationTime?: number;
  LastModifiedTime?: number;
  BillingEntity?: string;
  Tiering?: Tiering;
  UsageType?: string;
  Operation?: string;
}

/** Filter applied to resource association listings. */
export interface ListResourcesAssociatedToCustomLineItemFilter {
  Relationship?: CustomLineItemRelationship;
}

/** Resource association row. */
export interface ListResourcesAssociatedToCustomLineItemResponseElement {
  Arn?: string;
  Relationship?: CustomLineItemRelationship;
  EndBillingPeriod?: BillingPeriod;
}

/** Error reported for a failed batch resource association. */
export interface AssociateResourceError {
  Message?: string;
  Reason?: AssociateResourceErrorReason;
}

/** Result of one resource association attempt. */
export interface AssociateResourceResponseElement {
  Arn?: string;
  Error?: AssociateResourceError;
}

/** Result of one resource disassociation attempt. */
export interface DisassociateResourceResponseElement {
  Arn?: string;
  Error?: AssociateResourceError;
}

/** Request body for {@link BillingConductorClient.associateAccounts}. */
export interface AssociateAccountsRequest extends JsonObject {
  Arn: BillingGroupArn;
  AccountIds: AccountId[];
}

/** Request body for {@link BillingConductorClient.associatePricingRules}. */
export interface AssociatePricingRulesRequest extends JsonObject {
  Arn: PricingPlanArn;
  PricingRuleArns: PricingRuleArn[];
}

/** Request body for {@link BillingConductorClient.batchAssociateResourcesToCustomLineItem}. */
export interface BatchAssociateResourcesToCustomLineItemRequest extends JsonObject {
  TargetArn: CustomLineItemArn;
  ResourceArns: string[];
  BillingPeriodRange?: CustomLineItemBillingPeriodRange;
}

/** Request body for {@link BillingConductorClient.batchDisassociateResourcesFromCustomLineItem}. */
export interface BatchDisassociateResourcesFromCustomLineItemRequest extends JsonObject {
  TargetArn: CustomLineItemArn;
  ResourceArns: string[];
  BillingPeriodRange?: CustomLineItemBillingPeriodRange;
}

/** Request body for {@link BillingConductorClient.createBillingGroup}. */
export interface CreateBillingGroupRequest extends JsonObject {
  Name: string;
  AccountGrouping: AccountGrouping;
  ComputationPreference: ComputationPreference;
  PrimaryAccountId?: AccountId;
  Description?: string;
  Tags?: TagMap;
}

/** Request body for {@link BillingConductorClient.createCustomLineItem}. */
export interface CreateCustomLineItemRequest extends JsonObject {
  Name: string;
  Description: string;
  BillingGroupArn: BillingGroupArn;
  ChargeDetails: CustomLineItemChargeDetails;
  BillingPeriodRange?: CustomLineItemBillingPeriodRange;
  Tags?: TagMap;
}

/** Request body for {@link BillingConductorClient.createPricingPlan}. */
export interface CreatePricingPlanRequest extends JsonObject {
  Name: string;
  Description?: string;
  PricingRuleArns?: PricingRuleArn[];
  Tags?: TagMap;
}

/** Tiering configuration supplied when creating a pricing rule. */
export interface CreateTieringInput {
  FreeTier: FreeTierConfig;
}

/** Request body for {@link BillingConductorClient.createPricingRule}. */
export interface CreatePricingRuleRequest extends JsonObject {
  Name: string;
  Scope: PricingRuleScope;
  Type: PricingRuleType;
  Description?: string;
  ModifierPercentage?: number;
  Service?: string;
  Tags?: TagMap;
  BillingEntity?: string;
  Tiering?: CreateTieringInput;
  UsageType?: string;
  Operation?: string;
}

/** Request body for {@link BillingConductorClient.deleteBillingGroup}. */
export interface DeleteBillingGroupRequest extends JsonObject {
  Arn: BillingGroupArn;
}

/** Request body for {@link BillingConductorClient.deleteCustomLineItem}. */
export interface DeleteCustomLineItemRequest extends JsonObject {
  Arn: CustomLineItemArn;
  BillingPeriodRange?: CustomLineItemBillingPeriodRange;
}

/** Request body for {@link BillingConductorClient.deletePricingPlan}. */
export interface DeletePricingPlanRequest extends JsonObject {
  Arn: PricingPlanArn;
}

/** Request body for {@link BillingConductorClient.deletePricingRule}. */
export interface DeletePricingRuleRequest extends JsonObject {
  Arn: PricingRuleArn;
}

/** Request body for {@link BillingConductorClient.disassociateAccounts}. */
export interface DisassociateAccountsRequest extends JsonObject {
  Arn: BillingGroupArn;
  AccountIds: AccountId[];
}

/** Request body for {@link BillingConductorClient.disassociatePricingRules}. */
export interface DisassociatePricingRulesRequest extends JsonObject {
  Arn: PricingPlanArn;
  PricingRuleArns: PricingRuleArn[];
}

/** Request body for {@link BillingConductorClient.listAccountAssociations}. */
export interface ListAccountAssociationsRequest extends JsonObject {
  BillingPeriod?: BillingPeriod;
  Filters?: ListAccountAssociationsFilter;
  NextToken?: Token;
}

/** Request body for {@link BillingConductorClient.listBillingGroupCostReports}. */
export interface ListBillingGroupCostReportsRequest extends JsonObject {
  BillingPeriod?: BillingPeriod;
  MaxResults?: number;
  NextToken?: Token;
  Filters?: ListBillingGroupCostReportsFilter;
}

/** Request body for {@link BillingConductorClient.listBillingGroups}. */
export interface ListBillingGroupsRequest extends JsonObject {
  BillingPeriod?: BillingPeriod;
  MaxResults?: number;
  NextToken?: Token;
  Filters?: ListBillingGroupsFilter;
}

/** Request body for {@link BillingConductorClient.listCustomLineItemVersions}. */
export interface ListCustomLineItemVersionsRequest extends JsonObject {
  Arn: CustomLineItemArn;
  MaxResults?: number;
  NextToken?: Token;
  Filters?: ListCustomLineItemVersionsFilter;
}

/** Request body for {@link BillingConductorClient.listCustomLineItems}. */
export interface ListCustomLineItemsRequest extends JsonObject {
  BillingPeriod?: BillingPeriod;
  MaxResults?: number;
  NextToken?: Token;
  Filters?: ListCustomLineItemsFilter;
}

/** Request body for {@link BillingConductorClient.listPricingPlans}. */
export interface ListPricingPlansRequest extends JsonObject {
  BillingPeriod?: BillingPeriod;
  Filters?: ListPricingPlansFilter;
  MaxResults?: number;
  NextToken?: Token;
}

/** Request body for {@link BillingConductorClient.listPricingPlansAssociatedWithPricingRule}. */
export interface ListPricingPlansAssociatedWithPricingRuleRequest extends JsonObject {
  PricingRuleArn: PricingRuleArn;
  BillingPeriod?: BillingPeriod;
  MaxResults?: number;
  NextToken?: Token;
}

/** Request body for {@link BillingConductorClient.listPricingRules}. */
export interface ListPricingRulesRequest extends JsonObject {
  BillingPeriod?: BillingPeriod;
  Filters?: ListPricingRulesFilter;
  MaxResults?: number;
  NextToken?: Token;
}

/** Request body for {@link BillingConductorClient.listPricingRulesAssociatedToPricingPlan}. */
export interface ListPricingRulesAssociatedToPricingPlanRequest extends JsonObject {
  PricingPlanArn: PricingPlanArn;
  BillingPeriod?: BillingPeriod;
  MaxResults?: number;
  NextToken?: Token;
}

/** Request body for {@link BillingConductorClient.listResourcesAssociatedToCustomLineItem}. */
export interface ListResourcesAssociatedToCustomLineItemRequest extends JsonObject {
  Arn: CustomLineItemArn;
  BillingPeriod?: BillingPeriod;
  MaxResults?: number;
  NextToken?: Token;
  Filters?: ListResourcesAssociatedToCustomLineItemFilter;
}

/** Request body for {@link BillingConductorClient.tagResource}. */
export interface TagResourceRequest extends JsonObject {
  Tags: TagMap;
}

/** Request body for {@link BillingConductorClient.updateBillingGroup}. */
export interface UpdateBillingGroupRequest extends JsonObject {
  Arn: BillingGroupArn;
  Name?: string;
  Status?: BillingGroupStatus;
  ComputationPreference?: ComputationPreference;
  Description?: string;
  AccountGrouping?: ListBillingGroupAccountGrouping;
}

/** Request body for {@link BillingConductorClient.updateCustomLineItem}. */
export interface UpdateCustomLineItemRequest extends JsonObject {
  Arn: CustomLineItemArn;
  Name?: string;
  Description?: string;
  ChargeDetails?: UpdateCustomLineItemChargeDetails;
  BillingPeriodRange?: CustomLineItemBillingPeriodRange;
}

/** Request body for {@link BillingConductorClient.updatePricingPlan}. */
export interface UpdatePricingPlanRequest extends JsonObject {
  Arn: PricingPlanArn;
  Name?: string;
  Description?: string;
}

/** Tiering configuration supplied when updating a pricing rule. */
export interface UpdateTieringInput {
  FreeTier: FreeTierConfig;
}

/** Request body for {@link BillingConductorClient.updatePricingRule}. */
export interface UpdatePricingRuleRequest extends JsonObject {
  Arn: PricingRuleArn;
  Name?: string;
  Description?: string;
  Type?: PricingRuleType;
  ModifierPercentage?: number;
  Tiering?: UpdateTieringInput;
}

/** Response of {@link BillingConductorClient.associateAccounts}. */
export interface AssociateAccountsOutput {
  Arn?: BillingGroupArn;
}

/** Response of {@link BillingConductorClient.associatePricingRules}. */
export interface AssociatePricingRulesOutput {
  Arn?: PricingPlanArn;
}

/** Response of {@link BillingConductorClient.batchAssociateResourcesToCustomLineItem}. */
export interface BatchAssociateResourcesToCustomLineItemOutput {
  SuccessfullyAssociatedResources?: AssociateResourceResponseElement[];
  FailedAssociatedResources?: AssociateResourceResponseElement[];
}

/** Response of {@link BillingConductorClient.batchDisassociateResourcesFromCustomLineItem}. */
export interface BatchDisassociateResourcesFromCustomLineItemOutput {
  SuccessfullyDisassociatedResources?: DisassociateResourceResponseElement[];
  FailedDisassociatedResources?: DisassociateResourceResponseElement[];
}

/** Response carrying the ARN of a created or deleted billing group. */
export interface BillingGroupArnOutput {
  Arn?: BillingGroupArn;
}

/** Response carrying the ARN of a created or deleted custom line item. */
export interface CustomLineItemArnOutput {
  Arn?: CustomLineItemArn;
}

/** Response carrying the ARN of a created or deleted pricing plan. */
export interface PricingPlanArnOutput {
  Arn?: PricingPlanArn;
}

/** Response carrying the ARN of a created or deleted pricing rule. */
export interface PricingRuleArnOutput {
  Arn?: PricingRuleArn;
}

/** Response of {@link BillingConductorClient.listAccountAssociations}. */
export interface ListAccountAssociationsOutput {
  LinkedAccounts?: AccountAssociationsListElement[];
  NextToken?: Token;
}

/** Response of {@link BillingConductorClient.listBillingGroupCostReports}. */
export interface ListBillingGroupCostReportsOutput {
  BillingGroupCostReports?: BillingGroupCostReportElement[];
  NextToken?: Token;
}

/** Response of {@link BillingConductorClient.listBillingGroups}. */
export interface ListBillingGroupsOutput {
  BillingGroups?: BillingGroupListElement[];
  NextToken?: Token;
}

/** Response of {@link BillingConductorClient.listCustomLineItemVersions}. */
export interface ListCustomLineItemVersionsOutput {
  CustomLineItemVersions?: CustomLineItemVersionListElement[];
  NextToken?: Token;
}

/** Response of {@link BillingConductorClient.listCustomLineItems}. */
export interface ListCustomLineItemsOutput {
  CustomLineItems?: CustomLineItemListElement[];
  NextToken?: Token;
}

/** Response of {@link BillingConductorClient.listPricingPlans}. */
export interface ListPricingPlansOutput {
  BillingPeriod?: BillingPeriod;
  PricingPlans?: PricingPlanListElement[];
  NextToken?: Token;
}

/** Response of {@link BillingConductorClient.listPricingPlansAssociatedWithPricingRule}. */
export interface ListPricingPlansAssociatedWithPricingRuleOutput {
  BillingPeriod?: BillingPeriod;
  PricingRuleArn?: PricingRuleArn;
  PricingPlanArns?: PricingPlanArn[];
  NextToken?: Token;
}

/** Response of {@link BillingConductorClient.listPricingRules}. */
export interface ListPricingRulesOutput {
  BillingPeriod?: BillingPeriod;
  PricingRules?: PricingRuleListElement[];
  NextToken?: Token;
}

/** Response of {@link BillingConductorClient.listPricingRulesAssociatedToPricingPlan}. */
export interface ListPricingRulesAssociatedToPricingPlanOutput {
  BillingPeriod?: BillingPeriod;
  PricingPlanArn?: PricingPlanArn;
  PricingRuleArns?: PricingRuleArn[];
  NextToken?: Token;
}

/** Response of {@link BillingConductorClient.listResourcesAssociatedToCustomLineItem}. */
export interface ListResourcesAssociatedToCustomLineItemOutput {
  Arn?: CustomLineItemArn;
  AssociatedResources?: ListResourcesAssociatedToCustomLineItemResponseElement[];
  NextToken?: Token;
}

/** Response of {@link BillingConductorClient.listTagsForResource}. */
export interface ListTagsForResourceResponse {
  Tags?: TagMap;
}

/** Response of {@link BillingConductorClient.updateBillingGroup}. */
export interface UpdateBillingGroupOutput {
  Arn?: BillingGroupArn;
  Name?: string;
  Description?: string;
  PrimaryAccountId?: AccountId;
  PricingPlanArn?: PricingPlanArn;
  Size?: number;
  LastModifiedTime?: number;
  Status?: BillingGroupStatus;
  StatusReason?: string;
  AccountGrouping?: ListBillingGroupAccountGrouping;
}

/** Response of {@link BillingConductorClient.updateCustomLineItem}. */
export interface UpdateCustomLineItemOutput {
  Arn?: CustomLineItemArn;
  BillingGroupArn?: BillingGroupArn;
  Name?: string;
  Description?: string;
  ChargeDetails?: ListCustomLineItemChargeDetails;
  LastModifiedTime?: number;
  AssociationSize?: number;
}

/** Response of {@link BillingConductorClient.updatePricingPlan}. */
export interface UpdatePricingPlanOutput {
  Arn?: PricingPlanArn;
  Name?: string;
  Description?: string;
  Size?: number;
  LastModifiedTime?: number;
}

/** Response of {@link BillingConductorClient.updatePricingRule}. */
export interface UpdatePricingRuleOutput {
  Arn?: PricingRuleArn;
  Name?: string;
  Description?: string;
  Scope?: PricingRuleScope;
  Type?: PricingRuleType;
  ModifierPercentage?: number;
  Service?: string;
  AssociatedPricingPlanCount?: number;
  LastModifiedTime?: number;
  BillingEntity?: string;
  Tiering?: Tiering;
  UsageType?: string;
  Operation?: string;
}

/** Empty success payload returned by the tagging operations. */
export type EmptyResponse = JsonObject;

/**
 * Service operation table: one row per OpenAPI operation.
 *
 * SDK_ENDPOINTS and the MCP tool schemas are both derived from these rows, so a
 * new operation is one line here instead of a new method plus a new schema.
 */
export const OPERATIONS: readonly OperationSpec[] = [
  { method: "POST", path: "/associate-accounts", operationId: "AssociateAccounts", pathParams: [], queryParams: [] },
  { method: "PUT", path: "/associate-pricing-rules", operationId: "AssociatePricingRules", pathParams: [], queryParams: [] },
  { method: "PUT", path: "/batch-associate-resources-to-custom-line-item", operationId: "BatchAssociateResourcesToCustomLineItem", pathParams: [], queryParams: [] },
  { method: "PUT", path: "/batch-disassociate-resources-from-custom-line-item", operationId: "BatchDisassociateResourcesFromCustomLineItem", pathParams: [], queryParams: [] },
  { method: "POST", path: "/create-billing-group", operationId: "CreateBillingGroup", pathParams: [], queryParams: [] },
  { method: "POST", path: "/create-custom-line-item", operationId: "CreateCustomLineItem", pathParams: [], queryParams: [] },
  { method: "POST", path: "/create-pricing-plan", operationId: "CreatePricingPlan", pathParams: [], queryParams: [] },
  { method: "POST", path: "/create-pricing-rule", operationId: "CreatePricingRule", pathParams: [], queryParams: [] },
  { method: "POST", path: "/delete-billing-group", operationId: "DeleteBillingGroup", pathParams: [], queryParams: [] },
  { method: "POST", path: "/delete-custom-line-item", operationId: "DeleteCustomLineItem", pathParams: [], queryParams: [] },
  { method: "POST", path: "/delete-pricing-plan", operationId: "DeletePricingPlan", pathParams: [], queryParams: [] },
  { method: "POST", path: "/delete-pricing-rule", operationId: "DeletePricingRule", pathParams: [], queryParams: [] },
  { method: "POST", path: "/disassociate-accounts", operationId: "DisassociateAccounts", pathParams: [], queryParams: [] },
  { method: "PUT", path: "/disassociate-pricing-rules", operationId: "DisassociatePricingRules", pathParams: [], queryParams: [] },
  { method: "POST", path: "/list-account-associations", operationId: "ListAccountAssociations", pathParams: [], queryParams: ["NextToken"] },
  { method: "POST", path: "/list-billing-group-cost-reports", operationId: "ListBillingGroupCostReports", pathParams: [], queryParams: ["MaxResults", "NextToken"] },
  { method: "POST", path: "/list-billing-groups", operationId: "ListBillingGroups", pathParams: [], queryParams: ["MaxResults", "NextToken"] },
  { method: "POST", path: "/list-custom-line-item-versions", operationId: "ListCustomLineItemVersions", pathParams: [], queryParams: ["MaxResults", "NextToken"] },
  { method: "POST", path: "/list-custom-line-items", operationId: "ListCustomLineItems", pathParams: [], queryParams: ["MaxResults", "NextToken"] },
  { method: "POST", path: "/list-pricing-plans", operationId: "ListPricingPlans", pathParams: [], queryParams: ["MaxResults", "NextToken"] },
  { method: "POST", path: "/list-pricing-plans-associated-with-pricing-rule", operationId: "ListPricingPlansAssociatedWithPricingRule", pathParams: [], queryParams: ["MaxResults", "NextToken"] },
  { method: "POST", path: "/list-pricing-rules", operationId: "ListPricingRules", pathParams: [], queryParams: ["MaxResults", "NextToken"] },
  { method: "POST", path: "/list-pricing-rules-associated-to-pricing-plan", operationId: "ListPricingRulesAssociatedToPricingPlan", pathParams: [], queryParams: ["MaxResults", "NextToken"] },
  { method: "POST", path: "/list-resources-associated-to-custom-line-item", operationId: "ListResourcesAssociatedToCustomLineItem", pathParams: [], queryParams: ["MaxResults", "NextToken"] },
  { method: "GET", path: "/tags/{ResourceArn}", operationId: "ListTagsForResource", pathParams: ["ResourceArn"], queryParams: [] },
  { method: "POST", path: "/tags/{ResourceArn}", operationId: "TagResource", pathParams: ["ResourceArn"], queryParams: [] },
  { method: "DELETE", path: "/tags/{ResourceArn}#tagKeys", operationId: "UntagResource", pathParams: ["ResourceArn"], queryParams: ["tagKeys"] },
  { method: "POST", path: "/update-billing-group", operationId: "UpdateBillingGroup", pathParams: [], queryParams: [] },
  { method: "POST", path: "/update-custom-line-item", operationId: "UpdateCustomLineItem", pathParams: [], queryParams: [] },
  { method: "PUT", path: "/update-pricing-plan", operationId: "UpdatePricingPlan", pathParams: [], queryParams: [] },
  { method: "PUT", path: "/update-pricing-rule", operationId: "UpdatePricingRule", pathParams: [], queryParams: [] },
];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map((operation) => ({
  method: operation.method,
  path: operation.path,
  operationId: operation.operationId,
}));

/** One row of {@link OPERATIONS}, narrowed to its literal shape. */
export type SdkEndpoint = (typeof OPERATIONS)[number];

/** Deepest object nesting accepted in a request body. */
export const MAX_PAYLOAD_DEPTH = 32;
/** Largest serialized request body accepted, in characters. */
export const MAX_PAYLOAD_BYTES = 1_048_576;

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const PRE_ENCODED_TRAVERSAL = /%2e|%2f|%5c/i;

/** True when `signal` exists and has already been aborted. */
function aborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

/** Rejects pre-encoded traversal, dot segments and backslashes. */
function assertSafeSegment(value: string): void {
  if (value.length === 0) {
    throw new Error("Path parameter must be a non-empty string");
  }
  if (value.includes("..") || PRE_ENCODED_TRAVERSAL.test(value) || value.includes("\\")) {
    throw new Error("Refusing path traversal sequence in path parameter");
  }
}

/** Encodes one path segment, rejecting CRLF and traversal attempts. */
export function encodeSegment(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  assertSafeSegment(value);
  return encodeURIComponent(value);
}

/** Substitutes `{name}` placeholders in a path template. */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeSegment(value);
  });
}

function assertSafeQueryPart(value: string): void {
  if (FORBIDDEN_KEYS.has(value)) {
    throw new Error(`Refusing forbidden query key: ${value}`);
  }
  if (CONTROL_CHARS.test(value) || /[\r\n]/.test(value)) {
    throw new Error("Invalid control character in query parameter");
  }
}

/** Appends query parameters to `path`, preserving any fragment. */
export function appendQuery(path: string, params: Record<string, QueryValue>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    assertSafeQueryPart(key);
    if (Array.isArray(value)) {
      for (const item of value) {
        assertSafeQueryPart(item);
        search.append(key, item);
      }
    } else {
      const text = String(value);
      assertSafeQueryPart(text);
      search.append(key, text);
    }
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

/** Strips credentials and secret tokens from a message before it is surfaced. */
export function redactSecrets(input: string): string {
  return input
    .replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi, "$1 [redacted]")
    .replace(/\b[A-Za-z0-9+/]{20,}={0,2}\b/g, "[redacted]")
    .replace(
      /([?&](?:X-Amz-Signature|X-Amz-Credential|X-Amz-Security-Token|token|api[_-]?key)=)[^&\s]*/gi,
      "$1[redacted]"
    );
}

/** Validates a header name and value, refusing CRLF injection. */
export function sanitizeHeader(name: string, value: string): { name: string; value: string } {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in header ${name}`);
  }
  return { name, value };
}

/** Recursively copies a JSON value, rejecting prototype keys, cycles and deep nesting. */
export function sanitizeJsonValue(value: unknown, depth = 0, seen = new WeakSet<object>()): unknown {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new Error("Payload exceeds maximum nesting depth");
  }
  if (typeof value === "string") {
    if (CONTROL_CHARS.test(value)) {
      throw new Error("Invalid control character in payload");
    }
    return value;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new Error("Non finite number in payload");
    }
    return value;
  }
  if (typeof value === "bigint" || typeof value === "function" || typeof value === "symbol") {
    throw new Error(`Unsupported payload value of type ${typeof value}`);
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (seen.has(value)) {
    throw new Error("Cyclic payload is not allowed");
  }
  seen.add(value);
  if (Array.isArray(value)) {
    const items = value.map((entry) => sanitizeJsonValue(entry, depth + 1, seen));
    seen.delete(value);
    return items;
  }
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error(`Refusing forbidden payload key: ${key}`);
    }
    if (CONTROL_CHARS.test(key)) {
      throw new Error("Invalid control character in payload key");
    }
    out[key] = sanitizeJsonValue(entry, depth + 1, seen);
  }
  seen.delete(value);
  return out;
}

/** Sanitizes a request body and enforces the maximum serialized size. */
export function sanitizePayload(body: JsonObject): JsonObject {
  const clean = sanitizeJsonValue(body) as Record<string, unknown>;
  if (JSON.stringify(clean).length > MAX_PAYLOAD_BYTES) {
    throw new Error("Payload exceeds maximum size");
  }
  return clean as JsonObject;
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

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Sleeps for `ms`, rejecting early when `signal` aborts. */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (aborted(signal)) {
      reject(new Error("Request aborted"));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    function onAbort(): void {
      clearTimeout(timer);
      reject(new Error("Request aborted"));
    }
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function resolveBaseUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("Base URL must use http or https");
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  return url;
}

/**
 * Client for the AWS Billing Conductor API.
 *
 * Transport concerns (origin locking, payload sanitization, header injection
 * checks, single-flight token refresh, timeouts, abort signals, retry with
 * backoff) live in one place so each endpoint method stays a thin typed wrapper.
 */
export class BillingConductorClient {
  private readonly baseUrl: string;
  private readonly baseOrigin: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly tokenProvider: ((staleToken?: string) => Promise<string>) | undefined;
  private readonly authHeader: string;
  private cachedToken: string | null = null;
  private pendingToken: Promise<string> | null = null;

  constructor(config: BillingConductorClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    const base = resolveBaseUrl(config.baseUrl ?? `https://billingconductor.${region}.amazonaws.com`);
    this.baseOrigin = base.origin;
    this.baseUrl = `${base.origin}${base.pathname}`.replace(/\/+$/, "");
    this.defaultHeaders = { "Content-Type": "application/json", Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      const safe = sanitizeHeader(key, value);
      this.defaultHeaders[safe.name] = safe.value;
    }
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.tokenProvider = config.tokenProvider;
    this.authHeader = config.authHeader ?? "Authorization";
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//") || relative.includes("\\")) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    if (/[\r\n]/.test(relative)) {
      throw new Error("Invalid CRLF sequence in request path");
    }
    const url = new URL(`${this.baseOrigin}${relative}`);
    if (url.origin !== this.baseOrigin || url.username !== "" || url.password !== "") {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    return url.toString();
  }

  /** Drops the cached token so the next request refreshes it. */
  invalidateToken(): void {
    this.cachedToken = null;
  }

  /**
   * Returns the token, sharing one in-flight refresh across concurrent callers.
   *
   * A refresh failure is never cached: the pending promise is cleared so the
   * next caller starts a fresh attempt.
   */
  private authToken(): Promise<string | null> {
    const provider = this.tokenProvider;
    if (provider === undefined) {
      return Promise.resolve(null);
    }
    if (this.cachedToken !== null) {
      return Promise.resolve(this.cachedToken);
    }
    if (this.pendingToken === null) {
      const stale = this.cachedToken ?? undefined;
      this.pendingToken = provider(stale)
        .then((token) => {
          if (typeof token !== "string" || token.length === 0 || /[\r\n]/.test(token)) {
            throw new Error("Token provider returned an invalid token");
          }
          this.cachedToken = token;
          return token;
        })
        .finally(() => {
          this.pendingToken = null;
        });
    }
    return this.pendingToken;
  }

  /** Refreshes once after a 401, sharing the refresh with concurrent callers. */
  private async refreshAfterUnauthorized(used: string): Promise<string | null> {
    if (this.cachedToken !== null && this.cachedToken !== used) {
      return this.cachedToken;
    }
    this.invalidateToken();
    return this.authToken();
  }

  private async send<T>(
    operationId: string,
    method: string,
    path: string,
    body?: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    const external = options?.signal ?? this.signal;
    if (aborted(external)) {
      throw new Error(`Request aborted before dispatch: ${operationId}`);
    }
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(sanitizePayload(body));
    const baseHeaders = new Headers(this.defaultHeaders);
    for (const [key, value] of Object.entries(options?.headers ?? {})) {
      const safe = sanitizeHeader(key, value);
      baseHeaders.set(safe.name, safe.value);
    }
    let token = await this.authToken();
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(baseHeaders);
        if (token !== null) {
          headers.set(this.authHeader, token);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && token !== null) {
          const refreshed = await this.refreshAfterUnauthorized(token);
          if (refreshed !== null && attempt < this.maxRetries) {
            token = refreshed;
            continue;
          }
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")), external);
          continue;
        }
        throw new BillingConductorApiError(
          redactSecrets(`HTTP ${response.status} for ${operationId}`),
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof BillingConductorApiError) {
          throw error;
        }
        if (aborted(external)) {
          break;
        }
        if (attempt < this.maxRetries) {
          try {
            await sleep(backoffMs(attempt, 50, null), external);
          } catch {
            break;
          }
          continue;
        }
        break;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    if (lastError instanceof Error) {
      throw new Error(redactSecrets(lastError.message));
    }
    throw new Error(redactSecrets(String(lastError)));
  }

  /** Dispatches any row of {@link OPERATIONS} by operation id. */
  dispatch(
    operationId: string,
    body?: JsonObject,
    query: Record<string, QueryValue> = {},
    pathParams: Record<string, string> = {},
    options?: RequestOptions
  ): Promise<unknown> {
    const operation = OPERATIONS.find((entry) => entry.operationId === operationId);
    if (operation === undefined) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const path = appendQuery(fillPath(operation.path, pathParams), query);
    return this.send<unknown>(operation.operationId, operation.method, path, body, options);
  }

  /** Connects an array of account IDs to a predefined billing group. */
  associateAccounts(body: AssociateAccountsRequest, options?: RequestOptions): Promise<AssociateAccountsOutput> {
    return this.send<AssociateAccountsOutput>("AssociateAccounts", "POST", "/associate-accounts", body, options);
  }

  /** Connects an array of pricing rule ARNs to a defined pricing plan. */
  associatePricingRules(body: AssociatePricingRulesRequest, options?: RequestOptions): Promise<AssociatePricingRulesOutput> {
    return this.send<AssociatePricingRulesOutput>("AssociatePricingRules", "PUT", "/associate-pricing-rules", body, options);
  }

  /** Associates a batch of resources to a percentage custom line item. */
  batchAssociateResourcesToCustomLineItem(
    body: BatchAssociateResourcesToCustomLineItemRequest,
    options?: RequestOptions
  ): Promise<BatchAssociateResourcesToCustomLineItemOutput> {
    return this.send<BatchAssociateResourcesToCustomLineItemOutput>(
      "BatchAssociateResourcesToCustomLineItem",
      "PUT",
      "/batch-associate-resources-to-custom-line-item",
      body,
      options
    );
  }

  /** Disassociates a batch of resources from a percentage custom line item. */
  batchDisassociateResourcesFromCustomLineItem(
    body: BatchDisassociateResourcesFromCustomLineItemRequest,
    options?: RequestOptions
  ): Promise<BatchDisassociateResourcesFromCustomLineItemOutput> {
    return this.send<BatchDisassociateResourcesFromCustomLineItemOutput>(
      "BatchDisassociateResourcesFromCustomLineItem",
      "PUT",
      "/batch-disassociate-resources-from-custom-line-item",
      body,
      options
    );
  }

  /** Creates a billing group that resembles a consolidated billing family. */
  createBillingGroup(body: CreateBillingGroupRequest, options?: RequestOptions): Promise<BillingGroupArnOutput> {
    return this.send<BillingGroupArnOutput>("CreateBillingGroup", "POST", "/create-billing-group", body, options);
  }

  /** Creates a one-time fixed charge or discount on a billing group. */
  createCustomLineItem(body: CreateCustomLineItemRequest, options?: RequestOptions): Promise<CustomLineItemArnOutput> {
    return this.send<CustomLineItemArnOutput>("CreateCustomLineItem", "POST", "/create-custom-line-item", body, options);
  }

  /** Creates a pricing plan used for computing charges for billing groups. */
  createPricingPlan(body: CreatePricingPlanRequest, options?: RequestOptions): Promise<PricingPlanArnOutput> {
    return this.send<PricingPlanArnOutput>("CreatePricingPlan", "POST", "/create-pricing-plan", body, options);
  }

  /** Creates a pricing rule that can be associated to pricing plans. */
  createPricingRule(body: CreatePricingRuleRequest, options?: RequestOptions): Promise<PricingRuleArnOutput> {
    return this.send<PricingRuleArnOutput>("CreatePricingRule", "POST", "/create-pricing-rule", body, options);
  }

  /** Deletes a billing group. */
  deleteBillingGroup(body: DeleteBillingGroupRequest, options?: RequestOptions): Promise<BillingGroupArnOutput> {
    return this.send<BillingGroupArnOutput>("DeleteBillingGroup", "POST", "/delete-billing-group", body, options);
  }

  /** Deletes a custom line item in the current or previous billing period. */
  deleteCustomLineItem(body: DeleteCustomLineItemRequest, options?: RequestOptions): Promise<CustomLineItemArnOutput> {
    return this.send<CustomLineItemArnOutput>("DeleteCustomLineItem", "POST", "/delete-custom-line-item", body, options);
  }

  /** Deletes a pricing plan that is not associated with any billing group. */
  deletePricingPlan(body: DeletePricingPlanRequest, options?: RequestOptions): Promise<PricingPlanArnOutput> {
    return this.send<PricingPlanArnOutput>("DeletePricingPlan", "POST", "/delete-pricing-plan", body, options);
  }

  /** Deletes the pricing rule identified by the input ARN. */
  deletePricingRule(body: DeletePricingRuleRequest, options?: RequestOptions): Promise<PricingRuleArnOutput> {
    return this.send<PricingRuleArnOutput>("DeletePricingRule", "POST", "/delete-pricing-rule", body, options);
  }

  /** Removes the specified account IDs from the given billing group. */
  disassociateAccounts(body: DisassociateAccountsRequest, options?: RequestOptions): Promise<AssociateAccountsOutput> {
    return this.send<AssociateAccountsOutput>("DisassociateAccounts", "POST", "/disassociate-accounts", body, options);
  }

  /** Disassociates a list of pricing rules from a pricing plan. */
  disassociatePricingRules(
    body: DisassociatePricingRulesRequest,
    options?: RequestOptions
  ): Promise<AssociatePricingRulesOutput> {
    return this.send<AssociatePricingRulesOutput>("DisassociatePricingRules", "PUT", "/disassociate-pricing-rules", body, options);
  }

  /** Lists linked accounts associated with the payer account. */
  listAccountAssociations(
    body: ListAccountAssociationsRequest = {},
    query: { NextToken?: QueryValue } = {},
    options?: RequestOptions
  ): Promise<ListAccountAssociationsOutput> {
    return this.send<ListAccountAssociationsOutput>(
      "ListAccountAssociations",
      "POST",
      appendQuery("/list-account-associations", query),
      body,
      options
    );
  }

  /** Summarises actual and computed charges for each billing group. */
  listBillingGroupCostReports(
    body: ListBillingGroupCostReportsRequest = {},
    query: { MaxResults?: QueryValue; NextToken?: QueryValue } = {},
    options?: RequestOptions
  ): Promise<ListBillingGroupCostReportsOutput> {
    return this.send<ListBillingGroupCostReportsOutput>(
      "ListBillingGroupCostReports",
      "POST",
      appendQuery("/list-billing-group-cost-reports", query),
      body,
      options
    );
  }

  /** Lists billing groups for the given billing period. */
  listBillingGroups(
    body: ListBillingGroupsRequest = {},
    query: { MaxResults?: QueryValue; NextToken?: QueryValue } = {},
    options?: RequestOptions
  ): Promise<ListBillingGroupsOutput> {
    return this.send<ListBillingGroupsOutput>(
      "ListBillingGroups",
      "POST",
      appendQuery("/list-billing-groups", query),
      body,
      options
    );
  }

  /** Lists every custom line item version. */
  listCustomLineItemVersions(
    body: ListCustomLineItemVersionsRequest,
    query: { MaxResults?: QueryValue; NextToken?: QueryValue } = {},
    options?: RequestOptions
  ): Promise<ListCustomLineItemVersionsOutput> {
    return this.send<ListCustomLineItemVersionsOutput>(
      "ListCustomLineItemVersions",
      "POST",
      appendQuery("/list-custom-line-item-versions", query),
      body,
      options
    );
  }

  /** Lists all custom line items for the given billing period. */
  listCustomLineItems(
    body: ListCustomLineItemsRequest = {},
    query: { MaxResults?: QueryValue; NextToken?: QueryValue } = {},
    options?: RequestOptions
  ): Promise<ListCustomLineItemsOutput> {
    return this.send<ListCustomLineItemsOutput>(
      "ListCustomLineItems",
      "POST",
      appendQuery("/list-custom-line-items", query),
      body,
      options
    );
  }

  /** Lists pricing plans for the given billing period. */
  listPricingPlans(
    body: ListPricingPlansRequest = {},
    query: { MaxResults?: QueryValue; NextToken?: QueryValue } = {},
    options?: RequestOptions
  ): Promise<ListPricingPlansOutput> {
    return this.send<ListPricingPlansOutput>(
      "ListPricingPlans",
      "POST",
      appendQuery("/list-pricing-plans", query),
      body,
      options
    );
  }

  /** Lists the pricing plans associated with a pricing rule. */
  listPricingPlansAssociatedWithPricingRule(
    body: ListPricingPlansAssociatedWithPricingRuleRequest,
    query: { MaxResults?: QueryValue; NextToken?: QueryValue } = {},
    options?: RequestOptions
  ): Promise<ListPricingPlansAssociatedWithPricingRuleOutput> {
    return this.send<ListPricingPlansAssociatedWithPricingRuleOutput>(
      "ListPricingPlansAssociatedWithPricingRule",
      "POST",
      appendQuery("/list-pricing-plans-associated-with-pricing-rule", query),
      body,
      options
    );
  }

  /** Lists pricing rules that can be associated to pricing plans. */
  listPricingRules(
    body: ListPricingRulesRequest = {},
    query: { MaxResults?: QueryValue; NextToken?: QueryValue } = {},
    options?: RequestOptions
  ): Promise<ListPricingRulesOutput> {
    return this.send<ListPricingRulesOutput>(
      "ListPricingRules",
      "POST",
      appendQuery("/list-pricing-rules", query),
      body,
      options
    );
  }

  /** Lists the pricing rules associated with a pricing plan. */
  listPricingRulesAssociatedToPricingPlan(
    body: ListPricingRulesAssociatedToPricingPlanRequest,
    query: { MaxResults?: QueryValue; NextToken?: QueryValue } = {},
    options?: RequestOptions
  ): Promise<ListPricingRulesAssociatedToPricingPlanOutput> {
    return this.send<ListPricingRulesAssociatedToPricingPlanOutput>(
      "ListPricingRulesAssociatedToPricingPlan",
      "POST",
      appendQuery("/list-pricing-rules-associated-to-pricing-plan", query),
      body,
      options
    );
  }

  /** Lists the resources associated with a custom line item. */
  listResourcesAssociatedToCustomLineItem(
    body: ListResourcesAssociatedToCustomLineItemRequest,
    query: { MaxResults?: QueryValue; NextToken?: QueryValue } = {},
    options?: RequestOptions
  ): Promise<ListResourcesAssociatedToCustomLineItemOutput> {
    return this.send<ListResourcesAssociatedToCustomLineItemOutput>(
      "ListResourcesAssociatedToCustomLineItem",
      "POST",
      appendQuery("/list-resources-associated-to-custom-line-item", query),
      body,
      options
    );
  }

  /** Lists the tags of a resource. */
  listTagsForResource(resourceArn: ResourceArn, options?: RequestOptions): Promise<ListTagsForResourceResponse> {
    return this.send<ListTagsForResourceResponse>(
      "ListTagsForResource",
      "GET",
      fillPath("/tags/{ResourceArn}", { ResourceArn: resourceArn }),
      undefined,
      options
    );
  }

  /** Associates the specified tags with a resource. */
  tagResource(resourceArn: ResourceArn, body: TagResourceRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.send<EmptyResponse>(
      "TagResource",
      "POST",
      fillPath("/tags/{ResourceArn}", { ResourceArn: resourceArn }),
      body,
      options
    );
  }

  /** Deletes specified tags from a resource. */
  untagResource(
    resourceArn: ResourceArn,
    tagKeys: readonly string[],
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    const path = appendQuery(fillPath("/tags/{ResourceArn}", { ResourceArn: resourceArn }), { tagKeys });
    return this.send<EmptyResponse>("UntagResource", "DELETE", path, undefined, options);
  }

  /** Updates an existing billing group. */
  updateBillingGroup(body: UpdateBillingGroupRequest, options?: RequestOptions): Promise<UpdateBillingGroupOutput> {
    return this.send<UpdateBillingGroupOutput>("UpdateBillingGroup", "POST", "/update-billing-group", body, options);
  }

  /** Updates an existing custom line item in the current or previous billing period. */
  updateCustomLineItem(
    body: UpdateCustomLineItemRequest,
    options?: RequestOptions
  ): Promise<UpdateCustomLineItemOutput> {
    return this.send<UpdateCustomLineItemOutput>("UpdateCustomLineItem", "POST", "/update-custom-line-item", body, options);
  }

  /** Updates an existing pricing plan. */
  updatePricingPlan(body: UpdatePricingPlanRequest, options?: RequestOptions): Promise<UpdatePricingPlanOutput> {
    return this.send<UpdatePricingPlanOutput>("UpdatePricingPlan", "PUT", "/update-pricing-plan", body, options);
  }

  /** Updates an existing pricing rule. */
  updatePricingRule(body: UpdatePricingRuleRequest, options?: RequestOptions): Promise<UpdatePricingRuleOutput> {
    return this.send<UpdatePricingRuleOutput>("UpdatePricingRule", "PUT", "/update-pricing-rule", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: BillingConductorClientConfig = {}): BillingConductorClient {
  return new BillingConductorClient(config);
}
