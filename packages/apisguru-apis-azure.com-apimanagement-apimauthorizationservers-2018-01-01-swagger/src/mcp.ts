import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type AuthorizationServerContract,
  type AuthorizationServerCollection,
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

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimauthorizationservers-2018-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service.");
const authsid = z
  .string()
  .min(1)
  .max(80)
  .regex(/^(?:[\w]+|[\w][\w-]+[\w])$/)
  .describe("Identifier of the authorization server.");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request.");
const ifMatch = z
  .string()
  .min(1)
  .describe(
    "ETag of the entity. Should match the current entity state from the GET response header or be * for unconditional update."
  );

const listByServiceSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceName,
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("OData filter on id and name with ge, le, eq, ne, gt, lt comparison operators."),
    top: z.number().int().min(1).optional().describe("Number of records to return."),
    skip: z.number().int().min(0).optional().describe("Number of records to skip."),
    apiVersion,
  })
  .strict();

const getSchema = z.object({ subscriptionId, resourceGroupName, serviceName, authsid, apiVersion }).strict();

const getEntityTagSchema = z
  .object({ subscriptionId, resourceGroupName, serviceName, authsid, apiVersion })
  .strict();

const deleteSchema = z
  .object({ subscriptionId, resourceGroupName, serviceName, authsid, ifMatch, apiVersion })
  .strict();

const authorizationMethods = z
  .array(z.enum(["HEAD", "OPTIONS", "TRACE", "GET", "POST", "PUT", "PATCH", "DELETE"]))
  .describe("HTTP verbs supported by the authorization endpoint. GET must always be present.");
const bearerTokenSendingMethods = z
  .array(z.enum(["authorizationHeader", "query"]))
  .describe("Specifies the mechanism by which the access token is passed to the API.");
const clientAuthenticationMethod = z
  .array(z.enum(["Basic", "Body"]))
  .describe("Method of authentication supported by the token endpoint of this authorization server.");
const grantTypes = z
  .array(z.enum(["authorizationCode", "implicit", "resourceOwnerPassword", "clientCredentials"]))
  .describe("Form of an authorization grant the client uses to request the access token.");
const tokenBodyParameters = z
  .array(z.object({ name: z.string(), value: z.string() }).strict())
  .describe("Additional parameters required by the token endpoint, as name/value pairs.");

const baseProperties = {
  authorizationMethods: authorizationMethods.optional(),
  bearerTokenSendingMethods: bearerTokenSendingMethods.optional(),
  clientAuthenticationMethod: clientAuthenticationMethod.optional(),
  clientSecret: z.string().optional().describe("Client or app secret registered with this server."),
  defaultScope: z.string().optional().describe("Access token scope requested by default."),
  description: z.string().optional().describe("Description of the authorization server."),
  resourceOwnerPassword: z.string().optional().describe("Default resource owner password."),
  resourceOwnerUsername: z.string().optional().describe("Default resource owner username."),
  supportState: z.boolean().optional().describe("If true the state parameter is echoed back."),
  tokenBodyParameters: tokenBodyParameters.optional(),
  tokenEndpoint: z.string().optional().describe("OAuth token endpoint (absolute URI)."),
};

const contractProperties = z
  .object({
    ...baseProperties,
    authorizationEndpoint: z.string().optional().describe("OAuth authorization endpoint."),
    clientId: z.string().optional().describe("Client or app id registered with this server."),
    clientRegistrationEndpoint: z
      .string()
      .optional()
      .describe("Reference to a page where client or app registration is performed."),
    displayName: z
      .string()
      .min(1)
      .max(50)
      .optional()
      .describe("User-friendly authorization server name."),
    grantTypes: grantTypes.optional(),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceName,
    authsid,
    ifMatch: ifMatch.optional(),
    apiVersion,
    body: z
      .object({
        id: z.string().optional(),
        name: z.string().optional(),
        type: z.string().optional(),
        properties: contractProperties.optional(),
      })
      .strict()
      .describe("Create or update parameters."),
  })
  .strict();

const updateSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceName,
    authsid,
    ifMatch,
    apiVersion,
    body: z
      .object({
        id: z.string().optional(),
        name: z.string().optional(),
        type: z.string().optional(),
        properties: contractProperties.optional(),
      })
      .strict()
      .describe("OAuth2 server settings update parameters."),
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
    const output = await execute(parsed);
    return textResult(output === undefined ? { status: "ok" } : output);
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
      name: "authorization_server_list_by_service",
      description:
        "Lists a collection of authorization servers defined within an Azure API Management service instance, with OData filtering and paging.",
      ...endpoint("AuthorizationServer_ListByService"),
      operationId: "AuthorizationServer_ListByService",
      inputSchema: listByServiceSchema,
      handler: (input) =>
        run(listByServiceSchema, input, async (parsed) =>
          client.listByService(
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
      name: "authorization_server_get",
      description: "Gets the details of the authorization server specified by its identifier.",
      ...endpoint("AuthorizationServer_Get"),
      operationId: "AuthorizationServer_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed) =>
          client.get(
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
      name: "authorization_server_get_entity_tag",
      description:
        "Gets the entity state (ETag) version of the authorization server specified by its identifier.",
      ...endpoint("AuthorizationServer_GetEntityTag"),
      operationId: "AuthorizationServer_GetEntityTag",
      inputSchema: getEntityTagSchema,
      handler: (input) =>
        run(getEntityTagSchema, input, async (parsed) =>
          client.getEntityTag(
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
      name: "authorization_server_delete",
      description: "Deletes a specific authorization server instance.",
      ...endpoint("AuthorizationServer_Delete"),
      operationId: "AuthorizationServer_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) =>
          client.delete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              authsid: parsed.authsid,
              ifMatch: parsed.ifMatch,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "authorization_server_update",
      description: "Updates the details of the authorization server specified by its identifier.",
      ...endpoint("AuthorizationServer_Update"),
      operationId: "AuthorizationServer_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) =>
          client.update(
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
      name: "authorization_server_create_or_update",
      description:
        "Creates a new authorization server or updates an existing authorization server.",
      ...endpoint("AuthorizationServer_CreateOrUpdate"),
      operationId: "AuthorizationServer_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed) =>
          client.createOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              authsid: parsed.authsid,
              ifMatch: parsed.ifMatch,
              body: parsed.body as AuthorizationServerContract,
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

export type {
  AuthorizationServerCollection,
  AuthorizationServerContract,
  AuthorizationServerUpdateContract,
  ClientOptions,
};
