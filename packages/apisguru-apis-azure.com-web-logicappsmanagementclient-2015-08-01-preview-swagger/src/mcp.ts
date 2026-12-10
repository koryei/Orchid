import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApiEntity,
  type ApisCollection,
  type ClientOptions,
  type Connection,
  type ConnectionCollection,
  type ConnectionSecrets,
  type ConsentLinkPayload,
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

/** Semantic MCP server exposing every operation of the Logic Apps Management Client. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-web-logicappsmanagementclient-2015-08-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const MANAGED_APIS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/managedApis";
const MANAGED_API_PATH = `${MANAGED_APIS_PATH}/{apiName}`;
const CONNECTIONS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections";
const CONNECTION_PATH = `${CONNECTIONS_PATH}/{connectionName}`;
const CONFIRM_CONSENT_CODE_PATH = `${CONNECTION_PATH}/confirmConsentCode`;
const LIST_CONNECTION_KEYS_PATH = `${CONNECTION_PATH}/listConnectionKeys`;
const LIST_CONSENT_LINKS_PATH = `${CONNECTION_PATH}/listConsentLinks`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2015-08-01-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription Id that uniquely identifies the Microsoft Azure subscription");

const locationSchema = z.string().min(1).describe("The location, e.g. westus");

const apiNameSchema = z.string().min(1).describe("The managed API name");

const exportSchema = z
  .boolean()
  .optional()
  .describe("Flag showing whether to export API definition in format specified by Accept header");

const resourceGroupNameSchema = z.string().min(1).describe("Resource Group Name");

const connectionNameSchema = z.string().min(1).describe("The connection name");

const topSchema = z
  .number()
  .int()
  .optional()
  .describe("The number of items to be included in the result");

const filterSchema = z.string().optional().describe("The filter to apply on the operation");

const jsonObjectSchema = z.record(z.string(), z.unknown());

const resourceFieldsSchema = z.object({
  id: z.string().optional().describe("Resource Id"),
  kind: z.string().optional().describe("Kind of resource"),
  location: z.string().describe("Resource Location"),
  name: z.string().optional().describe("Resource Name"),
  tags: z.record(z.string(), z.string()).optional().describe("Resource tags"),
  type: z.string().optional().describe("Resource type"),
});

const principalTypeSchema = z
  .enum(["ActiveDirectory", "Connection", "MicrosoftAccount"])
  .optional()
  .describe("Principal type of the AAD object");

const confirmConsentCodeBodySchema = resourceFieldsSchema
  .extend({
    properties: z
      .object({
        code: z.string().optional().describe("Code that was returned during consent flow"),
        objectId: z.string().optional().describe("AAD object ID. This is userId"),
        principalType: principalTypeSchema,
        tenantId: z.string().optional().describe("Tenant Id"),
      })
      .strict()
      .optional()
      .describe("Confirm consent code properties"),
  })
  .strict()
  .describe("Confirm Consent Code Input payload");

const listConnectionKeysBodySchema = resourceFieldsSchema
  .extend({
    properties: z
      .object({
        validityTimeSpan: z
          .string()
          .optional()
          .describe("Time span for how long the keys will be valid"),
      })
      .strict()
      .optional()
      .describe("List connection keys properties"),
  })
  .strict()
  .describe("List Connection Keys Input payload");

const consentLinkInputParameterSchema = z
  .object({
    objectId: z.string().optional().describe("AAD OID (user or group) or MSA PUID"),
    parameterName: z
      .string()
      .optional()
      .describe("Name of the parameter in the connection provider's oauthSettings"),
    principalType: principalTypeSchema,
    redirectUrl: z.string().optional().describe("Redirect URL requested by the provider"),
    tenantId: z.string().optional().describe("Tenant Id"),
  })
  .strict();

const listConsentLinksBodySchema = resourceFieldsSchema
  .extend({
    properties: z
      .object({
        parameters: z
          .array(consentLinkInputParameterSchema)
          .optional()
          .describe("Array of consent link input parameters"),
      })
      .strict()
      .optional()
      .describe("Consent link properties"),
  })
  .strict()
  .describe("Connection Consent Link payload");

const connectionBodySchema = resourceFieldsSchema
  .extend({
    properties: jsonObjectSchema.optional().describe("Connection properties"),
  })
  .strict()
  .describe("API Connection resource");

const managedApisListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const managedApisGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    apiName: apiNameSchema,
    export: exportSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const connectionsListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    top: topSchema,
    filter: filterSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const connectionScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    connectionName: connectionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const connectionsCreateOrUpdateSchema = connectionScopeSchema
  .extend({ connection: connectionBodySchema })
  .strict();

const connectionsConfirmConsentCodeSchema = connectionScopeSchema
  .extend({ consentCode: confirmConsentCodeBodySchema })
  .strict();

const connectionsListConnectionKeysSchema = connectionScopeSchema
  .extend({ keysRequest: listConnectionKeysBodySchema })
  .strict();

const connectionsListConsentLinksSchema = connectionScopeSchema
  .extend({ consentLinks: listConsentLinksBodySchema })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      name: "managed_apis_list",
      description: `List managed APIs from GET ${MANAGED_APIS_PATH}.`,
      method: "GET",
      path: MANAGED_APIS_PATH,
      operationId: "ManagedApis_List",
      inputSchema: managedApisListSchema,
      handler: (input) =>
        run(managedApisListSchema, input, async (parsed): Promise<ApisCollection> =>
          client.managedApisList({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "managed_apis_get",
      description: `Get a managed API from GET ${MANAGED_API_PATH}.`,
      method: "GET",
      path: MANAGED_API_PATH,
      operationId: "ManagedApis_Get",
      inputSchema: managedApisGetSchema,
      handler: (input) =>
        run(managedApisGetSchema, input, async (parsed): Promise<ApiEntity> =>
          client.managedApisGet({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            apiName: parsed.apiName,
            export: parsed.export,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "connections_list",
      description: `Get a list of connections from GET ${CONNECTIONS_PATH}.`,
      method: "GET",
      path: CONNECTIONS_PATH,
      operationId: "Connections_List",
      inputSchema: connectionsListSchema,
      handler: (input) =>
        run(connectionsListSchema, input, async (parsed): Promise<ConnectionCollection> =>
          client.connectionsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            top: parsed.top,
            filter: parsed.filter,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "connections_get",
      description: `Get a connection from GET ${CONNECTION_PATH}.`,
      method: "GET",
      path: CONNECTION_PATH,
      operationId: "Connections_Get",
      inputSchema: connectionScopeSchema,
      handler: (input) =>
        run(connectionScopeSchema, input, async (parsed): Promise<Connection> =>
          client.connectionsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            connectionName: parsed.connectionName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "connections_create_or_update",
      description: `Create or update a connection from PUT ${CONNECTION_PATH}.`,
      method: "PUT",
      path: CONNECTION_PATH,
      operationId: "Connections_CreateOrUpdate",
      inputSchema: connectionsCreateOrUpdateSchema,
      handler: (input) =>
        run(connectionsCreateOrUpdateSchema, input, async (parsed): Promise<Connection> =>
          client.connectionsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              connectionName: parsed.connectionName,
              apiVersion: parsed.apiVersion,
            },
            parsed.connection
          )
        ),
    },
    {
      name: "connections_delete",
      description: `Delete a connection from DELETE ${CONNECTION_PATH}.`,
      method: "DELETE",
      path: CONNECTION_PATH,
      operationId: "Connections_Delete",
      inputSchema: connectionScopeSchema,
      handler: (input) =>
        run(connectionScopeSchema, input, async (parsed): Promise<void> =>
          client.connectionsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            connectionName: parsed.connectionName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "connections_confirm_consent_code",
      description: `Confirm the consent code of a connection from POST ${CONFIRM_CONSENT_CODE_PATH}.`,
      method: "POST",
      path: CONFIRM_CONSENT_CODE_PATH,
      operationId: "Connections_ConfirmConsentCode",
      inputSchema: connectionsConfirmConsentCodeSchema,
      handler: (input) =>
        run(connectionsConfirmConsentCodeSchema, input, async (parsed): Promise<Connection> =>
          client.connectionsConfirmConsentCode(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              connectionName: parsed.connectionName,
              apiVersion: parsed.apiVersion,
            },
            parsed.consentCode
          )
        ),
    },
    {
      name: "connections_list_connection_keys",
      description: `List connection keys from POST ${LIST_CONNECTION_KEYS_PATH}.`,
      method: "POST",
      path: LIST_CONNECTION_KEYS_PATH,
      operationId: "Connections_ListConnectionKeys",
      inputSchema: connectionsListConnectionKeysSchema,
      handler: (input) =>
        run(connectionsListConnectionKeysSchema, input, async (parsed): Promise<ConnectionSecrets> =>
          client.connectionsListConnectionKeys(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              connectionName: parsed.connectionName,
              apiVersion: parsed.apiVersion,
            },
            parsed.keysRequest
          )
        ),
    },
    {
      name: "connections_list_consent_links",
      description: `List consent links of a connection from POST ${LIST_CONSENT_LINKS_PATH}.`,
      method: "POST",
      path: LIST_CONSENT_LINKS_PATH,
      operationId: "Connections_ListConsentLinks",
      inputSchema: connectionsListConsentLinksSchema,
      handler: (input) =>
        run(connectionsListConsentLinksSchema, input, async (parsed): Promise<ConsentLinkPayload> =>
          client.connectionsListConsentLinks(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              connectionName: parsed.connectionName,
              apiVersion: parsed.apiVersion,
            },
            parsed.consentLinks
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

export type { ClientOptions };
