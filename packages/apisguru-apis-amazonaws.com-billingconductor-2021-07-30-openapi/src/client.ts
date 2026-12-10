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

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/associate-accounts", operationId: "AssociateAccounts" },
  { method: "PUT", path: "/associate-pricing-rules", operationId: "AssociatePricingRules" },
  {
    method: "PUT",
    path: "/batch-associate-resources-to-custom-line-item",
    operationId: "BatchAssociateResourcesToCustomLineItem",
  },
  {
    method: "PUT",
    path: "/batch-disassociate-resources-from-custom-line-item",
    operationId: "BatchDisassociateResourcesFromCustomLineItem",
  },
  { method: "POST", path: "/create-billing-group", operationId: "CreateBillingGroup" },
  { method: "POST", path: "/create-custom-line-item", operationId: "CreateCustomLineItem" },
  { method: "POST", path: "/create-pricing-plan", operationId: "CreatePricingPlan" },
  { method: "POST", path: "/create-pricing-rule", operationId: "CreatePricingRule" },
  { method: "POST", path: "/delete-billing-group", operationId: "DeleteBillingGroup" },
  { method: "POST", path: "/delete-custom-line-item", operationId: "DeleteCustomLineItem" },
  { method: "POST", path: "/delete-pricing-plan", operationId: "DeletePricingPlan" },
  { method: "POST", path: "/delete-pricing-rule", operationId: "DeletePricingRule" },
  { method: "POST", path: "/disassociate-accounts", operationId: "DisassociateAccounts" },
  { method: "PUT", path: "/disassociate-pricing-rules", operationId: "DisassociatePricingRules" },
  { method: "POST", path: "/list-account-associations", operationId: "ListAccountAssociations" },
  {
    method: "POST",
    path: "/list-billing-group-cost-reports",
    operationId: "ListBillingGroupCostReports",
  },
  { method: "POST", path: "/list-billing-groups", operationId: "ListBillingGroups" },
  {
    method: "POST",
    path: "/list-custom-line-item-versions",
    operationId: "ListCustomLineItemVersions",
  },
  { method: "POST", path: "/list-custom-line-items", operationId: "ListCustomLineItems" },
  { method: "POST", path: "/list-pricing-plans", operationId: "ListPricingPlans" },
  {
    method: "POST",
    path: "/list-pricing-plans-associated-with-pricing-rule",
    operationId: "ListPricingPlansAssociatedWithPricingRule",
  },
  { method: "POST", path: "/list-pricing-rules", operationId: "ListPricingRules" },
  {
    method: "POST",
    path: "/list-pricing-rules-associated-to-pricing-plan",
    operationId: "ListPricingRulesAssociatedToPricingPlan",
  },
  {
    method: "POST",
    path: "/list-resources-associated-to-custom-line-item",
    operationId: "ListResourcesAssociatedToCustomLineItem",
  },
  { method: "GET", path: "/tags/{ResourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{ResourceArn}", operationId: "TagResource" },
  { method: "DELETE", path: "/tags/{ResourceArn}#tagKeys", operationId: "UntagResource" },
  { method: "POST", path: "/update-billing-group", operationId: "UpdateBillingGroup" },
  { method: "POST", path: "/update-custom-line-item", operationId: "UpdateCustomLineItem" },
  { method: "PUT", path: "/update-pricing-plan", operationId: "UpdatePricingPlan" },
  { method: "PUT", path: "/update-pricing-rule", operationId: "UpdatePricingRule" },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** Encodes one path segment, rejecting CRLF injection attempts. */
function encodeSegment(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  return encodeURIComponent(value);
}

/** Substitutes `{name}` placeholders in a path template. */
function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeSegment(value);
  });
}

/** Appends query parameters to `path`, preserving any fragment. */
export function appendQuery(path: string, params: Record<string, QueryValue>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, item);
      }
    } else {
      search.append(key, String(value));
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
 * Client for the AWS Billing Conductor API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class BillingConductorClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: BillingConductorClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://billingconductor.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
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
    const base = new URL(this.baseUrl);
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

  private async request<T>(
    operationId: string,
    method: string,
    path: string,
    body?: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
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
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new BillingConductorApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof BillingConductorApiError) {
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

  /** Connects an array of account IDs to a predefined billing group. */
  associateAccounts(
    body: AssociateAccountsRequest,
    options?: RequestOptions
  ): Promise<AssociateAccountsOutput> {
    return this.request<AssociateAccountsOutput>(
      "AssociateAccounts",
      "POST",
      "/associate-accounts",
      body,
      options
    );
  }

  /** Connects an array of pricing rule ARNs to a defined pricing plan. */
  associatePricingRules(
    body: AssociatePricingRulesRequest,
    options?: RequestOptions
  ): Promise<AssociatePricingRulesOutput> {
    return this.request<AssociatePricingRulesOutput>(
      "AssociatePricingRules",
      "PUT",
      "/associate-pricing-rules",
      body,
      options
    );
  }

  /** Associates a batch of resources to a percentage custom line item. */
  batchAssociateResourcesToCustomLineItem(
    body: BatchAssociateResourcesToCustomLineItemRequest,
    options?: RequestOptions
  ): Promise<BatchAssociateResourcesToCustomLineItemOutput> {
    return this.request<BatchAssociateResourcesToCustomLineItemOutput>(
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
    return this.request<BatchDisassociateResourcesFromCustomLineItemOutput>(
      "BatchDisassociateResourcesFromCustomLineItem",
      "PUT",
      "/batch-disassociate-resources-from-custom-line-item",
      body,
      options
    );
  }

  /** Creates a billing group that resembles a consolidated billing family. */
  createBillingGroup(
    body: CreateBillingGroupRequest,
    options?: RequestOptions
  ): Promise<BillingGroupArnOutput> {
    return this.request<BillingGroupArnOutput>(
      "CreateBillingGroup",
      "POST",
      "/create-billing-group",
      body,
      options
    );
  }

  /** Creates a one-time fixed charge or discount on a billing group. */
  createCustomLineItem(
    body: CreateCustomLineItemRequest,
    options?: RequestOptions
  ): Promise<CustomLineItemArnOutput> {
    return this.request<CustomLineItemArnOutput>(
      "CreateCustomLineItem",
      "POST",
      "/create-custom-line-item",
      body,
      options
    );
  }

  /** Creates a pricing plan used for computing charges for billing groups. */
  createPricingPlan(
    body: CreatePricingPlanRequest,
    options?: RequestOptions
  ): Promise<PricingPlanArnOutput> {
    return this.request<PricingPlanArnOutput>(
      "CreatePricingPlan",
      "POST",
      "/create-pricing-plan",
      body,
      options
    );
  }

  /** Creates a pricing rule that can be associated to pricing plans. */
  createPricingRule(
    body: CreatePricingRuleRequest,
    options?: RequestOptions
  ): Promise<PricingRuleArnOutput> {
    return this.request<PricingRuleArnOutput>(
      "CreatePricingRule",
      "POST",
      "/create-pricing-rule",
      body,
      options
    );
  }

  /** Deletes a billing group. */
  deleteBillingGroup(
    body: DeleteBillingGroupRequest,
    options?: RequestOptions
  ): Promise<BillingGroupArnOutput> {
    return this.request<BillingGroupArnOutput>(
      "DeleteBillingGroup",
      "POST",
      "/delete-billing-group",
      body,
      options
    );
  }

  /** Deletes a custom line item in the current or previous billing period. */
  deleteCustomLineItem(
    body: DeleteCustomLineItemRequest,
    options?: RequestOptions
  ): Promise<CustomLineItemArnOutput> {
    return this.request<CustomLineItemArnOutput>(
      "DeleteCustomLineItem",
      "POST",
      "/delete-custom-line-item",
      body,
      options
    );
  }

  /** Deletes a pricing plan that is not associated with any billing group. */
  deletePricingPlan(
    body: DeletePricingPlanRequest,
    options?: RequestOptions
  ): Promise<PricingPlanArnOutput> {
    return this.request<PricingPlanArnOutput>(
      "DeletePricingPlan",
      "POST",
      "/delete-pricing-plan",
      body,
      options
    );
  }

  /** Deletes the pricing rule identified by the input ARN. */
  deletePricingRule(
    body: DeletePricingRuleRequest,
    options?: RequestOptions
  ): Promise<PricingRuleArnOutput> {
    return this.request<PricingRuleArnOutput>(
      "DeletePricingRule",
      "POST",
      "/delete-pricing-rule",
      body,
      options
    );
  }

  /** Removes the specified account IDs from the given billing group. */
  disassociateAccounts(
    body: DisassociateAccountsRequest,
    options?: RequestOptions
  ): Promise<AssociateAccountsOutput> {
    return this.request<AssociateAccountsOutput>(
      "DisassociateAccounts",
      "POST",
      "/disassociate-accounts",
      body,
      options
    );
  }

  /** Disassociates a list of pricing rules from a pricing plan. */
  disassociatePricingRules(
    body: DisassociatePricingRulesRequest,
    options?: RequestOptions
  ): Promise<AssociatePricingRulesOutput> {
    return this.request<AssociatePricingRulesOutput>(
      "DisassociatePricingRules",
      "PUT",
      "/disassociate-pricing-rules",
      body,
      options
    );
  }

  /** Lists linked accounts associated with the payer account. */
  listAccountAssociations(
    body: ListAccountAssociationsRequest = {},
    query: { NextToken?: QueryValue } = {},
    options?: RequestOptions
  ): Promise<ListAccountAssociationsOutput> {
    return this.request<ListAccountAssociationsOutput>(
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
    return this.request<ListBillingGroupCostReportsOutput>(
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
    return this.request<ListBillingGroupsOutput>(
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
    return this.request<ListCustomLineItemVersionsOutput>(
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
    return this.request<ListCustomLineItemsOutput>(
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
    return this.request<ListPricingPlansOutput>(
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
    return this.request<ListPricingPlansAssociatedWithPricingRuleOutput>(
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
    return this.request<ListPricingRulesOutput>(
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
    return this.request<ListPricingRulesAssociatedToPricingPlanOutput>(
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
    return this.request<ListResourcesAssociatedToCustomLineItemOutput>(
      "ListResourcesAssociatedToCustomLineItem",
      "POST",
      appendQuery("/list-resources-associated-to-custom-line-item", query),
      body,
      options
    );
  }

  /** Lists the tags of a resource. */
  listTagsForResource(
    resourceArn: ResourceArn,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.request<ListTagsForResourceResponse>(
      "ListTagsForResource",
      "GET",
      fillPath("/tags/{ResourceArn}", { ResourceArn: resourceArn }),
      undefined,
      options
    );
  }

  /** Associates the specified tags with a resource. */
  tagResource(
    resourceArn: ResourceArn,
    body: TagResourceRequest,
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    return this.request<EmptyResponse>(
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
    const path = appendQuery(fillPath("/tags/{ResourceArn}", { ResourceArn: resourceArn }), {
      tagKeys,
    });
    return this.request<EmptyResponse>("UntagResource", "DELETE", path, undefined, options);
  }

  /** Updates an existing billing group. */
  updateBillingGroup(
    body: UpdateBillingGroupRequest,
    options?: RequestOptions
  ): Promise<UpdateBillingGroupOutput> {
    return this.request<UpdateBillingGroupOutput>(
      "UpdateBillingGroup",
      "POST",
      "/update-billing-group",
      body,
      options
    );
  }

  /** Updates an existing custom line item in the current or previous billing period. */
  updateCustomLineItem(
    body: UpdateCustomLineItemRequest,
    options?: RequestOptions
  ): Promise<UpdateCustomLineItemOutput> {
    return this.request<UpdateCustomLineItemOutput>(
      "UpdateCustomLineItem",
      "POST",
      "/update-custom-line-item",
      body,
      options
    );
  }

  /** Updates an existing pricing plan. */
  updatePricingPlan(
    body: UpdatePricingPlanRequest,
    options?: RequestOptions
  ): Promise<UpdatePricingPlanOutput> {
    return this.request<UpdatePricingPlanOutput>(
      "UpdatePricingPlan",
      "PUT",
      "/update-pricing-plan",
      body,
      options
    );
  }

  /** Updates an existing pricing rule. */
  updatePricingRule(
    body: UpdatePricingRuleRequest,
    options?: RequestOptions
  ): Promise<UpdatePricingRuleOutput> {
    return this.request<UpdatePricingRuleOutput>(
      "UpdatePricingRule",
      "PUT",
      "/update-pricing-rule",
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: BillingConductorClientConfig = {}
): BillingConductorClient {
  return new BillingConductorClient(config);
}
