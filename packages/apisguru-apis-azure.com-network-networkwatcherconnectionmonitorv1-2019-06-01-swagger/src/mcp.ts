import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ConnectionMonitor,
  type ConnectionMonitorListResult,
  type ConnectionMonitorQueryResult,
  type ConnectionMonitorResult,
  type MonitorRef,
  type TagsObject,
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

/** Semantic MCP server exposing every operation of the Connection Monitor API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-networkwatcherconnectionmonitorv1-2019-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const MONITORS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors";
const MONITOR = `${MONITORS}/{connectionMonitorName}`;

const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; defaults to the client subscription");
const resourceGroupName = z.string().min(1).describe("Resource group containing the Network Watcher");
const networkWatcherName = z.string().min(1).describe("Name of the Network Watcher resource");
const connectionMonitorName = z.string().min(1).describe("Name of the connection monitor");

const refFields = {
  subscriptionId,
  resourceGroupName,
  networkWatcherName,
};

const monitorRefFields = {
  ...refFields,
  connectionMonitorName,
};

const sourceSchema = z
  .object({
    resourceId: z.string().min(1).describe("Resource id used as the source"),
    port: z.number().int().min(0).optional().describe("Source port"),
  })
  .strict();

const destinationSchema = z
  .object({
    address: z.string().min(1).optional().describe("Destination IP address or domain name"),
    port: z.number().int().min(0).optional().describe("Destination port"),
    resourceId: z.string().min(1).optional().describe("Destination resource id"),
  })
  .strict();

const parametersSchema = z
  .object({
    autoStart: z.boolean().optional().describe("Start monitoring automatically once created"),
    destination: destinationSchema.optional().describe("Connection monitor destination"),
    monitoringIntervalInSeconds: z.number().int().min(0).optional().describe("Monitoring interval in seconds"),
    source: sourceSchema.optional().describe("Connection monitor source"),
  })
  .strict();

const connectionMonitorSchema = z
  .object({
    location: z.string().min(1).optional().describe("Connection monitor location"),
    properties: parametersSchema.describe("Connection monitor parameters"),
    tags: z.record(z.string()).optional().describe("Connection monitor tags"),
  })
  .strict();

const tagsSchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags"),
  })
  .strict();

const listSchema = z.object({ ...refFields }).strict();
const getSchema = z.object({ ...monitorRefFields }).strict();
const deleteSchema = z.object({ ...monitorRefFields }).strict();
const createSchema = z.object({ ...monitorRefFields, body: connectionMonitorSchema }).strict();
const tagsUpdateSchema = z.object({ ...monitorRefFields, body: tagsSchema }).strict();
const querySchema = z.object({ ...monitorRefFields }).strict();
const startSchema = z.object({ ...monitorRefFields }).strict();
const stopSchema = z.object({ ...monitorRefFields }).strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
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

function toRef(parsed: {
  subscriptionId?: string;
  resourceGroupName: string;
  networkWatcherName: string;
  connectionMonitorName?: string;
}): MonitorRef {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    networkWatcherName: parsed.networkWatcherName,
    connectionMonitorName: parsed.connectionMonitorName,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "connection_monitors_list",
      description: `Lists all connection monitors for the specified Network Watcher (GET ${MONITORS}).`,
      method: "GET",
      path: MONITORS,
      operationId: "ConnectionMonitors_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ConnectionMonitorListResult> =>
          client.listConnectionMonitors(toRef(parsed))
        ),
    },
    {
      name: "connection_monitors_delete",
      description: `Deletes the specified connection monitor (DELETE ${MONITOR}).`,
      method: "DELETE",
      path: MONITOR,
      operationId: "ConnectionMonitors_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<void> => client.deleteConnectionMonitor(toRef(parsed))),
    },
    {
      name: "connection_monitors_get",
      description: `Gets a connection monitor by name (GET ${MONITOR}).`,
      method: "GET",
      path: MONITOR,
      operationId: "ConnectionMonitors_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<ConnectionMonitorResult> =>
          client.getConnectionMonitor(toRef(parsed))
        ),
    },
    {
      name: "connection_monitors_update_tags",
      description: `Update tags of the specified connection monitor (PATCH ${MONITOR}).`,
      method: "PATCH",
      path: MONITOR,
      operationId: "ConnectionMonitors_UpdateTags",
      inputSchema: tagsUpdateSchema,
      handler: (input) =>
        run(tagsUpdateSchema, input, async (parsed): Promise<ConnectionMonitorResult> =>
          client.updateConnectionMonitorTags(toRef(parsed), parsed.body as TagsObject)
        ),
    },
    {
      name: "connection_monitors_create_or_update",
      description: `Create or update a connection monitor (PUT ${MONITOR}).`,
      method: "PUT",
      path: MONITOR,
      operationId: "ConnectionMonitors_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<ConnectionMonitorResult> =>
          client.createOrUpdateConnectionMonitor(toRef(parsed), parsed.body as ConnectionMonitor)
        ),
    },
    {
      name: "connection_monitors_query",
      description: `Query a snapshot of the most recent connection states (POST ${MONITOR}/query).`,
      method: "POST",
      path: `${MONITOR}/query`,
      operationId: "ConnectionMonitors_Query",
      inputSchema: querySchema,
      handler: (input) =>
        run(querySchema, input, async (parsed): Promise<ConnectionMonitorQueryResult> =>
          client.queryConnectionMonitor(toRef(parsed))
        ),
    },
    {
      name: "connection_monitors_start",
      description: `Starts the specified connection monitor (POST ${MONITOR}/start).`,
      method: "POST",
      path: `${MONITOR}/start`,
      operationId: "ConnectionMonitors_Start",
      inputSchema: startSchema,
      handler: (input) =>
        run(startSchema, input, async (parsed): Promise<void> => client.startConnectionMonitor(toRef(parsed))),
    },
    {
      name: "connection_monitors_stop",
      description: `Stops the specified connection monitor (POST ${MONITOR}/stop).`,
      method: "POST",
      path: `${MONITOR}/stop`,
      operationId: "ConnectionMonitors_Stop",
      inputSchema: stopSchema,
      handler: (input) =>
        run(stopSchema, input, async (parsed): Promise<void> => client.stopConnectionMonitor(toRef(parsed))),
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
