import { z } from "zod";
import {
  IpPoolClient,
  ApiError,
  type IpPool,
  type IpPoolList,
  type IpPoolModel,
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

/** Semantic MCP server exposing every operation of the IP pool API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-ippool-2016-05-01-swagger";
const SERVER_VERSION = "0.0.1";

const IP_POOLS_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/ipPools";
const IP_POOL_ITEM = `${IP_POOLS_BASE}/{ipPool}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("Name of the resource group.");
const locationSchema = z.string().min(1).describe("Location of the resource.");
const ipPoolNameSchema = z.string().min(1).describe("IP pool name.");
const filterSchema = z.string().optional().describe("OData filter parameter.");

const stringDictionarySchema = z.record(z.string()).describe("List of key-value pairs.");

const ipPoolModelSchema: z.ZodType<IpPoolModel> = z
  .object({
    addressPrefix: z.string().optional().describe("The address prefix."),
    endIpAddress: z.string().optional().describe("The ending IP address."),
    numberOfAllocatedIpAddresses: z
      .number()
      .int()
      .optional()
      .describe("The number of currently allocated IP addresses."),
    numberOfIpAddresses: z.number().int().optional().describe("The total number of IP addresses."),
    numberOfIpAddressesInTransition: z
      .number()
      .int()
      .optional()
      .describe("The current number of IP addresses in transition."),
    startIpAddress: z.string().optional().describe("The starting IP address."),
  })
  .strict();

const ipPoolSchema: z.ZodType<IpPool> = z
  .object({
    id: z.string().optional().describe("URI of the resource."),
    location: z.string().optional().describe("The region where the resource is located."),
    name: z.string().optional().describe("Name of the resource."),
    properties: ipPoolModelSchema.optional().describe("Properties of an IP pool."),
    tags: stringDictionarySchema.optional().describe("List of key-value pairs."),
    type: z.string().optional().describe("Type of resource."),
  })
  .strict();

const locationScopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  location: locationSchema,
};

const listIpPoolsSchema = z.object({ ...locationScopeShape, filter: filterSchema }).strict();

const ipPoolRefSchema = z.object({ ...locationScopeShape, ipPool: ipPoolNameSchema }).strict();

const createOrUpdateIpPoolSchema = z
  .object({
    ...locationScopeShape,
    ipPool: ipPoolNameSchema,
    body: ipPoolSchema.describe("IP pool object to send."),
  })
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
export function createMcpTools(client: IpPoolClient): readonly McpTool[] {
  return [
    {
      name: "ip_pools_list",
      description: "Returns a list of all IP pools at a certain location.",
      method: "GET",
      path: IP_POOLS_BASE,
      operationId: "IpPools_List",
      inputSchema: listIpPoolsSchema,
      handler: (input) =>
        run(listIpPoolsSchema, input, async (parsed): Promise<IpPoolList> => client.listIpPools(parsed)),
    },
    {
      name: "ip_pools_get",
      description: "Return the requested IP pool.",
      method: "GET",
      path: IP_POOL_ITEM,
      operationId: "IpPools_Get",
      inputSchema: ipPoolRefSchema,
      handler: (input) => run(ipPoolRefSchema, input, async (parsed): Promise<IpPool> => client.getIpPool(parsed)),
    },
    {
      name: "ip_pools_create_or_update",
      description: "Create an IP pool. Once created an IP pool cannot be deleted.",
      method: "PUT",
      path: IP_POOL_ITEM,
      operationId: "IpPools_CreateOrUpdate",
      inputSchema: createOrUpdateIpPoolSchema,
      handler: (input) =>
        run(
          createOrUpdateIpPoolSchema,
          input,
          async (parsed): Promise<IpPool> =>
            client.createOrUpdateIpPool(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                location: parsed.location,
                ipPool: parsed.ipPool,
              },
              parsed.body
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: IpPoolClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new IpPoolClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new IpPoolClient());
