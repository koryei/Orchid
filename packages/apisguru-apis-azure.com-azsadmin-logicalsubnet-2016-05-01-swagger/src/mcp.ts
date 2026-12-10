import { z } from "zod";
import {
  ApiError,
  LogicalSubnetClient,
  type LogicalSubnet,
  type LogicalSubnetList,
  type LogicalSubnetModel,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the LogicalSubnet API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-logicalsubnet-2016-05-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBNETS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/logicalNetworks/{logicalNetwork}/logicalSubnets";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("Name of the resource group.");
const locationSchema = z.string().min(1).describe("Location of the resource.");
const logicalNetworkNameSchema = z.string().min(1).describe("Name of the logical network.");
const logicalSubnetNameSchema = z.string().min(1).describe("Name of the logical subnet.");
const filterSchema = z.string().optional().describe("OData filter parameter.");

const stringDictionarySchema = z.record(z.string()).describe("List of key-value pairs.");

const logicalSubnetModelSchema: z.ZodType<LogicalSubnetModel> = z
  .object({
    ipPools: z.array(z.string()).optional().describe("All IP pools which belong to this subnet."),
    isPublic: z
      .boolean()
      .optional()
      .describe(
        "The visibility status of the IP pool. If true the associated pools are public IP address pools."
      ),
    metadata: stringDictionarySchema.optional().describe("Metadata related to the logical network."),
  })
  .strict();

const logicalSubnetResourceSchema: z.ZodType<LogicalSubnet> = z
  .object({
    id: z.string().optional().describe("URI of the resource."),
    location: z.string().optional().describe("The region where the resource is located."),
    name: z.string().optional().describe("Name of the resource."),
    properties: logicalSubnetModelSchema.optional().describe("Properties of a logical subnet."),
    tags: stringDictionarySchema.optional().describe("List of key-value pairs."),
    type: z.string().optional().describe("Type of resource."),
  })
  .strict();

const networkScopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  location: locationSchema,
  logicalNetwork: logicalNetworkNameSchema,
};

const listSchema = z.object({ ...networkScopeShape, filter: filterSchema }).strict();

const getSchema = z.object({ ...networkScopeShape, logicalSubnet: logicalSubnetNameSchema }).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: LogicalSubnetClient): readonly McpTool[] {
  return [
    {
      name: "logical_subnets_list",
      description: "Returns a list of all logical subnets.",
      method: "GET",
      path: SUBNETS_PATH,
      operationId: "LogicalSubnets_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<LogicalSubnetList> => client.listLogicalSubnets(parsed)),
    },
    {
      name: "logical_subnets_get",
      description: "Returns the requested logical subnet.",
      method: "GET",
      path: `${SUBNETS_PATH}/{logicalSubnet}`,
      operationId: "LogicalSubnets_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<LogicalSubnet> => client.getLogicalSubnet(parsed)),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: LogicalSubnetClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new LogicalSubnetClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new LogicalSubnetClient());
