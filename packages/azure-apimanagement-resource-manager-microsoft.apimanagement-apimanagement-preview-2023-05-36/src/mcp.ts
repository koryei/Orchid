import { z } from "zod";
import {
  ApiError,
  OrchidClient,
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

/** Semantic MCP server exposing every operation of the authorization server API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-36";
const SERVER_VERSION = "0.0.1";

const SERVERS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers";
const SERVER_ONE = `${SERVERS}/{authsid}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(256)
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

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2023-05-01-preview)");

const ifMatchSchema = z
  .string()
  .min(1)
  .optional()
  .describe("ETag the resource must currently have (If-Match)");

const serviceFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const serverFields = { ...serviceFields, authsid: authsidSchema };

const serviceSchema = z.object(serviceFields).strict();
const serverSchema = z.object(serverFields).strict();
const serverWithMatchSchema = z.object({ ...serverFields, ifMatch: ifMatchSchema }).strict();

const listSchema = z
  .object({
    ...serviceFields,
    filter: z
      .string()
      .optional()
      .describe("OData filter, e.g. \"name eq 'server'\" over name and displayName"),
    top: z.number().int().positive().max(1000).optional().describe("Number of records to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
  })
  .strict();

const grantTypeSchema = z.enum([
  "authorizationCode",
  "implicit",
  "resourceOwnerPassword",
  "clientCredentials",
]);

const propertiesSchema = z
  .object({
    description: z.string().optional().describe("Description of the authorization server"),
    authorizationEndpoint: z.string().optional().describe("OAuth authorization endpoint URL"),
    authorizationMethods: z.array(z.enum(["GET", "POST"])).optional(),
    clientAuthenticationMethod: z.array(z.enum(["Basic", "Body"])).optional(),
    clientId: z.string().optional().describe("Client or app id registered with the server"),
    clientSecret: z.string().optional().describe("Client or app secret registered with the server"),
    defaultScope: z.string().optional(),
    grantTypes: z.array(grantTypeSchema).optional(),
    bearerTokenSendingMethods: z.array(z.enum(["authorizationHeader", "query"])).optional(),
    resourceOwnerPassword: z.string().optional(),
    resourceOwnerUsername: z.string().optional(),
    supportState: z.boolean().optional(),
    tokenBodyParameters: z
      .array(z.object({ name: z.string().optional(), value: z.string().optional() }).strict())
      .optional(),
    tokenEndpoint: z.string().optional().describe("OAuth token endpoint URL"),
    url: z.string().optional().describe("URL of the authorization server's OAuth 2.0 flow"),
    useInApiDocumentation: z.boolean().optional(),
    useInTestConsole: z.boolean().optional(),
  })
  .strict();

const bodySchema = z
  .object({
    id: z.string().optional(),
    type: z.string().optional(),
    name: z.string().optional(),
    properties: propertiesSchema.optional(),
  })
  .strict();

const createSchema = z.object({ ...serverFields, ifMatch: ifMatchSchema, body: bodySchema }).strict();
const updateSchema = z.object({ ...serverFields, ifMatch: z.string().min(1), body: bodySchema }).strict();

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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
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
        "Lists a collection of authorization servers defined within a service instance (GET .../authorizationServers), with OData $filter, $top and $skip paging.",
      method: "GET",
      path: SERVERS,
      operationId: "AuthorizationServer_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, (parsed) =>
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
      description:
        "Gets the entity state (Etag) version of the authorization server specified by its identifier (HEAD .../authorizationServers/{authsid}).",
      method: "HEAD",
      path: SERVER_ONE,
      operationId: "AuthorizationServer_GetEntityTag",
      inputSchema: serverSchema,
      handler: (input) =>
        run(serverSchema, input, (parsed): Promise<EntityTagResult> =>
          client.authorizationServerGetEntityTag(serverParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "authorization_server_get",
      description:
        "Gets the details of the authorization server specified by its identifier (GET .../authorizationServers/{authsid}). No secrets included.",
      method: "GET",
      path: SERVER_ONE,
      operationId: "AuthorizationServer_Get",
      inputSchema: serverSchema,
      handler: (input) =>
        run(serverSchema, input, (parsed): Promise<AuthorizationServerContract> =>
          client.authorizationServerGet(serverParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "authorization_server_create_or_update",
      description:
        "Creates a new authorization server or updates an existing one (PUT .../authorizationServers/{authsid}).",
      method: "PUT",
      path: SERVER_ONE,
      operationId: "AuthorizationServer_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, (parsed): Promise<AuthorizationServerContract> =>
          client.authorizationServerCreateOrUpdate(
            serverParams(parsed),
            parsed.body as AuthorizationServerContract,
            { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "authorization_server_update",
      description:
        "Updates the details of the authorization server specified by its identifier (PATCH .../authorizationServers/{authsid}).",
      method: "PATCH",
      path: SERVER_ONE,
      operationId: "AuthorizationServer_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, (parsed): Promise<AuthorizationServerContract> =>
          client.authorizationServerUpdate(
            serverParams(parsed),
            parsed.body as AuthorizationServerUpdateContract,
            { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "authorization_server_delete",
      description:
        "Deletes a specific authorization server instance (DELETE .../authorizationServers/{authsid}).",
      method: "DELETE",
      path: SERVER_ONE,
      operationId: "AuthorizationServer_Delete",
      inputSchema: serverWithMatchSchema,
      handler: (input) =>
        run(serverWithMatchSchema, input, async (parsed) => {
          await client.authorizationServerDelete(serverParams(parsed), {
            apiVersion: parsed.apiVersion,
            ifMatch: parsed.ifMatch,
          });
          return { deleted: true, authsid: parsed.authsid };
        }),
    },
    {
      name: "authorization_server_list_secrets",
      description:
        "Gets the client secret details of the authorization server (POST .../authorizationServers/{authsid}/listSecrets).",
      method: "POST",
      path: `${SERVER_ONE}/listSecrets`,
      operationId: "AuthorizationServer_ListSecrets",
      inputSchema: serverSchema,
      handler: (input) =>
        run(serverSchema, input, (parsed): Promise<AuthorizationServerSecretsContract> =>
          client.authorizationServerListSecrets(serverParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
  ];
}

interface ParsedServer {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
  readonly authsid: string;
}

function serverParams(parsed: ParsedServer): {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  authsid: string;
} {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
    authsid: parsed.authsid,
  };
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
