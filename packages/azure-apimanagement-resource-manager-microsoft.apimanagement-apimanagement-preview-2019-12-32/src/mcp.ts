/**
 * Semantic MCP (Model Context Protocol) server surface for the Azure API
 * Management NamedValue API (`2019-12-01-preview`).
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

const subscriptionId = z.string().min(1).max(128).describe("Azure subscription identifier (GUID)");

const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .describe("Resource group name containing the API Management service");

const serviceName = z.string().min(1).max(50).describe("API Management service instance name");

const namedValueId = z.string().min(1).max(80).describe("Identifier of the NamedValue entity");

const ifMatch = z.string().min(1).describe("Entity state version (ETag) for optimistic concurrency");

const scopeFields = {
  subscriptionId,
  resourceGroupName,
  serviceName,
};

const namedValueFields = {
  displayName: z.string().min(1).max(256).optional().describe("Unique display name of the NamedValue"),
  value: z.string().optional().describe("Plain value of the NamedValue"),
  tags: z.array(z.string()).optional().describe("Tags assigned to the NamedValue"),
  secret: z.boolean().optional().describe("Whether the value is a secret"),
  keyVault: z
    .object({
      secretIdentifier: z.string().min(1).optional().describe("Key vault secret identifier"),
      identityClientId: z.string().min(1).optional().describe("Managed identity client id used to read the secret"),
    })
    .strict()
    .optional()
    .describe("Key vault reference for the secret value"),
};

const namedValueCreateSchema = z.object({ ...namedValueFields }).strict();

const namedValueUpdateSchema = z.object({ ...namedValueFields }).strict();

const listOptions = {
  filter: z.string().optional().describe("OData filter expression, e.g. displayName eq 'demo'"),
  top: z.number().int().positive().optional().describe("Number of records to return"),
  skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
};

const collectionPath =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues";

const entityPath = `${collectionPath}/{namedValueId}`;

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "named_value_list_by_service",
    description: "Lists a collection of NamedValues defined within an API Management service instance.",
    method: "GET",
    path: collectionPath,
    inputSchema: z.object({ ...scopeFields, ...listOptions }).strict(),
    handler: (input, client) =>
      client.listByService(
        {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          serviceName: input.serviceName,
        },
        { filter: input.filter, top: input.top, skip: input.skip }
      ),
  }),
  defineTool({
    name: "named_value_get_entity_tag",
    description: "Gets the entity state (Etag) version of the NamedValue specified by its identifier.",
    method: "HEAD",
    path: entityPath,
    inputSchema: z.object({ ...scopeFields, namedValueId }).strict(),
    handler: (input, client) =>
      client.getEntityTag(
        {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          serviceName: input.serviceName,
        },
        input.namedValueId
      ),
  }),
  defineTool({
    name: "named_value_get",
    description: "Gets the details of the NamedValue specified by its identifier.",
    method: "GET",
    path: entityPath,
    inputSchema: z.object({ ...scopeFields, namedValueId }).strict(),
    handler: (input, client) =>
      client.get(
        {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          serviceName: input.serviceName,
        },
        input.namedValueId
      ),
  }),
  defineTool({
    name: "named_value_create_or_update",
    description: "Creates or updates a NamedValue inside an API Management service instance.",
    method: "PUT",
    path: entityPath,
    inputSchema: z.object({ ...scopeFields, namedValueId, ifMatch: ifMatch.optional(), body: namedValueCreateSchema })
      .strict(),
    handler: (input, client) =>
      client.createOrUpdate(
        {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          serviceName: input.serviceName,
        },
        input.namedValueId,
        input.body,
        input.ifMatch
      ),
  }),
  defineTool({
    name: "named_value_update",
    description: "Updates the specific NamedValue. Requires the current entity ETag.",
    method: "PATCH",
    path: entityPath,
    inputSchema: z.object({ ...scopeFields, namedValueId, ifMatch, body: namedValueUpdateSchema }).strict(),
    handler: (input, client) =>
      client.update(
        {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          serviceName: input.serviceName,
        },
        input.namedValueId,
        input.body,
        input.ifMatch
      ),
  }),
  defineTool({
    name: "named_value_delete",
    description: "Deletes the specific NamedValue from the API Management service instance.",
    method: "DELETE",
    path: entityPath,
    inputSchema: z.object({ ...scopeFields, namedValueId, ifMatch }).strict(),
    handler: (input, client) =>
      client.delete(
        {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          serviceName: input.serviceName,
        },
        input.namedValueId,
        input.ifMatch
      ),
  }),
  defineTool({
    name: "named_value_list_value",
    description: "Gets the secret value of the NamedValue specified by its identifier.",
    method: "POST",
    path: `${entityPath}/listValue`,
    inputSchema: z.object({ ...scopeFields, namedValueId }).strict(),
    handler: (input, client) =>
      client.listValue(
        {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          serviceName: input.serviceName,
        },
        input.namedValueId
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
