/**
 * Semantic MCP server for Azure API Management (preview 2023-09-10).
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod
 * input schema and an executable handler wired to the SDK client.
 */
import { z } from "zod";
import { ApiManagementClient, type ClientOptions } from "./client";

export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodType;
  handler: (input: unknown, client?: ApiManagementClient) => Promise<unknown>;
}

const subscriptionId = z
  .string()
  .min(1)
  .describe("The Azure subscription identifier (GUID).");
const resourceGroupName = z
  .string()
  .min(1)
  .describe("Name of the resource group inside the subscription.");
const serviceName = z
  .string()
  .min(1)
  .describe("Name of the API Management service instance.");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Optional ARM api-version override (default 2023-09-10-preview).");

const allPoliciesInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceName,
    apiVersion,
  })
  .strict();

export const MCP_TOOLS: McpTool[] = [
  {
    name: "allPolicies_listByService",
    description:
      "List the status of every policy configured on an Azure API Management service.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/allPolicies",
    operationId: "AllPolicies_ListByService",
    inputSchema: allPoliciesInput,
    handler: async (input, client) => {
      const parsed = allPoliciesInput.parse(input);
      const sdk =
        client ??
        new ApiManagementClient(
          parsed.apiVersion ? { apiVersion: parsed.apiVersion } : undefined,
        );
      return sdk.allPoliciesListByService({
        subscriptionId: parsed.subscriptionId,
        resourceGroupName: parsed.resourceGroupName,
        serviceName: parsed.serviceName,
      });
    },
  },
];

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export async function callTool(
  name: string,
  input: unknown,
  options: ClientOptions = {},
): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  const parsed = tool.inputSchema.safeParse(input);
  if (!parsed.success) throw new Error(`Invalid input for ${name}: ${parsed.error.message}`);
  return tool.handler(parsed.data, new ApiManagementClient(options));
}
