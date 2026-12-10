/**
 * Semantic MCP (Model Context Protocol) server surface for the Azure
 * CertificateRegistrationProvider API (2018-02-01).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link CertificateRegistrationProviderClient}.
 */
import { z } from "zod";
import { API_VERSION, CertificateRegistrationProviderClient } from "./client";

/** A single MCP tool exposing one certificate-registration operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: CertificateRegistrationProviderClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: CertificateRegistrationProviderClient) => Promise<unknown>;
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
    handler: (args: unknown, client: CertificateRegistrationProviderClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const apiVersion = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}(?:-preview)?$/, "API version must look like YYYY-MM-DD or YYYY-MM-DD-preview")
  .default(API_VERSION)
  .describe("The API version to use for this operation, e.g. 2018-02-01");

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "certificate_registration_provider_list_operations",
    description:
      "Implements Csm operations Api to exposes the list of available Csm Apis under the " +
      "Microsoft.CertificateRegistration resource provider.",
    method: "GET",
    path: "/providers/Microsoft.CertificateRegistration/operations",
    inputSchema: z.object({ "api-version": apiVersion }).strict(),
    handler: (input, client) => client.listOperations({ apiVersion: input["api-version"] }),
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
  client: CertificateRegistrationProviderClient
): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
