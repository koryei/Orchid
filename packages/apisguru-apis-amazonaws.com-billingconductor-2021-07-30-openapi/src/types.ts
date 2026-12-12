/**
 * Public type surface of the AWS Billing Conductor SDK.
 *
 * Types are erased at build time, so keeping them in their own module costs
 * nothing in the shipped bundle while leaving `src/client.ts` small and focused
 * on the runtime transport.
 */

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of `SDK_ENDPOINTS`. */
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

/** Configuration for `BillingConductorClient`. */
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

/** Query values accepted by the paginated operations. */
export type QueryValue = string | number | readonly string[] | undefined;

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

/** Filter applied to `listAccountAssociations`. */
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

/** Filter applied to `listBillingGroupCostReports`. */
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

/** Filter applied to `listBillingGroups`. */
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

/** Filter applied to `listCustomLineItems`. */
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

/** Filter applied to `listPricingPlans`. */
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

/** Filter applied to `listPricingRules`. */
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

/** Request body for `associateAccounts`. */
export type AssociateAccountsRequest = JsonObject & { Arn: BillingGroupArn; AccountIds: AccountId[] };
/** Request body for `associatePricingRules`. */
export type AssociatePricingRulesRequest = JsonObject & { Arn: PricingPlanArn; PricingRuleArns: PricingRuleArn[] };
/** Request body for `batchAssociateResourcesToCustomLineItem`. */
export type BatchAssociateResourcesToCustomLineItemRequest = JsonObject & {
  TargetArn: CustomLineItemArn;
  ResourceArns: string[];
  BillingPeriodRange?: CustomLineItemBillingPeriodRange;
};
/** Request body for `batchDisassociateResourcesFromCustomLineItem`. */
export type BatchDisassociateResourcesFromCustomLineItemRequest = JsonObject & {
  TargetArn: CustomLineItemArn;
  ResourceArns: string[];
  BillingPeriodRange?: CustomLineItemBillingPeriodRange;
};
/** Request body for `createBillingGroup`. */
export type CreateBillingGroupRequest = JsonObject & {
  Name: string;
  AccountGrouping: AccountGrouping;
  ComputationPreference: ComputationPreference;
  PrimaryAccountId?: AccountId;
  Description?: string;
  Tags?: TagMap;
};
/** Request body for `createCustomLineItem`. */
export type CreateCustomLineItemRequest = JsonObject & {
  Name: string;
  Description: string;
  BillingGroupArn: BillingGroupArn;
  ChargeDetails: CustomLineItemChargeDetails;
  BillingPeriodRange?: CustomLineItemBillingPeriodRange;
  Tags?: TagMap;
};
/** Request body for `createPricingPlan`. */
export type CreatePricingPlanRequest = JsonObject & {
  Name: string;
  Description?: string;
  PricingRuleArns?: PricingRuleArn[];
  Tags?: TagMap;
};
/** Tiering configuration supplied when creating a pricing rule. */
export interface CreateTieringInput {
  FreeTier: FreeTierConfig;
}
/** Request body for `createPricingRule`. */
export type CreatePricingRuleRequest = JsonObject & {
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
};
/** Request body for `deleteBillingGroup`. */
export type DeleteBillingGroupRequest = JsonObject & { Arn: BillingGroupArn };
/** Request body for `deleteCustomLineItem`. */
export type DeleteCustomLineItemRequest = JsonObject & {
  Arn: CustomLineItemArn;
  BillingPeriodRange?: CustomLineItemBillingPeriodRange;
};
/** Request body for `deletePricingPlan`. */
export type DeletePricingPlanRequest = JsonObject & { Arn: PricingPlanArn };
/** Request body for `deletePricingRule`. */
export type DeletePricingRuleRequest = JsonObject & { Arn: PricingRuleArn };
/** Request body for `disassociateAccounts`. */
export type DisassociateAccountsRequest = JsonObject & { Arn: BillingGroupArn; AccountIds: AccountId[] };
/** Request body for `disassociatePricingRules`. */
export type DisassociatePricingRulesRequest = JsonObject & { Arn: PricingPlanArn; PricingRuleArns: PricingRuleArn[] };
/** Request body for `listAccountAssociations`. */
export type ListAccountAssociationsRequest = JsonObject & {
  BillingPeriod?: BillingPeriod;
  Filters?: ListAccountAssociationsFilter;
  NextToken?: Token;
};
/** Request body for `listBillingGroupCostReports`. */
export type ListBillingGroupCostReportsRequest = JsonObject & {
  BillingPeriod?: BillingPeriod;
  MaxResults?: number;
  NextToken?: Token;
  Filters?: ListBillingGroupCostReportsFilter;
};
/** Request body for `listBillingGroups`. */
export type ListBillingGroupsRequest = JsonObject & {
  BillingPeriod?: BillingPeriod;
  MaxResults?: number;
  NextToken?: Token;
  Filters?: ListBillingGroupsFilter;
};
/** Request body for `listCustomLineItemVersions`. */
export type ListCustomLineItemVersionsRequest = JsonObject & {
  Arn: CustomLineItemArn;
  MaxResults?: number;
  NextToken?: Token;
  Filters?: ListCustomLineItemVersionsFilter;
};
/** Request body for `listCustomLineItems`. */
export type ListCustomLineItemsRequest = JsonObject & {
  BillingPeriod?: BillingPeriod;
  MaxResults?: number;
  NextToken?: Token;
  Filters?: ListCustomLineItemsFilter;
};
/** Request body for `listPricingPlans`. */
export type ListPricingPlansRequest = JsonObject & {
  BillingPeriod?: BillingPeriod;
  Filters?: ListPricingPlansFilter;
  MaxResults?: number;
  NextToken?: Token;
};
/** Request body for `listPricingPlansAssociatedWithPricingRule`. */
export type ListPricingPlansAssociatedWithPricingRuleRequest = JsonObject & {
  PricingRuleArn: PricingRuleArn;
  BillingPeriod?: BillingPeriod;
  MaxResults?: number;
  NextToken?: Token;
};
/** Request body for `listPricingRules`. */
export type ListPricingRulesRequest = JsonObject & {
  BillingPeriod?: BillingPeriod;
  Filters?: ListPricingRulesFilter;
  MaxResults?: number;
  NextToken?: Token;
};
/** Request body for `listPricingRulesAssociatedToPricingPlan`. */
export type ListPricingRulesAssociatedToPricingPlanRequest = JsonObject & {
  PricingPlanArn: PricingPlanArn;
  BillingPeriod?: BillingPeriod;
  MaxResults?: number;
  NextToken?: Token;
};
/** Request body for `listResourcesAssociatedToCustomLineItem`. */
export type ListResourcesAssociatedToCustomLineItemRequest = JsonObject & {
  Arn: CustomLineItemArn;
  BillingPeriod?: BillingPeriod;
  MaxResults?: number;
  NextToken?: Token;
  Filters?: ListResourcesAssociatedToCustomLineItemFilter;
};
/** Request body for `tagResource`. */
export type TagResourceRequest = JsonObject & { Tags: TagMap };
/** Request body for `updateBillingGroup`. */
export type UpdateBillingGroupRequest = JsonObject & {
  Arn: BillingGroupArn;
  Name?: string;
  Status?: BillingGroupStatus;
  ComputationPreference?: ComputationPreference;
  Description?: string;
  AccountGrouping?: ListBillingGroupAccountGrouping;
};
/** Request body for `updateCustomLineItem`. */
export type UpdateCustomLineItemRequest = JsonObject & {
  Arn: CustomLineItemArn;
  Name?: string;
  Description?: string;
  ChargeDetails?: UpdateCustomLineItemChargeDetails;
  BillingPeriodRange?: CustomLineItemBillingPeriodRange;
};
/** Request body for `updatePricingPlan`. */
export type UpdatePricingPlanRequest = JsonObject & {
  Arn: PricingPlanArn;
  Name?: string;
  Description?: string;
};
/** Tiering configuration supplied when updating a pricing rule. */
export interface UpdateTieringInput {
  FreeTier: FreeTierConfig;
}
/** Request body for `updatePricingRule`. */
export type UpdatePricingRuleRequest = JsonObject & {
  Arn: PricingRuleArn;
  Name?: string;
  Description?: string;
  Type?: PricingRuleType;
  ModifierPercentage?: number;
  Tiering?: UpdateTieringInput;
};

/** Response of `associateAccounts`. */
export interface AssociateAccountsOutput {
  Arn?: BillingGroupArn;
}
/** Response of `associatePricingRules`. */
export interface AssociatePricingRulesOutput {
  Arn?: PricingPlanArn;
}
/** Response of `batchAssociateResourcesToCustomLineItem`. */
export interface BatchAssociateResourcesToCustomLineItemOutput {
  SuccessfullyAssociatedResources?: AssociateResourceResponseElement[];
  FailedAssociatedResources?: AssociateResourceResponseElement[];
}
/** Response of `batchDisassociateResourcesFromCustomLineItem`. */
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
/** Response of `listAccountAssociations`. */
export interface ListAccountAssociationsOutput {
  LinkedAccounts?: AccountAssociationsListElement[];
  NextToken?: Token;
}
/** Response of `listBillingGroupCostReports`. */
export interface ListBillingGroupCostReportsOutput {
  BillingGroupCostReports?: BillingGroupCostReportElement[];
  NextToken?: Token;
}
/** Response of `listBillingGroups`. */
export interface ListBillingGroupsOutput {
  BillingGroups?: BillingGroupListElement[];
  NextToken?: Token;
}
/** Response of `listCustomLineItemVersions`. */
export interface ListCustomLineItemVersionsOutput {
  CustomLineItemVersions?: CustomLineItemVersionListElement[];
  NextToken?: Token;
}
/** Response of `listCustomLineItems`. */
export interface ListCustomLineItemsOutput {
  CustomLineItems?: CustomLineItemListElement[];
  NextToken?: Token;
}
/** Response of `listPricingPlans`. */
export interface ListPricingPlansOutput {
  BillingPeriod?: BillingPeriod;
  PricingPlans?: PricingPlanListElement[];
  NextToken?: Token;
}
/** Response of `listPricingPlansAssociatedWithPricingRule`. */
export interface ListPricingPlansAssociatedWithPricingRuleOutput {
  BillingPeriod?: BillingPeriod;
  PricingRuleArn?: PricingRuleArn;
  PricingPlanArns?: PricingPlanArn[];
  NextToken?: Token;
}
/** Response of `listPricingRules`. */
export interface ListPricingRulesOutput {
  BillingPeriod?: BillingPeriod;
  PricingRules?: PricingRuleListElement[];
  NextToken?: Token;
}
/** Response of `listPricingRulesAssociatedToPricingPlan`. */
export interface ListPricingRulesAssociatedToPricingPlanOutput {
  BillingPeriod?: BillingPeriod;
  PricingPlanArn?: PricingPlanArn;
  PricingRuleArns?: PricingRuleArn[];
  NextToken?: Token;
}
/** Response of `listResourcesAssociatedToCustomLineItem`. */
export interface ListResourcesAssociatedToCustomLineItemOutput {
  Arn?: CustomLineItemArn;
  AssociatedResources?: ListResourcesAssociatedToCustomLineItemResponseElement[];
  NextToken?: Token;
}
/** Response of `listTagsForResource`. */
export interface ListTagsForResourceResponse {
  Tags?: TagMap;
}
/** Response of `updateBillingGroup`. */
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
/** Response of `updateCustomLineItem`. */
export interface UpdateCustomLineItemOutput {
  Arn?: CustomLineItemArn;
  BillingGroupArn?: BillingGroupArn;
  Name?: string;
  Description?: string;
  ChargeDetails?: ListCustomLineItemChargeDetails;
  LastModifiedTime?: number;
  AssociationSize?: number;
}
/** Response of `updatePricingPlan`. */
export interface UpdatePricingPlanOutput {
  Arn?: PricingPlanArn;
  Name?: string;
  Description?: string;
  Size?: number;
  LastModifiedTime?: number;
}
/** Response of `updatePricingRule`. */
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

/** One row of the service operation table: HTTP method, path template, operation id. */
export type Operation = readonly [method: string, path: string, operationId: string];

/** One row of `OPERATIONS`. */
export type SdkEndpoint = Operation;

/** Query values of the paginated operations. */
export type PagingQuery = Record<string, QueryValue>;
