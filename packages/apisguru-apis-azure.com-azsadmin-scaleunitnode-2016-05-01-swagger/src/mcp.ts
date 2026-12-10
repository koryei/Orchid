import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BareMetalNodeDescription,
  type ClientOptions,
  type ScaleUnitNode,
  type ScaleUnitNodeList,
  type ScaleUnitNodesActionParams,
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

/** Semantic MCP server exposing every operation of the Scale Unit Node API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-scaleunitnode-2016-05-01-swagger";
const SERVER_VERSION = "2016.5.1";

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/scaleUnitNodes";
const NODE_PATH = `${COLLECTION_PATH}/{scaleUnitNode}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Subscription credentials that uniquely identify the Azure subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Name of the resource group.");
const locationSchema = z.string().min(1).optional().describe("Location of the resource.");
const scaleUnitNodeSchema = z.string().min(1).describe("Name of the scale unit node.");
const apiVersionSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}(?:-preview)?$/)
  .optional()
  .describe("Client API version, e.g. 2016-05-01");

const pathFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  location: locationSchema,
};

const nodeFields = {
  ...pathFields,
  scaleUnitNode: scaleUnitNodeSchema,
  apiVersion: apiVersionSchema,
};

const listSchema = z
  .object({
    ...pathFields,
    apiVersion: apiVersionSchema,
    filter: z.string().optional().describe("OData filter parameter."),
  })
  .strict();

const getSchema = z.object(nodeFields).strict();

const actionSchema = z.object(nodeFields).strict();

const bareMetalNodeDescriptionSchema = z
  .object({
    biosVersion: z.string().optional().describe("BIOS version of the physical machine."),
    bmcIpv4Address: z.string().optional().describe("BMC address of the physical machine."),
    clusterName: z.string().optional().describe("Name of the cluster."),
    computerName: z.string().optional().describe("Name of the computer."),
    macAddress: z.string().optional().describe("MAC address of the bare metal node."),
    model: z.string().optional().describe("Model of the physical machine."),
    serialNumber: z.string().optional().describe("Serial number of the physical machine."),
    vendor: z.string().optional().describe("Vendor of the physical machine."),
  })
  .strict();

const repairSchema = z
  .object({
    ...nodeFields,
    body: bareMetalNodeDescriptionSchema.describe("Description of a node."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: JSON.stringify({ ok: true }) }] };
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

function nodeParams(parsed: {
  subscriptionId?: string;
  resourceGroupName?: string;
  location?: string;
  scaleUnitNode: string;
  apiVersion?: string;
}): ScaleUnitNodesActionParams {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    location: parsed.location,
    scaleUnitNode: parsed.scaleUnitNode,
    apiVersion: parsed.apiVersion,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const action = (
    name: string,
    suffix: string,
    description: string,
    call: (params: ScaleUnitNodesActionParams) => Promise<void>
  ): McpTool => ({
    name,
    description: `${description} via POST ${NODE_PATH}/${suffix}.`,
    method: "POST",
    path: `${NODE_PATH}/${suffix}`,
    operationId: `ScaleUnitNodes_${suffix}`,
    inputSchema: actionSchema,
    handler: (input) =>
      run(actionSchema, input, async (parsed): Promise<void> => {
        await call(nodeParams(parsed));
      }),
  });

  return [
    {
      name: "scale_unit_nodes_list",
      description: `Returns a list of all scale unit nodes in a location via GET ${COLLECTION_PATH}.`,
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "ScaleUnitNodes_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ScaleUnitNodeList> =>
          client.scaleUnitNodesList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            location: parsed.location,
            apiVersion: parsed.apiVersion,
            filter: parsed.filter,
          })
        ),
    },
    {
      name: "scale_unit_nodes_get",
      description: `Returns the requested scale unit node via GET ${NODE_PATH}.`,
      method: "GET",
      path: NODE_PATH,
      operationId: "ScaleUnitNodes_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<ScaleUnitNode> =>
          client.scaleUnitNodesGet(nodeParams(parsed))
        ),
    },
    action("scale_unit_nodes_power_off", "PowerOff", "Powers off a scale unit node", (params) =>
      client.scaleUnitNodesPowerOff(params)
    ),
    action("scale_unit_nodes_power_on", "PowerOn", "Powers on a scale unit node", (params) =>
      client.scaleUnitNodesPowerOn(params)
    ),
    action("scale_unit_nodes_shutdown", "Shutdown", "Shuts down a scale unit node", (params) =>
      client.scaleUnitNodesShutdown(params)
    ),
    action(
      "scale_unit_nodes_start_maintenance_mode",
      "StartMaintenanceMode",
      "Starts maintenance mode for a scale unit node",
      (params) => client.scaleUnitNodesStartMaintenanceMode(params)
    ),
    action(
      "scale_unit_nodes_stop_maintenance_mode",
      "StopMaintenanceMode",
      "Stops maintenance mode for a scale unit node",
      (params) => client.scaleUnitNodesStopMaintenanceMode(params)
    ),
    {
      name: "scale_unit_nodes_repair",
      description: `Repairs a node of the cluster via POST ${NODE_PATH}/Repair.`,
      method: "POST",
      path: `${NODE_PATH}/Repair`,
      operationId: "ScaleUnitNodes_Repair",
      inputSchema: repairSchema,
      handler: (input) =>
        run(repairSchema, input, async (parsed): Promise<void> => {
          const body: BareMetalNodeDescription = parsed.body;
          await client.scaleUnitNodesRepair({ ...nodeParams(parsed), body });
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
