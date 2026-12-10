import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ConnectivityInformation,
  type FlowLogInformation,
  type NetworkWatcher,
  type NetworkWatcherListResult,
  type NextHopResult,
  type PacketCaptureQueryStatusResult,
  type PacketCaptureResult,
  type SecurityGroupViewResult,
  type Topology,
  type TroubleshootingResult,
  type VerificationIPFlowResult,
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

/** Semantic MCP server exposing every Network Watcher operation. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-networkwatcher-2017-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const WATCHERS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers";
const WATCHER = `${WATCHERS}/{networkWatcherName}`;
const CAPTURE = `${WATCHER}/packetCaptures/{packetCaptureName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2017-06-01");
const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");
const watcherNameSchema = z.string().min(1).describe("The name of the network watcher");
const captureNameSchema = z.string().min(1).describe("The name of the packet capture session");

const subscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema }).strict();
const groupSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema, apiVersion: apiVersionSchema })
  .strict();
const watcherSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkWatcherName: watcherNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();
const captureSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkWatcherName: watcherNameSchema,
    packetCaptureName: captureNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const jsonBody = z.record(z.unknown()).describe("Azure ARM request body (JSON object)");
const watcherBody = jsonBody.describe("Parameters that define the network watcher resource");
const flowLogInfoSchema = z
  .object({
    targetResourceId: z.string().min(1).describe("The ID of the resource to configure for flow logging"),
    properties: z
      .object({
        storageId: z.string().min(1).describe("ID of the storage account used to store the flow log"),
        enabled: z.boolean().describe("Flag to enable/disable flow logging"),
        retentionPolicy: z
          .object({ days: z.number().int().optional(), enabled: z.boolean().optional() })
          .strict()
          .optional(),
      })
      .strict(),
  })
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
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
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
      name: "network_watchers_list_all",
      description: "Gets all network watchers by subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers",
      operationId: "NetworkWatchers_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (p): Promise<NetworkWatcherListResult> =>
            client.networkWatchersListAll({ subscriptionId: p.subscriptionId, apiVersion: p.apiVersion })
        ),
    },
    {
      name: "network_watchers_list",
      description: "Gets all network watchers by resource group.",
      method: "GET",
      path: WATCHERS,
      operationId: "NetworkWatchers_List",
      inputSchema: groupSchema,
      handler: (input) =>
        run(
          groupSchema,
          input,
          async (p): Promise<NetworkWatcherListResult> =>
            client.networkWatchersList({
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              apiVersion: p.apiVersion,
            })
        ),
    },
    {
      name: "network_watchers_get",
      description: "Gets the specified network watcher by resource group.",
      method: "GET",
      path: WATCHER,
      operationId: "NetworkWatchers_Get",
      inputSchema: watcherSchema,
      handler: (input) =>
        run(
          watcherSchema,
          input,
          async (p): Promise<NetworkWatcher> =>
            client.networkWatchersGet({
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              networkWatcherName: p.networkWatcherName,
              apiVersion: p.apiVersion,
            })
        ),
    },
    {
      name: "network_watchers_create_or_update",
      description: "Creates or updates a network watcher in the specified resource group.",
      method: "PUT",
      path: WATCHER,
      operationId: "NetworkWatchers_CreateOrUpdate",
      inputSchema: watcherSchema.extend({ body: watcherBody }),
      handler: (input) =>
        run(
          watcherSchema.extend({ body: watcherBody }),
          input,
          async (p): Promise<NetworkWatcher> =>
            client.networkWatchersCreateOrUpdate(
              {
                subscriptionId: p.subscriptionId,
                resourceGroupName: p.resourceGroupName,
                networkWatcherName: p.networkWatcherName,
                apiVersion: p.apiVersion,
              },
              p.body as NetworkWatcher
            )
        ),
    },
    {
      name: "network_watchers_delete",
      description: "Deletes the specified network watcher resource.",
      method: "DELETE",
      path: WATCHER,
      operationId: "NetworkWatchers_Delete",
      inputSchema: watcherSchema,
      handler: (input) =>
        run(
          watcherSchema,
          input,
          async (p): Promise<void> =>
            client.networkWatchersDelete({
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              networkWatcherName: p.networkWatcherName,
              apiVersion: p.apiVersion,
            })
        ),
    },
    {
      name: "network_watchers_set_flow_log_configuration",
      description: "Configures flow log on a specified resource.",
      method: "POST",
      path: `${WATCHER}/configureFlowLog`,
      operationId: "NetworkWatchers_SetFlowLogConfiguration",
      inputSchema: watcherSchema.extend({ body: flowLogInfoSchema }),
      handler: (input) =>
        run(
          watcherSchema.extend({ body: flowLogInfoSchema }),
          input,
          async (p): Promise<FlowLogInformation> =>
            client.networkWatchersSetFlowLogConfiguration(
              {
                subscriptionId: p.subscriptionId,
                resourceGroupName: p.resourceGroupName,
                networkWatcherName: p.networkWatcherName,
                apiVersion: p.apiVersion,
              },
              p.body
            )
        ),
    },
    {
      name: "network_watchers_check_connectivity",
      description:
        "Verifies the possibility of establishing a direct TCP connection from a virtual machine to a given endpoint.",
      method: "POST",
      path: `${WATCHER}/connectivityCheck`,
      operationId: "NetworkWatchers_CheckConnectivity",
      inputSchema: watcherSchema.extend({ body: jsonBody }),
      handler: (input) =>
        run(
          watcherSchema.extend({ body: jsonBody }),
          input,
          async (p): Promise<ConnectivityInformation> =>
            client.networkWatchersCheckConnectivity(
              {
                subscriptionId: p.subscriptionId,
                resourceGroupName: p.resourceGroupName,
                networkWatcherName: p.networkWatcherName,
                apiVersion: p.apiVersion,
              },
              p.body as { destination: { address?: string }; source: { resourceId: string } }
            )
        ),
    },
    {
      name: "network_watchers_verify_ip_flow",
      description: "Verify IP flow from the specified VM to a location given the currently configured NSG rules.",
      method: "POST",
      path: `${WATCHER}/ipFlowVerify`,
      operationId: "NetworkWatchers_VerifyIPFlow",
      inputSchema: watcherSchema.extend({ body: jsonBody }),
      handler: (input) =>
        run(
          watcherSchema.extend({ body: jsonBody }),
          input,
          async (p): Promise<VerificationIPFlowResult> =>
            client.networkWatchersVerifyIPFlow(
              {
                subscriptionId: p.subscriptionId,
                resourceGroupName: p.resourceGroupName,
                networkWatcherName: p.networkWatcherName,
                apiVersion: p.apiVersion,
              },
              p.body as {
                direction: "Inbound" | "Outbound";
                protocol: "TCP" | "UDP";
                localPort: string;
                remotePort: string;
                localIPAddress: string;
                remoteIPAddress: string;
                targetResourceId: string;
              }
            )
        ),
    },
    {
      name: "network_watchers_get_next_hop",
      description: "Gets the next hop from the specified VM.",
      method: "POST",
      path: `${WATCHER}/nextHop`,
      operationId: "NetworkWatchers_GetNextHop",
      inputSchema: watcherSchema.extend({ body: jsonBody }),
      handler: (input) =>
        run(
          watcherSchema.extend({ body: jsonBody }),
          input,
          async (p): Promise<NextHopResult> =>
            client.networkWatchersGetNextHop(
              {
                subscriptionId: p.subscriptionId,
                resourceGroupName: p.resourceGroupName,
                networkWatcherName: p.networkWatcherName,
                apiVersion: p.apiVersion,
              },
              p.body as { targetResourceId: string; sourceIPAddress: string; destinationIPAddress: string }
            )
        ),
    },
    {
      name: "packet_captures_list",
      description: "Lists all packet capture sessions within the specified resource group.",
      method: "GET",
      path: `${WATCHER}/packetCaptures`,
      operationId: "PacketCaptures_List",
      inputSchema: watcherSchema,
      handler: (input) =>
        run(
          watcherSchema,
          input,
          async (p): Promise<{ value?: PacketCaptureResult[] }> =>
            client.packetCapturesList({
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              networkWatcherName: p.networkWatcherName,
              apiVersion: p.apiVersion,
            })
        ),
    },
    {
      name: "packet_captures_get",
      description: "Gets a packet capture session by name.",
      method: "GET",
      path: CAPTURE,
      operationId: "PacketCaptures_Get",
      inputSchema: captureSchema,
      handler: (input) =>
        run(
          captureSchema,
          input,
          async (p): Promise<PacketCaptureResult> =>
            client.packetCapturesGet({
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              networkWatcherName: p.networkWatcherName,
              packetCaptureName: p.packetCaptureName,
              apiVersion: p.apiVersion,
            })
        ),
    },
    {
      name: "packet_captures_create",
      description: "Create and start a packet capture on the specified VM.",
      method: "PUT",
      path: CAPTURE,
      operationId: "PacketCaptures_Create",
      inputSchema: captureSchema.extend({ body: jsonBody }),
      handler: (input) =>
        run(
          captureSchema.extend({ body: jsonBody }),
          input,
          async (p): Promise<PacketCaptureResult> =>
            client.packetCapturesCreate(
              {
                subscriptionId: p.subscriptionId,
                resourceGroupName: p.resourceGroupName,
                networkWatcherName: p.networkWatcherName,
                packetCaptureName: p.packetCaptureName,
                apiVersion: p.apiVersion,
              },
              p.body as { properties: { target: string; storageLocation: Record<string, string> } }
            )
        ),
    },
    {
      name: "packet_captures_delete",
      description: "Deletes the specified packet capture session.",
      method: "DELETE",
      path: CAPTURE,
      operationId: "PacketCaptures_Delete",
      inputSchema: captureSchema,
      handler: (input) =>
        run(
          captureSchema,
          input,
          async (p): Promise<void> =>
            client.packetCapturesDelete({
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              networkWatcherName: p.networkWatcherName,
              packetCaptureName: p.packetCaptureName,
              apiVersion: p.apiVersion,
            })
        ),
    },
    {
      name: "packet_captures_get_status",
      description: "Query the status of a running packet capture session.",
      method: "POST",
      path: `${CAPTURE}/queryStatus`,
      operationId: "PacketCaptures_GetStatus",
      inputSchema: captureSchema,
      handler: (input) =>
        run(
          captureSchema,
          input,
          async (p): Promise<PacketCaptureQueryStatusResult> =>
            client.packetCapturesGetStatus({
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              networkWatcherName: p.networkWatcherName,
              packetCaptureName: p.packetCaptureName,
              apiVersion: p.apiVersion,
            })
        ),
    },
    {
      name: "packet_captures_stop",
      description: "Stops a specified packet capture session.",
      method: "POST",
      path: `${CAPTURE}/stop`,
      operationId: "PacketCaptures_Stop",
      inputSchema: captureSchema,
      handler: (input) =>
        run(
          captureSchema,
          input,
          async (p): Promise<void> =>
            client.packetCapturesStop({
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              networkWatcherName: p.networkWatcherName,
              packetCaptureName: p.packetCaptureName,
              apiVersion: p.apiVersion,
            })
        ),
    },
    {
      name: "network_watchers_get_flow_log_status",
      description: "Queries status of flow log on a specified resource.",
      method: "POST",
      path: `${WATCHER}/queryFlowLogStatus`,
      operationId: "NetworkWatchers_GetFlowLogStatus",
      inputSchema: watcherSchema.extend({ body: z.object({ targetResourceId: z.string().min(1) }).strict() }),
      handler: (input) =>
        run(
          watcherSchema.extend({ body: z.object({ targetResourceId: z.string().min(1) }).strict() }),
          input,
          async (p): Promise<FlowLogInformation> =>
            client.networkWatchersGetFlowLogStatus(
              {
                subscriptionId: p.subscriptionId,
                resourceGroupName: p.resourceGroupName,
                networkWatcherName: p.networkWatcherName,
                apiVersion: p.apiVersion,
              },
              p.body
            )
        ),
    },
    {
      name: "network_watchers_get_troubleshooting_result",
      description: "Get the last completed troubleshooting result on a specified resource.",
      method: "POST",
      path: `${WATCHER}/queryTroubleshootResult`,
      operationId: "NetworkWatchers_GetTroubleshootingResult",
      inputSchema: watcherSchema.extend({ body: z.object({ targetResourceId: z.string().min(1) }).strict() }),
      handler: (input) =>
        run(
          watcherSchema.extend({ body: z.object({ targetResourceId: z.string().min(1) }).strict() }),
          input,
          async (p): Promise<TroubleshootingResult> =>
            client.networkWatchersGetTroubleshootingResult(
              {
                subscriptionId: p.subscriptionId,
                resourceGroupName: p.resourceGroupName,
                networkWatcherName: p.networkWatcherName,
                apiVersion: p.apiVersion,
              },
              p.body
            )
        ),
    },
    {
      name: "network_watchers_get_vm_security_rules",
      description: "Gets the configured and effective security group rules on the specified VM.",
      method: "POST",
      path: `${WATCHER}/securityGroupView`,
      operationId: "NetworkWatchers_GetVMSecurityRules",
      inputSchema: watcherSchema.extend({ body: z.object({ targetResourceId: z.string().min(1) }).strict() }),
      handler: (input) =>
        run(
          watcherSchema.extend({ body: z.object({ targetResourceId: z.string().min(1) }).strict() }),
          input,
          async (p): Promise<SecurityGroupViewResult> =>
            client.networkWatchersGetVMSecurityRules(
              {
                subscriptionId: p.subscriptionId,
                resourceGroupName: p.resourceGroupName,
                networkWatcherName: p.networkWatcherName,
                apiVersion: p.apiVersion,
              },
              p.body
            )
        ),
    },
    {
      name: "network_watchers_get_topology",
      description: "Gets the current network topology by resource group.",
      method: "POST",
      path: `${WATCHER}/topology`,
      operationId: "NetworkWatchers_GetTopology",
      inputSchema: watcherSchema.extend({
        body: z.object({ targetResourceGroupName: z.string().min(1) }).strict(),
      }),
      handler: (input) =>
        run(
          watcherSchema.extend({ body: z.object({ targetResourceGroupName: z.string().min(1) }).strict() }),
          input,
          async (p): Promise<Topology> =>
            client.networkWatchersGetTopology(
              {
                subscriptionId: p.subscriptionId,
                resourceGroupName: p.resourceGroupName,
                networkWatcherName: p.networkWatcherName,
                apiVersion: p.apiVersion,
              },
              p.body
            )
        ),
    },
    {
      name: "network_watchers_get_troubleshooting",
      description: "Initiate troubleshooting on a specified resource.",
      method: "POST",
      path: `${WATCHER}/troubleshoot`,
      operationId: "NetworkWatchers_GetTroubleshooting",
      inputSchema: watcherSchema.extend({
        body: z
          .object({
            targetResourceId: z.string().min(1),
            properties: z.object({ storageId: z.string().min(1), storagePath: z.string().min(1) }).strict(),
          })
          .strict(),
      }),
      handler: (input) =>
        run(
          watcherSchema.extend({
            body: z
              .object({
                targetResourceId: z.string().min(1),
                properties: z.object({ storageId: z.string().min(1), storagePath: z.string().min(1) }).strict(),
              })
              .strict(),
          }),
          input,
          async (p): Promise<TroubleshootingResult> =>
            client.networkWatchersGetTroubleshooting(
              {
                subscriptionId: p.subscriptionId,
                resourceGroupName: p.resourceGroupName,
                networkWatcherName: p.networkWatcherName,
                apiVersion: p.apiVersion,
              },
              p.body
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

export type { ClientOptions };
