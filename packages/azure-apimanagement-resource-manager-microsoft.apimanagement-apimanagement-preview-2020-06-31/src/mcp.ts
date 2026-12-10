import { z } from "zod";
import {
  ApiError,
  OpenIdConnectProviderClient,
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

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2020-06-31";
const SERVER_VERSION = "0.0.1";

const PROVIDERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders";
const PROVIDER_PATH = `${PROVIDERS_PATH}/{opid}`;

const opidSchema = z
  .string()
  .min(1)
  .max(80)
  .describe("Identifier of the OpenID Connect Provider, unique within the API Management service instance");

const pagingShape = {
  filter: z.string().min(1).optional().describe("OData $filter expression"),
  top: z.number().int().min(1).optional().describe("Number of records to return ($top)"),
  skip: z.number().int().min(0).optional().describe("Number of records to skip ($skip)"),
};

const ifMatchSchema = z
  .string()
  .min(1)
  .describe("ETag of the entity, or * for an unconditional update (If-Match header)");

const providerPropertiesShape = {
  clientId: z.string().min(1).describe("Client ID of the developer portal application registered in the identity provider"),
  clientSecret: z.string().min(1).optional().describe("Client secret of the developer portal application"),
  displayName: z.string().min(1).optional().describe("User-friendly name of the OpenID Connect Provider"),
  metadataEndpoint: z.string().min(1).optional().describe("Metadata endpoint URI of the identity provider"),
  description: z.string().optional().describe("Optional description of the OpenID Connect Provider"),
};

const listByServiceSchema = z.object({ ...pagingShape }).strict();

const opidOnlySchema = z.object({ opid: opidSchema }).strict();

const createOrUpdateSchema = z
  .object({
    opid: opidSchema,
    ifMatch: z.string().min(1).optional().describe("ETag of the entity when updating an existing provider"),
    properties: z.object(providerPropertiesShape).strict().describe("OpenID Connect Provider contract properties"),
  })
  .strict();

const updateSchema = z
  .object({
    opid: opidSchema,
    ifMatch: ifMatchSchema,
    properties: z
      .object(providerPropertiesShape)
      .partial()
      .strict()
      .optional()
      .describe("OpenID Connect Provider contract properties to update"),
  })
  .strict();

const deleteSchema = z.object({ opid: opidSchema, ifMatch: ifMatchSchema }).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(
      new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; "))
    );
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OpenIdConnectProviderClient): readonly McpTool[] {
  return [
    {
      name: "open_id_connect_provider_list_by_service",
      description: "Lists all OpenID Connect Providers registered in the API Management service instance.",
      method: "GET",
      path: PROVIDERS_PATH,
      operationId: "OpenIdConnectProvider_ListByService",
      inputSchema: listByServiceSchema,
      handler: (input) =>
        run(listByServiceSchema, input, async (parsed): Promise<OpenIdConnectProviderCollection> =>
          client.listByService({ filter: parsed.filter, top: parsed.top, skip: parsed.skip })
        ),
    },
    {
      name: "open_id_connect_provider_get_entity_tag",
      description: "Gets the entity state (ETag) version of the OpenID Connect Provider specified by its identifier.",
      method: "HEAD",
      path: PROVIDER_PATH,
      operationId: "OpenIdConnectProvider_GetEntityTag",
      inputSchema: opidOnlySchema,
      handler: (input) =>
        run(opidOnlySchema, input, async (parsed): Promise<string> => {
          const result = await client.getEntityTag(parsed.opid);
          return result.etag ?? "";
        }),
    },
    {
      name: "open_id_connect_provider_get",
      description: "Gets a specific OpenID Connect Provider without secrets.",
      method: "GET",
      path: PROVIDER_PATH,
      operationId: "OpenIdConnectProvider_Get",
      inputSchema: opidOnlySchema,
      handler: (input) =>
        run(opidOnlySchema, input, async (parsed): Promise<OpenIdConnectProviderContract> => client.get(parsed.opid)),
    },
    {
      name: "open_id_connect_provider_create_or_update",
      description: "Creates or updates the OpenID Connect Provider.",
      method: "PUT",
      path: PROVIDER_PATH,
      operationId: "OpenIdConnectProvider_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<OpenIdConnectProviderContract> =>
          client.createOrUpdate(parsed.opid, { properties: parsed.properties }, { ifMatch: parsed.ifMatch })
        ),
    },
    {
      name: "open_id_connect_provider_update",
      description: "Updates the specific OpenID Connect Provider.",
      method: "PATCH",
      path: PROVIDER_PATH,
      operationId: "OpenIdConnectProvider_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<OpenIdConnectProviderContract> =>
          client.update(
            parsed.opid,
            parsed.properties === undefined ? {} : { properties: parsed.properties },
            parsed.ifMatch
          )
        ),
    },
    {
      name: "open_id_connect_provider_delete",
      description: "Deletes the specific OpenID Connect Provider of the API Management service instance.",
      method: "DELETE",
      path: PROVIDER_PATH,
      operationId: "OpenIdConnectProvider_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<string> => {
          await client.delete(parsed.opid, { ifMatch: parsed.ifMatch });
          return `deleted openid connect provider ${parsed.opid}`;
        }),
    },
    {
      name: "open_id_connect_provider_list_secrets",
      description: "Gets the client secret details of the OpenID Connect Provider.",
      method: "POST",
      path: `${PROVIDER_PATH}/listSecrets`,
      operationId: "OpenIdConnectProvider_ListSecrets",
      inputSchema: opidOnlySchema,
      handler: (input) =>
        run(opidOnlySchema, input, async (parsed): Promise<ClientSecretContract> => client.listSecrets(parsed.opid)),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OpenIdConnectProviderClient): McpServer {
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

const DEFAULT_CLIENT_OPTIONS: ClientOptions = {
  subscriptionId: "subscriptionId",
  resourceGroupName: "resourceGroupName",
  serviceName: "serviceName",
};

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OpenIdConnectProviderClient(DEFAULT_CLIENT_OPTIONS));

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OpenIdConnectProviderClient(DEFAULT_CLIENT_OPTIONS));
