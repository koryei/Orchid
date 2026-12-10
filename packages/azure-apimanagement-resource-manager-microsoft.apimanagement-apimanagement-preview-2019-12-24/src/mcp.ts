import { z } from "zod";
import {
  ApiError,
  AuthorizationServerClient,
  type AuthorizationServerCollection,
  type AuthorizationServerContract,
  type ClientOptions,
  type ClientSecretContract,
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

/** Semantic MCP server exposing every operation of the Azure API Management Authorization Server API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12-24";
const SERVER_VERSION = "0.0.1";

const SERVERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers";
const SERVER_PATH = `${SERVERS_PATH}/{authsid}`;
const SERVER_SECRETS_PATH = `${SERVER_PATH}/listSecrets`;

const authsidSchema = z
  .string()
  .min(1)
  .max(80)
  .describe("Identifier of the authorization server, unique within the API Management service instance");

const pagingShape = {
  filter: z.string().min(1).optional().describe("OData $filter expression over name and displayName"),
  top: z.number().int().min(1).optional().describe("Number of records to return ($top)"),
  skip: z.number().int().min(0).optional().describe("Number of records to skip ($skip)"),
};

const ifMatchSchema = z
  .string()
  .min(1)
  .describe("ETag of the entity, or * for an unconditional update (If-Match header)");

const grantTypeSchema = z
  .enum(["authorizationCode", "implicit", "resourceOwnerPassword", "clientCredentials"])
  .describe("OAuth2 grant type supported by the authorization server");

const tokenBodyParameterSchema = z
  .object({
    name: z.string().min(1).describe("Parameter name"),
    value: z.string().describe("Parameter value"),
  })
  .strict();

const serverPropertiesShape = {
  authorizationEndpoint: z.string().min(1).describe("OAuth authorization endpoint"),
  authorizationMethods: z
    .array(z.enum(["GET", "POST"]))
    .optional()
    .describe("HTTP verbs supported by the authorization endpoint"),
  bearerTokenSendingMethods: z
    .array(z.enum(["authorizationHeader", "query"]))
    .optional()
    .describe("Mechanism by which the access token is passed to the API"),
  clientAuthenticationMethod: z
    .array(z.enum(["Basic", "Body"]))
    .optional()
    .describe("Method of authenticating the client to the token endpoint"),
  clientId: z.string().min(1).describe("Client or app id registered with the authorization server"),
  clientRegistrationEndpoint: z.string().min(1).describe("Registration endpoint for OAuth clients"),
  clientSecret: z.string().optional().describe("Client or app secret registered with the authorization server"),
  defaultScope: z.string().optional().describe("Scope requested by default"),
  description: z.string().optional().describe("Description of the authorization server"),
  displayName: z.string().min(1).max(50).describe("User-friendly name of the authorization server"),
  grantTypes: z.array(grantTypeSchema).describe("Supported grant types"),
  resourceOwnerPassword: z.string().optional().describe("Resource owner password"),
  resourceOwnerUsername: z.string().optional().describe("Resource owner username"),
  supportState: z.boolean().optional().describe("Whether the authorization server supports the state parameter"),
  tokenBodyParameters: z.array(tokenBodyParameterSchema).optional().describe("Extra token body parameters"),
  tokenEndpoint: z.string().optional().describe("OAuth token endpoint"),
};

const listByServiceSchema = z.object({ ...pagingShape }).strict();

const authsidOnlySchema = z.object({ authsid: authsidSchema }).strict();

const createOrUpdateSchema = z
  .object({
    authsid: authsidSchema,
    ifMatch: z.string().min(1).optional().describe("ETag of the entity when updating an existing server"),
    properties: z.object(serverPropertiesShape).strict().describe("Authorization server settings"),
  })
  .strict();

const updateSchema = z
  .object({
    authsid: authsidSchema,
    ifMatch: ifMatchSchema,
    properties: z.object(serverPropertiesShape).partial().strict().describe("Authorization server update settings"),
  })
  .strict();

const deleteSchema = z.object({ authsid: authsidSchema, ifMatch: ifMatchSchema }).strict();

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
export function createMcpTools(client: AuthorizationServerClient): readonly McpTool[] {
  return [
    {
      name: "authorization_server_list_by_service",
      description: "Lists a collection of authorization servers defined within a service instance.",
      method: "GET",
      path: SERVERS_PATH,
      operationId: "AuthorizationServer_ListByService",
      inputSchema: listByServiceSchema,
      handler: (input) =>
        run(listByServiceSchema, input, async (parsed): Promise<AuthorizationServerCollection> =>
          client.listAuthorizationServers({ filter: parsed.filter, top: parsed.top, skip: parsed.skip })
        ),
    },
    {
      name: "authorization_server_get_entity_tag",
      description: "Gets the entity state (ETag) version of the authorization server specified by its identifier.",
      method: "HEAD",
      path: SERVER_PATH,
      operationId: "AuthorizationServer_GetEntityTag",
      inputSchema: authsidOnlySchema,
      handler: (input) =>
        run(authsidOnlySchema, input, async (parsed): Promise<string> => {
          const result = await client.getAuthorizationServerEntityTag(parsed.authsid);
          return result.etag ?? "";
        }),
    },
    {
      name: "authorization_server_get",
      description: "Gets the details of the authorization server specified by its identifier.",
      method: "GET",
      path: SERVER_PATH,
      operationId: "AuthorizationServer_Get",
      inputSchema: authsidOnlySchema,
      handler: (input) =>
        run(authsidOnlySchema, input, async (parsed): Promise<AuthorizationServerContract> =>
          client.getAuthorizationServer(parsed.authsid)
        ),
    },
    {
      name: "authorization_server_create_or_update",
      description: "Creates a new authorization server or updates an existing authorization server.",
      method: "PUT",
      path: SERVER_PATH,
      operationId: "AuthorizationServer_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<AuthorizationServerContract> =>
          client.createOrUpdateAuthorizationServer(
            parsed.authsid,
            { properties: parsed.properties },
            { ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "authorization_server_update",
      description: "Updates the details of the authorization server specified by its identifier.",
      method: "PATCH",
      path: SERVER_PATH,
      operationId: "AuthorizationServer_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<string> => {
          await client.updateAuthorizationServer(parsed.authsid, { properties: parsed.properties }, parsed.ifMatch);
          return `updated authorization server ${parsed.authsid}`;
        }),
    },
    {
      name: "authorization_server_delete",
      description: "Deletes a specific authorization server instance.",
      method: "DELETE",
      path: SERVER_PATH,
      operationId: "AuthorizationServer_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<string> => {
          await client.deleteAuthorizationServer(parsed.authsid, parsed.ifMatch);
          return `deleted authorization server ${parsed.authsid}`;
        }),
    },
    {
      name: "authorization_server_list_secrets",
      description: "Gets the client secret details of the authorization server.",
      method: "POST",
      path: SERVER_SECRETS_PATH,
      operationId: "AuthorizationServer_ListSecrets",
      inputSchema: authsidOnlySchema,
      handler: (input) =>
        run(authsidOnlySchema, input, async (parsed): Promise<ClientSecretContract> =>
          client.listAuthorizationServerSecrets(parsed.authsid)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AuthorizationServerClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AuthorizationServerClient(DEFAULT_CLIENT_OPTIONS));

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AuthorizationServerClient(DEFAULT_CLIENT_OPTIONS));
