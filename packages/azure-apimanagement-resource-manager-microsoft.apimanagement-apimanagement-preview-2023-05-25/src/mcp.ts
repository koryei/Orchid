/**
 * Semantic MCP (Model Context Protocol) server surface for the Azure API
 * Management PolicyFragment API (`2023-05-01-preview`).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link PolicyFragmentClient}.
 */
import { z } from "zod";
import { PolicyFragmentClient } from "./client";
import type { PolicyFragmentContract } from "./client";

/** A single MCP tool exposing one management-plane operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: PolicyFragmentClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: PolicyFragmentClient) => Promise<unknown>;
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
    handler: (args: unknown, client: PolicyFragmentClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

const FRAGMENTS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyFragments";

// ---- shared parameter schemas --------------------------------------------

const subscriptionId = z.string().min(1).max(128).describe("Azure subscription identifier (GUID)");
const resourceGroupName = z.string().min(1).max(128).describe("Azure resource group name");
const serviceName = z.string().min(1).max(128).describe("Azure API Management service name");
const fragmentId = z.string().min(1).max(128).describe("Policy fragment resource identifier");
const ifMatch = z.string().min(1).describe("ETag value for optimistic concurrency (If-Match header)");
const top = z.number().int().nonnegative().optional().describe("Number of records to return");
const skip = z.number().int().nonnegative().optional().describe("Number of records to skip");

const fragmentPropertiesSchema = z
  .object({
    description: z.string().optional(),
    value: z.string().optional(),
    format: z.enum(["xml", "rawxml"]).optional(),
  })
  .strict()
  .describe("Policy fragment properties");

const fragmentContractSchema = z
  .object({
    properties: fragmentPropertiesSchema,
  })
  .strict()
  .describe("Policy fragment resource payload");

const scope = { subscriptionId, resourceGroupName, serviceName };

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "policy_fragment_list_by_service",
    description: "Lists every policy fragment of an API Management service, with OData paging options.",
    method: "GET",
    path: FRAGMENTS_PATH,
    inputSchema: z
      .object({
        ...scope,
        filter: z.string().optional().describe("OData $filter expression"),
        orderby: z.string().optional().describe("OData $orderby expression"),
        top,
        skip,
      })
      .strict(),
    handler: (input, client) =>
      client.listByService(input.subscriptionId, input.resourceGroupName, input.serviceName, {
        filter: input.filter,
        orderby: input.orderby,
        top: input.top,
        skip: input.skip,
      }),
  }),
  defineTool({
    name: "policy_fragment_get_entity_tag",
    description: "Reads the entity state (ETag) version of a policy fragment.",
    method: "HEAD",
    path: `${FRAGMENTS_PATH}/{id}`,
    inputSchema: z.object({ ...scope, id: fragmentId }).strict(),
    handler: async (input, client) => {
      await client.getEntityTag(input.subscriptionId, input.resourceGroupName, input.serviceName, input.id);
      return { ok: true };
    },
  }),
  defineTool({
    name: "policy_fragment_get",
    description: "Gets a single policy fragment, optionally in a specific content format.",
    method: "GET",
    path: `${FRAGMENTS_PATH}/{id}`,
    inputSchema: z
      .object({
        ...scope,
        id: fragmentId,
        format: z.enum(["xml", "rawxml"]).optional().describe("Policy fragment content format"),
      })
      .strict(),
    handler: (input, client) =>
      client.get(input.subscriptionId, input.resourceGroupName, input.serviceName, input.id, input.format),
  }),
  defineTool({
    name: "policy_fragment_create_or_update",
    description: "Creates or updates a policy fragment, optionally conditioned on an ETag.",
    method: "PUT",
    path: `${FRAGMENTS_PATH}/{id}`,
    inputSchema: z.object({ ...scope, id: fragmentId, body: fragmentContractSchema, ifMatch: ifMatch.optional() }).strict(),
    handler: (input, client) =>
      client.createOrUpdate(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.id,
        input.body as PolicyFragmentContract,
        input.ifMatch
      ),
  }),
  defineTool({
    name: "policy_fragment_delete",
    description: "Deletes a policy fragment. Requires the current ETag.",
    method: "DELETE",
    path: `${FRAGMENTS_PATH}/{id}`,
    inputSchema: z.object({ ...scope, id: fragmentId, ifMatch }).strict(),
    handler: async (input, client) => {
      await client.delete(input.subscriptionId, input.resourceGroupName, input.serviceName, input.id, input.ifMatch);
      return { deleted: true };
    },
  }),
  defineTool({
    name: "policy_fragment_list_references",
    description: "Lists the policy resources that reference a policy fragment.",
    method: "POST",
    path: `${FRAGMENTS_PATH}/{id}/listReferences`,
    inputSchema: z.object({ ...scope, id: fragmentId, top, skip }).strict(),
    handler: (input, client) =>
      client.listReferences(input.subscriptionId, input.resourceGroupName, input.serviceName, input.id, {
        top: input.top,
        skip: input.skip,
      }),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: PolicyFragmentClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
