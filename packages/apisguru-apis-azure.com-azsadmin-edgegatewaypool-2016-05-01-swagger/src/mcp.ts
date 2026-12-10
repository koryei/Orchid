import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type EdgeGatewayPool,
  type EdgeGatewayPoolList,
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

/** Semantic MCP server exposing every operation of the Edge Gateway Pool API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-edgegatewaypool-2016-05-01-swagger";
const SERVER_VERSION = "2016.5.1";

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/edgeGatewayPools";
const ITEM_PATH = `${COLLECTION_PATH}/{edgeGatewayPool}`;

const pathParamsSchema = z.object({
  subscriptionId: z
    .string()
    .min(1)
    .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription."),
  resourceGroupName: z.string().min(1).describe("Name of the resource group."),
  location: z.string().min(1).describe("Location of the resource."),
});

const apiVersionSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}(-preview)?$/)
  .optional()
  .describe("Client API version, e.g. 2016-05-01");

const edgeGatewayPoolsListSchema = pathParamsSchema
  .extend({
    filter: z.string().optional().describe("OData filter parameter."),
    apiVersion: apiVersionSchema,
  })
  .strict();

const edgeGatewayPoolsGetSchema = pathParamsSchema
  .extend({
    edgeGatewayPool: z.string().min(1).describe("Name of the edge gateway pool."),
    apiVersion: apiVersionSchema,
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "edge_gateway_pools_list",
      description:
        `Returns a list of all edge gateway pool objects at a location via GET ${COLLECTION_PATH}.`,
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "EdgeGatewayPools_List",
      inputSchema: edgeGatewayPoolsListSchema,
      handler: (input) =>
        run(
          edgeGatewayPoolsListSchema,
          input,
          async (parsed): Promise<EdgeGatewayPoolList> =>
            client.listEdgeGatewayPools({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              location: parsed.location,
              filter: parsed.filter,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "edge_gateway_pools_get",
      description: `Returns the requested edge gateway pool object via GET ${ITEM_PATH}.`,
      method: "GET",
      path: ITEM_PATH,
      operationId: "EdgeGatewayPools_Get",
      inputSchema: edgeGatewayPoolsGetSchema,
      handler: (input) =>
        run(
          edgeGatewayPoolsGetSchema,
          input,
          async (parsed): Promise<EdgeGatewayPool> =>
            client.getEdgeGatewayPool({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              location: parsed.location,
              edgeGatewayPool: parsed.edgeGatewayPool,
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
