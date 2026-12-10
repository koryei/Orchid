import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type AuthorizationServerCollection,
  type AuthorizationServerContract,
  type AuthorizationServerUpdateContract,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Authorization Servers API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-azure.com-apimanagement-apimauthorizationservers-2017-03-01-swagger";
const SERVER_VERSION = "0.0.1";

const serviceFields = {
  subscriptionId: z
    .string()
    .min(1)
    .describe(
      "Subscription credentials which uniquely identify the Microsoft Azure subscription. The subscription ID forms part of the URI for every service call."
    ),
  resourceGroupName: z.string().min(1).describe("The name of the resource group."),
  serviceName: z
    .string()
    .min(1)
    .max(50)
    .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
    .describe("The name of the API Management service."),
  apiVersion: z
    .string()
    .min(1)
    .optional()
    .describe("Version of the API to be used with the client request (defaults to 2017-03-01)."),
};

const authsidField = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Identifier of the authorization server.");

const ifMatchField = z
  .string()
  .min(1)
  .describe(
    'The entity state (Etag) version of the authorization server. A value of "*" can be used for If-Match to unconditionally apply the operation.'
  );

const tokenBodyParameterSchema = z
  .object({
    name: z.string().describe("body parameter name."),
    value: z.string().describe("body parameter value."),
  })
  .strict();

const authorizationMethods = z.enum(["HEAD", "OPTIONS", "TRACE", "GET", "POST", "PUT", "PATCH", "DELETE"]);

const basePropertiesShape = {
  authorizationMethods: z
    .array(authorizationMethods)
    .optional()
    .describe(
      "HTTP verbs supported by the authorization endpoint. GET must be always present. POST is optional."
    ),
  bearerTokenSendingMethods: z
    .array(z.enum(["authorizationHeader", "query"]))
    .optional()
    .describe("Specifies the mechanism by which access token is passed to the API."),
  clientAuthenticationMethod: z
    .array(z.enum(["Basic", "Body"]))
    .optional()
    .describe(
      "Method of authentication supported by the token endpoint of this authorization server. Possible values are Basic and/or Body."
    ),
  clientSecret: z
    .string()
    .optional()
    .describe("Client or app secret registered with this authorization server."),
  defaultScope: z
    .string()
    .optional()
    .describe(
      "Access token scope that is going to be requested by default. Should be provided as a space-delimited string."
    ),
  description: z
    .string()
    .optional()
    .describe("Description of the authorization server. Can contain HTML formatting tags."),
  resourceOwnerPassword: z
    .string()
    .optional()
    .describe("Default resource owner password when the resource owner password grant is supported."),
  resourceOwnerUsername: z
    .string()
    .optional()
    .describe("Default resource owner username when the resource owner password grant is supported."),
  supportState: z
    .boolean()
    .optional()
    .describe("If true, the authorization server includes the state parameter in its response."),
  tokenBodyParameters: z
    .array(tokenBodyParameterSchema)
    .optional()
    .describe("Additional parameters required by the token endpoint."),
  tokenEndpoint: z.string().optional().describe("OAuth token endpoint (absolute URI)."),
};

const grantTypes = z
  .array(z.enum(["authorizationCode", "implicit", "resourceOwnerPassword", "clientCredentials"]))
  .describe("Form of an authorization grant used by the client to request the access token.");

const authorizationServerContractSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type for API Management resource."),
    properties: z
      .object({
        ...basePropertiesShape,
        authorizationEndpoint: z.string().describe("OAuth authorization endpoint."),
        clientId: z.string().describe("Client or app id registered with this authorization server."),
        clientRegistrationEndpoint: z
          .string()
          .describe("Reference to a page where client or app registration is performed."),
        displayName: z.string().min(1).max(50).describe("User-friendly authorization server name."),
        grantTypes,
      })
      .strict()
      .optional()
      .describe("Authorization server settings properties."),
  })
  .strict();

const authorizationServerUpdateContractSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type for API Management resource."),
    properties: z
      .object({
        ...basePropertiesShape,
        authorizationEndpoint: z.string().optional().describe("OAuth authorization endpoint."),
        clientId: z.string().optional().describe("Client or app id registered with this authorization server."),
        clientRegistrationEndpoint: z
          .string()
          .optional()
          .describe("Reference to a page where client or app registration is performed."),
        displayName: z.string().min(1).max(50).optional().describe("User-friendly authorization server name."),
        grantTypes: grantTypes.optional(),
      })
      .strict()
      .optional()
      .describe("Authorization server update settings properties."),
  })
  .strict();

const listSchema = z
  .object({
    ...serviceFields,
    filter: z
      .string()
      .min(1)
      .optional()
      .describe(
        "OData filter supported on id and name (ge, le, eq, ne, gt, lt with substringof, contains, startswith, endswith)."
      ),
    top: z.number().int().min(1).optional().describe("Number of records to return."),
    skip: z.number().int().min(0).optional().describe("Number of records to skip."),
  })
  .strict();

const getSchema = z
  .object({ ...serviceFields, authsid: authsidField })
  .strict();

const headSchema = z
  .object({ ...serviceFields, authsid: authsidField })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...serviceFields,
    authsid: authsidField,
    body: authorizationServerContractSchema.describe("Create or update parameters."),
  })
  .strict();

const updateSchema = z
  .object({
    ...serviceFields,
    authsid: authsidField,
    ifMatch: ifMatchField,
    body: authorizationServerUpdateContractSchema.describe("OAuth2 Server settings update parameters."),
  })
  .strict();

const deleteSchema = z
  .object({ ...serviceFields, authsid: authsidField, ifMatch: ifMatchField })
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

function endpoint(operationId: string): { method: string; path: string } {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return { method: found.method, path: found.path };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "api_management_authorization_server_list_by_service",
      description:
        "Lists a collection of authorization servers defined within an Azure API Management service instance.",
      ...endpoint("AuthorizationServer_ListByService"),
      operationId: "AuthorizationServer_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<AuthorizationServerCollection> =>
          client.listAuthorizationServers(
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
      name: "api_management_authorization_server_get",
      description: "Gets the details of the authorization server specified by its identifier.",
      ...endpoint("AuthorizationServer_Get"),
      operationId: "AuthorizationServer_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<AuthorizationServerContract> =>
          client.getAuthorizationServer(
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
      name: "api_management_authorization_server_get_entity_tag",
      description:
        "Gets the entity state (Etag) version of the authorization server specified by its identifier.",
      ...endpoint("AuthorizationServer_GetEntityTag"),
      operationId: "AuthorizationServer_GetEntityTag",
      inputSchema: headSchema,
      handler: (input) =>
        run(headSchema, input, async (parsed) =>
          client.getAuthorizationServerEntityTag(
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
      name: "api_management_authorization_server_create_or_update",
      description: "Creates a new authorization server or updates an existing authorization server.",
      ...endpoint("AuthorizationServer_CreateOrUpdate"),
      operationId: "AuthorizationServer_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<AuthorizationServerContract> =>
          client.createOrUpdateAuthorizationServer(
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
      name: "api_management_authorization_server_update",
      description: "Updates the details of the authorization server specified by its identifier.",
      ...endpoint("AuthorizationServer_Update"),
      operationId: "AuthorizationServer_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<{ updated: true }> => {
          await client.updateAuthorizationServer(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              authsid: parsed.authsid,
              ifMatch: parsed.ifMatch,
              body: parsed.body as AuthorizationServerUpdateContract,
            },
            { apiVersion: parsed.apiVersion }
          );
          return { updated: true };
        }),
    },
    {
      name: "api_management_authorization_server_delete",
      description: "Deletes a specific authorization server instance.",
      ...endpoint("AuthorizationServer_Delete"),
      operationId: "AuthorizationServer_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<{ deleted: true }> => {
          await client.deleteAuthorizationServer(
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
