import { z } from "zod";
import {
  ApiError,
  OrchidClient,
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

/** Semantic MCP server exposing every operation of the authorization servers provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2020-06-27";
const SERVER_VERSION = "0.0.1";

const SERVERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers";
const SERVER_PATH = `${SERVERS_PATH}/{authsid}`;
const SECRETS_PATH = `${SERVER_PATH}/listSecrets`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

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
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Identifier of the authorization server");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2020-06-27-preview)");

const scopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
};

const tokenBodyParameterSchema = z
  .object({
    name: z.string().describe("Body parameter name"),
    value: z.string().describe("Body parameter value"),
  })
  .strict();

const authorizationServerContractSchema: z.ZodType<AuthorizationServerContract> = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type for API Management resource"),
    properties: z
      .object({
        authorizationMethods: z
          .array(z.enum(["HEAD", "OPTIONS", "TRACE", "GET", "POST", "PUT", "PATCH", "DELETE"]))
          .optional()
          .describe("HTTP verbs supported by the authorization endpoint"),
        bearerTokenSendingMethods: z
          .array(z.enum(["authorizationHeader", "query"]))
          .optional()
          .describe("Mechanism by which the access token is passed to the API"),
        clientAuthenticationMethod: z
          .array(z.enum(["Basic", "Body"]))
          .optional()
          .describe("Authentication method supported by the token endpoint"),
        defaultScope: z.string().optional().describe("Space-delimited default access token scope"),
        description: z.string().optional().describe("Description of the authorization server"),
        resourceOwnerPassword: z.string().optional().describe("Default resource owner password"),
        resourceOwnerUsername: z.string().optional().describe("Default resource owner username"),
        supportState: z.boolean().optional().describe("Whether the state parameter is supported"),
        tokenBodyParameters: z
          .array(tokenBodyParameterSchema)
          .optional()
          .describe("Extra token endpoint parameters"),
        tokenEndpoint: z.string().optional().describe("OAuth token endpoint"),
        authorizationEndpoint: z.string().optional().describe("OAuth authorization endpoint"),
        clientId: z.string().optional().describe("Client or app id registered with the authorization server"),
        clientRegistrationEndpoint: z
          .string()
          .optional()
          .describe("Client or app registration page reference"),
        clientSecret: z.string().optional().describe("Client or app secret; never returned by GET operations"),
        displayName: z.string().min(1).max(50).optional().describe("User-friendly authorization server name"),
        grantTypes: z
          .array(z.enum(["authorizationCode", "implicit", "resourceOwnerPassword", "clientCredentials"]))
          .optional()
          .describe("Authorization grant types supported by the server"),
      })
      .strict()
      .optional()
      .describe("External OAuth authorization server settings properties"),
  })
  .strict();

const listByServiceSchema = z
  .object({
    ...scopeShape,
    filter: z.string().optional().describe("OData filter over name and displayName"),
    top: z.number().int().min(1).optional().describe("Number of records to return"),
    skip: z.number().int().min(0).optional().describe("Number of records to skip"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const entitySchema = z.object({ ...scopeShape, authsid: authsidSchema, apiVersion: apiVersionSchema }).strict();

const deleteSchema = z
  .object({
    ...scopeShape,
    authsid: authsidSchema,
    ifMatch: z.string().min(1).describe("ETag of the entity, or * for an unconditional delete"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateSchema = z
  .object({
    ...scopeShape,
    authsid: authsidSchema,
    ifMatch: z.string().min(1).describe("ETag of the entity, or * for an unconditional update"),
    body: authorizationServerContractSchema.describe("OAuth2 server settings update parameters"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...scopeShape,
    authsid: authsidSchema,
    ifMatch: z.string().min(1).optional().describe("ETag of the entity; required only when updating"),
    body: authorizationServerContractSchema.describe("Create or update parameters"),
    apiVersion: apiVersionSchema,
  })
  .strict();

type ListByServiceInput = z.infer<typeof listByServiceSchema>;
type EntityInput = z.infer<typeof entitySchema>;
type DeleteInput = z.infer<typeof deleteSchema>;
type UpdateInput = z.infer<typeof updateSchema>;
type CreateOrUpdateInput = z.infer<typeof createOrUpdateSchema>;

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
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

function scopeOf(parsed: { subscriptionId: string; resourceGroupName: string; serviceName: string }): {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
} {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "authorization_server_list_by_service",
      description:
        "Lists a collection of authorization servers defined within a service instance (GET .../authorizationServers).",
      method: "GET",
      path: SERVERS_PATH,
      operationId: "AuthorizationServer_ListByService",
      inputSchema: listByServiceSchema,
      handler: (input) =>
        run(
          listByServiceSchema,
          input,
          async (parsed: ListByServiceInput): Promise<AuthorizationServerCollection> =>
            client.authorizationServerListByService(
              { ...scopeOf(parsed), filter: parsed.filter, top: parsed.top, skip: parsed.skip },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "authorization_server_get_entity_tag",
      description:
        "Gets the entity state (ETag) of an authorization server (HEAD .../authorizationServers/{authsid}).",
      method: "HEAD",
      path: SERVER_PATH,
      operationId: "AuthorizationServer_GetEntityTag",
      inputSchema: entitySchema,
      handler: (input) =>
        run(entitySchema, input, async (parsed: EntityInput): Promise<Record<string, string>> => {
          const headers = await client.authorizationServerGetEntityTag(
            { ...scopeOf(parsed), authsid: parsed.authsid },
            { apiVersion: parsed.apiVersion }
          );
          const etag = headers.get("ETag") ?? headers.get("etag");
          return etag === null ? {} : { ETag: etag };
        }),
    },
    {
      name: "authorization_server_get",
      description:
        "Gets the details of an authorization server by its identifier (GET .../authorizationServers/{authsid}).",
      method: "GET",
      path: SERVER_PATH,
      operationId: "AuthorizationServer_Get",
      inputSchema: entitySchema,
      handler: (input) =>
        run(
          entitySchema,
          input,
          async (parsed: EntityInput): Promise<AuthorizationServerContract> =>
            client.authorizationServerGet(
              { ...scopeOf(parsed), authsid: parsed.authsid },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "authorization_server_create_or_update",
      description:
        "Creates a new authorization server or updates an existing one (PUT .../authorizationServers/{authsid}).",
      method: "PUT",
      path: SERVER_PATH,
      operationId: "AuthorizationServer_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed: CreateOrUpdateInput): Promise<AuthorizationServerContract | undefined> =>
            client.authorizationServerCreateOrUpdate(
              { ...scopeOf(parsed), authsid: parsed.authsid, ifMatch: parsed.ifMatch, body: parsed.body },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "authorization_server_update",
      description: "Updates an authorization server by its identifier (PATCH .../authorizationServers/{authsid}).",
      method: "PATCH",
      path: SERVER_PATH,
      operationId: "AuthorizationServer_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed: UpdateInput): Promise<null> => {
          await client.authorizationServerUpdate(
            { ...scopeOf(parsed), authsid: parsed.authsid, ifMatch: parsed.ifMatch, body: parsed.body },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "authorization_server_delete",
      description: "Deletes a specific authorization server instance (DELETE .../authorizationServers/{authsid}).",
      method: "DELETE",
      path: SERVER_PATH,
      operationId: "AuthorizationServer_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed: DeleteInput): Promise<null> => {
          await client.authorizationServerDelete(
            { ...scopeOf(parsed), authsid: parsed.authsid, ifMatch: parsed.ifMatch },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "authorization_server_list_secrets",
      description:
        "Gets the client secret details of an authorization server (POST .../authorizationServers/{authsid}/listSecrets).",
      method: "POST",
      path: SECRETS_PATH,
      operationId: "AuthorizationServer_ListSecrets",
      inputSchema: entitySchema,
      handler: (input) =>
        run(
          entitySchema,
          input,
          async (parsed: EntityInput): Promise<ClientSecretContract> =>
            client.authorizationServerListSecrets(
              { ...scopeOf(parsed), authsid: parsed.authsid },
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
