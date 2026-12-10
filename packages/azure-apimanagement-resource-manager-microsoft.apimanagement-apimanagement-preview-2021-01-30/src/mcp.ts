import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ClientSecretContract,
  type OpenIdConnectProviderCollection,
  type OpenIdConnectProviderContract,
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

/** Semantic MCP server exposing every operation of the OpenID Connect Provider API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01-30";
const SERVER_VERSION = "0.0.1";

const resourceShape = {
  subscriptionId: z.string().min(1).describe("Azure subscription id (GUID)."),
  resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service."),
  serviceName: z.string().min(1).describe("API Management service instance name."),
};

const entityShape = {
  ...resourceShape,
  opid: z.string().min(1).describe("OpenID Connect provider identifier."),
};

const listSchema = z
  .object({
    ...resourceShape,
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("OData filter, e.g. \"name eq 'my-provider'\" (supported: name, displayName)."),
    top: z.number().int().positive().optional().describe("Number of records to return."),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip."),
  })
  .strict();

const entitySchema = z.object(entityShape).strict();

const propertiesSchema = z
  .object({
    displayName: z.string().min(1).optional().describe("Friendly name of the provider."),
    description: z.string().optional().describe("Human readable description."),
    metadataEndpoint: z.string().url().optional().describe("OpenID metadata document endpoint URL."),
    clientId: z.string().min(1).optional().describe("Client id of the OpenID Connect provider."),
    clientSecret: z.string().min(1).optional().describe("Client secret of the OpenID Connect provider."),
  })
  .strict();

const createSchema = z
  .object({
    ...entityShape,
    ifMatch: z.string().min(1).optional().describe("Optional ETag for optimistic concurrency."),
    properties: propertiesSchema.optional().describe("Provider properties to create or replace."),
  })
  .strict();

const updateSchema = z
  .object({
    ...entityShape,
    ifMatch: z.string().min(1).describe("Required ETag of the current entity state."),
    properties: propertiesSchema.optional().describe("Provider properties to patch."),
  })
  .strict();

const deleteSchema = z
  .object({
    ...entityShape,
    ifMatch: z.string().min(1).describe("Required ETag of the current entity state."),
  })
  .strict();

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
        "Lists all OpenID Connect providers of an API Management service instance (GET .../openidConnectProviders).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders",
      operationId: "OpenIdConnectProvider_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<OpenIdConnectProviderCollection> =>
          client.listByService({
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
      description:
        "Gets the entity state (ETag) of one OpenID Connect provider via a HEAD request (HEAD .../openidConnectProviders/{opid}).",
      method: "HEAD",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}",
      operationId: "OpenIdConnectProvider_GetEntityTag",
      inputSchema: entitySchema,
      handler: (input) =>
        run(entitySchema, input, async (parsed): Promise<string> =>
          client.getEntityTag({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            opid: parsed.opid,
          })
        ),
    },
    {
      name: "openid_connect_provider_get",
      description:
        "Gets one OpenID Connect provider without secrets (GET .../openidConnectProviders/{opid}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}",
      operationId: "OpenIdConnectProvider_Get",
      inputSchema: entitySchema,
      handler: (input) =>
        run(entitySchema, input, async (parsed): Promise<OpenIdConnectProviderContract> =>
          client.get({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            opid: parsed.opid,
          })
        ),
    },
    {
      name: "openid_connect_provider_create_or_update",
      description:
        "Creates or updates an OpenID Connect provider (PUT .../openidConnectProviders/{opid}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}",
      operationId: "OpenIdConnectProvider_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<OpenIdConnectProviderContract> =>
          client.createOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              opid: parsed.opid,
            },
            { properties: parsed.properties },
            parsed.ifMatch
          )
        ),
    },
    {
      name: "openid_connect_provider_update",
      description:
        "Updates an existing OpenID Connect provider; If-Match ETag is required (PATCH .../openidConnectProviders/{opid}).",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}",
      operationId: "OpenIdConnectProvider_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<OpenIdConnectProviderContract> =>
          client.update(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              opid: parsed.opid,
            },
            { properties: parsed.properties },
            parsed.ifMatch
          )
        ),
    },
    {
      name: "openid_connect_provider_delete",
      description:
        "Deletes an OpenID Connect provider; If-Match ETag is required (DELETE .../openidConnectProviders/{opid}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}",
      operationId: "OpenIdConnectProvider_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<string> => {
          await client.delete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              opid: parsed.opid,
            },
            parsed.ifMatch
          );
          return "deleted";
        }),
    },
    {
      name: "openid_connect_provider_list_secrets",
      description:
        "Gets the client secret details of an OpenID Connect provider (POST .../openidConnectProviders/{opid}/listSecrets).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}/listSecrets",
      operationId: "OpenIdConnectProvider_ListSecrets",
      inputSchema: entitySchema,
      handler: (input) =>
        run(entitySchema, input, async (parsed): Promise<ClientSecretContract> =>
          client.listSecrets({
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
