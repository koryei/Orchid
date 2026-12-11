/**
 * Semantic MCP (Model Context Protocol) server surface for the Azure API
 * Management NamedValue resource manager API (`2022-09-01-preview`).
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

const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .describe("Name of the Azure resource group that holds the API Management service");
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .describe("Name of the API Management service instance");
const namedValueId = z
  .string()
  .min(1)
  .max(256)
  .describe("Identifier of the named value entity within the service");
const subscriptionId = z
  .string()
  .min(1)
  .max(64)
  .optional()
  .describe("Azure subscription id; defaults to the one configured on the client");
const ifMatch = z
  .string()
  .min(1)
  .describe("ETag of the entity, e.g. AAAAABBBBCCCC==; use * to force the operation");

const keyVaultCreate = z
  .object({
    secretIdentifier: z.string().min(1).optional().describe("Key Vault secret identifier"),
    identityClientId: z.string().nullable().optional().describe("Managed identity client id"),
  })
  .strict();

const tags = z.array(z.string()).describe("Arbitrary tags associated with the named value");

const createContract = z
  .object({
    properties: z
      .object({
        displayName: z.string().min(1).max(256).describe("Unique name of the named value"),
        value: z.string().optional().describe("Value of the named value; required when not Key Vault backed"),
        secret: z.boolean().optional().describe("Whether the value is a secret"),
        tags: tags.optional(),
        keyVault: keyVaultCreate.nullable().optional(),
      })
      .strict(),
  })
  .strict();

const updateParameters = z
  .object({
    properties: z
      .object({
        displayName: z.string().min(1).max(256).optional(),
        value: z.string().optional(),
        tags: tags.optional(),
        keyVault: keyVaultCreate.nullable().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const listByIdentity = {
  resourceGroupName,
  serviceName,
  namedValueId,
  subscriptionId,
};

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "named_value_list_by_service",
    description:
      "Lists a collection of named values defined within an API Management service instance, with OData filtering by tags and displayName.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues",
    inputSchema: z
      .object({
        resourceGroupName,
        serviceName,
        subscriptionId,
        filter: z.string().optional().describe("OData filter over tags or displayName"),
        top: z.number().int().positive().optional().describe("Number of records to return"),
        skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
        isKeyVaultRefreshFailed: z
          .boolean()
          .optional()
          .describe("Return only named values whose Key Vault refresh failed"),
      })
      .strict(),
    handler: (input, client) =>
      client.listByService(
        input.resourceGroupName,
        input.serviceName,
        {
          filter: input.filter,
          top: input.top,
          skip: input.skip,
          isKeyVaultRefreshFailed: input.isKeyVaultRefreshFailed,
        },
        input.subscriptionId
      ),
  }),
  defineTool({
    name: "named_value_get_entity_tag",
    description: "Gets the entity state (ETag) version of a named value, useful for optimistic concurrency.",
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues/{namedValueId}",
    inputSchema: z.object(listByIdentity).strict(),
    handler: (input, client) =>
      client.getEntityTag(input.resourceGroupName, input.serviceName, input.namedValueId, input.subscriptionId),
  }),
  defineTool({
    name: "named_value_get",
    description: "Gets the details of a named value; secrets are never included in the response.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues/{namedValueId}",
    inputSchema: z.object(listByIdentity).strict(),
    handler: (input, client) =>
      client.get(input.resourceGroupName, input.serviceName, input.namedValueId, input.subscriptionId),
  }),
  defineTool({
    name: "named_value_create_or_update",
    description: "Creates or updates a named value, optionally backed by a Key Vault secret.",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues/{namedValueId}",
    inputSchema: z
      .object({
        ...listByIdentity,
        body: createContract,
        ifMatch: z.string().min(1).optional().describe("ETag for a conditional update"),
      })
      .strict(),
    handler: (input, client) =>
      client.createOrUpdate(
        input.resourceGroupName,
        input.serviceName,
        input.namedValueId,
        input.body,
        input.ifMatch,
        input.subscriptionId
      ),
  }),
  defineTool({
    name: "named_value_update",
    description: "Updates the display name, value, tags or Key Vault reference of an existing named value.",
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues/{namedValueId}",
    inputSchema: z.object({ ...listByIdentity, body: updateParameters, ifMatch }).strict(),
    handler: (input, client) =>
      client.update(
        input.resourceGroupName,
        input.serviceName,
        input.namedValueId,
        input.body,
        input.ifMatch,
        input.subscriptionId
      ),
  }),
  defineTool({
    name: "named_value_delete",
    description: "Deletes a named value from the API Management service instance.",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues/{namedValueId}",
    inputSchema: z.object({ ...listByIdentity, ifMatch }).strict(),
    handler: (input, client) =>
      client.delete(
        input.resourceGroupName,
        input.serviceName,
        input.namedValueId,
        input.ifMatch,
        input.subscriptionId
      ),
  }),
  defineTool({
    name: "named_value_list_value",
    description: "Gets the secret of the named value specified by its identifier.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues/{namedValueId}/listValue",
    inputSchema: z.object(listByIdentity).strict(),
    handler: (input, client) =>
      client.listValue(input.resourceGroupName, input.serviceName, input.namedValueId, input.subscriptionId),
  }),
  defineTool({
    name: "named_value_refresh_secret",
    description: "Refreshes the secret of a Key Vault backed named value and returns the updated entity.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues/{namedValueId}/refreshSecret",
    inputSchema: z.object(listByIdentity).strict(),
    handler: (input, client) =>
      client.refreshSecret(input.resourceGroupName, input.serviceName, input.namedValueId, input.subscriptionId),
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
