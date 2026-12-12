/**
 * Semantic MCP server for the AWS Billing Conductor API (2021-07-30).
 *
 * Every OpenAPI operation becomes one MCP tool. Tool rows live in one table and
 * each tool's Zod schema is assembled from the row's path, body and query
 * fields, so the surface stays in lockstep with `OPERATIONS`.
 *
 * Input reaching a handler is untrusted: every payload is size limited, depth
 * limited, stripped of prototype-mutating keys and validated by Zod before any
 * network call happens. The structural guards come from `@factory/core`.
 */
import { z } from "zod";
import { MAX_TOKEN_LENGTH, parseToolInput } from "@factory/core/mcp-input-guard";
import { BILLING_CONDUCTOR_DESCRIPTIONS } from "@factory/core/billing-conductor-surface";
import {
  BillingConductorClient,
  OPERATIONS,
  type JsonObject,
  type QueryValue,
  type RequestOptions,
} from "./client";
import { MAX_MCP_INPUT_BYTES, MCP_MAX_DEPTH, assertSafeMcpInput, isSafeIdentifier } from "./guards";
import {
  accountIdListSchema,
  arnSchema,
  billingPeriodRangeSchema,
  billingPeriodSchema,
  computationPreferenceSchema,
  customLineItemTypeSchema,
  maxResultsSchema,
  nextTokenSchema,
  pagingBodyShape,
  pagingQueryShape,
  pricingRuleArnListSchema,
  pricingRuleScopeSchema,
  pricingRuleTypeSchema,
  resourceArnListSchema,
  tagMapSchema,
  tieringSchema,
  arnListSchema,
  associationSchema,
  billingGroupStatusSchema,
  clientTokenSchema,
  accountIdSchema,
} from "./mcp-head";

export { MAX_MCP_INPUT_BYTES, MAX_TOKEN_LENGTH, MCP_MAX_DEPTH, assertSafeMcpInput, isSafeIdentifier, parseToolInput };

const CLIENT_TOKEN = /^[a-zA-Z0-9-]+$/;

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

/** One row of the MCP tool table. */
interface ToolRow {
  readonly id: string;
  readonly path?: z.ZodRawShape;
  readonly body?: z.ZodRawShape;
  readonly query?: z.ZodRawShape;
}

let sharedClient: BillingConductorClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): BillingConductorClient {
  if (sharedClient === null) {
    sharedClient = new BillingConductorClient();
  }
  return sharedClient;
}

/** Builds one MCP tool from its table row. */
function buildTool(row: ToolRow): McpTool {
  const operation = OPERATIONS.find((entry) => entry[2] === row.id);
  if (operation === undefined) {
    throw new Error(`Unknown operation: ${row.id}`);
  }
  const [method, path] = operation;
  const schema = z.object({ ...row.path, ...row.body, ...row.query });
  const pathKeys = Object.keys(row.path ?? {});
  const queryKeys = Object.keys(row.query ?? {});

  return {
    name: row.id,
    description: BILLING_CONDUCTOR_DESCRIPTIONS[row.id] ?? row.id,
    method,
    path,
    inputSchema: schema,
    handler: (input: unknown, client?: BillingConductorClient): Promise<unknown> => {
      const parsed = parseToolInput(schema, input) as Record<string, unknown>;
      const pathParams: Record<string, string> = {};
      const query: Record<string, QueryValue> = {};
      const body: JsonObject = {};
      for (const [key, value] of Object.entries(parsed)) {
        if (value === undefined) {
          continue;
        }
        if (pathKeys.includes(key)) {
          pathParams[key] = String(value);
        } else if (queryKeys.includes(key)) {
          query[key.startsWith("Query") ? key.slice(5) : key] = value as QueryValue;
        } else {
          body[key] = value;
        }
      }
      const clientToken = body.ClientToken;
      delete body.ClientToken;
      let options: RequestOptions | undefined;
      if (clientToken !== undefined) {
        if (typeof clientToken !== "string" || !CLIENT_TOKEN.test(clientToken)) {
          throw new Error("Invalid client token");
        }
        options = { headers: { "X-Amzn-Client-Token": clientToken } };
      }
      const payload = Object.keys(body).length === 0 ? undefined : body;
      return (client ?? getSharedClient()).dispatch(row.id, payload, query, pathParams, options);
    },
  };
}

/** One row per operation: the fields its MCP tool accepts. */
const TOOL_ROWS: readonly ToolRow[] = [
  { id: "AssociateAccounts", body: { Arn: arnSchema, AccountIds: accountIdListSchema } },
  { id: "AssociatePricingRules", body: { Arn: arnSchema, PricingRuleArns: pricingRuleArnListSchema } },
  {
    id: "BatchAssociateResourcesToCustomLineItem",
    body: {
      TargetArn: arnSchema,
      ResourceArns: resourceArnListSchema,
      BillingPeriodRange: billingPeriodRangeSchema.optional(),
    },
  },
  {
    id: "BatchDisassociateResourcesFromCustomLineItem",
    body: {
      TargetArn: arnSchema,
      ResourceArns: resourceArnListSchema,
      BillingPeriodRange: billingPeriodRangeSchema.optional(),
    },
  },
  {
    id: "CreateBillingGroup",
    body: {
      Name: z.string().min(1).max(128),
      AccountGrouping: z.object({ LinkedAccountIds: accountIdListSchema, AutoAssociate: z.boolean().optional() }),
      ComputationPreference: computationPreferenceSchema,
      PrimaryAccountId: accountIdSchema.optional(),
      Description: z.string().max(1024).optional(),
      Tags: tagMapSchema.optional(),
      ClientToken: clientTokenSchema,
    },
  },
  {
    id: "CreateCustomLineItem",
    body: {
      Name: z.string().min(1).max(128),
      Description: z.string().min(1).max(255),
      BillingGroupArn: arnSchema,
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
    },
  },
  {
    id: "CreatePricingPlan",
    body: {
      Name: z.string().min(1).max(128),
      Description: z.string().max(1024).optional(),
      PricingRuleArns: z.array(arnSchema).max(30).optional(),
      Tags: tagMapSchema.optional(),
      ClientToken: clientTokenSchema,
    },
  },
  {
    id: "CreatePricingRule",
    body: {
      Name: z.string().min(1).max(128),
      Scope: pricingRuleScopeSchema,
      Type: pricingRuleTypeSchema,
      Description: z.string().max(1024).optional(),
      ModifierPercentage: z.number().min(0).optional(),
      Service: z.string().min(1).max(128).optional(),
      Tags: tagMapSchema.optional(),
      BillingEntity: z.string().min(1).max(128).optional(),
      Tiering: tieringSchema.optional(),
      UsageType: z.string().min(1).max(256).optional(),
      Operation: z.string().min(1).max(256).optional(),
      ClientToken: clientTokenSchema,
    },
  },
  { id: "DeleteBillingGroup", body: { Arn: arnSchema } },
  { id: "DeleteCustomLineItem", body: { Arn: arnSchema, BillingPeriodRange: billingPeriodRangeSchema.optional() } },
  { id: "DeletePricingPlan", body: { Arn: arnSchema } },
  { id: "DeletePricingRule", body: { Arn: arnSchema } },
  { id: "DisassociateAccounts", body: { Arn: arnSchema, AccountIds: accountIdListSchema } },
  { id: "DisassociatePricingRules", body: { Arn: arnSchema, PricingRuleArns: pricingRuleArnListSchema } },
  {
    id: "ListAccountAssociations",
    body: {
      BillingPeriod: billingPeriodSchema.optional(),
      Filters: associationSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    },
    query: { QueryNextToken: pagingQueryShape.QueryNextToken },
  },
  {
    id: "ListBillingGroupCostReports",
    body: { ...pagingBodyShape, Filters: z.object({ BillingGroupArns: arnListSchema }).optional() },
    query: pagingQueryShape,
  },
  {
    id: "ListBillingGroups",
    body: {
      ...pagingBodyShape,
      Filters: z
        .object({
          Arns: arnListSchema.optional(),
          PricingPlan: arnSchema.optional(),
          Statuses: z.array(billingGroupStatusSchema).min(1).max(2).optional(),
          AutoAssociate: z.boolean().optional(),
        })
        .optional(),
    },
    query: pagingQueryShape,
  },
  {
    id: "ListCustomLineItemVersions",
    body: {
      Arn: arnSchema,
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
    },
    query: pagingQueryShape,
  },
  {
    id: "ListCustomLineItems",
    body: {
      ...pagingBodyShape,
      Filters: z
        .object({
          Names: z.array(z.string().min(1).max(128)).min(1).max(100).optional(),
          BillingGroups: arnListSchema.optional(),
          Arns: arnListSchema.optional(),
        })
        .optional(),
    },
    query: pagingQueryShape,
  },
  {
    id: "ListPricingPlans",
    body: { ...pagingBodyShape, Filters: z.object({ Arns: arnListSchema }).optional() },
    query: pagingQueryShape,
  },
  {
    id: "ListPricingPlansAssociatedWithPricingRule",
    body: { PricingRuleArn: arnSchema, ...pagingBodyShape },
    query: pagingQueryShape,
  },
  {
    id: "ListPricingRules",
    body: { ...pagingBodyShape, Filters: z.object({ Arns: arnListSchema }).optional() },
    query: pagingQueryShape,
  },
  {
    id: "ListPricingRulesAssociatedToPricingPlan",
    body: { PricingPlanArn: arnSchema, ...pagingBodyShape },
    query: pagingQueryShape,
  },
  {
    id: "ListResourcesAssociatedToCustomLineItem",
    body: {
      Arn: arnSchema,
      ...pagingBodyShape,
      Filters: z.object({ Relationship: z.enum(["PARENT", "CHILD"]).optional() }).optional(),
    },
    query: pagingQueryShape,
  },
  { id: "ListTagsForResource", path: { ResourceArn: arnSchema } },
  { id: "TagResource", path: { ResourceArn: arnSchema }, body: { Tags: tagMapSchema } },
  {
    id: "UntagResource",
    path: { ResourceArn: arnSchema },
    query: { tagKeys: z.array(z.string().min(1).max(128)).min(1).max(200) },
  },
  {
    id: "UpdateBillingGroup",
    body: {
      Arn: arnSchema,
      Name: z.string().min(1).max(128).optional(),
      Status: billingGroupStatusSchema.optional(),
      ComputationPreference: computationPreferenceSchema.optional(),
      Description: z.string().max(1024).optional(),
      AccountGrouping: z.object({ AutoAssociate: z.boolean().optional() }).optional(),
    },
  },
  {
    id: "UpdateCustomLineItem",
    body: {
      Arn: arnSchema,
      Name: z.string().min(1).max(128).optional(),
      Description: z.string().min(1).max(255).optional(),
      ChargeDetails: z
        .object({
          Flat: z.object({ ChargeValue: z.number().min(0).max(1_000_000) }).optional(),
          Percentage: z.object({ PercentageValue: z.number().min(0).max(10_000) }).optional(),
        })
        .optional(),
      BillingPeriodRange: billingPeriodRangeSchema.optional(),
    },
  },
  {
    id: "UpdatePricingPlan",
    body: {
      Arn: arnSchema,
      Name: z.string().min(1).max(128).optional(),
      Description: z.string().max(1024).optional(),
    },
  },
  {
    id: "UpdatePricingRule",
    body: {
      Arn: arnSchema,
      Name: z.string().min(1).max(128).optional(),
      Description: z.string().max(1024).optional(),
      Type: pricingRuleTypeSchema.optional(),
      ModifierPercentage: z.number().min(0).optional(),
      Tiering: tieringSchema.optional(),
    },
  },
];

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = TOOL_ROWS.map(buildTool);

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
