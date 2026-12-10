import { z } from "zod";
import {
  ApiError,
  NetworkAvailableDelegationsClient,
  type AvailableDelegation,
  type AvailableDelegationsResult,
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

/** Semantic MCP server exposing every operation of the Available Delegations API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-availabledelegations-2019-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const locationSchema = z.string().min(1).describe("The Azure region name, for example `westus`.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the Azure resource group.");
const maxPagesSchema = z
  .number()
  .int()
  .min(1)
  .max(50)
  .optional()
  .describe("Maximum number of result pages to follow through `nextLink` (default 1).");

const subscriptionLocationSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    maxPages: maxPagesSchema,
  })
  .strict();

const resourceGroupLocationSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    location: locationSchema,
    maxPages: maxPagesSchema,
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
export function createMcpTools(client: NetworkAvailableDelegationsClient): readonly McpTool[] {
  return [
    {
      name: "available_delegations_list",
      description:
        "Lists all available subnet service delegations for a subscription in an Azure region.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/availableDelegations",
      operationId: "AvailableDelegations_List",
      inputSchema: subscriptionLocationSchema,
      handler: (input) =>
        run(
          subscriptionLocationSchema,
          input,
          async (parsed): Promise<AvailableDelegationsResult> =>
            client.listAvailableDelegations(parsed.subscriptionId, parsed.location)
        ),
    },
    {
      name: "available_resource_group_delegations_list",
      description:
        "Lists all available subnet service delegations for a resource group in an Azure region.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/availableDelegations",
      operationId: "AvailableResourceGroupDelegations_List",
      inputSchema: resourceGroupLocationSchema,
      handler: (input) =>
        run(
          resourceGroupLocationSchema,
          input,
          async (parsed): Promise<AvailableDelegationsResult> =>
            client.listAvailableResourceGroupDelegations(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.location
            )
        ),
    },
  ];
}

/** Build a paged delegation collector tool set backed by the SDK paging helpers. */
export function createPagedMcpTools(client: NetworkAvailableDelegationsClient): readonly McpTool[] {
  return [
    {
      name: "available_delegations_collect",
      description:
        "Collects available subnet delegations for a subscription across multiple result pages.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/availableDelegations",
      operationId: "AvailableDelegations_List",
      inputSchema: subscriptionLocationSchema,
      handler: (input) =>
        run(
          subscriptionLocationSchema,
          input,
          async (parsed): Promise<readonly AvailableDelegation[]> =>
            client.listAvailableDelegationsPaged(parsed.subscriptionId, parsed.location, {
              maxPages: parsed.maxPages,
            })
        ),
    },
    {
      name: "available_resource_group_delegations_collect",
      description:
        "Collects available subnet delegations for a resource group across multiple result pages.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/availableDelegations",
      operationId: "AvailableResourceGroupDelegations_List",
      inputSchema: resourceGroupLocationSchema,
      handler: (input) =>
        run(
          resourceGroupLocationSchema,
          input,
          async (parsed): Promise<readonly AvailableDelegation[]> =>
            client.listAvailableResourceGroupDelegationsPaged(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.location,
              { maxPages: parsed.maxPages }
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: NetworkAvailableDelegationsClient): McpServer {
  const tools = [...createMcpTools(client), ...createPagedMcpTools(client)];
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new NetworkAvailableDelegationsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new NetworkAvailableDelegationsClient());
