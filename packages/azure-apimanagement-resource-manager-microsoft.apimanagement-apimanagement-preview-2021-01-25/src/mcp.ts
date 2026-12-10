import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AuthorizationServerCollection,
  type AuthorizationServerContract,
  type AuthorizationServerSecretsContract,
  type AuthorizationServerUpdateContract,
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

/** Semantic MCP server exposing every authorization server operation. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01-25";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const AUTHORIZATION_SERVERS_PATH = `${SERVICE_BASE}/authorizationServers`;
const AUTHORIZATION_SERVER_PATH = `${AUTHORIZATION_SERVERS_PATH}/{authsid}`;
const AUTHORIZATION_SERVER_SECRETS_PATH = `${AUTHORIZATION_SERVER_PATH}/listSecrets`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the resource group");

const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service");

const authsidSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Identifier of the authorization server");

const ifMatchSchema = z
  .string()
  .min(1)
  .describe("ETag of the entity, e.g. the value returned by the entity-tag operation");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2021-01-01-preview)");

const tokenBodyParameterSchema = z
  .object({
    name: z.string().min(1).describe("Name of the token body parameter"),
    value: z.string().describe("Value of the token body parameter"),
  })
  .strict()
  .describe("OAuth2 token body parameter");

const grantTypeSchema = z
  .enum(["authorizationCode", "implicit", "resourceOwnerPassword", "clientCredentials"])
  .describe("OAuth2 grant type");

const authorizationMethodSchema = z
  .enum(["GET", "POST"])
  .describe("HTTP method used to send the authorization request");

const bearerTokenSendingMethodSchema = z
  .enum(["authorizationHeader", "query"])
  .describe("How the bearer token is sent to the backend");

const clientAuthenticationMethodSchema = z
  .string()
  .min(1)
  .describe("Client authentication method, e.g. Basic or Body");

const serverPropertiesSchema = z
  .object({
    authorizationEndpoint: z.string().min(1).optional().describe("OAuth authorization endpoint"),
    authorizationMethods: z.array(authorizationMethodSchema).optional().describe("HTTP methods supported"),
    bearerTokenSendingMethods: z.array(bearerTokenSendingMethodSchema).optional().describe("Bearer token transports"),
    clientAuthenticationMethod: z.array(clientAuthenticationMethodSchema).optional().describe("Client auth methods"),
    clientId: z.string().min(1).optional().describe("Client or app id registered with this authorization server"),
    clientRegistrationEndpoint: z.string().min(1).optional().describe("Optional reference to a page where client registration is described"),
    clientSecret: z.string().min(1).optional().describe("Client or app secret registered with this authorization server"),
    defaultScope: z.string().optional().describe("Scope that will be used when none is specified"),
    description: z.string().optional().describe("Description of the authorization server"),
    displayName: z.string().min(1).optional().describe("User-friendly authorization server name"),
    grantTypes: z.array(grantTypeSchema).optional().describe("Form of an authorization grant"),
    resourceOwnerPassword: z.string().optional().describe("Resource owner password"),
    resourceOwnerUsername: z.string().optional().describe("Resource owner username"),
    supportState: z.boolean().optional().describe("Whether authorization server supports state parameter"),
    tokenBodyParameters: z.array(tokenBodyParameterSchema).optional().describe("Token body parameters"),
    tokenEndpoint: z.string().min(1).optional().describe("OAuth token endpoint"),
  })
  .strict()
  .describe("Authorization server properties");

const createOrUpdateBodySchema = z
  .object({
    properties: serverPropertiesSchema.optional(),
  })
  .strict()
  .describe("Authorization server create or update parameters");

const updateBodySchema = z
  .object({
    properties: serverPropertiesSchema.optional(),
  })
  .strict()
  .describe("Authorization server update parameters");

const listSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    filter: z
      .string()
      .optional()
      .describe("OData filter on name or displayName with ge, le, eq, ne, gt, lt and substringof, contains, startswith, endswith"),
    top: z.number().int().min(1).optional().describe("Number of records to return"),
    skip: z.number().int().min(0).optional().describe("Number of records to skip"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const getSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    authsid: authsidSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    authsid: authsidSchema,
    ifMatch: ifMatchSchema.optional(),
    body: createOrUpdateBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    authsid: authsidSchema,
    ifMatch: ifMatchSchema,
    body: updateBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const deleteSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    authsid: authsidSchema,
    ifMatch: ifMatchSchema,
    apiVersion: apiVersionSchema,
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
      name: "authorization_server_list_by_service",
      description: "Lists a collection of authorization servers defined within a service instance.",
      method: "GET",
      path: AUTHORIZATION_SERVERS_PATH,
      operationId: "AuthorizationServer_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<AuthorizationServerCollection> =>
          client.authorizationServerListByService(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "authorization_server_get_entity_tag",
      description: "Gets the entity state (Etag) version of the authorization server specified by its identifier.",
      method: "HEAD",
      path: AUTHORIZATION_SERVER_PATH,
      operationId: "AuthorizationServer_GetEntityTag",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<EntityTagResult> =>
          client.authorizationServerGetEntityTag(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              authsid: parsed.authsid,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "authorization_server_get",
      description: "Gets the details of the authorization server specified by its identifier.",
      method: "GET",
      path: AUTHORIZATION_SERVER_PATH,
      operationId: "AuthorizationServer_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<AuthorizationServerContract> =>
          client.authorizationServerGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              authsid: parsed.authsid,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "authorization_server_create_or_update",
      description: "Creates a new authorization server or updates an existing authorization server.",
      method: "PUT",
      path: AUTHORIZATION_SERVER_PATH,
      operationId: "AuthorizationServer_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<AuthorizationServerContract> =>
          client.authorizationServerCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              authsid: parsed.authsid,
              ifMatch: parsed.ifMatch,
              body: parsed.body,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "authorization_server_update",
      description: "Updates the details of the authorization server specified by its identifier.",
      method: "PATCH",
      path: AUTHORIZATION_SERVER_PATH,
      operationId: "AuthorizationServer_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<AuthorizationServerContract> =>
          client.authorizationServerUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              authsid: parsed.authsid,
              ifMatch: parsed.ifMatch,
              body: parsed.body as AuthorizationServerUpdateContract,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "authorization_server_delete",
      description: "Deletes a specific authorization server instance.",
      method: "DELETE",
      path: AUTHORIZATION_SERVER_PATH,
      operationId: "AuthorizationServer_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<{ deleted: true }> => {
          await client.authorizationServerDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              authsid: parsed.authsid,
              ifMatch: parsed.ifMatch,
            },
            { apiVersion: parsed.apiVersion }
          );
          return { deleted: true };
        }),
    },
    {
      name: "authorization_server_list_secrets",
      description: "Gets the client secret details of the authorization server.",
      method: "POST",
      path: AUTHORIZATION_SERVER_SECRETS_PATH,
      operationId: "AuthorizationServer_ListSecrets",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<AuthorizationServerSecretsContract> =>
          client.authorizationServerListSecrets(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              authsid: parsed.authsid,
            },
            { apiVersion: parsed.apiVersion }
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
