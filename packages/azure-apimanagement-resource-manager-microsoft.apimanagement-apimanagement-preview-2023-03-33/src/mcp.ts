import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AuthorizationServerCollection,
  type AuthorizationServerContract,
  type AuthorizationServerParams,
  type AuthorizationServerSecretsContract,
  type ClientOptions,
  type EntityTagResult,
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

/** Semantic MCP server exposing every operation of the API Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-33";
const SERVER_VERSION = "0.0.1";

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers";
const ITEM_PATH = `${COLLECTION_PATH}/{authsid}`;
const SECRETS_PATH = `${ITEM_PATH}/listSecrets`;

const identifiers = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
  resourceGroupName: z.string().min(1).describe("Azure resource group name"),
  serviceName: z.string().min(1).describe("API Management service instance name"),
  apiVersion: z.string().min(1).optional().describe("Override for the api-version query parameter"),
};

const itemIdentifiers = {
  ...identifiers,
  authsid: z.string().min(1).describe("Identifier of the authorization server"),
};

const listSchema = z
  .object({
    ...identifiers,
    filter: z.string().min(1).optional().describe("OData $filter expression"),
    top: z.number().int().positive().optional().describe("OData $top page size"),
    skip: z.number().int().nonnegative().optional().describe("OData $skip offset"),
  })
  .strict();

const itemSchema = z.object(itemIdentifiers).strict();

const conditionalItemSchema = z
  .object({
    ...itemIdentifiers,
    ifMatch: z.string().min(1).optional().describe("ETag for If-Match concurrency control"),
  })
  .strict();

const serverContractSchema = z
  .object({
    id: z.string().optional().describe("Resource identifier"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type"),
    properties: z.record(z.string(), z.unknown()).optional().describe("Authorization server properties"),
  })
  .strict();

const upsertSchema = z
  .object({
    ...itemIdentifiers,
    ifMatch: z.string().min(1).optional().describe("ETag for If-Match concurrency control"),
    body: serverContractSchema.describe("Authorization server create or update payload"),
  })
  .strict();

const updateSchema = z
  .object({
    ...itemIdentifiers,
    ifMatch: z.string().min(1).describe("ETag of the current entity (required for PATCH)"),
    body: serverContractSchema.describe("Authorization server update payload"),
  })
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

function resourceOf(parsed: z.infer<typeof itemSchema>): AuthorizationServerParams {
  const params: AuthorizationServerParams = {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
    authsid: parsed.authsid,
  };
  if (parsed.apiVersion !== undefined) {
    return { ...params, apiVersion: parsed.apiVersion };
  }
  return params;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "authorization_server_list_by_service",
      description:
        "List every authorization server defined in an API Management service instance (GET authorizationServers).",
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "AuthorizationServer_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          async (parsed): Promise<AuthorizationServerCollection> =>
            client.authorizationServerListByService({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              apiVersion: parsed.apiVersion,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
            })
        ),
    },
    {
      name: "authorization_server_get_entity_tag",
      description:
        "Read the ETag entity state of one authorization server for conditional requests (HEAD authorizationServers/{authsid}).",
      method: "HEAD",
      path: ITEM_PATH,
      operationId: "AuthorizationServer_GetEntityTag",
      inputSchema: itemSchema,
      handler: (input) =>
        run(
          itemSchema,
          input,
          async (parsed): Promise<EntityTagResult> => client.authorizationServerGetEntityTag(resourceOf(parsed))
        ),
    },
    {
      name: "authorization_server_get",
      description: "Get the details of one authorization server without secrets (GET authorizationServers/{authsid}).",
      method: "GET",
      path: ITEM_PATH,
      operationId: "AuthorizationServer_Get",
      inputSchema: itemSchema,
      handler: (input) =>
        run(
          itemSchema,
          input,
          async (parsed): Promise<AuthorizationServerContract> => client.authorizationServerGet(resourceOf(parsed))
        ),
    },
    {
      name: "authorization_server_create_or_update",
      description: "Create a new authorization server or replace an existing one (PUT authorizationServers/{authsid}).",
      method: "PUT",
      path: ITEM_PATH,
      operationId: "AuthorizationServer_CreateOrUpdate",
      inputSchema: upsertSchema,
      handler: (input) =>
        run(upsertSchema, input, async (parsed) =>
          client.authorizationServerCreateOrUpdate(resourceOf(parsed), parsed.body, { ifMatch: parsed.ifMatch })
        ),
    },
    {
      name: "authorization_server_update",
      description: "Update the settings of one authorization server (PATCH authorizationServers/{authsid}).",
      method: "PATCH",
      path: ITEM_PATH,
      operationId: "AuthorizationServer_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) =>
          client.authorizationServerUpdate(resourceOf(parsed), parsed.body, { ifMatch: parsed.ifMatch })
        ),
    },
    {
      name: "authorization_server_delete",
      description: "Delete one authorization server instance (DELETE authorizationServers/{authsid}).",
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "AuthorizationServer_Delete",
      inputSchema: conditionalItemSchema,
      handler: (input) =>
        run(conditionalItemSchema, input, async (parsed): Promise<undefined> => {
          await client.authorizationServerDelete(resourceOf(parsed), { ifMatch: parsed.ifMatch });
          return undefined;
        }),
    },
    {
      name: "authorization_server_list_secrets",
      description:
        "Get the client secret details of one authorization server (POST authorizationServers/{authsid}/listSecrets).",
      method: "POST",
      path: SECRETS_PATH,
      operationId: "AuthorizationServer_ListSecrets",
      inputSchema: itemSchema,
      handler: (input) =>
        run(
          itemSchema,
          input,
          async (parsed): Promise<AuthorizationServerSecretsContract> =>
            client.authorizationServerListSecrets(resourceOf(parsed))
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
