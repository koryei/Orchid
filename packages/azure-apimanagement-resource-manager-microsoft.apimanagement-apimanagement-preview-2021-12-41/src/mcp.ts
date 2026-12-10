/**
 * Semantic MCP (Model Context Protocol) server surface for the Azure API
 * Management NamedValue resource, API version `2021-12-01-preview`.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link NamedValueClient}.
 */
import { z } from "zod";
import { NamedValueClient } from "./client";

/** A single MCP tool exposing one NamedValue operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: NamedValueClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: NamedValueClient) => Promise<unknown>;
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
    handler: (args: unknown, client: NamedValueClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const resourceGroupName = z.string().min(1).max(90).describe("Azure resource group containing the API Management service");
const serviceName = z.string().min(1).max(50).describe("API Management service instance name");
const namedValueId = z.string().min(1).max(256).describe("Identifier of the named value entity");
const ifMatch = z.string().min(1).describe("ETag of the entity, used for optimistic concurrency");

const tags = z.record(z.string(), z.string()).describe("Arbitrary key/value tags attached to the named value");

const keyVaultContract = z
  .object({
    secretIdentifier: z.string().min(1).optional().describe("Key Vault secret identifier URL"),
    identityClientId: z.string().min(1).optional().describe("Managed identity client id used to reach Key Vault"),
  })
  .strict();

const createProperties = z
  .object({
    displayName: z.string().min(1).max(256).describe("Human readable display name"),
    value: z.string().optional().describe("Plain value, mutually exclusive with the secret flag"),
    secret: z.boolean().optional().describe("Marks the value as write-only secret material"),
    keyVault: keyVaultContract.optional(),
    tags: tags.optional(),
  })
  .strict()
  .describe("Properties of the named value to create or replace");

const updateProperties = z
  .object({
    displayName: z.string().min(1).max(256).optional(),
    value: z.string().optional(),
    keyVault: keyVaultContract.optional(),
    tags: tags.optional(),
  })
  .strict()
  .describe("Properties to patch on the named value");

const createBody = z.object({ properties: createProperties.optional() }).strict();
const updateBody = z.object({ properties: updateProperties.optional() }).strict();

const serviceScope = {
  resourceGroupName,
  serviceName,
};

const entityScope = {
  ...serviceScope,
  namedValueId,
};

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "named_value_list_by_service",
    description: "Lists the named values defined within an API Management service instance.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues",
    inputSchema: z
      .object({
        ...serviceScope,
        filter: z.string().optional().describe("OData filter over tags or displayName"),
        top: z.number().int().positive().optional().describe("Maximum number of entries to return"),
        skip: z.number().int().nonnegative().optional().describe("Number of entries to skip"),
        isKeyVaultRefreshFailed: z
          .boolean()
          .optional()
          .describe("When true, only entries whose Key Vault refresh failed are returned"),
      })
      .strict(),
    handler: (input, client) =>
      client.listByService(input.resourceGroupName, input.serviceName, {
        filter: input.filter,
        top: input.top,
        skip: input.skip,
        isKeyVaultRefreshFailed: input.isKeyVaultRefreshFailed,
      }),
  }),
  defineTool({
    name: "named_value_get_entity_tag",
    description: "Gets the entity state (ETag) version of a named value.",
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues/{namedValueId}",
    inputSchema: z.object({ ...entityScope }).strict(),
    handler: (input, client) => client.getEntityTag(input.resourceGroupName, input.serviceName, input.namedValueId),
  }),
  defineTool({
    name: "named_value_get",
    description: "Gets the details of a named value, excluding its secret.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues/{namedValueId}",
    inputSchema: z.object({ ...entityScope }).strict(),
    handler: (input, client) => client.get(input.resourceGroupName, input.serviceName, input.namedValueId),
  }),
  defineTool({
    name: "named_value_create_or_update",
    description: "Creates or replaces a named value, optionally conditioned on an ETag.",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues/{namedValueId}",
    inputSchema: z.object({ ...entityScope, ifMatch: ifMatch.optional(), body: createBody }).strict(),
    handler: (input, client) =>
      client.createOrUpdate(input.resourceGroupName, input.serviceName, input.namedValueId, input.body, input.ifMatch),
  }),
  defineTool({
    name: "named_value_update",
    description: "Updates the display name, tags or value of a named value.",
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues/{namedValueId}",
    inputSchema: z.object({ ...entityScope, ifMatch, body: updateBody }).strict(),
    handler: (input, client) =>
      client.update(input.resourceGroupName, input.serviceName, input.namedValueId, input.body, input.ifMatch),
  }),
  defineTool({
    name: "named_value_delete",
    description: "Deletes a named value from an API Management service instance.",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues/{namedValueId}",
    inputSchema: z.object({ ...entityScope, ifMatch }).strict(),
    handler: (input, client) =>
      client.delete(input.resourceGroupName, input.serviceName, input.namedValueId, input.ifMatch),
  }),
  defineTool({
    name: "named_value_list_value",
    description: "Reads the secret value of a named value.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues/{namedValueId}/listValue",
    inputSchema: z.object({ ...entityScope }).strict(),
    handler: (input, client) => client.listValue(input.resourceGroupName, input.serviceName, input.namedValueId),
  }),
  defineTool({
    name: "named_value_refresh_secret",
    description: "Refreshes the secret of a named value from its Key Vault source.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues/{namedValueId}/refreshSecret",
    inputSchema: z.object({ ...entityScope }).strict(),
    handler: (input, client) => client.refreshSecret(input.resourceGroupName, input.serviceName, input.namedValueId),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: NamedValueClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
