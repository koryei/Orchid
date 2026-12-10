import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AuthorizationServerContract,
  type AuthorizationServerList,
  type ClientOptions,
  type OperationResult,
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

/** Semantic MCP server exposing every operation of the AuthorizationServers API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-azure.com-apimanagement-apimauthorizationservers-2018-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const SERVERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers";
const SERVER_PATH = `${SERVERS_PATH}/{authsid}`;

const resourceGroupName = z
  .string()
  .min(1)
  .describe("The name of the resource group, e.g. rg1");
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .describe("The name of the API Management service, e.g. apimService1");
const authsid = z
  .string()
  .min(1)
  .max(80)
  .describe("Identifier of the authorization server, e.g. newauthServer");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request");

const tokenBodyParameter = z
  .object({
    name: z.string().describe("Body parameter name"),
    value: z.string().describe("Body parameter value"),
  })
  .strict();

const authorizationServerBody = z
  .object({
    id: z.string().optional().describe("Resource ID (read-only)"),
    name: z.string().optional().describe("Resource name (read-only)"),
    type: z.string().optional().describe("Resource type (read-only)"),
    properties: z
      .object({
        authorizationEndpoint: z
          .string()
          .optional()
          .describe("OAuth authorization endpoint"),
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
        clientId: z.string().optional().describe("Client or app id"),
        clientRegistrationEndpoint: z
          .string()
          .optional()
          .describe("Client or app registration page"),
        clientSecret: z.string().optional().describe("Client or app secret"),
        defaultScope: z.string().optional().describe("Default access token scope"),
        description: z.string().optional().describe("Authorization server description"),
        displayName: z.string().min(1).max(50).optional().describe("User-friendly name"),
        grantTypes: z
          .array(
            z.enum(["authorizationCode", "implicit", "resourceOwnerPassword", "clientCredentials"])
          )
          .optional()
          .describe("Authorization grant types"),
        resourceOwnerPassword: z
          .string()
          .optional()
          .describe("Default resource owner password"),
        resourceOwnerUsername: z
          .string()
          .optional()
          .describe("Default resource owner username"),
        supportState: z
          .boolean()
          .optional()
          .describe("Include the state parameter in the authorization response"),
        tokenBodyParameters: z.array(tokenBodyParameter).optional(),
        tokenEndpoint: z.string().optional().describe("OAuth token endpoint"),
      })
      .strict()
      .optional()
      .describe("Authorization server properties"),
  })
  .strict();

const listByServiceSchema = z
  .object({
    resourceGroupName,
    serviceName,
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("OData filter, e.g. name eq 'server1'"),
    top: z.number().int().min(1).optional().describe("Number of records to return"),
    skip: z.number().int().min(0).optional().describe("Number of records to skip"),
    apiVersion,
  })
  .strict();

const pathSchema = z
  .object({
    resourceGroupName,
    serviceName,
    authsid,
    apiVersion,
  })
  .strict();

const deleteSchema = pathSchema
  .extend({
    ifMatch: z
      .string()
      .min(1)
      .describe("ETag of the entity, or * for unconditional delete"),
  })
  .strict();

const updateSchema = pathSchema
  .extend({
    ifMatch: z
      .string()
      .min(1)
      .describe("ETag of the entity, or * for unconditional update"),
    body: authorizationServerBody.describe("OAuth2 Server settings update parameters"),
  })
  .strict();

const createOrUpdateSchema = pathSchema
  .extend({
    ifMatch: z
      .string()
      .min(1)
      .optional()
      .describe("ETag of the entity; omit when creating a new entity"),
    body: authorizationServerBody.describe("Create or update parameters"),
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
      description:
        "Lists a collection of authorization servers defined within an Azure API Management service instance (GET .../authorizationServers).",
      method: "GET",
      path: SERVERS_PATH,
      operationId: "AuthorizationServer_ListByService",
      inputSchema: listByServiceSchema,
      handler: (input) =>
        run(
          listByServiceSchema,
          input,
          async (parsed): Promise<AuthorizationServerList> =>
            client.authorizationServerListByService({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "authorization_server_delete",
      description:
        "Deletes a specific authorization server instance (DELETE .../authorizationServers/{authsid}).",
      method: "DELETE",
      path: SERVER_PATH,
      operationId: "AuthorizationServer_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(
          deleteSchema,
          input,
          async (parsed): Promise<OperationResult> =>
            client.authorizationServerDelete({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              authsid: parsed.authsid,
              ifMatch: parsed.ifMatch,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "authorization_server_get",
      description:
        "Gets the details of the authorization server specified by its identifier (GET .../authorizationServers/{authsid}).",
      method: "GET",
      path: SERVER_PATH,
      operationId: "AuthorizationServer_Get",
      inputSchema: pathSchema,
      handler: (input) =>
        run(
          pathSchema,
          input,
          async (parsed): Promise<AuthorizationServerContract> =>
            client.authorizationServerGet({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              authsid: parsed.authsid,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "authorization_server_get_entity_tag",
      description:
        "Gets the entity state (Etag) version of the authorization server specified by its identifier (HEAD .../authorizationServers/{authsid}).",
      method: "HEAD",
      path: SERVER_PATH,
      operationId: "AuthorizationServer_GetEntityTag",
      inputSchema: pathSchema,
      handler: (input) =>
        run(
          pathSchema,
          input,
          async (parsed): Promise<OperationResult> =>
            client.authorizationServerGetEntityTag({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              authsid: parsed.authsid,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "authorization_server_update",
      description:
        "Updates the details of the authorization server specified by its identifier (PATCH .../authorizationServers/{authsid}).",
      method: "PATCH",
      path: SERVER_PATH,
      operationId: "AuthorizationServer_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(
          updateSchema,
          input,
          async (parsed): Promise<OperationResult> =>
            client.authorizationServerUpdate({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              authsid: parsed.authsid,
              ifMatch: parsed.ifMatch,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "authorization_server_create_or_update",
      description:
        "Creates a new authorization server or updates an existing authorization server (PUT .../authorizationServers/{authsid}).",
      method: "PUT",
      path: SERVER_PATH,
      operationId: "AuthorizationServer_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<AuthorizationServerContract> =>
            client.authorizationServerCreateOrUpdate({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              authsid: parsed.authsid,
              ifMatch: parsed.ifMatch,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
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
