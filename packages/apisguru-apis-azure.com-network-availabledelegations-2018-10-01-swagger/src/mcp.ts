import { z } from "zod";
import {
  ApiError,
  OrchidClient,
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

/** Semantic MCP server exposing every operation of the Available Delegations RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-availabledelegations-2018-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_DELEGATIONS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/availableDelegations";
const RESOURCE_GROUP_DELEGATIONS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/availableDelegations";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-10-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const locationSchema = z.string().min(1).describe("The location of the subnet, e.g. westus");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group");

const availableDelegationsListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const availableResourceGroupDelegationsListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    location: locationSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
        "Gets all of the available subnet delegations for this subscription in this region from GET " +
        `${SUBSCRIPTION_DELEGATIONS_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_DELEGATIONS_PATH,
      operationId: "AvailableDelegations_List",
      inputSchema: availableDelegationsListSchema,
      handler: (input) =>
        run(
          availableDelegationsListSchema,
          input,
          async (parsed): Promise<AvailableDelegationsResult> =>
            client.availableDelegationsList({
              subscriptionId: parsed.subscriptionId,
              location: parsed.location,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "available_resource_group_delegations_list",
      description:
        "Gets all of the available subnet delegations for this resource group in this region from GET " +
        `${RESOURCE_GROUP_DELEGATIONS_PATH}.`,
      method: "GET",
      path: RESOURCE_GROUP_DELEGATIONS_PATH,
      operationId: "AvailableResourceGroupDelegations_List",
      inputSchema: availableResourceGroupDelegationsListSchema,
      handler: (input) =>
        run(
          availableResourceGroupDelegationsListSchema,
          input,
          async (parsed): Promise<AvailableDelegationsResult> =>
            client.availableResourceGroupDelegationsList({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              location: parsed.location,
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
