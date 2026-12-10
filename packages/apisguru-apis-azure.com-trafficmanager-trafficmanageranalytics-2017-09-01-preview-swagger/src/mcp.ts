import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DeleteOperationResult,
  type HeatMapModel,
  type TrafficManagerUserMetricsKeyModel,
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

/** Semantic MCP server exposing every operation of Traffic Manager analytics. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-trafficmanager-trafficmanageranalytics-2017-09-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const USER_METRICS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficManagerUserMetricsKeys";
const HEAT_MAP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/heatMaps/{heatMapType}";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Gets subscription credentials which uniquely identify Microsoft Azure subscription.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client Api Version, e.g. 2017-09-01-preview");

const baseShape = {
  subscriptionId: subscriptionIdSchema,
  apiVersion: apiVersionSchema,
};

const userMetricsSchema = z.object({ ...baseShape }).strict();

const viewportSchema = z
  .array(z.number())
  .min(2)
  .max(2)
  .optional()
  .describe("A latitude,longitude pair describing one corner of the rectangular viewport.");

const heatMapSchema = z
  .object({
    ...baseShape,
    resourceGroupName: z
      .string()
      .min(1)
      .describe("The name of the resource group containing the Traffic Manager endpoint."),
    profileName: z.string().min(1).describe("The name of the Traffic Manager profile."),
    heatMapType: z
      .enum(["default"])
      .describe("The type of HeatMap for the Traffic Manager profile."),
    topLeft: viewportSchema.describe(
      "The top left latitude,longitude pair of the rectangular viewport to query for."
    ),
    botRight: viewportSchema.describe(
      "The bottom right latitude,longitude pair of the rectangular viewport to query for."
    ),
  })
  .strict();

type UserMetricsInput = z.infer<typeof userMetricsSchema>;
type HeatMapInput = z.infer<typeof heatMapSchema>;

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
      name: "traffic_manager_user_metrics_keys_delete",
      description: `Delete a subscription-level key used for Real User Metrics collection from DELETE ${USER_METRICS_PATH}.`,
      method: "DELETE",
      path: USER_METRICS_PATH,
      operationId: "TrafficManagerUserMetricsKeys_Delete",
      inputSchema: userMetricsSchema,
      handler: (input) =>
        run(
          userMetricsSchema,
          input,
          async (parsed: UserMetricsInput): Promise<DeleteOperationResult | undefined> =>
            client.trafficManagerUserMetricsKeysDelete(parsed)
        ),
    },
    {
      name: "traffic_manager_user_metrics_keys_get",
      description: `Get the subscription-level key used for Real User Metrics collection from GET ${USER_METRICS_PATH}.`,
      method: "GET",
      path: USER_METRICS_PATH,
      operationId: "TrafficManagerUserMetricsKeys_Get",
      inputSchema: userMetricsSchema,
      handler: (input) =>
        run(
          userMetricsSchema,
          input,
          async (parsed: UserMetricsInput): Promise<TrafficManagerUserMetricsKeyModel> =>
            client.trafficManagerUserMetricsKeysGet(parsed)
        ),
    },
    {
      name: "traffic_manager_user_metrics_keys_create_or_update",
      description: `Create or update a subscription-level key used for Real User Metrics collection with PUT ${USER_METRICS_PATH}.`,
      method: "PUT",
      path: USER_METRICS_PATH,
      operationId: "TrafficManagerUserMetricsKeys_CreateOrUpdate",
      inputSchema: userMetricsSchema,
      handler: (input) =>
        run(
          userMetricsSchema,
          input,
          async (parsed: UserMetricsInput): Promise<TrafficManagerUserMetricsKeyModel> =>
            client.trafficManagerUserMetricsKeysCreateOrUpdate(parsed)
        ),
    },
    {
      name: "heat_map_get",
      description: `Gets latest heatmap for a Traffic Manager profile from GET ${HEAT_MAP_PATH}.`,
      method: "GET",
      path: HEAT_MAP_PATH,
      operationId: "HeatMap_Get",
      inputSchema: heatMapSchema,
      handler: (input) =>
        run(
          heatMapSchema,
          input,
          async (parsed: HeatMapInput): Promise<HeatMapModel> => client.heatMapGet(parsed)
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
