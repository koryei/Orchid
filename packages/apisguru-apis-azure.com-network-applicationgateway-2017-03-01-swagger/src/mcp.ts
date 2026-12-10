import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApplicationGateway,
  type ApplicationGatewayAvailableWafRuleSetsResult,
  type ApplicationGatewayBackendHealth,
  type ApplicationGatewayListResult,
  type ClientOptions,
  type JsonObject,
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

/** Semantic MCP server exposing every operation of the Application Gateway API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-applicationgateway-2017-03-01-swagger";
const SERVER_VERSION = "2017-03-01";

const NETWORK_PREFIX = "/subscriptions/{subscriptionId}/providers/Microsoft.Network";
const GROUP_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways";

const WAF_RULE_SETS_PATH = `${NETWORK_PREFIX}/applicationGatewayAvailableWafRuleSets`;
const SUBSCRIPTION_GATEWAYS_PATH = `${NETWORK_PREFIX}/applicationGateways`;
const GROUP_GATEWAYS_PATH = GROUP_PREFIX;
const GATEWAY_ITEM_PATH = `${GROUP_PREFIX}/{applicationGatewayName}`;
const BACKEND_HEALTH_PATH = `${GROUP_PREFIX}/{applicationGatewayName}/backendhealth`;
const START_PATH = `${GROUP_PREFIX}/{applicationGatewayName}/start`;
const STOP_PATH = `${GROUP_PREFIX}/{applicationGatewayName}/stop`;

const subscriptionId = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");
const resourceGroupName = z
  .string()
  .min(1)
  .describe("The name of the resource group");
const applicationGatewayName = z
  .string()
  .min(1)
  .describe("The name of the application gateway");

const resourceFields = {
  id: z.string().optional().describe("Resource ID"),
  name: z.string().optional().describe("Resource name"),
  type: z.string().optional().describe("Resource type"),
  location: z.string().optional().describe("Resource location"),
  etag: z.string().optional().describe("A unique read-only string that changes on update"),
  tags: z.record(z.string()).optional().describe("Resource tags"),
};

const gatewaySchema: z.ZodType<ApplicationGateway> = z
  .object({
    ...resourceFields,
    properties: z
      .record(z.unknown())
      .optional()
      .describe("Properties of the application gateway"),
  })
  .strict() as unknown as z.ZodType<ApplicationGateway>;

const subscriptionSchema = z.object({ subscriptionId }).strict();
const subscriptionOptionalSchema = z.object({ subscriptionId: subscriptionId.optional() }).strict();
const groupSchema = z.object({ subscriptionId, resourceGroupName }).strict();
const gatewaySchemaInput = z.object({ subscriptionId, resourceGroupName, applicationGatewayName }).strict();

const backendHealthSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    applicationGatewayName,
    expand: z
      .string()
      .optional()
      .describe("Expands BackendAddressPool and BackendHttpSettings referenced in backend health"),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    applicationGatewayName,
    body: gatewaySchema.describe("Parameters supplied to the create or update operation"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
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
    return errorResult(parsed.error);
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
      name: "application_gateways_list_available_waf_rule_sets",
      description: "Lists all available web application firewall rule sets.",
      method: "GET",
      path: WAF_RULE_SETS_PATH,
      operationId: "ApplicationGateways_ListAvailableWafRuleSets",
      inputSchema: subscriptionOptionalSchema,
      handler: (input) =>
        run(
          subscriptionOptionalSchema,
          input,
          async (parsed): Promise<ApplicationGatewayAvailableWafRuleSetsResult> =>
            client.applicationGatewaysListAvailableWafRuleSets(parsed)
        ),
    },
    {
      name: "application_gateways_list_all",
      description: "Gets all the application gateways in a subscription.",
      method: "GET",
      path: SUBSCRIPTION_GATEWAYS_PATH,
      operationId: "ApplicationGateways_ListAll",
      inputSchema: subscriptionOptionalSchema,
      handler: (input) =>
        run(subscriptionOptionalSchema, input, async (parsed): Promise<ApplicationGatewayListResult> =>
          client.applicationGatewaysListAll(parsed)
        ),
    },
    {
      name: "application_gateways_list",
      description: "Lists all application gateways in a resource group.",
      method: "GET",
      path: GROUP_GATEWAYS_PATH,
      operationId: "ApplicationGateways_List",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed): Promise<ApplicationGatewayListResult> =>
          client.applicationGatewaysList(parsed)
        ),
    },
    {
      name: "application_gateways_delete",
      description: "Deletes the specified application gateway.",
      method: "DELETE",
      path: GATEWAY_ITEM_PATH,
      operationId: "ApplicationGateways_Delete",
      inputSchema: gatewaySchemaInput,
      handler: (input) =>
        run(gatewaySchemaInput, input, async (parsed): Promise<string> => {
          await client.applicationGatewaysDelete(parsed);
          return "deleted";
        }),
    },
    {
      name: "application_gateways_get",
      description: "Gets the specified application gateway.",
      method: "GET",
      path: GATEWAY_ITEM_PATH,
      operationId: "ApplicationGateways_Get",
      inputSchema: gatewaySchemaInput,
      handler: (input) =>
        run(gatewaySchemaInput, input, async (parsed): Promise<ApplicationGateway> =>
          client.applicationGatewaysGet(parsed)
        ),
    },
    {
      name: "application_gateways_create_or_update",
      description: "Creates or updates the specified application gateway.",
      method: "PUT",
      path: GATEWAY_ITEM_PATH,
      operationId: "ApplicationGateways_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<ApplicationGateway> =>
          client.applicationGatewaysCreateOrUpdate(parsed)
        ),
    },
    {
      name: "application_gateways_backend_health",
      description: "Gets the backend health of the specified application gateway in a resource group.",
      method: "POST",
      path: BACKEND_HEALTH_PATH,
      operationId: "ApplicationGateways_BackendHealth",
      inputSchema: backendHealthSchema,
      handler: (input) =>
        run(backendHealthSchema, input, async (parsed): Promise<ApplicationGatewayBackendHealth> =>
          client.applicationGatewaysBackendHealth(parsed)
        ),
    },
    {
      name: "application_gateways_start",
      description: "Starts the specified application gateway.",
      method: "POST",
      path: START_PATH,
      operationId: "ApplicationGateways_Start",
      inputSchema: gatewaySchemaInput,
      handler: (input) =>
        run(gatewaySchemaInput, input, async (parsed): Promise<string> => {
          await client.applicationGatewaysStart(parsed);
          return "started";
        }),
    },
    {
      name: "application_gateways_stop",
      description: "Stops the specified application gateway in a resource group.",
      method: "POST",
      path: STOP_PATH,
      operationId: "ApplicationGateways_Stop",
      inputSchema: gatewaySchemaInput,
      handler: (input) =>
        run(gatewaySchemaInput, input, async (parsed): Promise<string> => {
          await client.applicationGatewaysStop(parsed);
          return "stopped";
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

export type { ClientOptions, JsonObject };
