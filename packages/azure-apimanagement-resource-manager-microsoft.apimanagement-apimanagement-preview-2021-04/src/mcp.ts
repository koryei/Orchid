/**
 * Semantic MCP server for the Azure API Management outbound network
 * dependencies REST API (2021-04-01-preview).
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to
 * {@link ApiManagementOutboundNetworkClient}.
 */
import { z } from "zod";
import {
  ApiManagementOutboundNetworkClient,
  type ClientConfig,
  type ServiceParams,
} from "./client.js";

const subscriptionId = z
  .string()
  .min(1)
  .describe("The ID of the target subscription, e.g. '00000000-0000-0000-0000-000000000000'.");
const resourceGroupName = z
  .string()
  .min(1)
  .describe("The name of the resource group. The name is case insensitive.");
const serviceName = z
  .string()
  .min(1)
  .describe("The name of the API Management service, between 1 and 50 characters.");

const serviceShape = {
  subscriptionId,
  resourceGroupName,
  serviceName,
};

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ApiManagementOutboundNetworkClient;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

interface ToolDefinition<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput, z.ZodTypeDef, unknown>;
  readonly handler: (input: TInput, context: McpToolContext) => Promise<TOutput>;
}

function defineTool<TInput, TOutput>(definition: ToolDefinition<TInput, TOutput>): McpTool {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input, context) => {
      const parsed = definition.inputSchema.parse(input);
      return definition.handler(parsed, context);
    },
  };
}

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "apimanagement_outboundNetworkDependenciesEndpoints_ListByService",
    description:
      "Gets the network endpoints of all outbound dependencies of an API Management service.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/outboundNetworkDependenciesEndpoints",
    operationId: "OutboundNetworkDependenciesEndpoints_ListByService",
    inputSchema: z.object(serviceShape).strict(),
    handler: (input: ServiceParams, { client }) =>
      client.outboundNetworkDependenciesEndpointsListByService(input),
  }),
];

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new ApiManagementOutboundNetworkClient(config) };
}

export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(input, context);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
