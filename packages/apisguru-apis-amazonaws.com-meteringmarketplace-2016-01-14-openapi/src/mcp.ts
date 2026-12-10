/**
 * Semantic MCP server for the AWS Marketplace Metering Service (2016-01-14).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  MeteringClient,
  type BatchMeterUsageRequest,
  type BatchMeterUsageResult,
  type JsonObject,
  type MeterUsageRequest,
  type MeterUsageResult,
  type RegisterUsageRequest,
  type RegisterUsageResult,
  type ResolveCustomerRequest,
  type ResolveCustomerResult,
} from "./client";

const productCodeSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[-a-zA-Z0-9/=:_.@]*$/)
  .describe("Product code provided by AWS Marketplace when the listing is created.");

const timestampSchema = z
  .string()
  .datetime({ offset: true })
  .describe("ISO-8601 timestamp, in UTC, for which the usage is being reported.");

const usageDimensionSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("Dimension name configured when the product was registered on AWS Marketplace.");

const usageQuantitySchema = z
  .number()
  .int()
  .min(0)
  .max(2147483647)
  .describe("Consumption value for the hour. Defaults to 0 when omitted.");

const customerIdentifierSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("Customer identifier obtained through ResolveCustomer.");

const tagSchema = z
  .object({
    Key: z
      .string()
      .min(1)
      .max(100)
      .regex(/^[a-zA-Z0-9+ -=._:/@]+$/)
      .describe("Label that acts like a category for the specific tag values."),
    Value: z
      .string()
      .min(1)
      .max(256)
      .regex(/^[a-zA-Z0-9+ -=._:/@]+$/)
      .describe("Descriptor within a tag category (key)."),
  })
  .describe("Metadata assigned to an allocation.");

const usageAllocationsSchema = z
  .array(
    z.object({
      AllocatedUsageQuantity: z
        .number()
        .int()
        .min(0)
        .max(2147483647)
        .describe("The total quantity allocated to this bucket of usage."),
      Tags: z.array(tagSchema).min(1).max(5).optional().describe("Tags defining the bucket."),
    })
  )
  .min(1)
  .max(2500)
  .describe("Usage split into buckets by tags.");

const usageRecordSchema = z.object({
  Timestamp: timestampSchema,
  CustomerIdentifier: customerIdentifierSchema,
  Dimension: usageDimensionSchema,
  Quantity: usageQuantitySchema.optional(),
  UsageAllocations: usageAllocationsSchema.optional(),
});

/** Strict input schema of the BatchMeterUsage MCP tool. */
export const batchMeterUsageInputSchema = z.object({
  UsageRecords: z.array(usageRecordSchema).min(0).max(25).describe("Usage records to submit."),
  ProductCode: productCodeSchema,
});

/** Strict input schema of the MeterUsage MCP tool. */
export const meterUsageInputSchema = z.object({
  ProductCode: productCodeSchema,
  Timestamp: timestampSchema,
  UsageDimension: usageDimensionSchema,
  UsageQuantity: usageQuantitySchema.optional(),
  DryRun: z
    .boolean()
    .optional()
    .describe("Checks permissions without making the request. Defaults to false."),
  UsageAllocations: usageAllocationsSchema.optional(),
});

/** Strict input schema of the RegisterUsage MCP tool. */
export const registerUsageInputSchema = z.object({
  ProductCode: productCodeSchema,
  PublicKeyVersion: z
    .number()
    .int()
    .min(1)
    .describe("Public key version provided by AWS Marketplace."),
  Nonce: z
    .string()
    .max(255)
    .optional()
    .describe("Scopes registration to a running instance and guards against replay attacks."),
});

/** Strict input schema of the ResolveCustomer MCP tool. */
export const resolveCustomerInputSchema = z.object({
  RegistrationToken: z
    .string()
    .min(1)
    .describe("Registration token submitted by the buyer through the browser."),
});

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: MeteringClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: MeteringClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: MeteringClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: MeteringClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): MeteringClient {
  if (sharedClient === null) {
    sharedClient = new MeteringClient();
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
    handler: (input: unknown, client?: MeteringClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "BatchMeterUsage",
    description:
      "Submits metering records for a set of customers of one product, returning per-record results and unprocessed records.",
    method: "POST",
    path: "/#X-Amz-Target=AWSMPMeteringService.BatchMeterUsage",
    inputSchema: batchMeterUsageInputSchema,
    handler: (input, client) =>
      client.batchMeterUsage(input as BatchMeterUsageRequest) as Promise<BatchMeterUsageResult>,
  }),
  defineTool({
    name: "MeterUsage",
    description:
      "Emits a single metering record for a product dimension and returns the metering record id.",
    method: "POST",
    path: "/#X-Amz-Target=AWSMPMeteringService.MeterUsage",
    inputSchema: meterUsageInputSchema,
    handler: (input, client) =>
      client.meterUsage(input as MeterUsageRequest) as Promise<MeterUsageResult>,
  }),
  defineTool({
    name: "RegisterUsage",
    description:
      "Registers paid container software usage for entitlement verification and metering, returning a signed JWT.",
    method: "POST",
    path: "/#X-Amz-Target=AWSMPMeteringService.RegisterUsage",
    inputSchema: registerUsageInputSchema,
    handler: (input, client) =>
      client.registerUsage(input as RegisterUsageRequest) as Promise<RegisterUsageResult>,
  }),
  defineTool({
    name: "ResolveCustomer",
    description:
      "Resolves a buyer registration token into a customer identifier, AWS account id and product code.",
    method: "POST",
    path: "/#X-Amz-Target=AWSMPMeteringService.ResolveCustomer",
    inputSchema: resolveCustomerInputSchema,
    handler: (input, client) =>
      client.resolveCustomer(input as ResolveCustomerRequest) as Promise<ResolveCustomerResult>,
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
  client?: MeteringClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{
  name: string;
  description: string;
  inputSchema: z.ZodTypeAny;
}> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
