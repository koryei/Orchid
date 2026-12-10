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

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-36";
const SERVER_VERSION = "2022-04-01-preview";

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders";
const ENTITY_PATH = `${COLLECTION_PATH}/{opid}`;

const opidSchema = z
  .string()
  .min(1)
  .regex(/^[A-Za-z0-9._-]+$/, "opid must not contain path separators")
  .describe("Identifier of the OpenID Connect provider");

const propertiesSchema = z
  .object({
    displayName: z.string().min(1).max(50).optional().describe("Friendly name of the provider"),
    description: z.string().max(500).optional().describe("Description of the provider"),
    metadataEndpoint: z.string().url().optional().describe("Metadata endpoint of the provider"),
    clientId: z.string().min(1).optional().describe("Client id of the provider"),
    clientSecret: z.string().min(1).optional().describe("Client secret of the provider"),
  })
  .strict();

const listSchema = z
  .object({
    filter: z.string().min(1).optional().describe("OData filter over name or displayName"),
    top: z.number().int().positive().max(500).optional().describe("Maximum number of entries"),
    skip: z.number().int().nonnegative().optional().describe("Number of entries to skip"),
  })
  .strict();

const entitySchema = z.object({ opid: opidSchema }).strict();

const createSchema = z
  .object({
    opid: opidSchema,
    body: z.object({ properties: propertiesSchema.optional() }).strict(),
    ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency"),
  })
  .strict();

const updateSchema = z
  .object({
    opid: opidSchema,
    body: z.object({ properties: propertiesSchema.optional() }).strict(),
    ifMatch: z.string().min(1).describe("ETag of the entity to update"),
  })
  .strict();

const deleteSchema = z
  .object({
    opid: opidSchema,
    ifMatch: z.string().min(1).describe("ETag of the entity to delete"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "null" }] };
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
      name: "openid_connect_provider_list_by_service",
      description: "Lists all OpenID Connect providers of the API Management service.",
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "OpenIdConnectProvider_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, (parsed) =>
          client.listByService({ filter: parsed.filter, top: parsed.top, skip: parsed.skip })
        ),
    },
    {
      name: "openid_connect_provider_get_entity_tag",
      description: "Gets the entity state (ETag) of a specific OpenID Connect provider.",
      method: "HEAD",
      path: ENTITY_PATH,
      operationId: "OpenIdConnectProvider_GetEntityTag",
      inputSchema: entitySchema,
      handler: (input) => run(entitySchema, input, (parsed) => client.getEntityTag(parsed.opid)),
    },
    {
      name: "openid_connect_provider_get",
      description: "Gets a specific OpenID Connect provider without secrets.",
      method: "GET",
      path: ENTITY_PATH,
      operationId: "OpenIdConnectProvider_Get",
      inputSchema: entitySchema,
      handler: (input) => run(entitySchema, input, (parsed) => client.get(parsed.opid)),
    },
    {
      name: "openid_connect_provider_create_or_update",
      description: "Creates or updates an OpenID Connect provider.",
      method: "PUT",
      path: ENTITY_PATH,
      operationId: "OpenIdConnectProvider_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, (parsed) =>
          client.createOrUpdate(parsed.opid, parsed.body, parsed.ifMatch)
        ),
    },
    {
      name: "openid_connect_provider_update",
      description: "Updates a specific OpenID Connect provider.",
      method: "PATCH",
      path: ENTITY_PATH,
      operationId: "OpenIdConnectProvider_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, (parsed) => client.update(parsed.opid, parsed.body, parsed.ifMatch)),
    },
    {
      name: "openid_connect_provider_delete",
      description: "Deletes a specific OpenID Connect provider.",
      method: "DELETE",
      path: ENTITY_PATH,
      operationId: "OpenIdConnectProvider_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) => {
          await client.delete(parsed.opid, parsed.ifMatch);
          return null;
        }),
    },
    {
      name: "openid_connect_provider_list_secrets",
      description: "Gets the client secret details of an OpenID Connect provider.",
      method: "POST",
      path: `${ENTITY_PATH}/listSecrets`,
      operationId: "OpenIdConnectProvider_ListSecrets",
      inputSchema: entitySchema,
      handler: (input) => run(entitySchema, input, (parsed) => client.listSecrets(parsed.opid)),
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

/**
 * Tool catalogue of the default server instance (100% of OpenAPI operations).
 *
 * Requires an explicit client because every call needs subscription, resource
 * group and service identifiers.
 */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(
  new OrchidClient({ subscriptionId: "-", resourceGroupName: "-", serviceName: "-" })
);

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(
  new OrchidClient({ subscriptionId: "-", resourceGroupName: "-", serviceName: "-" })
);

export type { ClientOptions };
