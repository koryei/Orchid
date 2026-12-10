/**
 * Semantic MCP (Model Context Protocol) server surface for the Azure API
 * Management ApiVersionSet API (`2020-06-01-preview`).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link ApiVersionSetClient}.
 */
import { z } from "zod";
import { ApiVersionSetClient } from "./client";

/** A single MCP tool exposing one API Management operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: ApiVersionSetClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: ApiVersionSetClient) => Promise<unknown>;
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
    handler: (args: unknown, client: ApiVersionSetClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets";
const ITEM_PATH = `${COLLECTION_PATH}/{versionSetId}`;

const subscriptionId = z.string().min(1).max(128).describe("Azure subscription identifier (UUID)");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/, "Resource group names allow alphanumerics, dashes, underscores, dots and parentheses")
  .describe("Name of the Azure resource group");
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .describe("Name of the API Management service instance");
const versionSetId = z.string().min(1).max(80).describe("Identifier of the API version set");
const ifMatch = z.string().min(1).describe("ETag of the current entity state (quoted or `*`)");

const versionSetProperties = z
  .object({
    displayName: z.string().min(1).max(100).describe("Name of the API version set"),
    versioningScheme: z.enum(["Segment", "Query", "Header"]).describe("Versioning scheme applied to the grouped APIs"),
    description: z.string().max(1000).nullable().optional(),
    versionQueryName: z.string().max(100).nullable().optional(),
    versionHeaderName: z.string().max(100).nullable().optional(),
  })
  .strict();

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "api_version_set_list_by_service",
    description: "Lists a collection of API Version Sets in the specified API Management service instance.",
    method: "GET",
    path: COLLECTION_PATH,
    inputSchema: z
      .object({
        subscriptionId,
        resourceGroupName,
        serviceName,
        $filter: z.string().optional().describe("OData filter expression"),
        $top: z.number().int().positive().optional().describe("Maximum number of entries to return"),
        $skip: z.number().int().nonnegative().optional().describe("Number of entries to skip"),
      })
      .strict(),
    handler: (input, client) =>
      client.listByService(input.subscriptionId, input.resourceGroupName, input.serviceName, {
        filter: input.$filter,
        top: input.$top,
        skip: input.$skip,
      }),
  }),
  defineTool({
    name: "api_version_set_get_entity_tag",
    description: "Gets the entity state (ETag) version of the API Version Set specified by its identifier.",
    method: "HEAD",
    path: ITEM_PATH,
    inputSchema: z.object({ subscriptionId, resourceGroupName, serviceName, versionSetId }).strict(),
    handler: (input, client) =>
      client.getEntityTag(input.subscriptionId, input.resourceGroupName, input.serviceName, input.versionSetId),
  }),
  defineTool({
    name: "api_version_set_get",
    description: "Gets the details of the API Version Set specified by its identifier.",
    method: "GET",
    path: ITEM_PATH,
    inputSchema: z.object({ subscriptionId, resourceGroupName, serviceName, versionSetId }).strict(),
    handler: (input, client) => client.get(input.subscriptionId, input.resourceGroupName, input.serviceName, input.versionSetId),
  }),
  defineTool({
    name: "api_version_set_create_or_update",
    description: "Creates or updates an API Version Set.",
    method: "PUT",
    path: ITEM_PATH,
    inputSchema: z
      .object({
        subscriptionId,
        resourceGroupName,
        serviceName,
        versionSetId,
        ifMatch: ifMatch.optional().describe("ETag for optimistic concurrency (optional on create)"),
        body: z.object({ properties: versionSetProperties }).strict(),
      })
      .strict(),
    handler: (input, client) =>
      client.createOrUpdate(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.versionSetId,
        input.body,
        input.ifMatch
      ),
  }),
  defineTool({
    name: "api_version_set_update",
    description: "Updates the details of the API Version Set specified by its identifier.",
    method: "PATCH",
    path: ITEM_PATH,
    inputSchema: z
      .object({
        subscriptionId,
        resourceGroupName,
        serviceName,
        versionSetId,
        ifMatch,
        body: z.object({ properties: versionSetProperties.partial() }).strict(),
      })
      .strict(),
    handler: (input, client) =>
      client.update(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.versionSetId,
        input.body,
        input.ifMatch
      ),
  }),
  defineTool({
    name: "api_version_set_delete",
    description: "Deletes the specified API Version Set.",
    method: "DELETE",
    path: ITEM_PATH,
    inputSchema: z.object({ subscriptionId, resourceGroupName, serviceName, versionSetId, ifMatch }).strict(),
    handler: (input, client) =>
      client.delete(input.subscriptionId, input.resourceGroupName, input.serviceName, input.versionSetId, input.ifMatch),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: ApiVersionSetClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
