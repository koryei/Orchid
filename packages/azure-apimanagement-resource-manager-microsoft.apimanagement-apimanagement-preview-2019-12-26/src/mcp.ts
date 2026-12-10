/**
 * Semantic MCP (Model Context Protocol) server surface for the Azure API
 * Management OpenID Connect Provider resource.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link OpenIdConnectProviderClient}.
 */
import { z } from "zod";
import { OpenIdConnectProviderClient } from "./client";

/** A single MCP tool exposing one API Management operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: OpenIdConnectProviderClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: OpenIdConnectProviderClient) => Promise<unknown>;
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
    handler: (args: unknown, client: OpenIdConnectProviderClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

/** Azure subscription GUID. */
const subscriptionId = z
  .string()
  .min(1)
  .max(64)
  .describe("Azure subscription identifier, for example 00000000-0000-0000-0000-000000000000");

/** Resource group holding the API Management service. */
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .describe("Name of the resource group that contains the API Management service");

/** API Management service instance name. */
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .describe("Name of the API Management service instance");

/** OpenID Connect Provider resource name. */
const opid = z
  .string()
  .min(1)
  .max(80)
  .describe("Identifier of the OpenID Connect Provider resource");

/** ETag value used for optimistic concurrency. */
const ifMatch = z
  .string()
  .min(1)
  .describe("ETag of the current entity state, sent as the If-Match header");

const providerProperties = z
  .object({
    displayName: z.string().min(1).max(50).optional().describe("Friendly name of the OpenID Connect Provider"),
    description: z.string().max(1000).optional().describe("Human readable description of the provider"),
    metadataEndpoint: z
      .string()
      .min(1)
      .optional()
      .describe("Metadata endpoint of the identity provider, e.g. the .well-known/openid-configuration URL"),
    clientId: z.string().min(1).optional().describe("Client ID of the application registered with the identity provider"),
    clientSecret: z
      .string()
      .min(1)
      .optional()
      .describe("Client secret of the application registered with the identity provider"),
  })
  .strict();

const createOrUpdateBody = z
  .object({
    properties: providerProperties.optional(),
  })
  .strict();

const updateBody = z
  .object({
    properties: providerProperties.optional(),
  })
  .strict();

const serviceScope = { subscriptionId, resourceGroupName, serviceName };

const providerScope = { ...serviceScope, opid };

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "openid_connect_provider_list_by_service",
    description: "Lists every OpenID Connect Provider configured on an API Management service.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders",
    inputSchema: z
      .object({
        ...serviceScope,
        filter: z.string().optional().describe("OData filter, e.g. name eq 'contoso'"),
        top: z.number().int().positive().optional().describe("Maximum number of resources to return"),
        skip: z.number().int().nonnegative().optional().describe("Number of resources to skip"),
      })
      .strict(),
    handler: (input, client) =>
      client.listByService(input.subscriptionId, input.resourceGroupName, input.serviceName, {
        filter: input.filter,
        top: input.top,
        skip: input.skip,
      }),
  }),
  defineTool({
    name: "openid_connect_provider_get_entity_tag",
    description: "Reads the ETag of an OpenID Connect Provider without transferring its body.",
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}",
    inputSchema: z.object({ ...providerScope }).strict(),
    handler: (input, client) =>
      client.getEntityTag(input.subscriptionId, input.resourceGroupName, input.serviceName, input.opid),
  }),
  defineTool({
    name: "openid_connect_provider_get",
    description: "Fetches a single OpenID Connect Provider by resource name.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}",
    inputSchema: z.object({ ...providerScope }).strict(),
    handler: (input, client) => client.get(input.subscriptionId, input.resourceGroupName, input.serviceName, input.opid),
  }),
  defineTool({
    name: "openid_connect_provider_create_or_update",
    description: "Creates a new OpenID Connect Provider or replaces an existing one.",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}",
    inputSchema: z.object({ ...providerScope, body: createOrUpdateBody, ifMatch: ifMatch.optional() }).strict(),
    handler: (input, client) =>
      client.createOrUpdate(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.opid,
        input.body,
        input.ifMatch
      ),
  }),
  defineTool({
    name: "openid_connect_provider_update",
    description: "Patches the properties of an existing OpenID Connect Provider.",
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}",
    inputSchema: z.object({ ...providerScope, body: updateBody, ifMatch }).strict(),
    handler: (input, client) =>
      client.update(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.opid,
        input.body,
        input.ifMatch
      ),
  }),
  defineTool({
    name: "openid_connect_provider_delete",
    description: "Deletes an OpenID Connect Provider from the API Management service.",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}",
    inputSchema: z.object({ ...providerScope, ifMatch }).strict(),
    handler: (input, client) =>
      client.delete(input.subscriptionId, input.resourceGroupName, input.serviceName, input.opid, input.ifMatch),
  }),
  defineTool({
    name: "openid_connect_provider_list_secrets",
    description: "Returns the client secret stored for an OpenID Connect Provider.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}/listSecrets",
    inputSchema: z.object({ ...providerScope }).strict(),
    handler: (input, client) =>
      client.listSecrets(input.subscriptionId, input.resourceGroupName, input.serviceName, input.opid),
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
  client: OpenIdConnectProviderClient
): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
