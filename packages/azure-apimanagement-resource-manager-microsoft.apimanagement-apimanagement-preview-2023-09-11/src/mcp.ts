/**
 * Semantic MCP server for the Azure API Management WorkspaceLinks API.
 *
 * Every OpenAPI operation is exposed as a single MCP tool with a strict Zod
 * input schema and an executable handler wired to the SDK client.
 */
import { z } from "zod";
import {
  ApiManagementWorkspaceLinksClient,
  type ClientConfig,
  type ServicePathParams,
  type WorkspaceLinksListResult,
  type WorkspaceLinksResource,
  type WorkspacePathParams,
} from "./client.js";

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ApiManagementWorkspaceLinksClient;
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

const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; falls back to the client configuration.");
const resourceGroupName = z
  .string()
  .min(1)
  .optional()
  .describe("Name of the resource group; defaults to the empty scope segment.");
const serviceName = z
  .string()
  .min(1)
  .describe("The name of the API Management service instance.");
const workspaceId = z
  .string()
  .min(1)
  .describe("Workspace identifier.");

const servicePathSchema = z.object({ subscriptionId, resourceGroupName, serviceName }).strict();
const workspacePathSchema = z
  .object({ subscriptionId, resourceGroupName, serviceName, workspaceId })
  .strict();

const SERVICE_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/workspaceLinks";

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "apimanagement_workspaceLinks_listByService",
    description: "List all API Management workspaceLinks for a service.",
    method: "GET",
    path: SERVICE_PREFIX,
    operationId: "ApiManagementWorkspaceLinks_ListByService",
    inputSchema: servicePathSchema,
    handler: (input: ServicePathParams, { client }): Promise<WorkspaceLinksListResult> =>
      client.listByService(input),
  }),
  defineTool({
    name: "apimanagement_workspaceLink_get",
    description: "Gets an API Management WorkspaceLink resource description.",
    method: "GET",
    path: `${SERVICE_PREFIX}/{workspaceId}`,
    operationId: "ApiManagementWorkspaceLink_Get",
    inputSchema: workspacePathSchema,
    handler: (input: WorkspacePathParams, { client }): Promise<WorkspaceLinksResource> => client.get(input),
  }),
];

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new ApiManagementWorkspaceLinksClient(config) };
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
