/**
 * Typed method surface and tool descriptions of the AWS Billing Conductor SDK.
 *
 * Both are pure declarations keyed by operation id, so they live beside the
 * transport in `@factory/core` instead of being repeated in every package.
 */
import type * as T from "./billing-conductor-types";

/** Typed method surface merged into `BillingConductorClient`, one method per operation. */
export interface BillingConductorMethods {
  associateAccounts(body: T.AssociateAccountsRequest, options?: T.RequestOptions): Promise<T.AssociateAccountsOutput>;
  associatePricingRules(
    body: T.AssociatePricingRulesRequest,
    options?: T.RequestOptions
  ): Promise<T.AssociatePricingRulesOutput>;
  batchAssociateResourcesToCustomLineItem(
    body: T.BatchAssociateResourcesToCustomLineItemRequest,
    options?: T.RequestOptions
  ): Promise<T.BatchAssociateResourcesToCustomLineItemOutput>;
  batchDisassociateResourcesFromCustomLineItem(
    body: T.BatchDisassociateResourcesFromCustomLineItemRequest,
    options?: T.RequestOptions
  ): Promise<T.BatchDisassociateResourcesFromCustomLineItemOutput>;
  createBillingGroup(
    body: T.CreateBillingGroupRequest,
    options?: T.RequestOptions
  ): Promise<T.BillingGroupArnOutput>;
  createCustomLineItem(
    body: T.CreateCustomLineItemRequest,
    options?: T.RequestOptions
  ): Promise<T.CustomLineItemArnOutput>;
  createPricingPlan(body: T.CreatePricingPlanRequest, options?: T.RequestOptions): Promise<T.PricingPlanArnOutput>;
  createPricingRule(body: T.CreatePricingRuleRequest, options?: T.RequestOptions): Promise<T.PricingRuleArnOutput>;
  deleteBillingGroup(
    body: T.DeleteBillingGroupRequest,
    options?: T.RequestOptions
  ): Promise<T.BillingGroupArnOutput>;
  deleteCustomLineItem(
    body: T.DeleteCustomLineItemRequest,
    options?: T.RequestOptions
  ): Promise<T.CustomLineItemArnOutput>;
  deletePricingPlan(body: T.DeletePricingPlanRequest, options?: T.RequestOptions): Promise<T.PricingPlanArnOutput>;
  deletePricingRule(body: T.DeletePricingRuleRequest, options?: T.RequestOptions): Promise<T.PricingRuleArnOutput>;
  disassociateAccounts(
    body: T.DisassociateAccountsRequest,
    options?: T.RequestOptions
  ): Promise<T.AssociateAccountsOutput>;
  disassociatePricingRules(
    body: T.DisassociatePricingRulesRequest,
    options?: T.RequestOptions
  ): Promise<T.AssociatePricingRulesOutput>;
  listAccountAssociations(
    body?: T.ListAccountAssociationsRequest,
    query?: T.PagingQuery,
    options?: T.RequestOptions
  ): Promise<T.ListAccountAssociationsOutput>;
  listBillingGroupCostReports(
    body?: T.ListBillingGroupCostReportsRequest,
    query?: T.PagingQuery,
    options?: T.RequestOptions
  ): Promise<T.ListBillingGroupCostReportsOutput>;
  listBillingGroups(
    body?: T.ListBillingGroupsRequest,
    query?: T.PagingQuery,
    options?: T.RequestOptions
  ): Promise<T.ListBillingGroupsOutput>;
  listCustomLineItemVersions(
    body: T.ListCustomLineItemVersionsRequest,
    query?: T.PagingQuery,
    options?: T.RequestOptions
  ): Promise<T.ListCustomLineItemVersionsOutput>;
  listCustomLineItems(
    body?: T.ListCustomLineItemsRequest,
    query?: T.PagingQuery,
    options?: T.RequestOptions
  ): Promise<T.ListCustomLineItemsOutput>;
  listPricingPlans(
    body?: T.ListPricingPlansRequest,
    query?: T.PagingQuery,
    options?: T.RequestOptions
  ): Promise<T.ListPricingPlansOutput>;
  listPricingPlansAssociatedWithPricingRule(
    body: T.ListPricingPlansAssociatedWithPricingRuleRequest,
    query?: T.PagingQuery,
    options?: T.RequestOptions
  ): Promise<T.ListPricingPlansAssociatedWithPricingRuleOutput>;
  listPricingRules(
    body?: T.ListPricingRulesRequest,
    query?: T.PagingQuery,
    options?: T.RequestOptions
  ): Promise<T.ListPricingRulesOutput>;
  listPricingRulesAssociatedToPricingPlan(
    body: T.ListPricingRulesAssociatedToPricingPlanRequest,
    query?: T.PagingQuery,
    options?: T.RequestOptions
  ): Promise<T.ListPricingRulesAssociatedToPricingPlanOutput>;
  listResourcesAssociatedToCustomLineItem(
    body: T.ListResourcesAssociatedToCustomLineItemRequest,
    query?: T.PagingQuery,
    options?: T.RequestOptions
  ): Promise<T.ListResourcesAssociatedToCustomLineItemOutput>;
  updateBillingGroup(
    body: T.UpdateBillingGroupRequest,
    options?: T.RequestOptions
  ): Promise<T.UpdateBillingGroupOutput>;
  updateCustomLineItem(
    body: T.UpdateCustomLineItemRequest,
    options?: T.RequestOptions
  ): Promise<T.UpdateCustomLineItemOutput>;
  updatePricingPlan(
    body: T.UpdatePricingPlanRequest,
    options?: T.RequestOptions
  ): Promise<T.UpdatePricingPlanOutput>;
  updatePricingRule(body: T.UpdatePricingRuleRequest, options?: T.RequestOptions): Promise<T.UpdatePricingRuleOutput>;
}

/** Description of every operation exposed as an MCP tool, keyed by operation id. */
export const BILLING_CONDUCTOR_DESCRIPTIONS: Readonly<Record<string, string>> = {
  AssociateAccounts: "Connects an array of account IDs in a consolidated billing family to a billing group.",
  AssociatePricingRules: "Connects pricing rule ARNs to a defined pricing plan.",
  BatchAssociateResourcesToCustomLineItem: "Associates a batch of resources to a percentage custom line item.",
  BatchDisassociateResourcesFromCustomLineItem: "Disassociates a batch of resources from a percentage custom line item.",
  CreateBillingGroup: "Creates a billing group that resembles a consolidated billing family.",
  CreateCustomLineItem: "Creates a one-time fixed charge or discount applied to a single billing group.",
  CreatePricingPlan: "Creates a pricing plan used for computing charges for billing groups.",
  CreatePricingRule: "Creates a pricing rule that can be associated to pricing plans.",
  DeleteBillingGroup: "Deletes a billing group.",
  DeleteCustomLineItem: "Deletes the custom line item identified by the given ARN.",
  DeletePricingPlan: "Deletes a pricing plan that is not associated with any billing group.",
  DeletePricingRule: "Deletes the pricing rule identified by the input ARN.",
  DisassociateAccounts: "Removes the specified list of account IDs from the given billing group.",
  DisassociatePricingRules: "Disassociates a list of pricing rules from a pricing plan.",
  ListAccountAssociations: "Lists linked accounts that are linked to the payer account for a time period.",
  ListBillingGroupCostReports: "Summarises actual and computed charges for each billing group.",
  ListBillingGroups: "Lists billing groups for the given billing period.",
  ListCustomLineItemVersions: "Lists all custom line item versions.",
  ListCustomLineItems: "Lists all custom line items for the given billing period.",
  ListPricingPlans: "Lists pricing plans for the given billing period.",
  ListPricingPlansAssociatedWithPricingRule: "Lists the pricing plans associated with a pricing rule.",
  ListPricingRules: "Describes pricing rules that can be associated to pricing plans.",
  ListPricingRulesAssociatedToPricingPlan: "Lists the pricing rules associated with a pricing plan.",
  ListResourcesAssociatedToCustomLineItem: "Lists the resources associated with a custom line item.",
  ListTagsForResource: "Lists the tags for a resource.",
  TagResource: "Associates the specified tags with a resource.",
  UntagResource: "Deletes specified tags from a resource.",
  UpdateBillingGroup: "Updates an existing billing group.",
  UpdateCustomLineItem: "Updates an existing custom line item in the current or previous billing period.",
  UpdatePricingPlan: "Updates an existing pricing plan.",
  UpdatePricingRule: "Updates an existing pricing rule.",
};
