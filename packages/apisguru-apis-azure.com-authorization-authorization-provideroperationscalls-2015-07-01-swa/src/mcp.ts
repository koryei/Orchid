/**
 * Semantic MCP (Model Context Protocol) server surface for the Azure
 * Authorization Provider Operations API (2015-07-01).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link AuthorizationProviderOperationsClient}.
 */
import { z } from "zod";
import { API_VERSION, AuthorizationProviderOperationsClient } from "./client";

/** A single MCP tool exposing one authorization-provider operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: AuthorizationProviderOperationsClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: AuthorizationProviderOperationsClient) => Promise<unknown>;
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
    handler: (args: unknown, client: AuthorizationProviderOperationsClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const apiVersion = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}(?:-preview)?$/, "API version must look like YYYY-MM-DD or YYYY-MM-DD-preview")
  .default(API_VERSION)
  .describe("The API version to use for this operation, e.g. 2015-07-01");

const expand = z
  .enum(["resourceTypes", "operations"])
  .optional()
  .describe("Specifies whether to expand the values; the service defaults to resourceTypes");

const resourceProviderNamespace = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9][A-Za-z0-9.-]*$/, "Namespace must be a dotted provider name such as Microsoft.Authorization")
  .describe("The namespace of the resource provider, e.g. Microsoft.Authorization");

const queryShape = { "api-version": apiVersion, $expand: expand };

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "list_provider_operations_metadata",
    description: "Gets provider operations metadata for all resource providers.",
    method: "GET",
    path: "/providers/Microsoft.Authorization/providerOperations",
    inputSchema: z.object({ ...queryShape }).strict(),
    handler: (input, client) =>
      client.listProviderOperationsMetadata({
        apiVersion: input["api-version"],
        expand: input.$expand,
      }),
  }),
  defineTool({
    name: "get_provider_operations_metadata",
    description: "Gets provider operations metadata for the specified resource provider.",
    method: "GET",
    path: "/providers/Microsoft.Authorization/providerOperations/{resourceProviderNamespace}",
    inputSchema: z.object({ resourceProviderNamespace, ...queryShape }).strict(),
    handler: (input, client) =>
      client.getProviderOperationsMetadata(input.resourceProviderNamespace, {
        apiVersion: input["api-version"],
        expand: input.$expand,
      }),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(
  name: string,
  args: unknown,
  client: AuthorizationProviderOperationsClient
): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
