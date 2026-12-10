/**
 * Semantic MCP (Model Context Protocol) server surface for the Azure API
 * Management ApiVersionSet API (`2021-12-01-preview`).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link ApiVersionSetClient}.
 */
import { z } from "zod";
import { ApiVersionSetClient } from "./client";

/** A single MCP tool exposing one version set operation. */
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

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const VERSION_SETS_PATH = `${SERVICE_PATH}/apiVersionSets`;
const VERSION_SET_PATH = `${VERSION_SETS_PATH}/{versionSetId}`;

// ---- shared parameter schemas ---------------------------------------------

const subscriptionId = z.string().min(1).max(128).describe("Azure subscription identifier");
const resourceGroupName = z.string().min(1).max(128).describe("Resource group containing the API Management service");
const serviceName = z.string().min(1).max(128).describe("API Management service name");
const versionSetId = z.string().min(1).max(128).describe("Api Version Set identifier");
const entityTag = z.string().min(1).max(512).describe("Opaque ETag from a previous read, used for If-Match");

const versioningScheme = z.enum(["Segment", "Query", "Header"]).describe("Scheme used to version the grouped APIs");

const versionSetProperties = z
  .object({
    description: z.string().max(1024).optional(),
    displayName: z.string().min(1).max(256),
    versioningScheme,
    versionHeaderName: z.string().min(1).max(256).optional(),
    versionQueryName: z.string().min(1).max(256).optional(),
  })
  .strict();

const updateParameters = z.object({ properties: versionSetProperties.optional() }).strict();

const serviceScope = { subscriptionId, resourceGroupName, serviceName };
const versionSetScope = { ...serviceScope, versionSetId };

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "list_api_version_sets",
    description: "Lists the Api Version Sets of an API Management service instance.",
    method: "GET",
    path: VERSION_SETS_PATH,
    inputSchema: z
      .object({
        ...serviceScope,
        filter: z.string().max(512).optional().describe("OData filter expression"),
        top: z.number().int().positive().max(500).optional().describe("Maximum number of entities to return"),
        skip: z.number().int().nonnegative().optional().describe("Number of entities to skip"),
      })
      .strict(),
    handler: (input, client) =>
      client.listByService(
        { subscriptionId: input.subscriptionId, resourceGroupName: input.resourceGroupName, serviceName: input.serviceName },
        { filter: input.filter, top: input.top, skip: input.skip }
      ),
  }),
  defineTool({
    name: "get_api_version_set_entity_tag",
    description: "Gets the entity state (Etag) of an Api Version Set without transferring the body.",
    method: "HEAD",
    path: VERSION_SET_PATH,
    inputSchema: z.object({ ...versionSetScope }).strict(),
    handler: (input, client) => client.getEntityTag(input),
  }),
  defineTool({
    name: "get_api_version_set",
    description: "Gets the details of an Api Version Set by its identifier.",
    method: "GET",
    path: VERSION_SET_PATH,
    inputSchema: z.object({ ...versionSetScope }).strict(),
    handler: (input, client) => client.get(input),
  }),
  defineTool({
    name: "create_or_update_api_version_set",
    description: "Creates or replaces an Api Version Set.",
    method: "PUT",
    path: VERSION_SET_PATH,
    inputSchema: z.object({ ...versionSetScope, ifMatch: entityTag.optional(), body: updateParameters }).strict(),
    handler: (input, client) =>
      client.createOrUpdate(
        {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          serviceName: input.serviceName,
          versionSetId: input.versionSetId,
        },
        input.body,
        input.ifMatch
      ),
  }),
  defineTool({
    name: "update_api_version_set",
    description: "Updates the details of an Api Version Set. Requires the current ETag.",
    method: "PATCH",
    path: VERSION_SET_PATH,
    inputSchema: z.object({ ...versionSetScope, ifMatch: entityTag, body: updateParameters }).strict(),
    handler: (input, client) =>
      client.update(
        {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          serviceName: input.serviceName,
          versionSetId: input.versionSetId,
        },
        input.body,
        input.ifMatch
      ),
  }),
  defineTool({
    name: "delete_api_version_set",
    description: "Deletes an Api Version Set. Requires the current ETag.",
    method: "DELETE",
    path: VERSION_SET_PATH,
    inputSchema: z.object({ ...versionSetScope, ifMatch: entityTag }).strict(),
    handler: (input, client) =>
      client.remove(
        {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          serviceName: input.serviceName,
          versionSetId: input.versionSetId,
        },
        input.ifMatch
      ),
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
