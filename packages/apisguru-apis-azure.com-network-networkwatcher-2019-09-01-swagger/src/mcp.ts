import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type JsonObject,
  type NetworkWatcher,
  type NetworkWatcherListResult,
  type PacketCapture,
  type PacketCaptureListResult,
  type PacketCaptureQueryStatusResult,
  type PacketCaptureResult,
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

/** Semantic MCP server exposing every operation of the Azure Network Watcher API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-networkwatcher-2019-09-01-swagger";
const SERVER_VERSION = "0.0.1";

const WATCHERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}";
const PACKET_CAPTURES_PATH = `${WATCHERS_PATH}/packetCaptures/{packetCaptureName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-09-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const networkWatcherNameSchema = z.string().min(1).describe("The name of the network watcher");

const packetCaptureNameSchema = z.string().min(1).describe("The name of the packet capture session");

const jsonObjectSchema = z
  .record(z.string(), z.unknown())
  .describe("Request body object as defined by the OpenAPI schema of the operation");

const listAllSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const watcherSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkWatcherName: networkWatcherNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const watcherWithBodySchema = watcherSchema
  .extend({ body: jsonObjectSchema })
  .strict();

const packetCaptureSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkWatcherName: networkWatcherNameSchema,
    packetCaptureName: packetCaptureNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const networkWatcherBodySchema = z
  .object({
    location: z.string().optional().describe("Resource location"),
    tags: z.record(z.string(), z.string()).optional().describe("Resource tags"),
    properties: z.record(z.string(), z.unknown()).optional().describe("The network watcher properties"),
  })
  .strict();

const watcherCreateSchema = watcherSchema
  .extend({ body: networkWatcherBodySchema })
  .strict();

const tagsSchema = z
  .object({
    tags: z.record(z.string(), z.string()).optional().describe("Resource tags"),
  })
  .strict();

const watcherUpdateSchema = watcherSchema.extend({ body: tagsSchema }).strict();

const packetCaptureFilterSchema = z
  .object({
    localIPAddress: z.string().optional(),
    localPort: z.string().optional(),
    protocol: z.enum(["TCP", "UDP", "Any"]).optional(),
    remoteIPAddress: z.string().optional(),
    remotePort: z.string().optional(),
  })
  .strict();

const packetCaptureCreateSchema = packetCaptureSchema
  .extend({
    body: z
      .object({
        properties: z
          .object({
            bytesToCapturePerPacket: z.number().int().nonnegative().optional(),
            filters: z.array(packetCaptureFilterSchema).optional(),
            storageLocation: z
              .object({
                filePath: z.string().optional(),
                storageId: z.string().optional(),
                storagePath: z.string().optional(),
              })
              .strict(),
            target: z.string().min(1).describe("The ID of the targeted resource, only VM is currently supported"),
            timeLimitInSeconds: z.number().int().positive().optional(),
            totalBytesPerSession: z.number().int().positive().optional(),
          })
          .strict(),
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
  const tools: McpTool[] = [
    {
      name: "network_watchers_list_all",
      description: "Gets all network watchers by subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers",
      operationId: "NetworkWatchers_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, (parsed): Promise<NetworkWatcherListResult> =>
          client.networkWatchersListAll({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "network_watchers_list",
      description: "Gets all network watchers by resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers",
      operationId: "NetworkWatchers_List",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, (parsed): Promise<NetworkWatcherListResult> =>
          client.networkWatchersList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "network_watchers_get",
      description: "Gets the specified network watcher by resource group.",
      method: "GET",
      path: WATCHERS_PATH,
      operationId: "NetworkWatchers_Get",
      inputSchema: watcherSchema,
      handler: (input) =>
        run(watcherSchema, input, (parsed): Promise<NetworkWatcher> =>
          client.networkWatchersGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkWatcherName: parsed.networkWatcherName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "network_watchers_create_or_update",
      description: "Creates or updates a network watcher in the specified resource group.",
      method: "PUT",
      path: WATCHERS_PATH,
      operationId: "NetworkWatchers_CreateOrUpdate",
      inputSchema: watcherCreateSchema,
      handler: (input) =>
        run(watcherCreateSchema, input, (parsed): Promise<NetworkWatcher> =>
          client.networkWatchersCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkWatcherName: parsed.networkWatcherName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as NetworkWatcher
          )
        ),
    },
    {
      name: "network_watchers_update_tags",
      description: "Updates a network watcher tags.",
      method: "PATCH",
      path: WATCHERS_PATH,
      operationId: "NetworkWatchers_UpdateTags",
      inputSchema: watcherUpdateSchema,
      handler: (input) =>
        run(watcherUpdateSchema, input, (parsed): Promise<NetworkWatcher> =>
          client.networkWatchersUpdateTags(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkWatcherName: parsed.networkWatcherName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as TagsObject
          )
        ),
    },
    {
      name: "network_watchers_delete",
      description: "Deletes the specified network watcher resource.",
      method: "DELETE",
      path: WATCHERS_PATH,
      operationId: "NetworkWatchers_Delete",
      inputSchema: watcherSchema,
      handler: (input) =>
        run(watcherSchema, input, async (parsed): Promise<undefined> => {
          await client.networkWatchersDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkWatcherName: parsed.networkWatcherName,
            apiVersion: parsed.apiVersion,
          });
          return undefined;
        }),
    },
    {
      name: "network_watchers_list_available_providers",
      description: "Lists all available internet service providers for a specified Azure region.",
      method: "POST",
      path: `${WATCHERS_PATH}/availableProvidersList`,
      operationId: "NetworkWatchers_ListAvailableProviders",
      inputSchema: watcherWithBodySchema,
      handler: (input) =>
        run(watcherWithBodySchema, input, (parsed): Promise<JsonObject> =>
          client.networkWatchersListAvailableProviders(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkWatcherName: parsed.networkWatcherName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "network_watchers_get_azure_reachability_report",
      description:
        "Gets the relative latency score for internet service providers from a specified location to Azure regions.",
      method: "POST",
      path: `${WATCHERS_PATH}/azureReachabilityReport`,
      operationId: "NetworkWatchers_GetAzureReachabilityReport",
      inputSchema: watcherWithBodySchema,
      handler: (input) =>
        run(watcherWithBodySchema, input, (parsed): Promise<JsonObject> =>
          client.networkWatchersGetAzureReachabilityReport(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkWatcherName: parsed.networkWatcherName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "network_watchers_set_flow_log_configuration",
      description: "Configures flow log and traffic analytics (optional) on a specified resource.",
      method: "POST",
      path: `${WATCHERS_PATH}/configureFlowLog`,
      operationId: "NetworkWatchers_SetFlowLogConfiguration",
      inputSchema: watcherWithBodySchema,
      handler: (input) =>
        run(watcherWithBodySchema, input, (parsed): Promise<JsonObject> =>
          client.networkWatchersSetFlowLogConfiguration(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkWatcherName: parsed.networkWatcherName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "network_watchers_check_connectivity",
      description:
        "Verifies the possibility of establishing a direct TCP connection from a virtual machine to a given endpoint.",
      method: "POST",
      path: `${WATCHERS_PATH}/connectivityCheck`,
      operationId: "NetworkWatchers_CheckConnectivity",
      inputSchema: watcherWithBodySchema,
      handler: (input) =>
        run(watcherWithBodySchema, input, (parsed): Promise<JsonObject> =>
          client.networkWatchersCheckConnectivity(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkWatcherName: parsed.networkWatcherName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "network_watchers_verify_ip_flow",
      description: "Verify IP flow from the specified VM to a location given the currently configured NSG rules.",
      method: "POST",
      path: `${WATCHERS_PATH}/ipFlowVerify`,
      operationId: "NetworkWatchers_VerifyIPFlow",
      inputSchema: watcherWithBodySchema,
      handler: (input) =>
        run(watcherWithBodySchema, input, (parsed): Promise<JsonObject> =>
          client.networkWatchersVerifyIPFlow(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkWatcherName: parsed.networkWatcherName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "network_watchers_get_network_configuration_diagnostic",
      description:
        "Gets Network Configuration Diagnostic data to help customers understand and debug network behavior.",
      method: "POST",
      path: `${WATCHERS_PATH}/networkConfigurationDiagnostic`,
      operationId: "NetworkWatchers_GetNetworkConfigurationDiagnostic",
      inputSchema: watcherWithBodySchema,
      handler: (input) =>
        run(watcherWithBodySchema, input, (parsed): Promise<JsonObject> =>
          client.networkWatchersGetNetworkConfigurationDiagnostic(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkWatcherName: parsed.networkWatcherName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "network_watchers_get_next_hop",
      description: "Gets the next hop from the specified VM.",
      method: "POST",
      path: `${WATCHERS_PATH}/nextHop`,
      operationId: "NetworkWatchers_GetNextHop",
      inputSchema: watcherWithBodySchema,
      handler: (input) =>
        run(watcherWithBodySchema, input, (parsed): Promise<JsonObject> =>
          client.networkWatchersGetNextHop(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkWatcherName: parsed.networkWatcherName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "packet_captures_list",
      description: "Lists all packet capture sessions within the specified resource group.",
      method: "GET",
      path: `${WATCHERS_PATH}/packetCaptures`,
      operationId: "PacketCaptures_List",
      inputSchema: watcherSchema,
      handler: (input) =>
        run(watcherSchema, input, (parsed): Promise<PacketCaptureListResult> =>
          client.packetCapturesList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkWatcherName: parsed.networkWatcherName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "packet_captures_get",
      description: "Gets a packet capture session by name.",
      method: "GET",
      path: PACKET_CAPTURES_PATH,
      operationId: "PacketCaptures_Get",
      inputSchema: packetCaptureSchema,
      handler: (input) =>
        run(packetCaptureSchema, input, (parsed): Promise<PacketCaptureResult> =>
          client.packetCapturesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkWatcherName: parsed.networkWatcherName,
            packetCaptureName: parsed.packetCaptureName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "packet_captures_create",
      description: "Create and start a packet capture on the specified VM.",
      method: "PUT",
      path: PACKET_CAPTURES_PATH,
      operationId: "PacketCaptures_Create",
      inputSchema: packetCaptureCreateSchema,
      handler: (input) =>
        run(packetCaptureCreateSchema, input, (parsed): Promise<PacketCaptureResult> =>
          client.packetCapturesCreate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkWatcherName: parsed.networkWatcherName,
              packetCaptureName: parsed.packetCaptureName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as PacketCapture
          )
        ),
    },
    {
      name: "packet_captures_delete",
      description: "Deletes the specified packet capture session.",
      method: "DELETE",
      path: PACKET_CAPTURES_PATH,
      operationId: "PacketCaptures_Delete",
      inputSchema: packetCaptureSchema,
      handler: (input) =>
        run(packetCaptureSchema, input, async (parsed): Promise<undefined> => {
          await client.packetCapturesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkWatcherName: parsed.networkWatcherName,
            packetCaptureName: parsed.packetCaptureName,
            apiVersion: parsed.apiVersion,
          });
          return undefined;
        }),
    },
    {
      name: "packet_captures_get_status",
      description: "Query the status of a running packet capture session.",
      method: "POST",
      path: `${PACKET_CAPTURES_PATH}/queryStatus`,
      operationId: "PacketCaptures_GetStatus",
      inputSchema: packetCaptureSchema,
      handler: (input) =>
        run(packetCaptureSchema, input, (parsed): Promise<PacketCaptureQueryStatusResult> =>
          client.packetCapturesGetStatus({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkWatcherName: parsed.networkWatcherName,
            packetCaptureName: parsed.packetCaptureName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "packet_captures_stop",
      description: "Stops a specified packet capture session.",
      method: "POST",
      path: `${PACKET_CAPTURES_PATH}/stop`,
      operationId: "PacketCaptures_Stop",
      inputSchema: packetCaptureSchema,
      handler: (input) =>
        run(packetCaptureSchema, input, async (parsed): Promise<undefined> => {
          await client.packetCapturesStop({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkWatcherName: parsed.networkWatcherName,
            packetCaptureName: parsed.packetCaptureName,
            apiVersion: parsed.apiVersion,
          });
          return undefined;
        }),
    },
    {
      name: "network_watchers_get_flow_log_status",
      description: "Queries status of flow log and traffic analytics (optional) on a specified resource.",
      method: "POST",
      path: `${WATCHERS_PATH}/queryFlowLogStatus`,
      operationId: "NetworkWatchers_GetFlowLogStatus",
      inputSchema: watcherWithBodySchema,
      handler: (input) =>
        run(watcherWithBodySchema, input, (parsed): Promise<JsonObject> =>
          client.networkWatchersGetFlowLogStatus(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkWatcherName: parsed.networkWatcherName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "network_watchers_get_troubleshooting_result",
      description: "Get the last completed troubleshooting result on a specified resource.",
      method: "POST",
      path: `${WATCHERS_PATH}/queryTroubleshootResult`,
      operationId: "NetworkWatchers_GetTroubleshootingResult",
      inputSchema: watcherWithBodySchema,
      handler: (input) =>
        run(watcherWithBodySchema, input, (parsed): Promise<JsonObject> =>
          client.networkWatchersGetTroubleshootingResult(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkWatcherName: parsed.networkWatcherName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "network_watchers_get_vm_security_rules",
      description: "Gets the configured and effective security group rules on the specified VM.",
      method: "POST",
      path: `${WATCHERS_PATH}/securityGroupView`,
      operationId: "NetworkWatchers_GetVMSecurityRules",
      inputSchema: watcherWithBodySchema,
      handler: (input) =>
        run(watcherWithBodySchema, input, (parsed): Promise<JsonObject> =>
          client.networkWatchersGetVMSecurityRules(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkWatcherName: parsed.networkWatcherName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "network_watchers_get_topology",
      description: "Gets the current network topology by resource group.",
      method: "POST",
      path: `${WATCHERS_PATH}/topology`,
      operationId: "NetworkWatchers_GetTopology",
      inputSchema: watcherWithBodySchema,
      handler: (input) =>
        run(watcherWithBodySchema, input, (parsed): Promise<JsonObject> =>
          client.networkWatchersGetTopology(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkWatcherName: parsed.networkWatcherName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "network_watchers_get_troubleshooting",
      description: "Initiate troubleshooting on a specified resource.",
      method: "POST",
      path: `${WATCHERS_PATH}/troubleshoot`,
      operationId: "NetworkWatchers_GetTroubleshooting",
      inputSchema: watcherWithBodySchema,
      handler: (input) =>
        run(watcherWithBodySchema, input, (parsed): Promise<JsonObject> =>
          client.networkWatchersGetTroubleshooting(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkWatcherName: parsed.networkWatcherName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
  ];
  return tools;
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
