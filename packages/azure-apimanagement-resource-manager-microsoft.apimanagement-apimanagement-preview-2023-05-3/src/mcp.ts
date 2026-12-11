/**
 * Semantic MCP server for Azure API Management outbound network dependencies.
 * Exposes one tool per OpenAPI operation with strict Zod input schemas and
 * executable handlers wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  ApiManagementClient,
  type ClientOptions,
  type ListByServiceParams,
  type OutboundEnvironmentEndpointList,
} from "./client";

export const listByServiceInputSchema = z.object({
  subscriptionId: z.string().min(1).describe("Azure subscription identifier."),
  resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service."),
  serviceName: z.string().min(1).describe("API Management service name."),
  apiVersion: z.string().min(1).optional().describe("Optional API version override."),
});

export type ListByServiceInput = z.infer<typeof listByServiceInputSchema>;

export interface McpToolContext {
  client: ApiManagementClient;
}

export interface McpToolDefinition {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodType<ListByServiceInput>;
  handler: (input: ListByServiceInput, context: McpToolContext) => Promise<OutboundEnvironmentEndpointList>;
}

export const MCP_TOOLS: McpToolDefinition[] = [
  {
    name: "outbound_network_dependencies_list_by_service",
    description:
      "Gets the network endpoints of all outbound dependencies of an API Management service.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/outboundNetworkDependenciesEndpoints",
    operationId: "OutboundNetworkDependenciesEndpoints_ListByService",
    inputSchema: listByServiceInputSchema,
    handler: async (input, context) => {
      const parsed = listByServiceInputSchema.parse(input);
      const params: ListByServiceParams = {
        subscriptionId: parsed.subscriptionId,
        resourceGroupName: parsed.resourceGroupName,
        serviceName: parsed.serviceName,
      };
      if (parsed.apiVersion !== undefined) params.apiVersion = parsed.apiVersion;
      return context.client.outboundNetworkDependenciesListByService(params);
    },
  },
];

export function createMcpToolContext(options: ClientOptions = {}): McpToolContext {
  return { client: new ApiManagementClient(options) };
}

export async function callTool(
  name: string,
  input: unknown,
  context: McpToolContext
): Promise<OutboundEnvironmentEndpointList> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`unknown MCP tool: ${name}`);
  const parsed = tool.inputSchema.parse(input);
  return tool.handler(parsed, context);
}
