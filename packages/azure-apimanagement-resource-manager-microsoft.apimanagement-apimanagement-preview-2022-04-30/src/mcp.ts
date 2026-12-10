import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AuthorizationServerContract,
  type AuthorizationServerSecretsContract,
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

/** Semantic MCP server exposing every operation of the authorization server service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-30";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const AUTHORIZATION_SERVER_BASE = `${SERVICE_BASE}/authorizationServers`;
const AUTHORIZATION_SERVER_ITEM = `${AUTHORIZATION_SERVER_BASE}/{authsid}`;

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
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Identifier of the authorization server");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2022-04-01-preview)");

const ifMatchSchema = z
  .string()
  .min(1)
  .optional()
  .describe("ETag of the entity; use * to accept any current entity state");

const serviceFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const serviceSchema = z.object(serviceFields).strict();

const listSchema = z
  .object({
    ...serviceFields,
    $filter: z
      .string()
      .optional()
      .describe("OData filter, e.g. name eq 'server' or substringof('oauth', displayName)"),
    $top: z.number().int().min(1).optional().describe("Number of records to return"),
    $skip: z.number().int().min(0).optional().describe("Number of records to skip"),
  })
  .strict();

const itemSchema = z
  .object({
    ...serviceFields,
    authsid: authsidSchema,
  })
  .strict();

const grantTypeSchema = z.enum([
  "authorizationCode",
  "implicit",
  "resourceOwnerPassword",
  "clientCredentials",
]);

const clientAuthenticationMethodSchema = z.enum(["Basic", "Body"]);

const bearerTokenSendingMethodSchema = z.enum(["authorizationHeader", "query"]);

const tokenBodyParameterSchema = z
  .object({
    name: z.string().describe("Body parameter name"),
    value: z.string().describe("Body parameter value"),
  })
  .strict();

const authorizationServerPropertiesSchema = z
  .object({
    description: z.string().optional(),
    authorizationEndpoint: z.string().optional(),
    authorizationMethods: z.array(z.enum(["GET", "POST"])).optional(),
    clientId: z.string().optional(),
    clientRegistrationEndpoint: z.string().optional(),
    clientSecret: z.string().optional(),
    defaultScope: z.string().optional(),
    grantTypes: z.array(grantTypeSchema).optional(),
    resourceOwnerPassword: z.string().optional(),
    resourceOwnerUsername: z.string().optional(),
    supportState: z.boolean().optional(),
    tokenBodyParameters: z.array(tokenBodyParameterSchema).optional(),
    tokenEndpoint: z.string().optional(),
    displayName: z.string().optional(),
    clientAuthenticationMethod: z.array(clientAuthenticationMethodSchema).optional(),
    bearerTokenSendingMethods: z.array(bearerTokenSendingMethodSchema).optional(),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...serviceFields,
    authsid: authsidSchema,
    ifMatch: ifMatchSchema,
    body: z
      .object({
        properties: authorizationServerPropertiesSchema.optional(),
      })
      .strict()
      .describe("Create or update parameters"),
  })
  .strict();

const updateSchema = z
  .object({
    ...serviceFields,
    authsid: authsidSchema,
    ifMatch: z.string().min(1).describe("ETag of the entity; use * to match any current entity state"),
    body: z
      .object({
        properties: authorizationServerPropertiesSchema.optional(),
      })
      .strict()
      .describe("OAuth2 server settings update parameters"),
  })
  .strict();

const deleteSchema = z
  .object({
    ...serviceFields,
    authsid: authsidSchema,
    ifMatch: z.string().min(1).describe("ETag of the entity; use * to match any current entity state"),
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

function itemParams(parsed: { subscriptionId: string; resourceGroupName: string; serviceName: string; authsid: string }) {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
    authsid: parsed.authsid,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "authorization_server_list_by_service",
      description:
        "Lists a collection of authorization servers defined within a service instance from GET .../service/{serviceName}/authorizationServers with OData $filter/$top/$skip paging.",
      method: "GET",
      path: AUTHORIZATION_SERVER_BASE,
      operationId: "AuthorizationServer_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          client.authorizationServerListByService(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              $filter: parsed.$filter,
              $top: parsed.$top,
              $skip: parsed.$skip,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "authorization_server_get_entity_tag",
      description:
        "Gets the entity state (ETag) version of the authorization server from HEAD .../authorizationServers/{authsid}; the ETag is returned in the response headers.",
      method: "HEAD",
      path: AUTHORIZATION_SERVER_ITEM,
      operationId: "AuthorizationServer_GetEntityTag",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed) =>
          client.authorizationServerGetEntityTag(itemParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "authorization_server_get",
      description:
        "Gets the details of the authorization server specified by its identifier from GET .../authorizationServers/{authsid}. No secrets included.",
      method: "GET",
      path: AUTHORIZATION_SERVER_ITEM,
      operationId: "AuthorizationServer_Get",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed) =>
          client.authorizationServerGet(itemParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "authorization_server_create_or_update",
      description:
        "Creates a new authorization server or updates an existing one with PUT .../authorizationServers/{authsid}; an optional If-Match header enables optimistic concurrency.",
      method: "PUT",
      path: AUTHORIZATION_SERVER_ITEM,
      operationId: "AuthorizationServer_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed) =>
          client.authorizationServerCreateOrUpdate(
            itemParams(parsed),
            parsed.body as AuthorizationServerContract,
            { ifMatch: parsed.ifMatch, apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "authorization_server_update",
      description:
        "Updates the details of the authorization server with PATCH .../authorizationServers/{authsid}; the If-Match ETag header is required.",
      method: "PATCH",
      path: AUTHORIZATION_SERVER_ITEM,
      operationId: "AuthorizationServer_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) =>
          client.authorizationServerUpdate(
            itemParams(parsed),
            parsed.body as AuthorizationServerUpdateContract,
            { ifMatch: parsed.ifMatch, apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "authorization_server_delete",
      description:
        "Deletes a specific authorization server instance with DELETE .../authorizationServers/{authsid}; the If-Match ETag header is required.",
      method: "DELETE",
      path: AUTHORIZATION_SERVER_ITEM,
      operationId: "AuthorizationServer_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) => {
          await client.authorizationServerDelete(itemParams(parsed), {
            ifMatch: parsed.ifMatch,
            apiVersion: parsed.apiVersion,
          });
          return { deleted: true, authsid: parsed.authsid };
        }),
    },
    {
      name: "authorization_server_list_secrets",
      description:
        "Gets the client secret details of the authorization server from POST .../authorizationServers/{authsid}/listSecrets.",
      method: "POST",
      path: `${AUTHORIZATION_SERVER_ITEM}/listSecrets`,
      operationId: "AuthorizationServer_ListSecrets",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed) =>
          client.authorizationServerListSecrets(itemParams(parsed), { apiVersion: parsed.apiVersion })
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

export type { AuthorizationServerSecretsContract, ClientOptions };
