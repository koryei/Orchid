import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AvailableDelegation,
  type AvailableDelegationsResult,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the available delegations API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-availabledelegations-2018-12-01-swagger";
const SERVER_VERSION = "2018-12-01";

const subscriptionId = z.string().min(1).optional().describe("Azure subscription id (defaults to the client one)");
const location = z.string().min(1).describe("The Azure region name, for example 'westus'");
const resourceGroupName = z.string().min(1).describe("The Azure resource group name");
const followNextLink = z
  .boolean()
  .optional()
  .describe("When true, follow nextLink pages and return every delegation");

const availableDelegationsSchema = z.object({ subscriptionId, location, followNextLink }).strict();
const availableResourceGroupDelegationsSchema = z
  .object({ subscriptionId, resourceGroupName, location, followNextLink })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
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
      name: "available_delegations_list",
      description:
        "Gets all of the available subnet delegations for this subscription in this region (GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/availableDelegations).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/availableDelegations",
      operationId: "AvailableDelegations_List",
      inputSchema: availableDelegationsSchema,
      handler: (input) =>
        run(
          availableDelegationsSchema,
          input,
          async (parsed): Promise<AvailableDelegationsResult | AvailableDelegation[]> => {
            if (parsed.followNextLink === true) {
              return client.availableDelegationsListAll({
                subscriptionId: parsed.subscriptionId,
                location: parsed.location,
              });
            }
            return client.availableDelegationsList({
              subscriptionId: parsed.subscriptionId,
              location: parsed.location,
            });
          }
        ),
    },
    {
      name: "available_resource_group_delegations_list",
      description:
        "Gets all of the available subnet delegations for this resource group in this region (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/availableDelegations).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/availableDelegations",
      operationId: "AvailableResourceGroupDelegations_List",
      inputSchema: availableResourceGroupDelegationsSchema,
      handler: (input) =>
        run(
          availableResourceGroupDelegationsSchema,
          input,
          async (parsed): Promise<AvailableDelegationsResult | AvailableDelegation[]> => {
            if (parsed.followNextLink === true) {
              return client.availableResourceGroupDelegationsListAll({
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                location: parsed.location,
              });
            }
            return client.availableResourceGroupDelegationsList({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              location: parsed.location,
            });
          }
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
