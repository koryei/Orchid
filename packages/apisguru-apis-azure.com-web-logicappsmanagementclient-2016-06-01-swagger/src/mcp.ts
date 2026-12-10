import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApiConnectionDefinition,
  type ClientOptions,
  type ConnectionGatewayDefinition,
  type CustomApiDefinition,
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

const subscriptionId = z.string().min(1).describe("Azure subscription id");
const resourceGroupName = z.string().min(1).describe("Azure resource group name");
const location = z.string().min(1).describe("Azure region, e.g. westus");
const apiName = z.string().min(1).describe("Custom or managed API name");
const connectionName = z.string().min(1).describe("API connection name");
const connectionGatewayName = z.string().min(1).describe("Connection gateway name");
const gatewayId = z.string().min(1).describe("Connection gateway installation id");
const top = z.number().int().positive().optional().describe("Maximum number of items to return");
const skipToken = z.string().min(1).optional().describe("Opaque paging continuation token");
const filter = z.string().min(1).optional().describe("OData filter expression");

const wsdlService = z
  .object({
    qualifiedName: z.string().min(1),
    endpointQualifiedNames: z.array(z.string()).optional(),
  })
  .strict();

const wsdlDefinition = z
  .object({
    content: z.string().optional().describe("Inline WSDL content"),
    importMethod: z.enum(["NotSpecified", "SoapToRest", "SoapPassThrough"]).optional(),
    service: wsdlService.optional(),
    url: z.string().optional().describe("WSDL URL"),
  })
  .strict();

const resourceBase = {
  etag: z.string().optional(),
  id: z.string().optional(),
  location: z.string().optional(),
  name: z.string().optional(),
  tags: z.record(z.string()).optional(),
  type: z.string().optional(),
};

const connectionGatewayReference = z
  .object({
    id: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
  })
  .strict();

const connectionGatewayDefinition = z
  .object({
    ...resourceBase,
    properties: z
      .object({
        backendUri: z.string().optional(),
        connectionGatewayInstallation: connectionGatewayReference.optional(),
        contactInformation: z.array(z.string()).optional(),
        description: z.string().optional(),
        displayName: z.string().optional(),
        machineName: z.string().optional(),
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
        changedTime: z.string().optional(),
        createdTime: z.string().optional(),
        customParameterValues: z.record(z.string()).optional(),
        displayName: z.string().optional(),
        nonSecretParameterValues: z.record(z.string()).optional(),
        parameterValues: z.record(z.string()).optional(),
        statuses: z
          .array(
            z
              .object({
                error: z.record(z.unknown()).optional(),
                status: z.string().optional(),
                target: z.string().optional(),
              })
              .strict()
          )
          .optional(),
        testLinks: z
          .array(z.object({ method: z.string().optional(), requestUri: z.string().optional() }).strict())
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
            modifiedSwaggerUrl: z.string().optional(),
            originalSwaggerUrl: z.string().optional(),
          })
          .strict()
          .optional(),
        apiType: z.enum(["NotSpecified", "Rest", "Soap"]).optional(),
        brandColor: z.string().optional(),
        capabilities: z.array(z.string()).optional(),
        description: z.string().optional(),
        displayName: z.string().optional(),
        iconUri: z.string().optional(),
        runtimeUrls: z.array(z.string()).optional(),
        swagger: z.record(z.unknown()).optional(),
        wsdlDefinition: wsdlDefinition.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const confirmConsentCodeDefinition = z
  .object({
    code: z.string().optional().describe("Code returned during the consent flow"),
    objectId: z.string().optional().describe("AAD object id (user id)"),
    tenantId: z.string().optional().describe("AAD tenant id"),
  })
  .strict();

const consentLinkParameterDefinition = z
  .object({
    objectId: z.string().optional(),
    parameterName: z.string().optional(),
    redirectUrl: z.string().optional(),
    tenantId: z.string().optional(),
  })
  .strict();

const listConsentLinksDefinition = z
  .object({ parameters: z.array(consentLinkParameterDefinition).optional() })
  .strict();

const customApiReference = z
  .object({ id: z.string().optional(), type: z.string().optional(), name: z.string().optional() })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "ok" }] };
  }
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
