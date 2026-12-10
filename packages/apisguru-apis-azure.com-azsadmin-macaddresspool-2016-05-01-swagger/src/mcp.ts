import { z } from "zod";
import {
  MacAddressPoolClient,
  ApiError,
  type MacAddressPool,
  type MacAddressPoolList,
  type MacAddressPoolModel,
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

/** Semantic MCP server exposing every operation of the MAC address pool API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-macaddresspool-2016-05-01-swagger";
const SERVER_VERSION = "0.0.1";

const MAC_POOLS_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/macAddressPools";
const MAC_POOL_ITEM = `${MAC_POOLS_BASE}/{macAddressPool}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("Name of the resource group.");
const locationSchema = z.string().min(1).describe("Location of the resource.");
const macAddressPoolNameSchema = z.string().min(1).describe("Name of the MAC address pool.");
const filterSchema = z.string().optional().describe("OData filter parameter.");

const stringDictionarySchema = z.record(z.string()).describe("List of key-value pairs.");

const macAddressPoolModelSchema: z.ZodType<MacAddressPoolModel> = z
  .object({
    endMacAddress: z.string().optional().describe("Ending MAC address."),
    metadata: stringDictionarySchema.optional().describe("Metadata related to the MAC pool."),
    numberOfAllocatedMacAddresses: z
      .number()
      .int()
      .optional()
      .describe("Number of MAC addresses allocated."),
    numberOfAvailableMacAddresses: z
      .number()
      .int()
      .optional()
      .describe("Number of MAC addresses available."),
    startMacAddress: z.string().optional().describe("Starting MAC address."),
  })
  .strict();

const macAddressPoolSchema: z.ZodType<MacAddressPool> = z
  .object({
    id: z.string().optional().describe("URI of the resource."),
    location: z.string().optional().describe("The region where the resource is located."),
    name: z.string().optional().describe("Name of the resource."),
    properties: macAddressPoolModelSchema.optional().describe("Properties of a MAC address pool."),
    tags: stringDictionarySchema.optional().describe("List of key-value pairs."),
    type: z.string().optional().describe("Type of resource."),
  })
  .strict();

const locationScopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  location: locationSchema,
};

const listMacAddressPoolsSchema = z.object({ ...locationScopeShape, filter: filterSchema }).strict();

const macAddressPoolRefSchema = z
  .object({ ...locationScopeShape, macAddressPool: macAddressPoolNameSchema })
  .strict();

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
export function createMcpTools(client: MacAddressPoolClient): readonly McpTool[] {
  return [
    {
      name: "mac_address_pools_list",
      description: "Returns a list of all MAC address pools at a location.",
      method: "GET",
      path: MAC_POOLS_BASE,
      operationId: "MacAddressPools_List",
      inputSchema: listMacAddressPoolsSchema,
      handler: (input) =>
        run(listMacAddressPoolsSchema, input, async (parsed): Promise<MacAddressPoolList> =>
          client.listMacAddressPools(parsed)
        ),
    },
    {
      name: "mac_address_pools_get",
      description: "Returns the requested MAC address pool.",
      method: "GET",
      path: MAC_POOL_ITEM,
      operationId: "MacAddressPools_Get",
      inputSchema: macAddressPoolRefSchema,
      handler: (input) =>
        run(macAddressPoolRefSchema, input, async (parsed): Promise<MacAddressPool> =>
          client.getMacAddressPool(parsed)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: MacAddressPoolClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new MacAddressPoolClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new MacAddressPoolClient());
