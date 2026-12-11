/**
 * Semantic MCP server for the Azure API Management TagResource API.
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to {@link ApiManagementClient}.
 */
import { z } from "zod";
import { ApiManagementClient, type ClientConfig, type TagResourceCollection } from "./client.js";

const subscriptionId = z
  .string()
  .min(1)
  .describe("The Azure subscription identifier (GUID).");
const resourceGroupName = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the API Management service.");
const serviceName = z
  .string()
  .min(1)
  .describe("The name of the API Management service instance.");

const tagResourceListSchema = z
  .object({
    resourceGroupName,
    serviceName,
    subscriptionId: subscriptionId.optional().describe(
      "Overrides the subscription configured on the client."
    ),
    filter: z
      .string()
      .optional()
      .describe(
        "OData filter expression mapped to $filter. Supported fields include aid, name, displayName, apiName, apiRevision, path, description, serviceUrl, method, urlTemplate, terms, state and isCurrent."
      ),
    top: z.number().int().positive().optional().describe("Number of records to return ($top)."),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip ($skip)."),
    apiVersion: z
      .string()
      .optional()
      .describe("Azure API version override, defaults to 2023-05-01-preview."),
  })
  .strict();

export type TagResourceListInput = z.infer<typeof tagResourceListSchema>;

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ApiManagementClient;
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

const TAG_RESOURCES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tagResources";

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool<TagResourceListInput, TagResourceCollection>({
    name: "apim_TagResource_ListByService",
    description:
      "Lists a collection of resources associated with tags in an Azure API Management service instance.",
    method: "GET",
    path: TAG_RESOURCES_PATH,
    operationId: "TagResource_ListByService",
    inputSchema: tagResourceListSchema,
    handler: (input, { client }) =>
      client.listTagResources(
        input.resourceGroupName,
        input.serviceName,
        {
          $filter: input.filter,
          $top: input.top,
          $skip: input.skip,
          apiVersion: input.apiVersion,
        },
        input.subscriptionId
      ),
  }),
];

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new ApiManagementClient(config) };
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
