import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AuthorizationServerCollection,
  type AuthorizationServerContract,
  type AuthorizationServerSecretsContract,
  type ClientOptions,
  type JsonObject,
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

/** Semantic MCP server exposing every operation of the authorization server API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-27";
const SERVER_VERSION = "2021-04-01-preview";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers";
const SERVER_PATH = `${SERVICE_PATH}/{authsid}`;

const subscriptionId = z.string().min(1).describe("Azure subscription identifier (GUID)");
const resourceGroupName = z.string().min(1).describe("Resource group containing the API Management service");
const serviceName = z.string().min(1).describe("API Management service instance name");
const authsid = z.string().min(1).describe("Authorization server identifier");
const ifMatch = z.string().min(1).describe("ETag of the current entity state for optimistic concurrency");
const jsonObject = z.record(z.string(), z.unknown()).describe("JSON request payload");

const scopeShape = {
  subscriptionId,
  resourceGroupName,
  serviceName,
};

const listSchema = z
  .object({
    ...scopeShape,
    filter: z.string().min(1).optional().describe("OData filter, e.g. name eq 'oauth2'"),
    top: z.number().int().positive().optional().describe("Maximum number of entities to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of entities to skip"),
  })
  .strict();

const getSchema = z.object({ ...scopeShape, authsid }).strict();
const entityTagSchema = z.object({ ...scopeShape, authsid }).strict();
const createSchema = z
  .object({ ...scopeShape, authsid, ifMatch: ifMatch.optional(), body: jsonObject })
  .strict();
const updateSchema = z.object({ ...scopeShape, authsid, ifMatch, body: jsonObject }).strict();
const deleteSchema = z.object({ ...scopeShape, authsid, ifMatch }).strict();
const secretsSchema = z.object({ ...scopeShape, authsid }).strict();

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

function asContract(body: JsonObject): AuthorizationServerContract {
  return body;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "authorization_server_list_by_service",
      description: "List every authorization server configured in an API Management service.",
      method: "GET",
      path: SERVICE_PATH,
      operationId: "AuthorizationServer_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<AuthorizationServerCollection> =>
          client.listAuthorizationServers({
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
      name: "authorization_server_get_entity_tag",
      description: "Read the ETag of one authorization server without fetching its body.",
      method: "HEAD",
      path: SERVER_PATH,
      operationId: "AuthorizationServer_GetEntityTag",
      inputSchema: entityTagSchema,
      handler: (input) => run(entityTagSchema, input, async (parsed) => client.getAuthorizationServerEntityTag(parsed)),
    },
    {
      name: "authorization_server_get",
      description: "Read the details of one authorization server (secrets excluded).",
      method: "GET",
      path: SERVER_PATH,
      operationId: "AuthorizationServer_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<AuthorizationServerContract> => client.getAuthorizationServer(parsed)),
    },
    {
      name: "authorization_server_create_or_update",
      description: "Create a new authorization server or replace the existing one.",
      method: "PUT",
      path: SERVER_PATH,
      operationId: "AuthorizationServer_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<AuthorizationServerContract> =>
          client.createOrUpdateAuthorizationServer({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            authsid: parsed.authsid,
            ifMatch: parsed.ifMatch,
            body: asContract(parsed.body),
          })
        ),
    },
    {
      name: "authorization_server_update",
      description: "Patch the settings of an existing authorization server.",
      method: "PATCH",
      path: SERVER_PATH,
      operationId: "AuthorizationServer_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<AuthorizationServerContract> =>
          client.updateAuthorizationServer({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            authsid: parsed.authsid,
            ifMatch: parsed.ifMatch,
            body: asContract(parsed.body),
          })
        ),
    },
    {
      name: "authorization_server_delete",
      description: "Delete one authorization server from the service.",
      method: "DELETE",
      path: SERVER_PATH,
      operationId: "AuthorizationServer_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<{ deleted: boolean }> => {
          await client.deleteAuthorizationServer({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            authsid: parsed.authsid,
            ifMatch: parsed.ifMatch,
          });
          return { deleted: true };
        }),
    },
    {
      name: "authorization_server_list_secrets",
      description: "Read the client secret details of one authorization server.",
      method: "POST",
      path: `${SERVER_PATH}/listSecrets`,
      operationId: "AuthorizationServer_ListSecrets",
      inputSchema: secretsSchema,
      handler: (input) =>
        run(secretsSchema, input, async (parsed): Promise<AuthorizationServerSecretsContract> =>
          client.listAuthorizationServerSecrets(parsed)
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
