import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PrivateLinkResource,
  type PrivateLinkResourceListResult,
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

/** Semantic MCP server exposing every operation of the Azure MySQL Private Link Resources API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-mysql-privatelinkresources-2018-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const LIST_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/privateLinkResources";
const GET_PATH = `${LIST_PATH}/{groupName}`;

const serverPathShape = {
  subscriptionId: z.string().min(1).describe("The ID of the target subscription."),
  resourceGroupName: z
    .string()
    .min(1)
    .max(90)
    .describe("The name of the resource group. The name is case insensitive."),
  serverName: z.string().min(1).describe("The name of the server."),
};

const listByServerSchema = z
  .object({
    ...serverPathShape,
    apiVersion: z.string().min(1).optional().describe("The API version, defaults to 2018-06-01."),
  })
  .strict();

const getSchema = z
  .object({
    ...serverPathShape,
    groupName: z.string().min(1).describe("The name of the private link resource."),
    apiVersion: z.string().min(1).optional().describe("The API version, defaults to 2018-06-01."),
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
      name: "private_link_resources_list_by_server",
      description:
        "Gets the private link resources for a MySQL server (GET .../privateLinkResources).",
      method: "GET",
      path: LIST_PATH,
      operationId: "PrivateLinkResources_ListByServer",
      inputSchema: listByServerSchema,
      handler: (input) =>
        run(
          listByServerSchema,
          input,
          async (parsed): Promise<PrivateLinkResourceListResult> =>
            client.listByServer({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "private_link_resources_get",
      description:
        "Gets a private link resource for a MySQL server (GET .../privateLinkResources/{groupName}).",
      method: "GET",
      path: GET_PATH,
      operationId: "PrivateLinkResources_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(
          getSchema,
          input,
          async (parsed): Promise<PrivateLinkResource> =>
            client.get({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              groupName: parsed.groupName,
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
