/**
 * Semantic MCP server for AWS Savings Plans (2019-06-28).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  SavingsPlansClient,
  type CreateSavingsPlanRequest,
  type DeleteQueuedSavingsPlanRequest,
  type DescribeSavingsPlanRatesRequest,
  type DescribeSavingsPlansOfferingRatesRequest,
  type DescribeSavingsPlansOfferingsRequest,
  type DescribeSavingsPlansRequest,
  type JsonObject,
  type ListTagsForResourceRequest,
  type TagResourceRequest,
  type UntagResourceRequest,
} from "./client";

const savingsPlanIdSchema = z
  .string()
  .min(1)
  .describe("The ID of the Savings Plan.");

const savingsPlanArnSchema = z
  .string()
  .regex(
    /^arn:aws:[a-z]+:([a-z]{2}-[a-z]+-\d{1}|):(\d{12}):savingsplan\/([0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/
  )
  .describe("The Amazon Resource Name (ARN) of the resource.");

const paginationTokenSchema = z
  .string()
  .max(1024)
  .regex(/^[A-Za-z0-9/=\+]+$/)
  .describe("The token for the next page of results.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .describe("The maximum number of results to return with a single call.");

const pageSizeSchema = z
  .number()
  .int()
  .min(0)
  .max(1000)
  .describe("The maximum number of results to return with a single call.");

const tagValueSchema = z.string().describe("A tag value.");
const tagMapSchema = z.record(tagValueSchema).describe("One or more tags.");

const paymentOptionSchema = z
  .enum(["All Upfront", "Partial Upfront", "No Upfront"])
  .describe("The payment option.");

const savingsPlanTypeSchema = z
  .enum(["Compute", "EC2Instance", "SageMaker"])
  .describe("The plan type.");

const productTypeSchema = z
  .enum(["EC2", "Fargate", "Lambda", "SageMaker"])
  .describe("The AWS product type.");

const rateServiceCodeSchema = z
  .enum(["AmazonEC2", "AmazonECS", "AmazonEKS", "AWSLambda", "AmazonSageMaker"])
  .describe("The service code.");

const usageTypeSchema = z
  .string()
  .max(255)
  .regex(/^[a-zA-Z0-9_ \/.:-]+$/)
  .describe("The usage details of the line item in the billing report.");

const operationSchema = z
  .string()
  .max(255)
  .regex(/^[a-zA-Z0-9_ \/.:-]*$/)
  .describe("The specific AWS operation for the line item in the billing report.");

const uuidSchema = z.string().regex(/[a-f0-9]+(-[a-f0-9]+)*/).describe("An offering ID.");

const jsonSafeFilterValueSchema = z
  .string()
  .regex(/^[a-zA-Z0-9_ \/.\:\-\(\)]+$/)
  .describe("A filter value.");

const filterValuesSchema = z.array(jsonSafeFilterValueSchema).describe("The filter values.");

const savingsPlanStateSchema = z
  .enum(["payment-pending", "payment-failed", "active", "retired", "queued", "queued-deleted"])
  .describe("The state of a Savings Plan.");

const savingsPlanRateFilterSchema = z
  .object({
    name: z
      .enum([
        "region",
        "instanceType",
        "productDescription",
        "tenancy",
        "productType",
        "serviceCode",
        "usageType",
        "operation",
      ])
      .optional()
      .describe("The filter name."),
    values: z.array(z.string()).optional().describe("The filter values."),
  })
  .strict()
  .describe("Information about a filter.");

const savingsPlanFilterSchema = z
  .object({
    name: z
      .enum([
        "region",
        "ec2-instance-family",
        "commitment",
        "upfront",
        "term",
        "savings-plan-type",
        "payment-option",
        "start",
        "end",
      ])
      .optional()
      .describe("The filter name."),
    values: z.array(z.string()).optional().describe("The filter value."),
  })
  .strict()
  .describe("Information about a filter.");

const offeringRateFilterSchema = z
  .object({
    name: z
      .enum(["region", "instanceFamily", "instanceType", "productDescription", "tenancy", "productId"])
      .optional()
      .describe("The filter name."),
    values: filterValuesSchema.optional(),
  })
  .strict()
  .describe("Information about a filter.");

const offeringFilterSchema = z
  .object({
    name: z.enum(["region", "instanceFamily"]).optional().describe("The filter name."),
    values: filterValuesSchema.optional(),
  })
  .strict()
  .describe("Information about a filter.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: SavingsPlansClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: SavingsPlansClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: SavingsPlansClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: SavingsPlansClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): SavingsPlansClient {
  if (sharedClient === null) {
    sharedClient = new SavingsPlansClient();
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
    handler: (input: unknown, client?: SavingsPlansClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateSavingsPlan",
    description: "Creates a Savings Plan with the given offering, commitment and optional tags.",
    method: "POST",
    path: "/CreateSavingsPlan",
    inputSchema: z
      .object({
        savingsPlanOfferingId: z.string().min(1).describe("The ID of the offering."),
        commitment: z
          .string()
          .regex(/^\d{1,7}(\.\d{1,5})?$/)
          .describe("The hourly commitment, in USD, between 0.001 and 1 million."),
        upfrontPaymentAmount: z
          .string()
          .optional()
          .describe("The up-front payment amount for Partial Upfront plans."),
        purchaseTime: z
          .string()
          .datetime()
          .optional()
          .describe("The time at which to purchase the Savings Plan, in UTC format."),
        clientToken: z
          .string()
          .optional()
          .describe("Unique, case-sensitive identifier ensuring request idempotency."),
        tags: tagMapSchema.optional(),
      })
      .strict(),
    handler: (input, client) => client.createSavingsPlan(input as CreateSavingsPlanRequest),
  }),
  defineTool({
    name: "DeleteQueuedSavingsPlan",
    description: "Deletes the queued purchase for the specified Savings Plan.",
    method: "POST",
    path: "/DeleteQueuedSavingsPlan",
    inputSchema: z.object({ savingsPlanId: savingsPlanIdSchema }).strict(),
    handler: (input, client) =>
      client.deleteQueuedSavingsPlan(input as DeleteQueuedSavingsPlanRequest),
  }),
  defineTool({
    name: "DescribeSavingsPlanRates",
    description: "Describes the specified Savings Plans rates with optional filters and paging.",
    method: "POST",
    path: "/DescribeSavingsPlanRates",
    inputSchema: z
      .object({
        savingsPlanId: savingsPlanIdSchema,
        filters: z.array(savingsPlanRateFilterSchema).optional(),
        nextToken: paginationTokenSchema.optional(),
        maxResults: maxResultsSchema.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.describeSavingsPlanRates(input as DescribeSavingsPlanRatesRequest),
  }),
  defineTool({
    name: "DescribeSavingsPlans",
    description:
      "Describes Savings Plans by ARN, ID or state, with optional filters and pagination.",
    method: "POST",
    path: "/DescribeSavingsPlans",
    inputSchema: z
      .object({
        savingsPlanArns: z
          .array(savingsPlanArnSchema)
          .max(100)
          .optional()
          .describe("The Amazon Resource Names (ARN) of the Savings Plans."),
        savingsPlanIds: z.array(savingsPlanIdSchema).optional(),
        nextToken: paginationTokenSchema.optional(),
        maxResults: maxResultsSchema.optional(),
        states: z.array(savingsPlanStateSchema).optional(),
        filters: z.array(savingsPlanFilterSchema).optional(),
      })
      .strict(),
    handler: (input, client) => client.describeSavingsPlans(input as DescribeSavingsPlansRequest),
  }),
  defineTool({
    name: "DescribeSavingsPlansOfferingRates",
    description:
      "Describes Savings Plans offering rates filtered by offering, payment option, plan type, product, service, usage type or operation.",
    method: "POST",
    path: "/DescribeSavingsPlansOfferingRates",
    inputSchema: z
      .object({
        savingsPlanOfferingIds: z.array(uuidSchema).optional(),
        savingsPlanPaymentOptions: z.array(paymentOptionSchema).optional(),
        savingsPlanTypes: z.array(savingsPlanTypeSchema).optional(),
        products: z.array(productTypeSchema).optional(),
        serviceCodes: z.array(rateServiceCodeSchema).optional(),
        usageTypes: z.array(usageTypeSchema).optional(),
        operations: z.array(operationSchema).optional(),
        filters: z.array(offeringRateFilterSchema).optional(),
        nextToken: paginationTokenSchema.optional(),
        maxResults: pageSizeSchema.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.describeSavingsPlansOfferingRates(input as DescribeSavingsPlansOfferingRatesRequest),
  }),
  defineTool({
    name: "DescribeSavingsPlansOfferings",
    description:
      "Describes Savings Plans offerings filtered by offering, payment option, product, plan type, duration, currency, description, service, usage type or operation.",
    method: "POST",
    path: "/DescribeSavingsPlansOfferings",
    inputSchema: z
      .object({
        offeringIds: z.array(uuidSchema).optional(),
        paymentOptions: z.array(paymentOptionSchema).optional(),
        productType: productTypeSchema.optional(),
        planTypes: z.array(savingsPlanTypeSchema).optional(),
        durations: z.array(z.number().int().min(0)).optional(),
        currencies: z.array(z.enum(["CNY", "USD"])).optional(),
        descriptions: z
          .array(z.string().regex(/^[a-zA-Z0-9_\- ]+$/))
          .optional(),
        serviceCodes: z
          .array(z.string().max(255).regex(/^[a-zA-Z]+$/))
          .optional(),
        usageTypes: z.array(usageTypeSchema).optional(),
        operations: z.array(operationSchema).optional(),
        filters: z.array(offeringFilterSchema).optional(),
        nextToken: paginationTokenSchema.optional(),
        maxResults: pageSizeSchema.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.describeSavingsPlansOfferings(input as DescribeSavingsPlansOfferingsRequest),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags for the specified Savings Plan resource.",
    method: "POST",
    path: "/ListTagsForResource",
    inputSchema: z.object({ resourceArn: savingsPlanArnSchema }).strict(),
    handler: (input, client) => client.listTagsForResource(input as ListTagsForResourceRequest),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds the specified tags to the specified Savings Plan resource.",
    method: "POST",
    path: "/TagResource",
    inputSchema: z
      .object({
        resourceArn: savingsPlanArnSchema,
        tags: tagMapSchema,
      })
      .strict(),
    handler: (input, client) => client.tagResource(input as TagResourceRequest),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes the specified tags from the specified Savings Plan resource.",
    method: "POST",
    path: "/UntagResource",
    inputSchema: z
      .object({
        resourceArn: savingsPlanArnSchema,
        tagKeys: z.array(z.string()).describe("The tag keys."),
      })
      .strict(),
    handler: (input, client) => client.untagResource(input as UntagResourceRequest),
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
  client?: SavingsPlansClient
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
