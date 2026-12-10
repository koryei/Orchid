import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AzureMonitorPrivateLinkScope,
  type AzureMonitorPrivateLinkScopeListResult,
  type ClientOptions,
  type PrivateEndpointConnection,
  type PrivateEndpointConnectionListResult,
  type PrivateLinkResource,
  type PrivateLinkResourceListResult,
  type ScopedResource,
  type ScopedResourceListResult,
  type TagsResource,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Azure Monitor Private Link Scopes API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-monitor-privatelinkscopes_api-2019-10-17-preview-swagger";
const SERVER_VERSION = "2019-10-17-preview";

const subscriptionId = z.string().min(1).optional().describe("Azure subscription id (defaults to the client one)");
const resourceGroupName = z.string().min(1).max(90).describe("The Azure resource group name (case insensitive)");
const scopeName = z.string().min(1).describe("Name of the Azure Monitor PrivateLinkScope resource");
const privateEndpointConnectionName = z.string().min(1).describe("The name of the private endpoint connection");
const groupName = z.string().min(1).describe("The name of the private link resource");
const scopedResourceName = z.string().min(1).describe("The name of the scoped resource object");
const tags = z.record(z.string()).describe("Resource tags");

const proxyResourceBase = {
  id: z.string().optional(),
  name: z.string().optional(),
  type: z.string().optional(),
  tags: tags.optional(),
};

const privateEndpointConnectionSchema = z
  .object({
    ...proxyResourceBase,
    properties: z
      .object({
        privateEndpoint: z.object({ id: z.string().optional() }).strict().optional(),
        privateLinkServiceConnectionState: z
          .object({
            actionsRequired: z.string().optional(),
            description: z.string(),
            status: z.string(),
          })
          .strict()
          .optional(),
        provisioningState: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const azureMonitorPrivateLinkScopeSchema = z
  .object({
    id: z.string().optional(),
    location: z.string().describe("Resource location"),
    name: z.string().optional(),
    tags: tags.optional(),
    type: z.string().optional(),
    properties: z
      .object({
        provisioningState: z.string().optional(),
      })
      .strict(),
  })
  .strict();

const tagsResourceSchema = z.object({ tags: tags.optional() }).strict();

const scopedResourceSchema = z
  .object({
    ...proxyResourceBase,
    properties: z
      .object({
        linkedResourceId: z.string().optional(),
        provisioningState: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const subscriptionOnlySchema = z.object({ subscriptionId }).strict();
const scopeRefSchema = z.object({ subscriptionId, resourceGroupName, scopeName }).strict();
const scopeResourceRefSchema = z
  .object({ subscriptionId, resourceGroupName, scopeName, name: scopedResourceName })
  .strict();
const endpointConnectionRefSchema = z
  .object({ subscriptionId, resourceGroupName, scopeName, privateEndpointConnectionName })
  .strict();
const privateLinkResourceRefSchema = z
  .object({ subscriptionId, resourceGroupName, scopeName, groupName })
  .strict();
const endpointConnectionBodySchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    scopeName,
    privateEndpointConnectionName,
    body: privateEndpointConnectionSchema,
  })
  .strict();
const scopedResourceBodySchema = z
  .object({ subscriptionId, resourceGroupName, scopeName, name: scopedResourceName, body: scopedResourceSchema })
  .strict();
const scopeBodySchema = z
  .object({ subscriptionId, resourceGroupName, scopeName, body: azureMonitorPrivateLinkScopeSchema })
  .strict();
const scopeTagsBodySchema = z
  .object({ subscriptionId, resourceGroupName, scopeName, body: tagsResourceSchema })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "private_link_scopes_list",
      description: "List all Azure Monitor PrivateLinkScopes within a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/microsoft.insights/privateLinkScopes",
      operationId: "PrivateLinkScopes_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(
          subscriptionOnlySchema,
          input,
          async (parsed): Promise<AzureMonitorPrivateLinkScopeListResult> =>
            client.listPrivateLinkScopes({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "private_endpoint_connections_list_by_private_link_scope",
      description: "Get all private endpoint connections on a private link scope.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/privateLinkScopes/{scopeName}/privateEndpointConnections",
      operationId: "PrivateEndpointConnections_ListByPrivateLinkScope",
      inputSchema: scopeRefSchema,
      handler: (input) =>
        run(
          scopeRefSchema,
          input,
          async (parsed): Promise<PrivateEndpointConnectionListResult> =>
            client.listPrivateEndpointConnections(
              parsed.resourceGroupName,
              parsed.scopeName,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "private_endpoint_connections_delete",
      description: "Delete a private endpoint connection with a given name.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/privateLinkScopes/{scopeName}/privateEndpointConnections/{privateEndpointConnectionName}",
      operationId: "PrivateEndpointConnections_Delete",
      inputSchema: endpointConnectionRefSchema,
      handler: (input) =>
        run(endpointConnectionRefSchema, input, async (parsed): Promise<void> => {
          await client.deletePrivateEndpointConnection(
            parsed.resourceGroupName,
            parsed.scopeName,
            parsed.privateEndpointConnectionName,
            parsed.subscriptionId
          );
        }),
    },
    {
      name: "private_endpoint_connections_get",
      description: "Get a private endpoint connection.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/privateLinkScopes/{scopeName}/privateEndpointConnections/{privateEndpointConnectionName}",
      operationId: "PrivateEndpointConnections_Get",
      inputSchema: endpointConnectionRefSchema,
      handler: (input) =>
        run(
          endpointConnectionRefSchema,
          input,
          async (parsed): Promise<PrivateEndpointConnection> =>
            client.getPrivateEndpointConnection(
              parsed.resourceGroupName,
              parsed.scopeName,
              parsed.privateEndpointConnectionName,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "private_endpoint_connections_create_or_update",
      description: "Approve or reject a private endpoint connection with a given name.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/privateLinkScopes/{scopeName}/privateEndpointConnections/{privateEndpointConnectionName}",
      operationId: "PrivateEndpointConnections_CreateOrUpdate",
      inputSchema: endpointConnectionBodySchema,
      handler: (input) =>
        run(
          endpointConnectionBodySchema,
          input,
          async (parsed): Promise<PrivateEndpointConnection> =>
            client.createOrUpdatePrivateEndpointConnection(
              parsed.resourceGroupName,
              parsed.scopeName,
              parsed.privateEndpointConnectionName,
              parsed.body,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "private_link_resources_list_by_private_link_scope",
      description: "Get the private link resources that need to be created for an Azure Monitor PrivateLinkScope.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/privateLinkScopes/{scopeName}/privateLinkResources",
      operationId: "PrivateLinkResources_ListByPrivateLinkScope",
      inputSchema: scopeRefSchema,
      handler: (input) =>
        run(
          scopeRefSchema,
          input,
          async (parsed): Promise<PrivateLinkResourceListResult> =>
            client.listPrivateLinkResources(parsed.resourceGroupName, parsed.scopeName, parsed.subscriptionId)
        ),
    },
    {
      name: "private_link_resources_get",
      description: "Get one private link resource of an Azure Monitor PrivateLinkScope by group name.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/privateLinkScopes/{scopeName}/privateLinkResources/{groupName}",
      operationId: "PrivateLinkResources_Get",
      inputSchema: privateLinkResourceRefSchema,
      handler: (input) =>
        run(
          privateLinkResourceRefSchema,
          input,
          async (parsed): Promise<PrivateLinkResource> =>
            client.getPrivateLinkResource(
              parsed.resourceGroupName,
              parsed.scopeName,
              parsed.groupName,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "private_link_scoped_resources_list_by_private_link_scope",
      description: "Get all scoped resources on a private link scope.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/privateLinkScopes/{scopeName}/scopedResources",
      operationId: "PrivateLinkScopedResources_ListByPrivateLinkScope",
      inputSchema: scopeRefSchema,
      handler: (input) =>
        run(
          scopeRefSchema,
          input,
          async (parsed): Promise<ScopedResourceListResult> =>
            client.listScopedResources(parsed.resourceGroupName, parsed.scopeName, parsed.subscriptionId)
        ),
    },
    {
      name: "private_link_scoped_resources_delete",
      description: "Delete a scoped resource with a given name.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/privateLinkScopes/{scopeName}/scopedResources/{name}",
      operationId: "PrivateLinkScopedResources_Delete",
      inputSchema: scopeResourceRefSchema,
      handler: (input) =>
        run(scopeResourceRefSchema, input, async (parsed): Promise<void> => {
          await client.deleteScopedResource(
            parsed.resourceGroupName,
            parsed.scopeName,
            parsed.name,
            parsed.subscriptionId
          );
        }),
    },
    {
      name: "private_link_scoped_resources_get",
      description: "Get a scoped resource in a private link scope.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/privateLinkScopes/{scopeName}/scopedResources/{name}",
      operationId: "PrivateLinkScopedResources_Get",
      inputSchema: scopeResourceRefSchema,
      handler: (input) =>
        run(
          scopeResourceRefSchema,
          input,
          async (parsed): Promise<ScopedResource> =>
            client.getScopedResource(parsed.resourceGroupName, parsed.scopeName, parsed.name, parsed.subscriptionId)
        ),
    },
    {
      name: "private_link_scoped_resources_create_or_update",
      description: "Approve or reject a scoped resource with a given name.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/privateLinkScopes/{scopeName}/scopedResources/{name}",
      operationId: "PrivateLinkScopedResources_CreateOrUpdate",
      inputSchema: scopedResourceBodySchema,
      handler: (input) =>
        run(
          scopedResourceBodySchema,
          input,
          async (parsed): Promise<ScopedResource> =>
            client.createOrUpdateScopedResource(
              parsed.resourceGroupName,
              parsed.scopeName,
              parsed.name,
              parsed.body,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "private_link_scopes_list_by_resource_group",
      description: "List Azure Monitor PrivateLinkScopes within a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/privateLinkScopes",
      operationId: "PrivateLinkScopes_ListByResourceGroup",
      inputSchema: z.object({ subscriptionId, resourceGroupName }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName }).strict(),
          input,
          async (parsed): Promise<AzureMonitorPrivateLinkScopeListResult> =>
            client.listPrivateLinkScopesByResourceGroup(parsed.resourceGroupName, parsed.subscriptionId)
        ),
    },
    {
      name: "private_link_scopes_delete",
      description: "Delete an Azure Monitor PrivateLinkScope.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/privateLinkScopes/{scopeName}",
      operationId: "PrivateLinkScopes_Delete",
      inputSchema: scopeRefSchema,
      handler: (input) =>
        run(scopeRefSchema, input, async (parsed): Promise<void> => {
          await client.deletePrivateLinkScope(parsed.resourceGroupName, parsed.scopeName, parsed.subscriptionId);
        }),
    },
    {
      name: "private_link_scopes_get",
      description: "Return an Azure Monitor PrivateLinkScope.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/privateLinkScopes/{scopeName}",
      operationId: "PrivateLinkScopes_Get",
      inputSchema: scopeRefSchema,
      handler: (input) =>
        run(
          scopeRefSchema,
          input,
          async (parsed): Promise<AzureMonitorPrivateLinkScope> =>
            client.getPrivateLinkScope(parsed.resourceGroupName, parsed.scopeName, parsed.subscriptionId)
        ),
    },
    {
      name: "private_link_scopes_update_tags",
      description: "Update the tags of an existing PrivateLinkScope.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/privateLinkScopes/{scopeName}",
      operationId: "PrivateLinkScopes_UpdateTags",
      inputSchema: scopeTagsBodySchema,
      handler: (input) =>
        run(
          scopeTagsBodySchema,
          input,
          async (parsed): Promise<AzureMonitorPrivateLinkScope> =>
            client.updateTags(
              parsed.resourceGroupName,
              parsed.scopeName,
              parsed.body as TagsResource,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "private_link_scopes_create_or_update",
      description: "Create or update an Azure Monitor PrivateLinkScope.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/privateLinkScopes/{scopeName}",
      operationId: "PrivateLinkScopes_CreateOrUpdate",
      inputSchema: scopeBodySchema,
      handler: (input) =>
        run(
          scopeBodySchema,
          input,
          async (parsed): Promise<AzureMonitorPrivateLinkScope> =>
            client.createOrUpdatePrivateLinkScope(
              parsed.resourceGroupName,
              parsed.scopeName,
              parsed.body,
              parsed.subscriptionId
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
