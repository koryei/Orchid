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

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-36";
const SERVER_VERSION = "0.0.1";
const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders";
const PROVIDER_PATH = `${SERVICE_BASE}/{opid}`;

const pathSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Azure subscription id"),
    resourceGroupName: z.string().min(1).describe("Resource group that owns the service"),
    serviceName: z.string().min(1).describe("API Management service name"),
  })
  .strict();

const providerSchema = pathSchema
  .extend({
    opid: z.string().min(1).describe("OpenID Connect Provider identifier"),
  })
  .strict();

const listSchema = pathSchema
  .extend({
    filter: z.string().min(1).optional().describe("OData filter, e.g. name eq 'provider'"),
    top: z.number().int().positive().optional().describe("Maximum number of records to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
  })
  .strict();

const contractSchema = z
  .object({
    properties: z
      .object({
        displayName: z.string().min(1).optional(),
        description: z.string().optional(),
        metadataEndpoint: z.string().min(1).optional(),
        clientId: z.string().min(1).optional(),
        clientSecret: z.string().min(1).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const createSchema = providerSchema
  .extend({
    body: contractSchema,
    ifMatch: z.string().min(1).optional().describe("ETag for conditional requests"),
  })
  .strict();

const updateSchema = createSchema;

const deleteSchema = providerSchema
  .extend({ ifMatch: z.string().min(1).describe("ETag of the entity to delete") })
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
      description: "Lists all OpenID Connect Providers of an API Management service (GET collection).",
      method: "GET",
      path: SERVICE_BASE,
      operationId: "OpenIdConnectProvider_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<OpenIdConnectProviderCollection> =>
          client.listByService(parsed)
        ),
    },
    {
      name: "openid_connect_provider_get_entity_tag",
      description: "Gets the ETag of a single OpenID Connect Provider (HEAD).",
      method: "HEAD",
      path: PROVIDER_PATH,
      operationId: "OpenIdConnectProvider_GetEntityTag",
      inputSchema: providerSchema,
      handler: (input) => run(providerSchema, input, async (parsed): Promise<string> => client.getEntityTag(parsed)),
    },
    {
      name: "openid_connect_provider_get",
      description: "Gets a single OpenID Connect Provider without secrets (GET).",
      method: "GET",
      path: PROVIDER_PATH,
      operationId: "OpenIdConnectProvider_Get",
      inputSchema: providerSchema,
      handler: (input) =>
        run(providerSchema, input, async (parsed): Promise<OpenIdConnectProviderContract> => client.get(parsed)),
    },
    {
      name: "openid_connect_provider_create_or_update",
      description: "Creates or updates an OpenID Connect Provider (PUT).",
      method: "PUT",
      path: PROVIDER_PATH,
      operationId: "OpenIdConnectProvider_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<OpenIdConnectProviderContract> =>
          client.createOrUpdate(
            { ...parsed, opid: parsed.opid },
            parsed.body,
            parsed.ifMatch ? { ifMatch: parsed.ifMatch } : {}
          )
        ),
    },
    {
      name: "openid_connect_provider_update",
      description: "Updates an OpenID Connect Provider (PATCH, If-Match required).",
      method: "PATCH",
      path: PROVIDER_PATH,
      operationId: "OpenIdConnectProvider_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<OpenIdConnectProviderContract> =>
          client.update(
            { ...parsed, opid: parsed.opid },
            parsed.body,
            parsed.ifMatch ? { ifMatch: parsed.ifMatch } : {}
          )
        ),
    },
    {
      name: "openid_connect_provider_delete",
      description: "Deletes an OpenID Connect Provider (DELETE, If-Match required).",
      method: "DELETE",
      path: PROVIDER_PATH,
      operationId: "OpenIdConnectProvider_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<string> => {
          await client.delete({ ...parsed, opid: parsed.opid }, { ifMatch: parsed.ifMatch });
          return `deleted ${parsed.opid}`;
        }),
    },
    {
      name: "openid_connect_provider_list_secrets",
      description: "Gets the client secret details of an OpenID Connect Provider (POST listSecrets).",
      method: "POST",
      path: `${PROVIDER_PATH}/listSecrets`,
      operationId: "OpenIdConnectProvider_ListSecrets",
      inputSchema: providerSchema,
      handler: (input) =>
        run(providerSchema, input, async (parsed): Promise<ClientSecretContract> => client.listSecrets(parsed)),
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
