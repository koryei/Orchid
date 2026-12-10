/**
 * Semantic MCP server for the AWS Migration Hub Config API (2019-06-30).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { MigrationHubConfigClient, type JsonObject, type OperationId } from "./client";

const homeRegionSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^([a-z]+)-([a-z]+)-([0-9]+)$/)
  .describe("AWS home region name, e.g. us-west-2 or eu-central-1.");

const controlIdSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^hrc-[a-z0-9]{12}$/)
  .describe("Unique home region control id, always 'hrc-' followed by 12 lowercase letters or digits.");

const targetIdSchema = z
  .string()
  .length(12)
  .regex(/^\d{12}$/)
  .describe("12-character identifier of the account the control applies to (the current account).");

const targetSchema = z
  .object({
    Type: z.enum(["ACCOUNT"]).describe("The target type is always ACCOUNT."),
    Id: targetIdSchema.optional(),
  })
  .describe("The account to which the home region is applied.");

const dryRunSchema = z
  .boolean()
  .describe("Check permissions without making the call take effect.");

const nextTokenSchema = z
  .string()
  .max(2048)
  .describe("Pagination token returned by a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of filtering results to display per page, between 1 and 100.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: OperationId;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: MigrationHubConfigClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: OperationId;
  readonly description: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: MigrationHubConfigClient) => Promise<unknown>;
}

let sharedClient: MigrationHubConfigClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): MigrationHubConfigClient {
  if (sharedClient === null) {
    sharedClient = new MigrationHubConfigClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: "POST",
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: MigrationHubConfigClient): Promise<unknown> => {
      const parsed: z.infer<S> = spec.inputSchema.parse(input);
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateHomeRegionControl",
    description: "Sets up the Migration Hub home region for the calling account only.",
    path: "/#X-Amz-Target=AWSMigrationHubMultiAccountService.CreateHomeRegionControl",
    inputSchema: z.object({
      HomeRegion: homeRegionSchema,
      Target: targetSchema,
      DryRun: dryRunSchema.optional(),
    }),
    handler: (input, client) => client.createHomeRegionControl(input),
  }),
  defineTool({
    name: "DescribeHomeRegionControls",
    description:
      "Lists home region controls, filterable by ControlId and HomeRegion, with pagination.",
    path: "/#X-Amz-Target=AWSMigrationHubMultiAccountService.DescribeHomeRegionControls",
    inputSchema: z.object({
      ControlId: controlIdSchema.optional(),
      HomeRegion: homeRegionSchema.optional(),
      Target: targetSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.describeHomeRegionControls(input),
  }),
  defineTool({
    name: "GetHomeRegion",
    description:
      "Returns the calling account's home region, if configured. Call this before other Migration Hub APIs.",
    path: "/#X-Amz-Target=AWSMigrationHubMultiAccountService.GetHomeRegion",
    inputSchema: z.object({}),
    handler: (input, client) => client.getHomeRegion(input),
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
  client?: MigrationHubConfigClient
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
