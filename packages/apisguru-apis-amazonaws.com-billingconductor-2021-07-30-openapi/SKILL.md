---
name: apisguru-apis-amazonaws-com-billingconductor-2021-07-30-openapi
description: Call the AWSBillingConductor API (version 2021-07-30, 31 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-billingconductor-2021-07-30-openapi. Use when a task mentions AWSBillingConductor or operations such as AssociateAccounts, AssociatePricingRules, BatchAssociateResourcesToCustomLineItem.
---

# AWSBillingConductor

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWSBillingConductor API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-billingconductor-2021-07-30-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-billingconductor-2021-07-30-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://billingconductor.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 31 shown)

- `AssociateAccounts` — `POST /associate-accounts`: Connects an array of account IDs in a consolidated billing family to a predefined billing group.
- `AssociatePricingRules` — `PUT /associate-pricing-rules`: Connects an array of PricingRuleArns to a defined PricingPlan .
- `BatchAssociateResourcesToCustomLineItem` — `PUT /batch-associate-resources-to-custom-line-item`: Associates a batch of resources to a percentage custom line item.
- `BatchDisassociateResourcesFromCustomLineItem` — `PUT /batch-disassociate-resources-from-custom-line-item`: Disassociates a batch of resources from a percentage custom line item.
- `CreateBillingGroup` — `POST /create-billing-group`: Creates a billing group that resembles a consolidated billing family that Amazon Web Services…
- `CreateCustomLineItem` — `POST /create-custom-line-item`: Creates a custom line item that can be used to create a one-time fixed charge that can be applied…
- `CreatePricingPlan` — `POST /create-pricing-plan`: Creates a pricing plan that is used for computing Amazon Web Services charges for billing groups.
- `CreatePricingRule` — `POST /create-pricing-rule`: Creates a pricing rule can be associated to a pricing plan, or a set of pricing plans.
- `DeleteBillingGroup` — `POST /delete-billing-group`: Deletes a billing group.
- `DeleteCustomLineItem` — `POST /delete-custom-line-item`: Deletes the custom line item identified by the given ARN in the current, or previous billing period.
- `DeletePricingPlan` — `POST /delete-pricing-plan`: Deletes a pricing plan.
- `DeletePricingRule` — `POST /delete-pricing-rule`: Deletes the pricing rule that's identified by the input Amazon Resource Name (ARN).
- `DisassociateAccounts` — `POST /disassociate-accounts`: Removes the specified list of account IDs from the given billing group.
- `DisassociatePricingRules` — `PUT /disassociate-pricing-rules`: Disassociates a list of pricing rules from a pricing plan.
- `ListAccountAssociations` — `POST /list-account-associations`: This is a paginated call to list linked accounts that are linked to the payer account for the…
- `ListBillingGroupCostReports` — `POST /list-billing-group-cost-reports`: A paginated call to retrieve a summary report of actual Amazon Web Services charges and the…
- `ListBillingGroups` — `POST /list-billing-groups`: A paginated call to retrieve a list of billing groups for the given billing period.
- `ListCustomLineItemVersions` — `POST /list-custom-line-item-versions`: A paginated call to get a list of all custom line item versions.
- `ListCustomLineItems` — `POST /list-custom-line-items`: A paginated call to get a list of all custom line items (FFLIs) for the given billing period.
- `ListPricingPlans` — `POST /list-pricing-plans`: A paginated call to get pricing plans for the given billing period.
- `ListPricingPlansAssociatedWithPricingRule` — `POST /list-pricing-plans-associated-with-pricing-rule`: A list of the pricing plans that are associated with a pricing rule.
- `ListPricingRules` — `POST /list-pricing-rules`: Describes a pricing rule that can be associated to a pricing plan, or set of pricing plans.
- `ListPricingRulesAssociatedToPricingPlan` — `POST /list-pricing-rules-associated-to-pricing-plan`: Lists the pricing rules that are associated with a pricing plan.
- `ListResourcesAssociatedToCustomLineItem` — `POST /list-resources-associated-to-custom-line-item`: List the resources that are associated to a custom line item.
- `ListTagsForResource` — `GET /tags/{ResourceArn}`: A list the tags for a resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-billingconductor-2021-07-30-openapi/`.
