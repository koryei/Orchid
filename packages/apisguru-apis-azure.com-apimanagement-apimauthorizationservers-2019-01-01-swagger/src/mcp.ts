import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type AuthorizationServerCreateContract,
  type AuthorizationServerUpdateContract,
  type GrantType,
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
  "apisguru-apis-azure.com-apimanagement-apimauthorizationservers-2019-01-01-swagger";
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
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Identifier of the authorization server.");
const ifMatch = z
  .string()
  .min(1)
  .describe(
    "ETag of the entity. Should match the current entity state from the ETag header of the GET request, or be * for an unconditional request."
  );
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request.");

const grantType = z.enum([
  "authorizationCode",
  "implicit",
  "resourceOwnerPassword",
  "clientCredentials",
]);

const authorizationEndpoint = z
  .string()
  .min(1)
  .describe("OAuth authorization endpoint.");
const clientId = z
  .string()
  .min(1)
  .describe("Client or app id registered with this authorization server.");
const clientRegistrationEndpoint = z
  .string()
  .min(1)
  .describe("Optional reference to a page where client or app registration is performed.");
const displayName = z.string().min(1).max(50).describe("User-friendly authorization server name.");
const grantTypes = z
  .array(grantType)
  .min(1)
  .describe("Form of an authorization grant used to request the access token.");
const authorizationMethods = z
  .array(z.enum(["HEAD", "OPTIONS", "TRACE", "GET", "POST", "PUT", "PATCH", "DELETE"]))
  .optional()
  .describe("HTTP verbs supported by the authorization endpoint.");
const bearerTokenSendingMethods = z
  .array(z.enum(["authorizationHeader", "query"]))
  .optional()
  .describe("Specifies the mechanism by which access token is passed to the API.");
const clientAuthenticationMethod = z
  .array(z.enum(["Basic", "Body"]))
  .optional()
  .describe("Method of authentication supported by the token endpoint.");
const clientSecret = z
  .string()
  .optional()
  .describe("Client or app secret registered with this authorization server.");
const defaultScope = z
  .string()
  .optional()
  .describe("Access token scope requested by default, space-delimited.");
const description = z.string().optional().describe("Description of the authorization server.");
const resourceOwnerPassword = z
  .string()
  .optional()
  .describe("Default resource owner password for the password grant type.");
const resourceOwnerUsername = z
  .string()
  .optional()
  .describe("Default resource owner username for the password grant type.");
const supportState = z
  .boolean()
  .optional()
  .describe("If true, the authorization server echoes the state parameter.");
const tokenBodyParameters = z
  .array(z.object({ name: z.string().min(1), value: z.string() }).strict())
  .optional()
  .describe("Additional parameters required by the token endpoint.");
const tokenEndpoint = z
  .string()
  .optional()
  .describe("OAuth token endpoint absolute URI.");

const createSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceName,
    authsid,
    ifMatch: ifMatch.optional(),
    apiVersion,
    authorizationEndpoint,
    clientId,
    clientRegistrationEndpoint,
    displayName,
    grantTypes,
    authorizationMethods,
    bearerTokenSendingMethods,
    clientAuthenticationMethod,
    clientSecret,
    defaultScope,
    description,
    resourceOwnerPassword,
    resourceOwnerUsername,
    supportState,
    tokenBodyParameters,
    tokenEndpoint,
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
    authorizationEndpoint: authorizationEndpoint.optional(),
    clientId: clientId.optional(),
    clientRegistrationEndpoint: clientRegistrationEndpoint.optional(),
    displayName: displayName.optional(),
    grantTypes: grantTypes.optional(),
    authorizationMethods,
    bearerTokenSendingMethods,
    clientAuthenticationMethod,
    clientSecret,
    defaultScope,
    description,
    resourceOwnerPassword,
    resourceOwnerUsername,
    supportState,
    tokenBodyParameters,
    tokenEndpoint,
  })
  .strict();

const listSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceName,
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("OData filter supported on name and displayName."),
    top: z.number().int().min(1).optional().describe("Number of records to return."),
    skip: z.number().int().min(0).optional().describe("Number of records to skip."),
    apiVersion,
  })
  .strict();

const getSchema = z
  .object({ subscriptionId, resourceGroupName, serviceName, authsid, apiVersion })
  .strict();

const deleteSchema = z
  .object({ subscriptionId, resourceGroupName, serviceName, authsid, ifMatch, apiVersion })
  .strict();

const PAYLOAD_KEYS = [
  "authorizationEndpoint",
  "clientId",
  "clientRegistrationEndpoint",
  "displayName",
  "grantTypes",
  "authorizationMethods",
  "bearerTokenSendingMethods",
  "clientAuthenticationMethod",
  "clientSecret",
  "defaultScope",
  "description",
  "resourceOwnerPassword",
  "resourceOwnerUsername",
  "supportState",
  "tokenBodyParameters",
  "tokenEndpoint",
] as const;

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : JSON.stringify(data);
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

function pickPayload(source: Record<string, unknown>): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  for (const key of PAYLOAD_KEYS) {
    const value = source[key];
    if (value !== undefined) {
      payload[key] = value;
    }
  }
  return payload;
}

function createPayload(parsed: z.infer<typeof createSchema>): AuthorizationServerCreateContract {
  const payload = pickPayload(parsed);
  return {
    ...payload,
    authorizationEndpoint: parsed.authorizationEndpoint,
    clientId: parsed.clientId,
    clientRegistrationEndpoint: parsed.clientRegistrationEndpoint,
    displayName: parsed.displayName,
    grantTypes: parsed.grantTypes as readonly GrantType[],
  };
}

function updatePayload(parsed: z.infer<typeof updateSchema>): AuthorizationServerUpdateContract {
  const payload = pickPayload(parsed);
  return {
    ...payload,
    grantTypes: parsed.grantTypes as readonly GrantType[] | undefined,
  };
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
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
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
      name: "authorization_server_get",
      description: "Gets the details of the authorization server specified by its identifier.",
      ...endpoint("AuthorizationServer_Get"),
      operationId: "AuthorizationServer_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed) =>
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
      name: "authorization_server_get_entity_tag",
      description:
        "Gets the entity state (ETag) version of the authorization server specified by its identifier.",
      ...endpoint("AuthorizationServer_GetEntityTag"),
      operationId: "AuthorizationServer_GetEntityTag",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed) =>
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
      name: "authorization_server_create_or_update",
      description:
        "Creates a new authorization server or updates an existing authorization server in an API Management service.",
      ...endpoint("AuthorizationServer_CreateOrUpdate"),
      operationId: "AuthorizationServer_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed) =>
          client.createOrUpdateAuthorizationServer(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              authsid: parsed.authsid,
              ifMatch: parsed.ifMatch,
              properties: createPayload(parsed),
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
        run(updateSchema, input, async (parsed) => {
          await client.updateAuthorizationServer(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              authsid: parsed.authsid,
              ifMatch: parsed.ifMatch,
              properties: updatePayload(parsed),
            },
            { apiVersion: parsed.apiVersion }
          );
          return { updated: true };
        }),
    },
    {
      name: "authorization_server_delete",
      description: "Deletes a specific authorization server instance.",
      ...endpoint("AuthorizationServer_Delete"),
      operationId: "AuthorizationServer_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) => {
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
