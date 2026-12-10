/**
 * Semantic MCP server for Amazon Personalize Runtime (2018-05-22).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client.
 */
import { z } from "zod";
import {
  PersonalizeRuntimeClient,
  type Context,
  type FilterValues,
  type JsonObject,
} from "./client";

const arnSchema = z
  .string()
  .max(256)
  .regex(/^arn:([a-z\d-]+):personalize:.*:.*:.+$/)
  .describe(
    "Amazon Resource Name, e.g. arn:aws:personalize:us-east-1:123456789012:campaign/my-campaign."
  );

const itemIdSchema = z
  .string()
  .max(256)
  .describe("Identifier of an item in the dataset.");

const userIdSchema = z.string().max(256).describe("Identifier of the user.");

const contextSchema = z
  .record(z.string().max(150), z.string().max(1000))
  .refine((value) => Object.keys(value).length <= 150, {
    message: "context allows at most 150 entries",
  })
  .describe(
    'Contextual metadata such as {"device": "mobile"} used when scoring recommendations.'
  );

const filterValuesSchema = z
  .record(z.string().max(50), z.string().max(1000))
  .refine((value) => Object.keys(value).length <= 25, {
    message: "filterValues allows at most 25 entries",
  })
  .describe(
    'Values for the placeholders of a filter expression, e.g. {"parameterName": "value1,value2"}.'
  );

const numResultsSchema = z
  .number()
  .int()
  .min(0)
  .describe("Number of results to return. Defaults to 25, maximum 500.");

const promotionSchema = z
  .object({
    name: z.string().min(1).max(63).describe("Name of the promotion."),
    percentPromotedItems: z
      .number()
      .int()
      .min(1)
      .max(100)
      .describe("Percentage of recommended items the promotion applies to."),
    filterArn: arnSchema.optional(),
    filterValues: filterValuesSchema.optional(),
  })
  .describe("Business rule applied to a configurable subset of recommended items.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: PersonalizeRuntimeClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: PersonalizeRuntimeClient) => Promise<unknown>;
}

let sharedClient: PersonalizeRuntimeClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): PersonalizeRuntimeClient {
  if (sharedClient === null) {
    sharedClient = new PersonalizeRuntimeClient();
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
    handler: (input: unknown, client?: PersonalizeRuntimeClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "GetPersonalizedRanking",
    description:
      "Re-ranks a list of recommended items for the given user; the first item returned is deemed the most likely to be of interest.",
    method: "POST",
    path: "/personalize-ranking",
    inputSchema: z.object({
      campaignArn: arnSchema,
      inputList: z
        .array(itemIdSchema)
        .max(500)
        .describe("Items to rank. Items absent from the training data are appended at the end."),
      userId: userIdSchema,
      context: contextSchema.optional(),
      filterArn: arnSchema.optional(),
      filterValues: filterValuesSchema.optional(),
    }),
    handler: (input, client) => client.getPersonalizedRanking(input),
  }),
  defineTool({
    name: "GetRecommendations",
    description:
      "Returns a list of recommended items for a campaign, item, user or recommender, optionally filtered and with promotions applied.",
    method: "POST",
    path: "/recommendations",
    inputSchema: z.object({
      campaignArn: arnSchema.optional(),
      itemId: itemIdSchema.optional(),
      userId: userIdSchema.optional(),
      numResults: numResultsSchema.optional(),
      context: contextSchema.optional(),
      filterArn: arnSchema.optional(),
      filterValues: filterValuesSchema.optional(),
      recommenderArn: arnSchema.optional(),
      promotions: z.array(promotionSchema).max(1).optional(),
    }),
    handler: (input, client) => client.getRecommendations(input),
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
  client?: PersonalizeRuntimeClient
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

/** Context and filter maps re-exported for tool consumers. */
export type PersonalizeContext = Context;
/** Filter placeholder map re-exported for tool consumers. */
export type PersonalizeFilterValues = FilterValues;
