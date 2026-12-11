/**
 * Semantic MCP server for the Azure API Management Issue API
 * (2023-03-01-preview).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { ApiManagementClient, type JsonObject } from "./client";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The ID of the target subscription (GUID or subscription name).");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .describe("The name of the resource group. The name is case insensitive.");
const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .describe("The name of the API Management service instance.");
const issueIdSchema = z.string().min(1).describe("Issue identifier. Must be unique in a service instance.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ApiManagementClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ApiManagementClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: ApiManagementClient) => Promise<unknown>;
}

let sharedClient: ApiManagementClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ApiManagementClient {
  if (sharedClient === null) {
    sharedClient = new ApiManagementClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: ApiManagementClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

const listIssuesPath =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/issues";
const getIssuePath = `${listIssuesPath}/{issueId}`;

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "issue_list_by_service",
    description:
      "Lists a collection of issues in the specified API Management service instance, optionally filtered by name, apiId, title, description, authorName or state.",
    method: "GET",
    path: listIssuesPath,
    inputSchema: z.object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      serviceName: serviceNameSchema,
      filter: z
        .string()
        .optional()
        .describe(
          "OData filter, e.g. \"state eq 'open'\" or \"startswith(title,'foo')\". Supported fields: name, apiId, title, description, authorName, state."
        ),
      top: z.number().int().positive().max(500).optional().describe("Number of records to return."),
      skip: z.number().int().nonnegative().optional().describe("Number of records to skip."),
    }),
    handler: (input, client) => client.listIssues(input),
  }),
  defineTool({
    name: "issue_get",
    description: "Gets API Management issue details for a single issue identifier.",
    method: "GET",
    path: getIssuePath,
    inputSchema: z.object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      serviceName: serviceNameSchema,
      issueId: issueIdSchema,
    }),
    handler: (input, client) => client.getIssue(input),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: ApiManagementClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
