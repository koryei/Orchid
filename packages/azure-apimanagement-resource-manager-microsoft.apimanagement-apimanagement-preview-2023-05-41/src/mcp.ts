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

/** Semantic MCP server exposing every operation of the API Management OIDC API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const PROVIDER_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders";
const PROVIDER_ITEM_PATH = `${PROVIDER_PATH}/{opid}`;

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-41";
const SERVER_VERSION = "0.0.1";

/**
 * Subscription id is optional for callers: an empty value defers to the
 * subscription configured on the SDK client.
 */
const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .transform((value) => value ?? "")
  .describe("Azure subscription id (defaults to the client subscription)");
const resourceGroupName = z.string().min(1).describe("Resource group name");
const serviceName = z.string().min(1).describe("API Management service name");
const opid = z.string().min(1).describe("OpenID Connect Provider identifier");
const ifMatch = z.string().min(1).describe("ETag of the entity (If-Match header)");

const providerProperties = z
  .object({
    displayName: z.string().min(1).optional(),
    description: z.string().optional(),
    metadataEndpoint: z.string().min(1).optional(),
    clientId: z.string().min(1).optional(),
    clientSecret: z.string().min(1).optional(),
  })
  .strict();

const providerContract = z.object({ properties: providerProperties.optional() }).strict();

const listSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceName,
    $filter: z.string().optional().describe("OData filter on name or displayName"),
    $top: z.number().int().nonnegative().optional(),
    $skip: z.number().int().nonnegative().optional(),
  })
  .strict();

const itemSchema = z.object({ subscriptionId, resourceGroupName, serviceName, opid }).strict();

const createSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceName,
    opid,
    ifMatch: ifMatch.optional(),
    body: providerContract,
  })
  .strict();

const updateSchema = z
  .object({ subscriptionId, resourceGroupName, serviceName, opid, ifMatch, body: providerContract })
  .strict();

const deleteSchema = z.object({ subscriptionId, resourceGroupName, serviceName, opid, ifMatch }).strict();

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
      name: "open_id_connect_provider_list_by_service",
      description: "Lists all OpenID Connect Providers of an API Management service.",
      method: "GET",
      path: PROVIDER_PATH,
      operationId: "OpenIdConnectProvider_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<OpenIdConnectProviderCollection> =>
          client.listByService(parsed)
        ),
    },
    {
      name: "open_id_connect_provider_get_entity_tag",
      description: "Gets the ETag of a specific OpenID Connect Provider.",
      method: "HEAD",
      path: PROVIDER_ITEM_PATH,
      operationId: "OpenIdConnectProvider_GetEntityTag",
      inputSchema: itemSchema,
      handler: (input) => run(itemSchema, input, (parsed) => client.getEntityTag(parsed)),
    },
    {
      name: "open_id_connect_provider_get",
      description: "Gets a specific OpenID Connect Provider without secrets.",
      method: "GET",
      path: PROVIDER_ITEM_PATH,
      operationId: "OpenIdConnectProvider_Get",
      inputSchema: itemSchema,
      handler: (input) =>
        run(
          itemSchema,
          input,
          async (parsed): Promise<OpenIdConnectProviderContract> => client.get(parsed)
        ),
    },
    {
      name: "open_id_connect_provider_create_or_update",
      description: "Creates or updates an OpenID Connect Provider.",
      method: "PUT",
      path: PROVIDER_ITEM_PATH,
      operationId: "OpenIdConnectProvider_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(
          createSchema,
          input,
          async (parsed): Promise<OpenIdConnectProviderContract> => client.createOrUpdate(parsed)
        ),
    },
    {
      name: "open_id_connect_provider_update",
      description: "Updates an OpenID Connect Provider using its current ETag.",
      method: "PATCH",
      path: PROVIDER_ITEM_PATH,
      operationId: "OpenIdConnectProvider_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(
          updateSchema,
          input,
          async (parsed): Promise<OpenIdConnectProviderContract> => client.update(parsed)
        ),
    },
    {
      name: "open_id_connect_provider_delete",
      description: "Deletes an OpenID Connect Provider from the service instance.",
      method: "DELETE",
      path: PROVIDER_ITEM_PATH,
      operationId: "OpenIdConnectProvider_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<string> => {
          await client.remove(parsed);
          return "deleted";
        }),
    },
    {
      name: "open_id_connect_provider_list_secrets",
      description: "Gets the client secret details of the OpenID Connect Provider.",
      method: "POST",
      path: `${PROVIDER_ITEM_PATH}/listSecrets`,
      operationId: "OpenIdConnectProvider_ListSecrets",
      inputSchema: itemSchema,
      handler: (input) =>
        run(
          itemSchema,
          input,
          async (parsed): Promise<ClientSecretContract> => client.listSecrets(parsed)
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
