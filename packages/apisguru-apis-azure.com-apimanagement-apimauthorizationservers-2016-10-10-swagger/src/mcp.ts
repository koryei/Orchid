import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SERVICE_PATH,
  type AuthorizationServerCollection,
  type ClientOptions,
  type OAuth2AuthorizationServerContract,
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

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimauthorizationservers-2016-10-10-swagger";
const SERVER_VERSION = "0.0.1";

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
  .max(256)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Identifier of the authorization server");

const ifMatchSchema = z
  .string()
  .min(1)
  .describe('The entity state (Etag) version; a value of "*" applies the operation unconditionally');

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2016-10-10)");

const methodContractSchema = z.enum(["HEAD", "OPTIONS", "TRACE", "GET", "POST", "PUT", "PATCH", "DELETE"]);
const bearerSendingSchema = z.enum(["authorizationHeader", "query"]);
const clientAuthSchema = z.enum(["Basic", "Body"]);
const grantTypeSchema = z.enum(["authorizationCode", "implicit", "resourceOwnerPassword", "clientCredentials"]);

const tokenBodyParameterSchema = z
  .object({
    name: z.string().describe("body parameter name"),
    value: z.string().describe("body parameter value"),
  })
  .strict();

const authorizationServerBodySchema = z
  .object({
    authorizationEndpoint: z.string().describe("OAuth authorization endpoint").optional(),
    authorizationMethods: z.array(methodContractSchema).optional(),
    bearerTokenSendingMethods: z.array(bearerSendingSchema).optional(),
    clientAuthenticationMethod: z.array(clientAuthSchema).optional(),
    clientId: z.string().describe("Client or app id registered with this authorization server").optional(),
    clientRegistrationEndpoint: z
      .string()
      .describe("Optional reference to a page where client or app registration is performed")
      .optional(),
    clientSecret: z.string().describe("Client or app secret registered with this authorization server").optional(),
    defaultScope: z.string().describe("Access token scope requested by default").optional(),
    description: z.string().describe("Description of the authorization server").optional(),
    grantTypes: z.array(grantTypeSchema).optional(),
    name: z.string().min(1).max(50).describe("User-friendly authorization server name").optional(),
    resourceOwnerPassword: z.string().describe("Default resource owner password").optional(),
    resourceOwnerUsername: z.string().describe("Default resource owner username").optional(),
    supportState: z.boolean().describe("If true the state parameter is echoed back").optional(),
    tokenBodyParameters: z.array(tokenBodyParameterSchema).optional(),
    tokenEndpoint: z.string().describe("OAuth token endpoint").optional(),
  })
  .strict();

const updateBodySchema = authorizationServerBodySchema;

const serviceShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
};

const listSchema = z
  .object({
    ...serviceShape,
    filter: z.string().describe("OData filter, e.g. \"name eq 'server'\"").optional(),
    top: z.number().int().min(1).describe("Number of records to return").optional(),
    skip: z.number().int().min(0).describe("Number of records to skip").optional(),
    apiVersion: apiVersionSchema,
  })
  .strict();

const getSchema = z
  .object({
    ...serviceShape,
    authsid: authsidSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createSchema = z
  .object({
    ...serviceShape,
    authsid: authsidSchema,
    body: authorizationServerBodySchema.describe("Create or update parameters"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateSchema = z
  .object({
    ...serviceShape,
    authsid: authsidSchema,
    ifMatch: ifMatchSchema,
    body: updateBodySchema.describe("OAuth2 Server settings update parameters"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const deleteSchema = z
  .object({
    ...serviceShape,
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
      name: "authorization_servers_list_by_service",
      description: "Lists a collection of authorization servers defined within a service instance.",
      method: "GET",
      path: SERVICE_PATH,
      operationId: "AuthorizationServers_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<AuthorizationServerCollection> =>
          client.authorizationServersListByService(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              query: { filter: parsed.filter, top: parsed.top, skip: parsed.skip },
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "authorization_servers_get",
      description: "Gets the details of the authorization server specified by its identifier.",
      method: "GET",
      path: `${SERVICE_PATH}/{authsid}`,
      operationId: "AuthorizationServers_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<OAuth2AuthorizationServerContract> =>
          client.authorizationServersGet(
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
      name: "authorization_servers_create_or_update",
      description: "Creates a new authorization server or updates an existing authorization server.",
      method: "PUT",
      path: `${SERVICE_PATH}/{authsid}`,
      operationId: "AuthorizationServers_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<OAuth2AuthorizationServerContract | undefined> =>
          client.authorizationServersCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              authsid: parsed.authsid,
              body: parsed.body,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "authorization_servers_update",
      description: "Updates the details of the authorization server specified by its identifier.",
      method: "PATCH",
      path: `${SERVICE_PATH}/{authsid}`,
      operationId: "AuthorizationServers_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<OAuth2AuthorizationServerContract | undefined> =>
          client.authorizationServersUpdate(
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
      name: "authorization_servers_delete",
      description: "Deletes a specific authorization server instance.",
      method: "DELETE",
      path: `${SERVICE_PATH}/{authsid}`,
      operationId: "AuthorizationServers_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<{ deleted: boolean }> => {
          await client.authorizationServersDelete(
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
