/**
 * Semantic MCP (Model Context Protocol) server surface for the Azure API
 * Management NetworkStatus API.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link ApiManagementClient}.
 */
import { z } from "zod";
import { ApiManagementClient } from "./client";

/** A single MCP tool exposing one management-plane operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: ApiManagementClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: ApiManagementClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: ApiManagementClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const subscriptionId = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[0-9a-zA-Z-]+$/)
  .describe("Azure subscription identifier (GUID)");

const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .describe("Azure resource group name containing the API Management service");

const serviceName = z
  .string()
  .min(1)
  .max(50)
  .describe("API Management service instance name");

const locationName = z
  .string()
  .min(1)
  .max(50)
  .describe("Azure region of the API Management deployment, e.g. westus");

const serviceCoordinates = {
  subscriptionId,
  resourceGroupName,
  serviceName,
};

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/networkstatus";

const LOCATION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/locations/{locationName}/networkstatus";

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "network_status_list_by_service",
    description:
      "Gets the connectivity status to the external resources the API Management service depends on, for every region the service is deployed in, plus the DNS servers visible to the deployment.",
    method: "GET",
    path: SERVICE_PATH,
    inputSchema: z.object(serviceCoordinates).strict(),
    handler: (input, client) =>
      client.listNetworkStatusByService({
        subscriptionId: input.subscriptionId,
        resourceGroupName: input.resourceGroupName,
        serviceName: input.serviceName,
      }),
  }),
  defineTool({
    name: "network_status_list_by_location",
    description:
      "Gets the connectivity status to the external resources the API Management service depends on, for a single Azure location, plus the DNS servers visible to that deployment.",
    method: "GET",
    path: LOCATION_PATH,
    inputSchema: z.object({ ...serviceCoordinates, locationName }).strict(),
    handler: (input, client) =>
      client.listNetworkStatusByLocation(
        {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          serviceName: input.serviceName,
        },
        input.locationName
      ),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: ApiManagementClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
