/**
 * Semantic MCP server for the AWS Price List Service (2017-10-15).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  PricingClient,
  type DescribeServicesRequest,
  type GetAttributeValuesRequest,
  type GetPriceListFileUrlRequest,
  type GetProductsRequest,
  type JsonObject,
  type ListPriceListsRequest,
} from "./client";

const genericStringSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("Free-form string value, for example a format version such as aws_v1.");

const nextTokenSchema = z
  .string()
  .max(4096)
  .describe("Opaque pagination token returned by a previous truncated response.");

const boxedIntegerSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Page size between 1 and 100.");

const serviceCodeSchema = z
  .string()
  .min(1)
  .max(32)
  .describe("Service code whose metadata or products you want, for example AmazonEC2.");

const attributeNameSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("Attribute name to look up, for example volumeType or location.");

const regionCodeSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("AWS region code used to filter price lists, for example us-east-1.");

const currencyCodeSchema = z
  .string()
  .regex(/^[A-Z]{3}$/)
  .describe("Three letter ISO-4217 currency code, for example USD.");

const effectiveDateSchema = z
  .string()
  .datetime()
  .describe("ISO-8601 date from which the price list prices are effective.");

const fileFormatSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("Price list file format, for example json or csv.");

const priceListArnSchema = z
  .string()
  .min(18)
  .max(2048)
  .regex(/^arn:[A-Za-z0-9][-.A-Za-z0-9]{0,62}:pricing:::price-list\/[A-Za-z0-9_/.-]{1,1023}$/)
  .describe("ARN that uniquely identifies one price list, as returned by ListPriceLists.");

const filterTypeSchema = z
  .enum(["TERM_MATCH"])
  .describe("Filter type; TERM_MATCH keeps only products matching field and value.");

const filterSchema = z
  .object({
    Type: filterTypeSchema,
    Field: z
      .string()
      .min(1)
      .max(255)
      .describe("Product metadata field to filter on, such as ServiceCode or volumeType."),
    Value: z
      .string()
      .min(1)
      .max(255)
      .describe("Value the filtered field must equal, such as AmazonEC2."),
  })
  .describe("One constraint that returned products must match.");

const filtersSchema = z
  .array(filterSchema)
  .max(100)
  .describe("Filters limiting the returned products; a product must match all of them.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: PricingClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: PricingClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: PricingClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: PricingClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): PricingClient {
  if (sharedClient === null) {
    sharedClient = new PricingClient();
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
    handler: (input: unknown, client?: PricingClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

const TARGET_PREFIX = "/#X-Amz-Target=AWSPriceListService.";

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "DescribeServices",
    description:
      "Returns metadata for one service, or for every service when no service code is given.",
    method: "POST",
    path: `${TARGET_PREFIX}DescribeServices`,
    inputSchema: z.object({
      ServiceCode: z
        .string()
        .min(1)
        .max(255)
        .optional()
        .describe("Service code to describe, for example AmazonEC2. Omit to list all services."),
      FormatVersion: genericStringSchema
        .optional()
        .describe("Response format version; the supported value is aws_v1."),
      NextToken: nextTokenSchema.optional(),
      MaxResults: boxedIntegerSchema.optional(),
    }),
    handler: (input, client) => client.describeServices(input as DescribeServicesRequest),
  }),
  defineTool({
    name: "GetAttributeValues",
    description: "Returns the available values of one attribute of one service.",
    method: "POST",
    path: `${TARGET_PREFIX}GetAttributeValues`,
    inputSchema: z.object({
      ServiceCode: serviceCodeSchema,
      AttributeName: attributeNameSchema,
      NextToken: nextTokenSchema.optional(),
      MaxResults: boxedIntegerSchema.optional(),
    }),
    handler: (input, client) =>
      client.getAttributeValues(input as GetAttributeValuesRequest),
  }),
  defineTool({
    name: "GetPriceListFileUrl",
    description: "Returns the download URL of the price list file for a price list ARN.",
    method: "POST",
    path: `${TARGET_PREFIX}GetPriceListFileUrl`,
    inputSchema: z.object({
      PriceListArn: priceListArnSchema,
      FileFormat: fileFormatSchema,
    }),
    handler: (input, client) =>
      client.getPriceListFileUrl(input as GetPriceListFileUrlRequest),
  }),
  defineTool({
    name: "GetProducts",
    description: "Returns every product of a service that matches the supplied filters.",
    method: "POST",
    path: `${TARGET_PREFIX}GetProducts`,
    inputSchema: z.object({
      ServiceCode: serviceCodeSchema,
      Filters: filtersSchema.optional(),
      FormatVersion: genericStringSchema
        .optional()
        .describe("Response format version; the supported value is aws_v1."),
      NextToken: nextTokenSchema.optional(),
      MaxResults: boxedIntegerSchema.optional(),
    }),
    handler: (input, client) => client.getProducts(input as GetProductsRequest),
  }),
  defineTool({
    name: "ListPriceLists",
    description:
      "Lists the price list references the caller may view for a service, currency and date.",
    method: "POST",
    path: `${TARGET_PREFIX}ListPriceLists`,
    inputSchema: z.object({
      ServiceCode: serviceCodeSchema,
      EffectiveDate: effectiveDateSchema,
      RegionCode: regionCodeSchema.optional(),
      CurrencyCode: currencyCodeSchema,
      NextToken: nextTokenSchema.optional(),
      MaxResults: z
        .number()
        .int()
        .min(1)
        .max(100)
        .optional()
        .describe("Maximum number of price list references to return."),
    }),
    handler: (input, client) => client.listPriceLists(input as ListPriceListsRequest),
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
  client?: PricingClient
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
