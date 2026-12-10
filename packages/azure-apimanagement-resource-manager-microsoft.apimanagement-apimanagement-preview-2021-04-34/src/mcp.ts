import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the API Management OpenID provider API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-34";
const SERVER_VERSION = "0.0.1";

const scopeShape = {
  subscriptionId: z
    .string()
    .min(1)
    .optional()
    .describe("Azure subscription id; falls back to the client subscription"),
  resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service"),
  serviceName: z.string().min(1).describe("API Management service name"),
};

const providerIdShape = {
  ...scopeShape,
  opid: z.string().min(1).describe("OpenID Connect Provider identifier"),
};

const listSchema = z
  .object({
    ...scopeShape,
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("OData filter over name/displayName, e.g. name eq 'provider-1'"),
    top: z.number().int().positive().optional().describe("Maximum number of records to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
  })
  .strict();

const getTagSchema = z.object({ ...providerIdShape }).strict();

const createSchema = z
  .object({
    ...providerIdShape,
    ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency on update"),
    properties: z
      .object({
        displayName: z.string().min(1).describe("Friendly provider name"),
        clientId: z.string().min(1).describe("OAuth client id"),
        clientSecret: z.string().min(1).describe("OAuth client secret"),
        metadataEndpoint: z.string().url().describe("OpenID metadata document URL"),
      })
      .strict()
      .describe("OpenID Connect Provider properties"),
  })
  .strict();

const updateSchema = z
  .object({
    ...providerIdShape,
    ifMatch: z.string().min(1).describe("ETag of the current entity (required for PATCH)"),
    properties: z
      .object({
        displayName: z.string().min(1).optional(),
        clientId: z.string().min(1).optional(),
        clientSecret: z.string().min(1).optional(),
        metadataEndpoint: z.string().url().optional(),
        description: z.string().optional(),
      })
      .strict()
      .describe("Properties to change"),
  })
  .strict();

const deleteSchema = z
  .object({
    ...providerIdShape,
    ifMatch: z.string().min(1).describe("ETag of the current entity (required for DELETE)"),
  })
  .strict();

const secretsSchema = z.object({ ...providerIdShape }).strict();

function textResult(data: unknown): McpToolResult {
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
      name: "openid_connect_provider_list_by_service",
      description:
        "List every OpenID Connect Provider of an API Management service, with OData filtering and paging.",
      method: "GET",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders",
      operationId: "OpenIdConnectProvider_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          client.listOpenIdConnectProviders({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
          })
        ),
    },
    {
      name: "openid_connect_provider_get_entity_tag",
      description: "Read the ETag of a single OpenID Connect Provider without fetching its body.",
      method: "HEAD",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}",
      operationId: "OpenIdConnectProvider_GetEntityTag",
      inputSchema: getTagSchema,
      handler: (input) =>
        run(getTagSchema, input, async (parsed) =>
          client.getOpenIdConnectProviderEntityTag({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            opid: parsed.opid,
          })
        ),
    },
    {
      name: "openid_connect_provider_get",
      description: "Get one OpenID Connect Provider (secrets are never returned by this operation).",
      method: "GET",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}",
      operationId: "OpenIdConnectProvider_Get",
      inputSchema: getTagSchema,
      handler: (input) =>
        run(getTagSchema, input, async (parsed) =>
          client.getOpenIdConnectProvider({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            opid: parsed.opid,
          })
        ),
    },
    {
      name: "openid_connect_provider_create_or_update",
      description: "Create a new OpenID Connect Provider or replace an existing one (PUT).",
      method: "PUT",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}",
      operationId: "OpenIdConnectProvider_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed) =>
          client.createOrUpdateOpenIdConnectProvider(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              opid: parsed.opid,
              ifMatch: parsed.ifMatch,
            },
            { properties: parsed.properties }
          )
        ),
    },
    {
      name: "openid_connect_provider_update",
      description: "Patch an existing OpenID Connect Provider; requires the current ETag (If-Match).",
      method: "PATCH",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}",
      operationId: "OpenIdConnectProvider_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) =>
          client.updateOpenIdConnectProvider(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              opid: parsed.opid,
              ifMatch: parsed.ifMatch,
            },
            { properties: parsed.properties }
          )
        ),
    },
    {
      name: "openid_connect_provider_delete",
      description: "Delete an OpenID Connect Provider; requires the current ETag (If-Match).",
      method: "DELETE",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}",
      operationId: "OpenIdConnectProvider_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) => {
          await client.deleteOpenIdConnectProvider({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            opid: parsed.opid,
            ifMatch: parsed.ifMatch,
          });
          return { deleted: true, opid: parsed.opid };
        }),
    },
    {
      name: "openid_connect_provider_list_secrets",
      description: "Read the client secret of an OpenID Connect Provider (sensitive payload).",
      method: "POST",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}/listSecrets",
      operationId: "OpenIdConnectProvider_ListSecrets",
      inputSchema: secretsSchema,
      handler: (input) =>
        run(secretsSchema, input, async (parsed) =>
          client.listOpenIdConnectProviderSecrets({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            opid: parsed.opid,
          })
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
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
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
