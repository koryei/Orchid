import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type FlowLogInformation,
  type NetworkWatcher,
  type NetworkWatcherListResult,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-networkwatcher-2018-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-06-01");
const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");
const networkWatcherNameSchema = z.string().min(1).describe("The name of the network watcher");
const connectionMonitorNameSchema = z.string().min(1).describe("The name of the connection monitor");
const packetCaptureNameSchema = z.string().min(1).describe("The name of the packet capture session");

const subscriptionShape = { subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema };
const resourceGroupShape = { ...subscriptionShape, resourceGroupName: resourceGroupNameSchema };
const watcherShape = { ...resourceGroupShape, networkWatcherName: networkWatcherNameSchema };
const connectionMonitorShape = { ...watcherShape, connectionMonitorName: connectionMonitorNameSchema };
const packetCaptureShape = { ...watcherShape, packetCaptureName: packetCaptureNameSchema };

const subscriptionScope = z.object({ ...subscriptionShape }).strict();
const resourceGroupScope = z.object({ ...resourceGroupShape }).strict();
const watcherScope = z.object({ ...watcherShape }).strict();
const connectionMonitorScope = z.object({ ...connectionMonitorShape }).strict();
const packetCaptureScope = z.object({ ...packetCaptureShape }).strict();

const watcherBodySchema = z
  .object({
    location: z.string().optional(),
    tags: z.record(z.string(), z.string()).optional(),
    properties: z
      .object({ provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional() })
      .strict()
      .optional(),
    etag: z.string().optional(),
    id: z.string().optional(),
  })
  .strict()
  .describe("Parameters that define the network watcher resource");

const tagsBodySchema = z
  .object({ tags: z.record(z.string(), z.string()).optional() })
  .strict()
  .describe("Parameters supplied to update network watcher tags");

const targetResourceBodySchema = z
  .object({ targetResourceId: z.string().min(1) })
  .strict()
  .describe("Target resource identifier");

const availableProvidersBodySchema = z
  .object({
    azureLocations: z.array(z.string()).optional(),
    city: z.string().optional(),
    country: z.string().optional(),
    state: z.string().optional(),
  })
  .strict()
  .describe("Constraints that determine the list of available Internet service providers");

const azureReachabilityBodySchema = z
  .object({
    providerLocation: z
      .object({
        country: z.string().min(1),
        state: z.string().optional(),
        city: z.string().optional(),
      })
      .strict(),
    startTime: z.string().min(1),
    endTime: z.string().min(1),
    azureLocations: z.array(z.string()).optional(),
    providers: z.array(z.string()).optional(),
  })
  .strict()
  .describe("Geographic and time constraints for the Azure reachability report");

const trafficAnalyticsSchema = z
  .object({
    networkWatcherFlowAnalyticsConfiguration: z
      .object({
        enabled: z.boolean(),
        workspaceId: z.string().min(1),
        workspaceRegion: z.string().min(1),
        workspaceResourceId: z.string().min(1),
      })
      .strict(),
  })
  .strict();

const flowLogInformationBodySchema = z
  .object({
    targetResourceId: z.string().min(1),
    properties: z
      .object({
        storageId: z.string().min(1),
        enabled: z.boolean(),
        retentionPolicy: z
          .object({ days: z.number().int().optional(), enabled: z.boolean().optional() })
          .strict()
          .optional(),
      })
      .strict(),
    flowAnalyticsConfiguration: trafficAnalyticsSchema.optional(),
  })
  .strict()
  .describe("Information on the configuration of flow log and traffic analytics");

const connectivityBodySchema = z
  .object({
    source: z.object({ resourceId: z.string().min(1), port: z.number().int().optional() }).strict(),
    destination: z
      .object({
        address: z.string().optional(),
        port: z.number().int().optional(),
        resourceId: z.string().optional(),
      })
      .strict(),
    protocol: z.enum(["Tcp", "Http", "Https", "Icmp"]).optional(),
    protocolConfiguration: z.record(z.string(), z.unknown()).optional(),
  })
  .strict()
  .describe("Parameters that determine how the connectivity check will be performed");

const ipFlowVerifyBodySchema = z
  .object({
    targetResourceId: z.string().min(1),
    direction: z.enum(["Inbound", "Outbound"]),
    protocol: z.enum(["TCP", "UDP"]),
    localPort: z.string().min(1),
    remotePort: z.string().min(1),
    localIPAddress: z.string().min(1),
    remoteIPAddress: z.string().min(1),
    targetNicResourceId: z.string().optional(),
  })
  .strict()
  .describe("Parameters that define the IP flow to be verified");

const diagnosticBodySchema = z
  .object({
    targetResourceId: z.string().min(1),
    queries: z.array(
      z
        .object({
          direction: z.enum(["Inbound", "Outbound"]),
          protocol: z.string().min(1),
          source: z.string().min(1),
          destination: z.string().min(1),
          destinationPort: z.string().min(1),
        })
        .strict()
    ),
  })
  .strict()
  .describe("Parameters to get network configuration diagnostic");

const nextHopBodySchema = z
  .object({
    targetResourceId: z.string().min(1),
    sourceIPAddress: z.string().min(1),
    destinationIPAddress: z.string().min(1),
    targetNicResourceId: z.string().optional(),
  })
  .strict()
  .describe("Parameters that define the source and destination endpoint");

const topologyBodySchema = z
  .object({
    targetResourceGroupName: z.string().optional(),
    targetVirtualNetwork: z.object({ id: z.string().optional() }).strict().optional(),
    targetSubnet: z.object({ id: z.string().optional() }).strict().optional(),
  })
  .strict()
  .describe("Parameters that define the representation of topology");

const troubleshootingBodySchema = z
  .object({
    targetResourceId: z.string().min(1),
    properties: z.object({ storageId: z.string().min(1), storagePath: z.string().min(1) }).strict(),
  })
  .strict()
  .describe("Parameters that define the resource to troubleshoot");

const connectionMonitorBodySchema = z
  .object({
    location: z.string().optional(),
    tags: z.record(z.string(), z.string()).optional(),
    properties: z
      .object({
        source: z.object({ resourceId: z.string().min(1), port: z.number().int().optional() }).strict(),
        destination: z
          .object({
            address: z.string().optional(),
            port: z.number().int().optional(),
            resourceId: z.string().optional(),
          })
          .strict(),
        autoStart: z.boolean().optional(),
        monitoringIntervalInSeconds: z.number().int().optional(),
      })
      .strict(),
  })
  .strict()
  .describe("Parameters that define the operation to create a connection monitor");

const packetCaptureBodySchema = z
  .object({
    properties: z
      .object({
        target: z.string().min(1),
        storageLocation: z
          .object({
            storageId: z.string().optional(),
            storagePath: z.string().optional(),
            filePath: z.string().optional(),
          })
          .strict(),
        bytesToCapturePerPacket: z.number().int().optional(),
        totalBytesPerSession: z.number().int().optional(),
        timeLimitInSeconds: z.number().int().optional(),
        filters: z
          .array(
            z
              .object({
                protocol: z.enum(["TCP", "UDP", "Any"]).optional(),
                localIPAddress: z.string().optional(),
                localPort: z.string().optional(),
                remoteIPAddress: z.string().optional(),
                remotePort: z.string().optional(),
              })
              .strict()
          )
          .optional(),
      })
      .strict(),
  })
  .strict()
  .describe("Parameters that define the create packet capture operation");

/** Extend a path-parameter shape with a `body` field typed by `body`. */
function withBody<Shape extends z.ZodRawShape, Body extends z.ZodTypeAny>(shape: Shape, body: Body) {
  return z.object({ ...shape, body }).strict();
}

const watcherBodyInput = withBody(watcherShape, watcherBodySchema);
const tagsBodyInput = withBody(watcherShape, tagsBodySchema);
const targetResourceBodyInput = withBody(watcherShape, targetResourceBodySchema);
const availableProvidersInput = withBody(watcherShape, availableProvidersBodySchema);
const azureReachabilityInput = withBody(watcherShape, azureReachabilityBodySchema);
const flowLogInformationInput = withBody(watcherShape, flowLogInformationBodySchema);
const connectivityInput = withBody(watcherShape, connectivityBodySchema);
const ipFlowVerifyInput = withBody(watcherShape, ipFlowVerifyBodySchema);
const diagnosticInput = withBody(watcherShape, diagnosticBodySchema);
const nextHopInput = withBody(watcherShape, nextHopBodySchema);
const topologyInput = withBody(watcherShape, topologyBodySchema);
const troubleshootingInput = withBody(watcherShape, troubleshootingBodySchema);
const connectionMonitorBodyInput = withBody(connectionMonitorShape, connectionMonitorBodySchema);
const packetCaptureBodyInput = withBody(packetCaptureShape, packetCaptureBodySchema);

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

const WATCHER_COLLECTION =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}";
const CONNECTION_MONITOR = `${WATCHER_COLLECTION}/connectionMonitors/{connectionMonitorName}`;
const PACKET_CAPTURE = `${WATCHER_COLLECTION}/packetCaptures/{packetCaptureName}`;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "network_watchers_list_all",
      description: "Gets all network watchers by subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers",
      operationId: "NetworkWatchers_ListAll",
      inputSchema: subscriptionScope,
      handler: (input) =>
        run(subscriptionScope, input, (parsed): Promise<NetworkWatcherListResult> =>
          client.networkWatchersListAll({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "network_watchers_list",
      description: "Gets all network watchers by resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers",
      operationId: "NetworkWatchers_List",
      inputSchema: resourceGroupScope,
      handler: (input) =>
        run(resourceGroupScope, input, (parsed): Promise<NetworkWatcherListResult> =>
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
      path: WATCHER_COLLECTION,
      operationId: "NetworkWatchers_Get",
      inputSchema: watcherScope,
      handler: (input) =>
        run(watcherScope, input, (parsed): Promise<NetworkWatcher> =>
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
      path: WATCHER_COLLECTION,
      operationId: "NetworkWatchers_CreateOrUpdate",
      inputSchema: watcherBodyInput,
      handler: (input) =>
        run(watcherBodyInput, input, (parsed): Promise<NetworkWatcher> =>
          client.networkWatchersCreateOrUpdate(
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
      name: "network_watchers_update_tags",
      description: "Updates a network watcher tags.",
      method: "PATCH",
      path: WATCHER_COLLECTION,
      operationId: "NetworkWatchers_UpdateTags",
      inputSchema: tagsBodyInput,
      handler: (input) =>
        run(tagsBodyInput, input, (parsed): Promise<NetworkWatcher> =>
          client.networkWatchersUpdateTags(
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
      name: "network_watchers_delete",
      description: "Deletes the specified network watcher resource.",
      method: "DELETE",
      path: WATCHER_COLLECTION,
      operationId: "NetworkWatchers_Delete",
      inputSchema: watcherScope,
      handler: (input) =>
        run(watcherScope, input, (parsed): Promise<void> =>
          client.networkWatchersDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkWatcherName: parsed.networkWatcherName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "network_watchers_list_available_providers",
      description: "Lists all available internet service providers for a specified Azure region.",
      method: "POST",
      path: `${WATCHER_COLLECTION}/availableProvidersList`,
      operationId: "NetworkWatchers_ListAvailableProviders",
      inputSchema: availableProvidersInput,
      handler: (input) =>
        run(availableProvidersInput, input, (parsed) =>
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
      path: `${WATCHER_COLLECTION}/azureReachabilityReport`,
      operationId: "NetworkWatchers_GetAzureReachabilityReport",
      inputSchema: azureReachabilityInput,
      handler: (input) =>
        run(azureReachabilityInput, input, (parsed) =>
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
      path: `${WATCHER_COLLECTION}/configureFlowLog`,
      operationId: "NetworkWatchers_SetFlowLogConfiguration",
      inputSchema: flowLogInformationInput,
      handler: (input) =>
        run(flowLogInformationInput, input, (parsed): Promise<FlowLogInformation> =>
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
      name: "network_watchers_get_flow_log_status",
      description: "Queries status of flow log and traffic analytics (optional) on a specified resource.",
      method: "POST",
      path: `${WATCHER_COLLECTION}/queryFlowLogStatus`,
      operationId: "NetworkWatchers_GetFlowLogStatus",
      inputSchema: targetResourceBodyInput,
      handler: (input) =>
        run(targetResourceBodyInput, input, (parsed): Promise<FlowLogInformation> =>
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
      name: "network_watchers_check_connectivity",
      description:
        "Verifies the possibility of establishing a direct TCP connection from a virtual machine to a given endpoint.",
      method: "POST",
      path: `${WATCHER_COLLECTION}/connectivityCheck`,
      operationId: "NetworkWatchers_CheckConnectivity",
      inputSchema: connectivityInput,
      handler: (input) =>
        run(connectivityInput, input, (parsed) =>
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
      path: `${WATCHER_COLLECTION}/ipFlowVerify`,
      operationId: "NetworkWatchers_VerifyIPFlow",
      inputSchema: ipFlowVerifyInput,
      handler: (input) =>
        run(ipFlowVerifyInput, input, (parsed) =>
          client.networkWatchersVerifyIpFlow(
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
      description: "Get network configuration diagnostic.",
      method: "POST",
      path: `${WATCHER_COLLECTION}/networkConfigurationDiagnostic`,
      operationId: "NetworkWatchers_GetNetworkConfigurationDiagnostic",
      inputSchema: diagnosticInput,
      handler: (input) =>
        run(diagnosticInput, input, (parsed) =>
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
      path: `${WATCHER_COLLECTION}/nextHop`,
      operationId: "NetworkWatchers_GetNextHop",
      inputSchema: nextHopInput,
      handler: (input) =>
        run(nextHopInput, input, (parsed) =>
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
      name: "network_watchers_get_troubleshooting_result",
      description: "Get the last completed troubleshooting result on a specified resource.",
      method: "POST",
      path: `${WATCHER_COLLECTION}/queryTroubleshootResult`,
      operationId: "NetworkWatchers_GetTroubleshootingResult",
      inputSchema: targetResourceBodyInput,
      handler: (input) =>
        run(targetResourceBodyInput, input, (parsed) =>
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
      path: `${WATCHER_COLLECTION}/securityGroupView`,
      operationId: "NetworkWatchers_GetVMSecurityRules",
      inputSchema: targetResourceBodyInput,
      handler: (input) =>
        run(targetResourceBodyInput, input, (parsed) =>
          client.networkWatchersGetVmSecurityRules(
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
      path: `${WATCHER_COLLECTION}/topology`,
      operationId: "NetworkWatchers_GetTopology",
      inputSchema: topologyInput,
      handler: (input) =>
        run(topologyInput, input, (parsed) =>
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
      path: `${WATCHER_COLLECTION}/troubleshoot`,
      operationId: "NetworkWatchers_GetTroubleshooting",
      inputSchema: troubleshootingInput,
      handler: (input) =>
        run(troubleshootingInput, input, (parsed) =>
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
    {
      name: "connection_monitors_list",
      description: "Lists all connection monitors for the specified Network Watcher.",
      method: "GET",
      path: `${WATCHER_COLLECTION}/connectionMonitors`,
      operationId: "ConnectionMonitors_List",
      inputSchema: watcherScope,
      handler: (input) =>
        run(watcherScope, input, (parsed) =>
          client.connectionMonitorsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkWatcherName: parsed.networkWatcherName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "connection_monitors_get",
      description: "Gets a connection monitor by name.",
      method: "GET",
      path: CONNECTION_MONITOR,
      operationId: "ConnectionMonitors_Get",
      inputSchema: connectionMonitorScope,
      handler: (input) =>
        run(connectionMonitorScope, input, (parsed) =>
          client.connectionMonitorsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkWatcherName: parsed.networkWatcherName,
            connectionMonitorName: parsed.connectionMonitorName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "connection_monitors_create_or_update",
      description: "Create or update a connection monitor.",
      method: "PUT",
      path: CONNECTION_MONITOR,
      operationId: "ConnectionMonitors_CreateOrUpdate",
      inputSchema: connectionMonitorBodyInput,
      handler: (input) =>
        run(connectionMonitorBodyInput, input, (parsed) =>
          client.connectionMonitorsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkWatcherName: parsed.networkWatcherName,
              connectionMonitorName: parsed.connectionMonitorName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "connection_monitors_delete",
      description: "Deletes the specified connection monitor.",
      method: "DELETE",
      path: CONNECTION_MONITOR,
      operationId: "ConnectionMonitors_Delete",
      inputSchema: connectionMonitorScope,
      handler: (input) =>
        run(connectionMonitorScope, input, (parsed): Promise<void> =>
          client.connectionMonitorsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkWatcherName: parsed.networkWatcherName,
            connectionMonitorName: parsed.connectionMonitorName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "connection_monitors_query",
      description: "Query a snapshot of the most recent connection states.",
      method: "POST",
      path: `${CONNECTION_MONITOR}/query`,
      operationId: "ConnectionMonitors_Query",
      inputSchema: connectionMonitorScope,
      handler: (input) =>
        run(connectionMonitorScope, input, (parsed) =>
          client.connectionMonitorsQuery({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkWatcherName: parsed.networkWatcherName,
            connectionMonitorName: parsed.connectionMonitorName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "connection_monitors_start",
      description: "Starts the specified connection monitor.",
      method: "POST",
      path: `${CONNECTION_MONITOR}/start`,
      operationId: "ConnectionMonitors_Start",
      inputSchema: connectionMonitorScope,
      handler: (input) =>
        run(connectionMonitorScope, input, (parsed): Promise<void> =>
          client.connectionMonitorsStart({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkWatcherName: parsed.networkWatcherName,
            connectionMonitorName: parsed.connectionMonitorName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "connection_monitors_stop",
      description: "Stops the specified connection monitor.",
      method: "POST",
      path: `${CONNECTION_MONITOR}/stop`,
      operationId: "ConnectionMonitors_Stop",
      inputSchema: connectionMonitorScope,
      handler: (input) =>
        run(connectionMonitorScope, input, (parsed): Promise<void> =>
          client.connectionMonitorsStop({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkWatcherName: parsed.networkWatcherName,
            connectionMonitorName: parsed.connectionMonitorName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "packet_captures_list",
      description: "Lists all packet capture sessions within the specified resource group.",
      method: "GET",
      path: `${WATCHER_COLLECTION}/packetCaptures`,
      operationId: "PacketCaptures_List",
      inputSchema: watcherScope,
      handler: (input) =>
        run(watcherScope, input, (parsed) =>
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
      path: PACKET_CAPTURE,
      operationId: "PacketCaptures_Get",
      inputSchema: packetCaptureScope,
      handler: (input) =>
        run(packetCaptureScope, input, (parsed) =>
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
      path: PACKET_CAPTURE,
      operationId: "PacketCaptures_Create",
      inputSchema: packetCaptureBodyInput,
      handler: (input) =>
        run(packetCaptureBodyInput, input, (parsed) =>
          client.packetCapturesCreate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkWatcherName: parsed.networkWatcherName,
              packetCaptureName: parsed.packetCaptureName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "packet_captures_delete",
      description: "Deletes the specified packet capture session.",
      method: "DELETE",
      path: PACKET_CAPTURE,
      operationId: "PacketCaptures_Delete",
      inputSchema: packetCaptureScope,
      handler: (input) =>
        run(packetCaptureScope, input, (parsed): Promise<void> =>
          client.packetCapturesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkWatcherName: parsed.networkWatcherName,
            packetCaptureName: parsed.packetCaptureName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "packet_captures_get_status",
      description: "Query the status of a running packet capture session.",
      method: "POST",
      path: `${PACKET_CAPTURE}/queryStatus`,
      operationId: "PacketCaptures_GetStatus",
      inputSchema: packetCaptureScope,
      handler: (input) =>
        run(packetCaptureScope, input, (parsed) =>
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
      path: `${PACKET_CAPTURE}/stop`,
      operationId: "PacketCaptures_Stop",
      inputSchema: packetCaptureScope,
      handler: (input) =>
        run(packetCaptureScope, input, (parsed): Promise<void> =>
          client.packetCapturesStop({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkWatcherName: parsed.networkWatcherName,
            packetCaptureName: parsed.packetCaptureName,
            apiVersion: parsed.apiVersion,
          })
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
