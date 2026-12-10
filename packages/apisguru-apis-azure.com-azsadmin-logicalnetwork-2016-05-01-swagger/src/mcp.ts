import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type LogicalNetwork,
  type LogicalNetworkList,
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

/** Semantic MCP server exposing every operation of the Logical Network API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-logicalnetwork-2016-05-01-swagger";
const SERVER_VERSION = "2016.5.1";

const LIST_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/logicalNetworks";
const GET_PATH = `${LIST_PATH}/{logicalNetwork}`;

const apiVersionSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional()
  .describe("Client API version, e.g. 2016-05-01");

const scopeShape = {
  subscriptionId: z
    .string()
    .min(1)
    .describe("Subscription credentials that uniquely identify the Azure subscription."),
  resourceGroupName: z.string().min(1).describe("Name of the resource group."),
  location: z.string().min(1).describe("Location of the resource."),
  apiVersion: apiVersionSchema,
};

const logicalNetworksListSchema = z
  .object({
    ...scopeShape,
    filter: z.string().min(1).optional().describe("OData filter parameter."),
  })
  .strict();

const logicalNetworksGetSchema = z
  .object({
    ...scopeShape,
    logicalNetwork: z.string().min(1).describe("Name of the logical network."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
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
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "logical_networks_list",
      description:
        "Returns a list of all logical networks at a location from GET logicalNetworks.",
      method: "GET",
      path: LIST_PATH,
      operationId: "LogicalNetworks_List",
      inputSchema: logicalNetworksListSchema,
      handler: (input) =>
        run(logicalNetworksListSchema, input, async (parsed): Promise<LogicalNetworkList> =>
          client.logicalNetworksList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            location: parsed.location,
            apiVersion: parsed.apiVersion,
            filter: parsed.filter,
          })
        ),
    },
    {
      name: "logical_networks_get",
      description: "Returns the requested logical network from GET logicalNetworks/{logicalNetwork}.",
      method: "GET",
      path: GET_PATH,
      operationId: "LogicalNetworks_Get",
      inputSchema: logicalNetworksGetSchema,
      handler: (input) =>
        run(logicalNetworksGetSchema, input, async (parsed): Promise<LogicalNetwork> =>
          client.logicalNetworksGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            location: parsed.location,
            logicalNetwork: parsed.logicalNetwork,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
