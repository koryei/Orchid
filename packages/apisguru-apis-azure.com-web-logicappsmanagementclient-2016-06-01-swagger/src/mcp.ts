import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApiConnectionDefinition,
  type ClientOptions,
  type ConnectionGatewayDefinition,
  type CustomApiDefinition,
} from "./client";
import { assertSafeStructure, redactSecrets } from "./security";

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

/** Semantic MCP server exposing every operation of the Logic Apps Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-web-logicappsmanagementclient-2016-06-01-swagger";
const SERVER_VERSION = "0.0.1";

/**
 * Limits applied to every untrusted MCP payload before Zod sees it.
 * Bounds work per request so deep nesting / huge payloads cannot stall a worker.
 */
const INPUT_LIMITS = {
  maxDepth: 24,
  maxNodes: 20_000,
  maxStringLength: 262_144,
} as const;

/** Control characters and backslashes are never valid inside an Azure resource id. */
const UNSAFE_ID_CHARS = /[\u0000-\u001f\u007f\\]/;

function safeId(description: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(256)
    .refine((value) => !UNSAFE_ID_CHARS.test(value) && !value.includes(".."), {
      message: "must not contain control characters, backslashes or traversal segments",
    })
    .describe(description);
}

const subscriptionId = safeId("Azure subscription id");
const resourceGroupName = safeId("Azure resource group name");
const location = safeId("Azure region, e.g. westus");
const apiName = safeId("Custom or managed API name");
const connectionName = safeId("API connection name");
const connectionGatewayName = safeId("Connection gateway name");
const gatewayId = safeId("Connection gateway installation id");
const top = z
  .number()
  .int()
  .positive()
  .max(10_000)
  .optional()
  .describe("Maximum number of items to return");
const skipToken = z
  .string()
  .min(1)
  .max(2_048)
  .optional()
  .describe("Opaque paging continuation token");
const filter = z.string().min(1).max(1_024).optional().describe("OData filter expression");

const wsdlService = z
  .object({
    qualifiedName: z.string().min(1).max(1_024),
    endpointQualifiedNames: z.array(z.string().max(1_024)).max(256).optional(),
  })
  .strict();

const wsdlDefinition = z
  .object({
    content: z.string().max(262_144).optional().describe("Inline WSDL content"),
    importMethod: z.enum(["NotSpecified", "SoapToRest", "SoapPassThrough"]).optional(),
    service: wsdlService.optional(),
    url: z.string().max(2_048).optional().describe("WSDL URL"),
  })
  .strict();

const resourceBase = {
  etag: z.string().max(256).optional(),
  id: z.string().max(1_024).optional(),
  location: z.string().max(256).optional(),
  name: z.string().max(256).optional(),
  tags: z.record(z.string().max(1_024)).optional(),
  type: z.string().max(256).optional(),
};

const connectionGatewayReference = z
  .object({
    id: z.string().max(1_024).optional(),
    type: z.string().max(256).optional(),
    location: z.string().max(256).optional(),
    name: z.string().max(256).optional(),
  })
  .strict();

const connectionGatewayDefinition = z
  .object({
    ...resourceBase,
    properties: z
      .object({
        backendUri: z.string().max(2_048).optional(),
        connectionGatewayInstallation: connectionGatewayReference.optional(),
        contactInformation: z.array(z.string().max(512)).max(64).optional(),
        description: z.string().max(4_096).optional(),
        displayName: z.string().max(256).optional(),
        machineName: z.string().max(256).optional(),
        status: z.record(z.unknown()).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const apiConnectionDefinition = z
  .object({
    ...resourceBase,
    properties: z
      .object({
        api: z.record(z.unknown()).optional(),
        changedTime: z.string().max(64).optional(),
        createdTime: z.string().max(64).optional(),
        customParameterValues: z.record(z.string().max(1_024)).optional(),
        displayName: z.string().max(256).optional(),
        nonSecretParameterValues: z.record(z.string().max(1_024)).optional(),
        parameterValues: z.record(z.string().max(1_024)).optional(),
        statuses: z
          .array(
            z
              .object({
                error: z.record(z.unknown()).optional(),
                status: z.string().max(256).optional(),
                target: z.string().max(1_024).optional(),
              })
              .strict()
          )
          .max(64)
          .optional(),
        testLinks: z
          .array(
            z
              .object({
                method: z.string().max(32).optional(),
                requestUri: z.string().max(2_048).optional(),
              })
              .strict()
          )
          .max(64)
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const customApiDefinition = z
  .object({
    ...resourceBase,
    properties: z
      .object({
        apiDefinitions: z
          .object({
            modifiedSwaggerUrl: z.string().max(2_048).optional(),
            originalSwaggerUrl: z.string().max(2_048).optional(),
          })
          .strict()
          .optional(),
        apiType: z.enum(["NotSpecified", "Rest", "Soap"]).optional(),
        brandColor: z.string().max(64).optional(),
        capabilities: z.array(z.string().max(256)).max(64).optional(),
        description: z.string().max(4_096).optional(),
        displayName: z.string().max(256).optional(),
        iconUri: z.string().max(2_048).optional(),
        runtimeUrls: z.array(z.string().max(2_048)).max(64).optional(),
        swagger: z.record(z.unknown()).optional(),
        wsdlDefinition: wsdlDefinition.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const confirmConsentCodeDefinition = z
  .object({
    code: z.string().max(4_096).optional().describe("Code returned during the consent flow"),
    objectId: z.string().max(256).optional().describe("AAD object id (user id)"),
    tenantId: z.string().max(256).optional().describe("AAD tenant id"),
  })
  .strict();

const consentLinkParameterDefinition = z
  .object({
    objectId: z.string().max(256).optional(),
    parameterName: z.string().max(256).optional(),
    redirectUrl: z.string().max(2_048).optional(),
    tenantId: z.string().max(256).optional(),
  })
  .strict();

const listConsentLinksDefinition = z
  .object({ parameters: z.array(consentLinkParameterDefinition).max(64).optional() })
  .strict();

const customApiReference = z
  .object({
    id: z.string().max(1_024).optional(),
    type: z.string().max(256).optional(),
    name: z.string().max(256).optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "ok" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

/** Redact bearer credentials that a hostile upstream may echo back. */
function scrub(message: string): string {
  const withoutBearer = message.replace(/Bearer\s+[^\s"']+/gi, "Bearer [redacted]");
  return redactSecrets(withoutBearer, []);
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safeMessage = scrub(message);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safeMessage}` : safeMessage }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  try {
    assertSafeStructure(input, INPUT_LIMITS);
  } catch (error) {
    return errorResult(error);
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
      .join("; ");
    return errorResult(new Error(`Invalid input (${issues})`));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function tool<Schema extends z.ZodTypeAny>(
  meta: {
    name: string;
    description: string;
    method: string;
    path: string;
    operationId: string;
    inputSchema: Schema;
  },
  client: OrchidClient,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): McpTool<Schema> {
  return {
    ...meta,
    handler: (input: unknown) => run(meta.inputSchema, input, execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const subscriptionOnly = z.object({ subscriptionId }).strict();
  const locationScoped = z.object({ subscriptionId, location }).strict();
  const apiScoped = z.object({ subscriptionId, resourceGroupName, apiName }).strict();
  const connectionScoped = z
    .object({ subscriptionId, resourceGroupName, connectionName })
    .strict();
  const gatewayScoped = z
    .object({ subscriptionId, resourceGroupName, connectionGatewayName })
    .strict();

  return [
    tool(
      {
        name: "connection_gateways_list",
        description:
          "Lists every connection gateway under a subscription (GET connectionGateways).",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/connectionGateways",
        operationId: "ConnectionGateways_List",
        inputSchema: subscriptionOnly,
      },
      client,
      (parsed) => client.connectionGatewaysList(parsed)
    ),
    tool(
      {
        name: "custom_apis_list",
        description:
          "Lists every custom API in a subscription, optionally paged (GET customApis).",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/customApis",
        operationId: "CustomApis_List",
        inputSchema: z
          .object({ subscriptionId, top, skipToken })
          .strict(),
      },
      client,
      (parsed) =>
        client.customApisList({
          subscriptionId: parsed.subscriptionId,
          top: parsed.top,
          skipToken: parsed.skipToken,
        })
    ),
    tool(
      {
        name: "connection_gateway_installations_list",
        description:
          "Lists installed connection gateways the caller administers in a region (GET connectionGatewayInstallations).",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/connectionGatewayInstallations",
        operationId: "ConnectionGatewayInstallations_List",
        inputSchema: locationScoped,
      },
      client,
      (parsed) => client.connectionGatewayInstallationsList(parsed)
    ),
    tool(
      {
        name: "connection_gateway_installations_get",
        description:
          "Gets one installed connection gateway by id in a region (GET connectionGatewayInstallations/{gatewayId}).",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/connectionGatewayInstallations/{gatewayId}",
        operationId: "ConnectionGatewayInstallations_Get",
        inputSchema: z.object({ subscriptionId, location, gatewayId }).strict(),
      },
      client,
      (parsed) => client.connectionGatewayInstallationsGet(parsed)
    ),
    tool(
      {
        name: "custom_apis_extract_api_definition_from_wsdl",
        description:
          "Parses a WSDL document and extracts the equivalent API definition (POST extractApiDefinitionFromWsdl).",
        method: "POST",
        path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/extractApiDefinitionFromWsdl",
        operationId: "CustomApis_ExtractApiDefinitionFromWsdl",
        inputSchema: z.object({ subscriptionId, location, wsdl: wsdlDefinition }).strict(),
      },
      client,
      (parsed) =>
        client.customApisExtractApiDefinitionFromWsdl(
          { subscriptionId: parsed.subscriptionId, location: parsed.location },
          parsed.wsdl
        )
    ),
    tool(
      {
        name: "custom_apis_list_wsdl_interfaces",
        description:
          "Lists the service interfaces contained in a WSDL document (POST listWsdlInterfaces).",
        method: "POST",
        path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/listWsdlInterfaces",
        operationId: "CustomApis_ListWsdlInterfaces",
        inputSchema: z.object({ subscriptionId, location, wsdl: wsdlDefinition }).strict(),
      },
      client,
      (parsed) =>
        client.customApisListWsdlInterfaces(
          { subscriptionId: parsed.subscriptionId, location: parsed.location },
          parsed.wsdl
        )
    ),
    tool(
      {
        name: "managed_apis_list",
        description:
          "Lists the managed APIs available in a region (GET managedApis).",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/managedApis",
        operationId: "ManagedApis_List",
        inputSchema: locationScoped,
      },
      client,
      (parsed) => client.managedApisList(parsed)
    ),
    tool(
      {
        name: "managed_apis_get",
        description: "Gets one managed API by name in a region (GET managedApis/{apiName}).",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/managedApis/{apiName}",
        operationId: "ManagedApis_Get",
        inputSchema: z.object({ subscriptionId, location, apiName }).strict(),
      },
      client,
      (parsed) => client.managedApisGet(parsed)
    ),
    tool(
      {
        name: "connection_gateways_list_by_resource_group",
        description:
          "Lists connection gateways inside a resource group (GET connectionGateways).",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connectionGateways",
        operationId: "ConnectionGateways_ListByResourceGroup",
        inputSchema: z.object({ subscriptionId, resourceGroupName }).strict(),
      },
      client,
      (parsed) => client.connectionGatewaysListByResourceGroup(parsed)
    ),
    tool(
      {
        name: "connection_gateways_delete",
        description: "Deletes a connection gateway (DELETE connectionGateways/{connectionGatewayName}).",
        method: "DELETE",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connectionGateways/{connectionGatewayName}",
        operationId: "ConnectionGateways_Delete",
        inputSchema: gatewayScoped,
      },
      client,
      (parsed) => client.connectionGatewaysDelete(parsed)
    ),
    tool(
      {
        name: "connection_gateways_get",
        description: "Gets a connection gateway (GET connectionGateways/{connectionGatewayName}).",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connectionGateways/{connectionGatewayName}",
        operationId: "ConnectionGateways_Get",
        inputSchema: gatewayScoped,
      },
      client,
      (parsed) => client.connectionGatewaysGet(parsed)
    ),
    tool(
      {
        name: "connection_gateways_update",
        description:
          "Updates a connection gateway's tags (PATCH connectionGateways/{connectionGatewayName}).",
        method: "PATCH",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connectionGateways/{connectionGatewayName}",
        operationId: "ConnectionGateways_Update",
        inputSchema: gatewayScoped.extend({ gateway: connectionGatewayDefinition }),
      },
      client,
      (parsed) =>
        client.connectionGatewaysUpdate(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            connectionGatewayName: parsed.connectionGatewayName,
          },
          parsed.gateway as ConnectionGatewayDefinition
        )
    ),
    tool(
      {
        name: "connection_gateways_create_or_update",
        description:
          "Creates or replaces a connection gateway (PUT connectionGateways/{connectionGatewayName}).",
        method: "PUT",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connectionGateways/{connectionGatewayName}",
        operationId: "ConnectionGateways_CreateOrUpdate",
        inputSchema: gatewayScoped.extend({ gateway: connectionGatewayDefinition }),
      },
      client,
      (parsed) =>
        client.connectionGatewaysCreateOrUpdate(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            connectionGatewayName: parsed.connectionGatewayName,
          },
          parsed.gateway as ConnectionGatewayDefinition
        )
    ),
    tool(
      {
        name: "connections_list",
        description:
          "Lists API connections in a resource group with optional paging and filtering (GET connections).",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections",
        operationId: "Connections_List",
        inputSchema: z
          .object({ subscriptionId, resourceGroupName, top, filter })
          .strict(),
      },
      client,
      (parsed) =>
        client.connectionsList({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          top: parsed.top,
          filter: parsed.filter,
        })
    ),
    tool(
      {
        name: "connections_delete",
        description: "Deletes an API connection (DELETE connections/{connectionName}).",
        method: "DELETE",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections/{connectionName}",
        operationId: "Connections_Delete",
        inputSchema: connectionScoped,
      },
      client,
      (parsed) => client.connectionsDelete(parsed)
    ),
    tool(
      {
        name: "connections_get",
        description: "Gets an API connection (GET connections/{connectionName}).",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections/{connectionName}",
        operationId: "Connections_Get",
        inputSchema: connectionScoped,
      },
      client,
      (parsed) => client.connectionsGet(parsed)
    ),
    tool(
      {
        name: "connections_update",
        description: "Updates an API connection's tags (PATCH connections/{connectionName}).",
        method: "PATCH",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections/{connectionName}",
        operationId: "Connections_Update",
        inputSchema: connectionScoped.extend({ connection: apiConnectionDefinition }),
      },
      client,
      (parsed) =>
        client.connectionsUpdate(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            connectionName: parsed.connectionName,
          },
          parsed.connection as ApiConnectionDefinition
        )
    ),
    tool(
      {
        name: "connections_create_or_update",
        description: "Creates or replaces an API connection (PUT connections/{connectionName}).",
        method: "PUT",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections/{connectionName}",
        operationId: "Connections_CreateOrUpdate",
        inputSchema: connectionScoped.extend({ connection: apiConnectionDefinition }),
      },
      client,
      (parsed) =>
        client.connectionsCreateOrUpdate(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            connectionName: parsed.connectionName,
          },
          parsed.connection as ApiConnectionDefinition
        )
    ),
    tool(
      {
        name: "connections_confirm_consent_code",
        description:
          "Confirms the consent code of a connection (POST confirmConsentCode).",
        method: "POST",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections/{connectionName}/confirmConsentCode",
        operationId: "Connections_ConfirmConsentCode",
        inputSchema: connectionScoped.extend({ consentCode: confirmConsentCodeDefinition }),
      },
      client,
      (parsed) =>
        client.connectionsConfirmConsentCode(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            connectionName: parsed.connectionName,
          },
          parsed.consentCode
        )
    ),
    tool(
      {
        name: "connections_list_consent_links",
        description: "Lists the consent links of a connection (POST listConsentLinks).",
        method: "POST",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections/{connectionName}/listConsentLinks",
        operationId: "Connections_ListConsentLinks",
        inputSchema: connectionScoped.extend({ consentLinks: listConsentLinksDefinition }),
      },
      client,
      (parsed) =>
        client.connectionsListConsentLinks(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            connectionName: parsed.connectionName,
          },
          parsed.consentLinks
        )
    ),
    tool(
      {
        name: "custom_apis_list_by_resource_group",
        description:
          "Lists custom APIs inside a resource group, optionally paged (GET customApis).",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/customApis",
        operationId: "CustomApis_ListByResourceGroup",
        inputSchema: z
          .object({ subscriptionId, resourceGroupName, top, skipToken })
          .strict(),
      },
      client,
      (parsed) =>
        client.customApisListByResourceGroup({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          top: parsed.top,
          skipToken: parsed.skipToken,
        })
    ),
    tool(
      {
        name: "custom_apis_delete",
        description: "Deletes a custom API (DELETE customApis/{apiName}).",
        method: "DELETE",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/customApis/{apiName}",
        operationId: "CustomApis_Delete",
        inputSchema: apiScoped,
      },
      client,
      (parsed) => client.customApisDelete(parsed)
    ),
    tool(
      {
        name: "custom_apis_get",
        description: "Gets a custom API (GET customApis/{apiName}).",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/customApis/{apiName}",
        operationId: "CustomApis_Get",
        inputSchema: apiScoped,
      },
      client,
      (parsed) => client.customApisGet(parsed)
    ),
    tool(
      {
        name: "custom_apis_update",
        description: "Updates a custom API's tags (PATCH customApis/{apiName}).",
        method: "PATCH",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/customApis/{apiName}",
        operationId: "CustomApis_Update",
        inputSchema: apiScoped.extend({ customApi: customApiDefinition }),
      },
      client,
      (parsed) =>
        client.customApisUpdate(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiName: parsed.apiName,
          },
          parsed.customApi as CustomApiDefinition
        )
    ),
    tool(
      {
        name: "custom_apis_create_or_update",
        description: "Creates or replaces a custom API (PUT customApis/{apiName}).",
        method: "PUT",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/customApis/{apiName}",
        operationId: "CustomApis_CreateOrUpdate",
        inputSchema: apiScoped.extend({ customApi: customApiDefinition }),
      },
      client,
      (parsed) =>
        client.customApisCreateOrUpdate(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiName: parsed.apiName,
          },
          parsed.customApi as CustomApiDefinition
        )
    ),
    tool(
      {
        name: "custom_apis_move",
        description: "Moves a custom API (POST customApis/{apiName}/move).",
        method: "POST",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/customApis/{apiName}/move",
        operationId: "CustomApis_Move",
        inputSchema: apiScoped.extend({ target: customApiReference }),
      },
      client,
      (parsed) =>
        client.customApisMove(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiName: parsed.apiName,
          },
          parsed.target
        )
    ),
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
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const match = tools.find((entry) => entry.name === name);
      if (!match) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return match.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
