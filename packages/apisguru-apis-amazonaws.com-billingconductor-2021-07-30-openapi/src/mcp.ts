/**
 * Semantic MCP server for the AWS Billing Conductor API (2021-07-30).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 *
 * Input reaching a handler is untrusted: every payload is size limited,
 * depth limited, stripped of prototype-mutating keys and validated by Zod
 * before any network call happens.
 */
import { z } from "zod";
import {
  BillingConductorClient,
  MAX_PAYLOAD_DEPTH,
  sanitizeJsonValue,
  type AssociateAccountsRequest,
  type AssociatePricingRulesRequest,
  type BatchAssociateResourcesToCustomLineItemRequest,
  type BatchDisassociateResourcesFromCustomLineItemRequest,
  type CreateBillingGroupRequest,
  type CreateCustomLineItemRequest,
  type CreatePricingPlanRequest,
  type CreatePricingRuleRequest,
  type DeleteBillingGroupRequest,
  type DeleteCustomLineItemRequest,
  type DeletePricingPlanRequest,
  type DeletePricingRuleRequest,
  type DisassociateAccountsRequest,
  type DisassociatePricingRulesRequest,
  type JsonObject,
  type ListAccountAssociationsRequest,
  type ListBillingGroupCostReportsRequest,
  type ListBillingGroupsRequest,
  type ListCustomLineItemVersionsRequest,
  type ListCustomLineItemsRequest,
  type ListPricingPlansAssociatedWithPricingRuleRequest,
  type ListPricingPlansRequest,
  type ListPricingRulesAssociatedToPricingPlanRequest,
  type ListPricingRulesRequest,
  type ListResourcesAssociatedToCustomLineItemRequest,
  type TagResourceRequest,
  type UpdateBillingGroupRequest,
  type UpdateCustomLineItemRequest,
  type UpdatePricingPlanRequest,
  type UpdatePricingRuleRequest,
} from "./client";

/** Largest accepted MCP tool input, in characters of JSON. */
export const MAX_MCP_INPUT_BYTES = 262_144;
/** Longest accepted pagination token. */
export const MAX_TOKEN_LENGTH = 512;

const RESERVED_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const UNSAFE_SEQUENCE = /\.\.|%2e|%2f|%5c|\\|[\u0000-\u001f\u007f]/i;

/** Rejects dot segments, encoded slashes and control characters in identifiers. */
export function isSafeIdentifier(value: string): boolean {
  return !UNSAFE_SEQUENCE.test(value);
}

/**
 * Validates raw MCP input before it reaches any Zod schema or handler:
 * bounded size, bounded depth, no prototype-mutating keys.
 */
export function assertSafeMcpInput(input: unknown): unknown {
  let serialized: string;
  try {
    serialized = JSON.stringify(input) ?? "";
  } catch {
    throw new Error("MCP input must be JSON serializable");
  }
  if (serialized.length > MAX_MCP_INPUT_BYTES) {
    throw new Error("MCP input exceeds maximum size");
  }
  return sanitizeJsonValue(input, 0);
}

/** Parses raw input with a tool schema after the structural guards ran. */
export function parseToolInput<S extends z.ZodTypeAny>(schema: S, input: unknown): z.infer<S> {
  const guarded = assertSafeMcpInput(input);
  return schema.parse(guarded) as z.infer<S>;
}

const arnPattern =
  /^(arn:aws(-cn)?:billingconductor::[0-9]{12}:(billinggroup|pricingplan|pricingrule|customlineitem)\/)?[a-zA-Z0-9-]+$/;
const safeArnPattern =
  /^(?!.*(?:\.\.|%2e|%2f|%5c|\\|[\u0000-\u001f\u007f])).*$/i;

function arnSchema(description: string): z.ZodString {
  return z.string().min(1).max(100).regex(arnPattern).describe(description);
}

const billingGroupArnSchema = arnSchema(
  "Billing group ARN or 12 digit account ID identifying the billing group."
);

const pricingPlanArnSchema = arnSchema(
  "Pricing plan ARN or 10 character pricing plan identifier."
);

const pricingRuleArnSchema = arnSchema(
  "Pricing rule ARN or 10 character pricing rule identifier."
);

const customLineItemArnSchema = arnSchema(
  "Custom line item ARN or 10 character custom line item identifier."
);

const resourceArnSchema = z
  .string()
  .min(1)
  .max(100)
  .regex(safeArnPattern)
  .describe("ARN of the tagged resource (billing group, pricing plan, pricing rule or custom line item).");

const accountIdSchema = z
  .string()
  .regex(/^[0-9]{12}$/)
  .describe("12 digit Amazon Web Services account ID.");

const accountIdListSchema = z
  .array(accountIdSchema)
  .min(1)
  .max(30)
  .describe("Between 1 and 30 account IDs.");

const billingPeriodSchema = z
  .string()
  .regex(/^\d{4}-(0?[1-9]|1[012])$/)
  .describe("Billing period in YYYY-MM form, for example 2024-01.");

const nextTokenSchema = z
  .string()
  .max(MAX_TOKEN_LENGTH)
  .describe("Opaque pagination token returned by a previous call.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of results to return, between 1 and 100.");

const tagMapSchema = z
  .record(z.string().min(1).max(128), z.string().max(256))
  .refine((tags) => Object.keys(tags).every((key) => !RESERVED_KEYS.has(key)), {
    message: "Reserved tag key",
  })
  .describe("Map of tag keys to tag values.");

const billingPeriodRangeSchema = z
  .object({
    InclusiveStartBillingPeriod: billingPeriodSchema,
    ExclusiveEndBillingPeriod: billingPeriodSchema.optional(),
  })
  .describe("Billing period range the request applies to.");

const billingGroupStatusSchema = z
  .enum(["ACTIVE", "PRIMARY_ACCOUNT_MISSING"])
  .describe("Status of a billing group.");

const pricingRuleScopeSchema = z
  .enum(["GLOBAL", "SERVICE", "BILLING_ENTITY", "SKU"])
  .describe("Scope a pricing rule applies to.");

const pricingRuleTypeSchema = z
  .enum(["MARKUP", "DISCOUNT", "TIERING"])
  .describe("Kind of modifier a pricing rule applies.");

const customLineItemTypeSchema = z
  .enum(["CREDIT", "FEE"])
  .describe("Whether the custom line item is a credit or a fee.");

const computationPreferenceSchema = z
  .object({ PricingPlanArn: pricingPlanArnSchema })
  .describe("Pricing plan used to compute charges for the billing group.");

const paginationQuerySchema = {
  MaxResults: z
    .string()
    .max(64)
    .optional()
    .describe("Query-string pagination limit forwarded to the service."),
  NextToken: z
    .string()
    .max(MAX_TOKEN_LENGTH)
    .optional()
    .describe("Query-string pagination token forwarded to the service."),
};

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: BillingConductorClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: BillingConductorClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: BillingConductorClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: BillingConductorClient | null = null;

/** Maximum object nesting accepted by any tool input. */
export const MCP_MAX_DEPTH = MAX_PAYLOAD_DEPTH;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): BillingConductorClient {
  if (sharedClient === null) {
    sharedClient = new BillingConductorClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: BillingConductorClient): Promise<unknown> => {
      const parsed = parseToolInput(spec.inputSchema, input);
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Builds the idempotency header options, or undefined when no token was given. */
function clientTokenOptions(token: string | undefined): { headers: Record<string, string> } | undefined {
  if (token === undefined) {
    return undefined;
  }
  if (!/^[a-zA-Z0-9-]+$/.test(token)) {
    throw new Error("Invalid client token");
  }
  return { headers: { "X-Amzn-Client-Token": token } };
}

const clientTokenSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9-]+$/)
  .optional()
  .describe("Idempotency token sent as the X-Amzn-Client-Token header.");

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AssociateAccounts",
    description: "Connects an array of account IDs in a consolidated billing family to a billing group.",
    method: "POST",
    path: "/associate-accounts",
    inputSchema: z.object({
      Arn: billingGroupArnSchema,
      AccountIds: accountIdListSchema,
    }),
    handler: (input, client) => client.associateAccounts(input as AssociateAccountsRequest),
  }),
  defineTool({
    name: "AssociatePricingRules",
    description: "Connects an array of pricing rule ARNs to a defined pricing plan.",
    method: "PUT",
    path: "/associate-pricing-rules",
    inputSchema: z.object({
      Arn: pricingPlanArnSchema,
      PricingRuleArns: z.array(pricingRuleArnSchema).min(1).max(30),
    }),
    handler: (input, client) => client.associatePricingRules(input as AssociatePricingRulesRequest),
  }),
  defineTool({
    name: "BatchAssociateResourcesToCustomLineItem",
    description: "Associates a batch of resources to a percentage custom line item.",
    method: "PUT",
    path: "/batch-associate-resources-to-custom-line-item",
    inputSchema: z.object({
      TargetArn: customLineItemArnSchema,
      ResourceArns: z.array(z.string().min(1).max(100)).min(1).max(30),
      BillingPeriodRange: billingPeriodRangeSchema.optional(),
    }),
    handler: (input, client) =>
      client.batchAssociateResourcesToCustomLineItem(
        input as BatchAssociateResourcesToCustomLineItemRequest
      ),
  }),
  defineTool({
    name: "BatchDisassociateResourcesFromCustomLineItem",
    description: "Disassociates a batch of resources from a percentage custom line item.",
    method: "PUT",
    path: "/batch-disassociate-resources-from-custom-line-item",
    inputSchema: z.object({
      TargetArn: customLineItemArnSchema,
      ResourceArns: z.array(z.string().min(1).max(100)).min(1).max(30),
      BillingPeriodRange: billingPeriodRangeSchema.optional(),
    }),
    handler: (input, client) =>
      client.batchDisassociateResourcesFromCustomLineItem(
        input as BatchDisassociateResourcesFromCustomLineItemRequest
      ),
  }),
  defineTool({
    name: "CreateBillingGroup",
    description: "Creates a billing group that resembles a consolidated billing family.",
    method: "POST",
    path: "/create-billing-group",
    inputSchema: z.object({
      Name: z.string().min(1).max(128).describe("Unique billing group name."),
      AccountGrouping: z
        .object({
          LinkedAccountIds: accountIdListSchema,
          AutoAssociate: z.boolean().optional(),
        })
        .describe("Accounts that make up the billing group."),
      ComputationPreference: computationPreferenceSchema,
      PrimaryAccountId: accountIdSchema.optional(),
      Description: z.string().max(1024).optional(),
      Tags: tagMapSchema.optional(),
      ClientToken: clientTokenSchema,
    }),
    handler: (input, client) => {
      const { ClientToken, ...body } = input;
      return client.createBillingGroup(
        body as CreateBillingGroupRequest,
        clientTokenOptions(ClientToken)
      );
    },
  }),
  defineTool({
    name: "CreateCustomLineItem",
    description: "Creates a one-time fixed charge or discount applied to a single billing group.",
    method: "POST",
    path: "/create-custom-line-item",
    inputSchema: z.object({
      Name: z.string().min(1).max(128),
      Description: z.string().min(1).max(255),
      BillingGroupArn: billingGroupArnSchema,
      ChargeDetails: z.object({
        Flat: z.object({ ChargeValue: z.number().min(0).max(1_000_000) }).optional(),
        Percentage: z
          .object({
            PercentageValue: z.number().min(0).max(10_000),
            AssociatedValues: z.array(z.string().min(1).max(100)).max(5).optional(),
          })
          .optional(),
        Type: customLineItemTypeSchema,
      }),
      BillingPeriodRange: billingPeriodRangeSchema.optional(),
      Tags: tagMapSchema.optional(),
      ClientToken: clientTokenSchema,
    }),
    handler: (input, client) => {
      const { ClientToken, ...body } = input;
      return client.createCustomLineItem(
        body as CreateCustomLineItemRequest,
        clientTokenOptions(ClientToken)
      );
    },
  }),
  defineTool({
    name: "CreatePricingPlan",
    description: "Creates a pricing plan used for computing charges for billing groups.",
    method: "POST",
    path: "/create-pricing-plan",
    inputSchema: z.object({
      Name: z.string().min(1).max(128),
      Description: z.string().max(1024).optional(),
      PricingRuleArns: z.array(pricingRuleArnSchema).max(30).optional(),
      Tags: tagMapSchema.optional(),
      ClientToken: clientTokenSchema,
    }),
    handler: (input, client) => {
      const { ClientToken, ...body } = input;
      return client.createPricingPlan(
        body as CreatePricingPlanRequest,
        clientTokenOptions(ClientToken)
      );
    },
  }),
  defineTool({
    name: "CreatePricingRule",
    description: "Creates a pricing rule that can be associated to pricing plans.",
    method: "POST",
    path: "/create-pricing-rule",
    inputSchema: z.object({
      Name: z.string().min(1).max(128),
      Scope: pricingRuleScopeSchema,
      Type: pricingRuleTypeSchema,
      Description: z.string().max(1024).optional(),
      ModifierPercentage: z.number().min(0).optional(),
      Service: z.string().min(1).max(128).optional(),
      Tags: tagMapSchema.optional(),
      BillingEntity: z.string().min(1).max(128).optional(),
      Tiering: z.object({ FreeTier: z.object({ Activated: z.boolean() }) }).optional(),
      UsageType: z.string().min(1).max(256).optional(),
      Operation: z.string().min(1).max(256).optional(),
      ClientToken: clientTokenSchema,
    }),
    handler: (input, client) => {
      const { ClientToken, ...body } = input;
      return client.createPricingRule(
        body as CreatePricingRuleRequest,
        clientTokenOptions(ClientToken)
      );
    },
  }),
  defineTool({
    name: "DeleteBillingGroup",
    description: "Deletes a billing group.",
    method: "POST",
    path: "/delete-billing-group",
    inputSchema: z.object({ Arn: billingGroupArnSchema }),
    handler: (input, client) => client.deleteBillingGroup(input as DeleteBillingGroupRequest),
  }),
  defineTool({
    name: "DeleteCustomLineItem",
    description: "Deletes the custom line item identified by the given ARN.",
    method: "POST",
    path: "/delete-custom-line-item",
    inputSchema: z.object({
      Arn: customLineItemArnSchema,
      BillingPeriodRange: billingPeriodRangeSchema.optional(),
    }),
    handler: (input, client) => client.deleteCustomLineItem(input as DeleteCustomLineItemRequest),
  }),
  defineTool({
    name: "DeletePricingPlan",
    description: "Deletes a pricing plan that is not associated with any billing group.",
    method: "POST",
    path: "/delete-pricing-plan",
    inputSchema: z.object({ Arn: pricingPlanArnSchema }),
    handler: (input, client) => client.deletePricingPlan(input as DeletePricingPlanRequest),
  }),
  defineTool({
    name: "DeletePricingRule",
    description: "Deletes the pricing rule identified by the input ARN.",
    method: "POST",
    path: "/delete-pricing-rule",
    inputSchema: z.object({ Arn: pricingRuleArnSchema }),
    handler: (input, client) => client.deletePricingRule(input as DeletePricingRuleRequest),
  }),
  defineTool({
    name: "DisassociateAccounts",
    description: "Removes the specified list of account IDs from the given billing group.",
    method: "POST",
    path: "/disassociate-accounts",
    inputSchema: z.object({
      Arn: billingGroupArnSchema,
      AccountIds: accountIdListSchema,
    }),
    handler: (input, client) => client.disassociateAccounts(input as DisassociateAccountsRequest),
  }),
  defineTool({
    name: "DisassociatePricingRules",
    description: "Disassociates a list of pricing rules from a pricing plan.",
    method: "PUT",
    path: "/disassociate-pricing-rules",
    inputSchema: z.object({
      Arn: pricingPlanArnSchema,
      PricingRuleArns: z.array(pricingRuleArnSchema).min(1).max(30),
    }),
    handler: (input, client) =>
      client.disassociatePricingRules(input as DisassociatePricingRulesRequest),
  }),
  defineTool({
    name: "ListAccountAssociations",
    description: "Lists linked accounts that are linked to the payer account for a time period.",
    method: "POST",
    path: "/list-account-associations",
    inputSchema: z.object({
      BillingPeriod: billingPeriodSchema.optional(),
      Filters: z
        .object({
          Association: z.string().max(100).optional(),
          AccountId: accountIdSchema.optional(),
          AccountIds: accountIdListSchema.optional(),
        })
        .optional(),
      NextToken: nextTokenSchema.optional(),
      QueryNextToken: paginationQuerySchema.NextToken,
    }),
    handler: (input, client) => {
      const { QueryNextToken, ...body } = input;
      return client.listAccountAssociations(body as ListAccountAssociationsRequest, {
        NextToken: QueryNextToken,
      });
    },
  }),
  defineTool({
    name: "ListBillingGroupCostReports",
    description: "Summarises actual and computed charges for each billing group.",
    method: "POST",
    path: "/list-billing-group-cost-reports",
    inputSchema: z.object({
      BillingPeriod: billingPeriodSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      Filters: z.object({ BillingGroupArns: z.array(billingGroupArnSchema).min(1).max(100) }).optional(),
      QueryMaxResults: paginationQuerySchema.MaxResults,
      QueryNextToken: paginationQuerySchema.NextToken,
    }),
    handler: (input, client) => {
      const { QueryMaxResults, QueryNextToken, ...body } = input;
      return client.listBillingGroupCostReports(body as ListBillingGroupCostReportsRequest, {
        MaxResults: QueryMaxResults,
        NextToken: QueryNextToken,
      });
    },
  }),
  defineTool({
    name: "ListBillingGroups",
    description: "Lists billing groups for the given billing period.",
    method: "POST",
    path: "/list-billing-groups",
    inputSchema: z.object({
      BillingPeriod: billingPeriodSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      Filters: z
        .object({
          Arns: z.array(billingGroupArnSchema).min(1).max(100).optional(),
          PricingPlan: pricingPlanArnSchema.optional(),
          Statuses: z.array(billingGroupStatusSchema).min(1).max(2).optional(),
          AutoAssociate: z.boolean().optional(),
        })
        .optional(),
      QueryMaxResults: paginationQuerySchema.MaxResults,
      QueryNextToken: paginationQuerySchema.NextToken,
    }),
    handler: (input, client) => {
      const { QueryMaxResults, QueryNextToken, ...body } = input;
      return client.listBillingGroups(body as ListBillingGroupsRequest, {
        MaxResults: QueryMaxResults,
        NextToken: QueryNextToken,
      });
    },
  }),
  defineTool({
    name: "ListCustomLineItemVersions",
    description: "Lists all custom line item versions.",
    method: "POST",
    path: "/list-custom-line-item-versions",
    inputSchema: z.object({
      Arn: customLineItemArnSchema,
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      Filters: z
        .object({
          BillingPeriodRange: z
            .object({
              StartBillingPeriod: billingPeriodSchema.optional(),
              EndBillingPeriod: billingPeriodSchema.optional(),
            })
            .optional(),
        })
        .optional(),
      QueryMaxResults: paginationQuerySchema.MaxResults,
      QueryNextToken: paginationQuerySchema.NextToken,
    }),
    handler: (input, client) => {
      const { QueryMaxResults, QueryNextToken, ...body } = input;
      return client.listCustomLineItemVersions(body as ListCustomLineItemVersionsRequest, {
        MaxResults: QueryMaxResults,
        NextToken: QueryNextToken,
      });
    },
  }),
  defineTool({
    name: "ListCustomLineItems",
    description: "Lists all custom line items for the given billing period.",
    method: "POST",
    path: "/list-custom-line-items",
    inputSchema: z.object({
      BillingPeriod: billingPeriodSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      Filters: z
        .object({
          Names: z.array(z.string().min(1).max(128)).min(1).max(100).optional(),
          BillingGroups: z.array(billingGroupArnSchema).min(1).max(100).optional(),
          Arns: z.array(customLineItemArnSchema).min(1).max(100).optional(),
        })
        .optional(),
      QueryMaxResults: paginationQuerySchema.MaxResults,
      QueryNextToken: paginationQuerySchema.NextToken,
    }),
    handler: (input, client) => {
      const { QueryMaxResults, QueryNextToken, ...body } = input;
      return client.listCustomLineItems(body as ListCustomLineItemsRequest, {
        MaxResults: QueryMaxResults,
        NextToken: QueryNextToken,
      });
    },
  }),
  defineTool({
    name: "ListPricingPlans",
    description: "Lists pricing plans for the given billing period.",
    method: "POST",
    path: "/list-pricing-plans",
    inputSchema: z.object({
      BillingPeriod: billingPeriodSchema.optional(),
      Filters: z.object({ Arns: z.array(pricingPlanArnSchema).min(1).max(100) }).optional(),
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      QueryMaxResults: paginationQuerySchema.MaxResults,
      QueryNextToken: paginationQuerySchema.NextToken,
    }),
    handler: (input, client) => {
      const { QueryMaxResults, QueryNextToken, ...body } = input;
      return client.listPricingPlans(body as ListPricingPlansRequest, {
        MaxResults: QueryMaxResults,
        NextToken: QueryNextToken,
      });
    },
  }),
  defineTool({
    name: "ListPricingPlansAssociatedWithPricingRule",
    description: "Lists the pricing plans associated with a pricing rule.",
    method: "POST",
    path: "/list-pricing-plans-associated-with-pricing-rule",
    inputSchema: z.object({
      PricingRuleArn: pricingRuleArnSchema,
      BillingPeriod: billingPeriodSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      QueryMaxResults: paginationQuerySchema.MaxResults,
      QueryNextToken: paginationQuerySchema.NextToken,
    }),
    handler: (input, client) => {
      const { QueryMaxResults, QueryNextToken, ...body } = input;
      return client.listPricingPlansAssociatedWithPricingRule(
        body as ListPricingPlansAssociatedWithPricingRuleRequest,
        { MaxResults: QueryMaxResults, NextToken: QueryNextToken }
      );
    },
  }),
  defineTool({
    name: "ListPricingRules",
    description: "Describes pricing rules that can be associated to pricing plans.",
    method: "POST",
    path: "/list-pricing-rules",
    inputSchema: z.object({
      BillingPeriod: billingPeriodSchema.optional(),
      Filters: z.object({ Arns: z.array(pricingRuleArnSchema).min(1).max(100) }).optional(),
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      QueryMaxResults: paginationQuerySchema.MaxResults,
      QueryNextToken: paginationQuerySchema.NextToken,
    }),
    handler: (input, client) => {
      const { QueryMaxResults, QueryNextToken, ...body } = input;
      return client.listPricingRules(body as ListPricingRulesRequest, {
        MaxResults: QueryMaxResults,
        NextToken: QueryNextToken,
      });
    },
  }),
  defineTool({
    name: "ListPricingRulesAssociatedToPricingPlan",
    description: "Lists the pricing rules associated with a pricing plan.",
    method: "POST",
    path: "/list-pricing-rules-associated-to-pricing-plan",
    inputSchema: z.object({
      PricingPlanArn: pricingPlanArnSchema,
      BillingPeriod: billingPeriodSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      QueryMaxResults: paginationQuerySchema.MaxResults,
      QueryNextToken: paginationQuerySchema.NextToken,
    }),
    handler: (input, client) => {
      const { QueryMaxResults, QueryNextToken, ...body } = input;
      return client.listPricingRulesAssociatedToPricingPlan(
        body as ListPricingRulesAssociatedToPricingPlanRequest,
        { MaxResults: QueryMaxResults, NextToken: QueryNextToken }
      );
    },
  }),
  defineTool({
    name: "ListResourcesAssociatedToCustomLineItem",
    description: "Lists the resources associated with a custom line item.",
    method: "POST",
    path: "/list-resources-associated-to-custom-line-item",
    inputSchema: z.object({
      Arn: customLineItemArnSchema,
      BillingPeriod: billingPeriodSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      Filters: z.object({ Relationship: z.enum(["PARENT", "CHILD"]).optional() }).optional(),
      QueryMaxResults: paginationQuerySchema.MaxResults,
      QueryNextToken: paginationQuerySchema.NextToken,
    }),
    handler: (input, client) => {
      const { QueryMaxResults, QueryNextToken, ...body } = input;
      return client.listResourcesAssociatedToCustomLineItem(
        body as ListResourcesAssociatedToCustomLineItemRequest,
        { MaxResults: QueryMaxResults, NextToken: QueryNextToken }
      );
    },
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags for a resource.",
    method: "GET",
    path: "/tags/{ResourceArn}",
    inputSchema: z.object({ ResourceArn: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input.ResourceArn),
  }),
  defineTool({
    name: "TagResource",
    description: "Associates the specified tags with a resource.",
    method: "POST",
    path: "/tags/{ResourceArn}",
    inputSchema: z.object({ ResourceArn: resourceArnSchema, Tags: tagMapSchema }),
    handler: (input, client) =>
      client.tagResource(input.ResourceArn, { Tags: input.Tags } as TagResourceRequest),
  }),
  defineTool({
    name: "UntagResource",
    description: "Deletes specified tags from a resource.",
    method: "DELETE",
    path: "/tags/{ResourceArn}#tagKeys",
    inputSchema: z.object({
      ResourceArn: resourceArnSchema,
      tagKeys: z.array(z.string().min(1).max(128)).min(1).max(200),
    }),
    handler: (input, client) => client.untagResource(input.ResourceArn, input.tagKeys),
  }),
  defineTool({
    name: "UpdateBillingGroup",
    description: "Updates an existing billing group.",
    method: "POST",
    path: "/update-billing-group",
    inputSchema: z.object({
      Arn: billingGroupArnSchema,
      Name: z.string().min(1).max(128).optional(),
      Status: billingGroupStatusSchema.optional(),
      ComputationPreference: computationPreferenceSchema.optional(),
      Description: z.string().max(1024).optional(),
      AccountGrouping: z.object({ AutoAssociate: z.boolean().optional() }).optional(),
    }),
    handler: (input, client) => client.updateBillingGroup(input as UpdateBillingGroupRequest),
  }),
  defineTool({
    name: "UpdateCustomLineItem",
    description: "Updates an existing custom line item in the current or previous billing period.",
    method: "POST",
    path: "/update-custom-line-item",
    inputSchema: z.object({
      Arn: customLineItemArnSchema,
      Name: z.string().min(1).max(128).optional(),
      Description: z.string().min(1).max(255).optional(),
      ChargeDetails: z
        .object({
          Flat: z.object({ ChargeValue: z.number().min(0).max(1_000_000) }).optional(),
          Percentage: z.object({ PercentageValue: z.number().min(0).max(10_000) }).optional(),
        })
        .optional(),
      BillingPeriodRange: billingPeriodRangeSchema.optional(),
    }),
    handler: (input, client) => client.updateCustomLineItem(input as UpdateCustomLineItemRequest),
  }),
  defineTool({
    name: "UpdatePricingPlan",
    description: "Updates an existing pricing plan.",
    method: "PUT",
    path: "/update-pricing-plan",
    inputSchema: z.object({
      Arn: pricingPlanArnSchema,
      Name: z.string().min(1).max(128).optional(),
      Description: z.string().max(1024).optional(),
    }),
    handler: (input, client) => client.updatePricingPlan(input as UpdatePricingPlanRequest),
  }),
  defineTool({
    name: "UpdatePricingRule",
    description: "Updates an existing pricing rule.",
    method: "PUT",
    path: "/update-pricing-rule",
    inputSchema: z.object({
      Arn: pricingRuleArnSchema,
      Name: z.string().min(1).max(128).optional(),
      Description: z.string().max(1024).optional(),
      Type: pricingRuleTypeSchema.optional(),
      ModifierPercentage: z.number().min(0).optional(),
      Tiering: z.object({ FreeTier: z.object({ Activated: z.boolean() }) }).optional(),
    }),
    handler: (input, client) => client.updatePricingRule(input as UpdatePricingRuleRequest),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: BillingConductorClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
