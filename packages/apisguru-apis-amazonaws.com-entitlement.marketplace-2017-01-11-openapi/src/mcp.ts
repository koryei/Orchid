/**
 * Semantic MCP server for the AWS Marketplace Entitlement Service
 * (2017-01-11).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  EntitlementsClient,
  type Entitlement,
  type EntitlementList,
  type GetEntitlementsRequest,
  type GetEntitlementsResult,
  type JsonObject,
} from "./client";

const productCodeSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("Product code provided by AWS Marketplace when the listing is created.");

const filterValueSchema = z
  .string()
  .describe("One accepted value for a filter key, e.g. a customer identifier or dimension.");

const filtersSchema = z
  .object({
    CUSTOMER_IDENTIFIER: z.array(filterValueSchema).min(1).optional(),
    DIMENSION: z.array(filterValueSchema).min(1).optional(),
  })
  .describe(
    "Filters keyed by name. Values inside one key are unioned, different keys are intersected."
  );

const nextTokenSchema = z
  .string()
  .regex(/\S+/)
  .describe("Pagination token from a previous GetEntitlementsResult.");

const maxResultsSchema = z
  .number()
  .int()
  .describe("Maximum number of items to retrieve from the GetEntitlements operation.");

/** Strict input schema of the GetEntitlements MCP tool. */
export const getEntitlementsInputSchema = z.object({
  ProductCode: productCodeSchema,
  Filter: filtersSchema.optional(),
  NextToken: nextTokenSchema.optional(),
  MaxResults: maxResultsSchema.optional(),
});

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: EntitlementsClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: EntitlementsClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: EntitlementsClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: EntitlementsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): EntitlementsClient {
  if (sharedClient === null) {
    sharedClient = new EntitlementsClient();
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
    handler: (input: unknown, client?: EntitlementsClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "GetEntitlements",
    description:
      "Retrieves entitlement values for a Marketplace product, optionally filtered by customer identifier or product dimension.",
    method: "POST",
    path: "/#X-Amz-Target=AWSMPEntitlementService.GetEntitlements",
    inputSchema: getEntitlementsInputSchema,
    handler: (input, client) =>
      client.getEntitlements(input as GetEntitlementsRequest) as Promise<GetEntitlementsResult>,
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
  client?: EntitlementsClient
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

/** Flattens paginated entitlement pages produced by the SDK iterator. */
export async function collectAllEntitlements(
  input: GetEntitlementsRequest,
  client?: EntitlementsClient,
  maxPages = 100
): Promise<EntitlementList> {
  const active = client ?? getSharedClient();
  const parsed = getEntitlementsInputSchema.parse(input) as GetEntitlementsRequest;
  const all: Entitlement[] = [];
  for await (const page of active.iterateEntitlements(parsed, maxPages)) {
    all.push(...page);
  }
  return all;
}
