import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApplicationGateway,
  type ApplicationGatewayBackendHealth,
  type ApplicationGatewayListResult,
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

/** Semantic MCP server exposing every operation of the application gateway API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-applicationgateway-2016-09-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionField = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; defaults to the client subscription");
const apiVersionField = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version; defaults to 2016-09-01");
const resourceGroupField = z.string().min(1).describe("The name of the resource group");
const gatewayNameField = z.string().min(1).describe("The name of the application gateway");

const listAllSchema = z
  .object({ subscriptionId: subscriptionField, apiVersion: apiVersionField })
  .strict();

const listSchema = z
  .object({
    resourceGroupName: resourceGroupField,
    subscriptionId: subscriptionField,
    apiVersion: apiVersionField,
  })
  .strict();

const byNameSchema = z
  .object({
    resourceGroupName: resourceGroupField,
    applicationGatewayName: gatewayNameField,
    subscriptionId: subscriptionField,
    apiVersion: apiVersionField,
  })
  .strict();

const gatewayPropertiesSchema = z
  .object({
    sku: z
      .object({
        name: z.string().optional(),
        tier: z.string().optional(),
        capacity: z.number().int().positive().optional(),
      })
      .strict()
      .optional(),
    sslPolicy: z
      .object({ disabledSslProtocols: z.array(z.string()).optional() })
      .strict()
      .optional(),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    resourceGroupName: resourceGroupField,
    applicationGatewayName: gatewayNameField,
    body: z
      .object({
        location: z.string().optional(),
        tags: z.record(z.string()).optional(),
        etag: z.string().optional(),
        properties: gatewayPropertiesSchema.optional(),
      })
      .strict()
      .describe("Application gateway resource payload"),
    subscriptionId: subscriptionField,
    apiVersion: apiVersionField,
  })
  .strict();

const backendHealthSchema = z
  .object({
    resourceGroupName: resourceGroupField,
    applicationGatewayName: gatewayNameField,
    expand: z
      .string()
      .min(1)
      .optional()
      .describe("Expands BackendAddressPool and BackendHttpSettings referenced in backend health"),
    subscriptionId: subscriptionField,
    apiVersion: apiVersionField,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{\"status\":\"accepted\"}" }] };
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
      name: "application_gateways_list_all",
      description:
        "Gets all the application gateways in a subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways",
      operationId: "ApplicationGateways_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, async (parsed): Promise<ApplicationGatewayListResult> =>
          client.listAllApplicationGateways({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "application_gateways_list",
      description:
        "Lists all application gateways in a resource group (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways",
      operationId: "ApplicationGateways_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ApplicationGatewayListResult> =>
          client.listApplicationGateways(parsed.resourceGroupName, {
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "application_gateways_get",
      description:
        "Gets the specified application gateway (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
      operationId: "ApplicationGateways_Get",
      inputSchema: byNameSchema,
      handler: (input) =>
        run(byNameSchema, input, async (parsed): Promise<ApplicationGateway> =>
          client.getApplicationGateway(parsed.resourceGroupName, parsed.applicationGatewayName, {
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "application_gateways_create_or_update",
      description:
        "Creates or updates the specified application gateway (PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
      operationId: "ApplicationGateways_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<ApplicationGateway> =>
          client.createOrUpdateApplicationGateway(
            parsed.resourceGroupName,
            parsed.applicationGatewayName,
            parsed.body as ApplicationGateway,
            { subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "application_gateways_delete",
      description:
        "Deletes the specified application gateway (DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
      operationId: "ApplicationGateways_Delete",
      inputSchema: byNameSchema,
      handler: (input) =>
        run(byNameSchema, input, async (parsed): Promise<undefined> => {
          await client.deleteApplicationGateway(parsed.resourceGroupName, parsed.applicationGatewayName, {
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          });
          return undefined;
        }),
    },
    {
      name: "application_gateways_backend_health",
      description:
        "Gets the backend health of the specified application gateway in a resource group (POST .../applicationGateways/{applicationGatewayName}/backendhealth).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/backendhealth",
      operationId: "ApplicationGateways_BackendHealth",
      inputSchema: backendHealthSchema,
      handler: (input) =>
        run(backendHealthSchema, input, async (parsed): Promise<ApplicationGatewayBackendHealth> =>
          client.getBackendHealth(
            parsed.resourceGroupName,
            parsed.applicationGatewayName,
            parsed.expand,
            { subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "application_gateways_start",
      description:
        "Starts the specified application gateway (POST .../applicationGateways/{applicationGatewayName}/start).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/start",
      operationId: "ApplicationGateways_Start",
      inputSchema: byNameSchema,
      handler: (input) =>
        run(byNameSchema, input, async (parsed): Promise<undefined> => {
          await client.startApplicationGateway(parsed.resourceGroupName, parsed.applicationGatewayName, {
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          });
          return undefined;
        }),
    },
    {
      name: "application_gateways_stop",
      description:
        "Stops the specified application gateway in a resource group (POST .../applicationGateways/{applicationGatewayName}/stop).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/stop",
      operationId: "ApplicationGateways_Stop",
      inputSchema: byNameSchema,
      handler: (input) =>
        run(byNameSchema, input, async (parsed): Promise<undefined> => {
          await client.stopApplicationGateway(parsed.resourceGroupName, parsed.applicationGatewayName, {
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          });
          return undefined;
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
