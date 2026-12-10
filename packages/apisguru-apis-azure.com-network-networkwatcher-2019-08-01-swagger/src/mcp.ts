import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AvailableProvidersList,
  type AzureReachabilityReport,
  type ConnectivityInformation,
  type FlowLogInformation,
  type NetworkConfigurationDiagnosticResponse,
  type NetworkWatcher,
  type NetworkWatcherListResult,
  type NextHopResult,
  type PacketCaptureListResult,
  type PacketCaptureQueryStatusResult,
  type PacketCaptureResult,
  type SecurityGroupViewResult,
  type Topology,
  type TroubleshootingResult,
  type VerificationIPFlowResult,
} from "./client";
import { assertSafePayload, encodeSegment, redactSecret } from "./security";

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

const SERVER_NAME = "apisguru-apis-azure.com-network-networkwatcher-2019-08-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Upper bound on a serialized MCP tool input (denial-of-service guard). */
export const MAX_MCP_INPUT_CHARS = 256 * 1024;

/** Upper bound on an individual MCP string field. */
export const MAX_MCP_STRING_LENGTH = 8192;

/** Upper bound on an MCP array field. */
export const MAX_MCP_ARRAY_LENGTH = 256;

const SUBSCRIPTION_WATCHERS = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers";
const WATCHERS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers";
const WATCHER = `${WATCHERS}/{networkWatcherName}`;
const CAPTURES = `${WATCHER}/packetCaptures`;
const CAPTURE = `${CAPTURES}/{packetCaptureName}`;

// ---------------------------------------------------------------------------
// Bounded primitive schemas (no backtracking regexes, so no ReDoS surface)
// ---------------------------------------------------------------------------

function pathSegment(label: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(512)
    .refine(
      (value) => {
        try {
          encodeSegment(value, label);
          return true;
        } catch {
          return false;
        }
      },
      { message: `${label} must be a single path segment without traversal sequences` }
    );
}

function boundedString(max = MAX_MCP_STRING_LENGTH): z.ZodString {
  return z.string().max(max);
}

// ---------------------------------------------------------------------------
// Shared parameter schemas
// ---------------------------------------------------------------------------

const apiVersionSchema = boundedString(64)
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-08-01");

const subscriptionIdSchema = pathSegment("subscriptionId").describe(
  "Subscription credentials that uniquely identify the Microsoft Azure subscription"
);

const resourceGroupNameSchema = pathSegment("resourceGroupName").describe("The name of the resource group");

const networkWatcherNameSchema = pathSegment("networkWatcherName").describe("The name of the network watcher");

const packetCaptureNameSchema = pathSegment("packetCaptureName").describe("The name of the packet capture session");

const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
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

const captureSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkWatcherName: networkWatcherNameSchema,
    packetCaptureName: packetCaptureNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

// ---------------------------------------------------------------------------
// Request body schemas (mirroring the OpenAPI definitions)
// ---------------------------------------------------------------------------

const directionSchema = z.enum(["Inbound", "Outbound"]).describe("The direction of the traffic");

const tagsBodySchema = z
  .object({ tags: z.record(boundedString(1024)).optional().describe("Resource tags") })
  .strict()
  .describe("Tags object for patch operations");

const networkWatcherBodySchema = z
  .object({
    id: boundedString(2048).optional(),
    location: boundedString(256).optional(),
    name: boundedString(256).optional(),
    tags: z.record(boundedString(1024)).optional(),
    type: boundedString(256).optional(),
    etag: boundedString(256).optional(),
    properties: z
      .object({
        provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Network watcher resource");

const availableProvidersListBodySchema = z
  .object({
    azureLocations: z
      .array(boundedString(256))
      .max(MAX_MCP_ARRAY_LENGTH)
      .optional()
      .describe("A list of Azure regions"),
    country: boundedString(256).optional().describe("The country for available providers list"),
    state: boundedString(256).optional().describe("The state for available providers list"),
    city: boundedString(256).optional().describe("The city or town for available providers list"),
  })
  .strict()
  .describe("Constraints that determine the list of available Internet service providers");

const azureReachabilityReportBodySchema = z
  .object({
    providerLocation: z
      .object({
        country: boundedString(256).min(1),
        state: boundedString(256).optional(),
        city: boundedString(256).optional(),
      })
      .strict(),
    startTime: boundedString(128).min(1).describe("The start time for the Azure reachability report"),
    endTime: boundedString(128).min(1).describe("The end time for the Azure reachability report"),
    azureLocations: z.array(boundedString(256)).max(MAX_MCP_ARRAY_LENGTH).optional(),
    providers: z.array(boundedString(256)).max(MAX_MCP_ARRAY_LENGTH).optional(),
  })
  .strict()
  .describe("Geographic and time constraints for Azure reachability report");

const flowLogInformationBodySchema = z
  .object({
    targetResourceId: boundedString(2048).min(1),
    properties: z
      .object({
        storageId: boundedString(2048).min(1),
        enabled: z.boolean(),
        retentionPolicy: z
          .object({ days: z.number().int().optional(), enabled: z.boolean().optional() })
          .strict()
          .optional(),
        format: z
          .object({ type: z.enum(["JSON"]).optional(), version: z.number().int().optional() })
          .strict()
          .optional(),
      })
      .strict(),
    flowAnalyticsConfiguration: z
      .object({
        networkWatcherFlowAnalyticsConfiguration: z
          .object({
            enabled: z.boolean(),
            workspaceId: boundedString(2048).optional(),
            workspaceRegion: boundedString(256).optional(),
            workspaceResourceId: boundedString(2048).optional(),
            trafficAnalyticsInterval: z.number().int().optional(),
          })
          .strict(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Information on the configuration of flow log and traffic analytics");

const connectivityBodySchema = z
  .object({
    source: z
      .object({ resourceId: boundedString(2048).min(1), port: z.number().int().optional() })
      .strict(),
    destination: z
      .object({
        address: boundedString(256).optional(),
        port: z.number().int().optional(),
        resourceId: boundedString(2048).optional(),
      })
      .strict(),
    protocol: z.enum(["Tcp", "Http", "Https", "Icmp"]).optional(),
    protocolConfiguration: z
      .object({
        HTTPConfiguration: z
          .object({
            method: z.enum(["Get"]).optional(),
            headers: z
              .array(
                z
                  .object({ name: boundedString(256).optional(), value: boundedString(1024).optional() })
                  .strict()
              )
              .max(MAX_MCP_ARRAY_LENGTH)
              .optional(),
            validStatusCodes: z.array(z.number().int()).max(MAX_MCP_ARRAY_LENGTH).optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Parameters that determine how the connectivity check will be performed");

const ipFlowVerifyBodySchema = z
  .object({
    targetResourceId: boundedString(2048).min(1),
    direction: directionSchema,
    protocol: z.enum(["TCP", "UDP"]),
    localPort: boundedString(64).min(1),
    remotePort: boundedString(64).min(1),
    localIPAddress: boundedString(64).min(1),
    remoteIPAddress: boundedString(64).min(1),
    targetNicResourceId: boundedString(2048).optional(),
  })
  .strict()
  .describe("Parameters that define the IP flow to be verified");

const networkConfigurationDiagnosticBodySchema = z
  .object({
    targetResourceId: boundedString(2048).min(1),
    profiles: z
      .array(
        z
          .object({
            direction: directionSchema,
            protocol: boundedString(64).min(1),
            source: boundedString(256).min(1),
            destination: boundedString(256).min(1),
            destinationPort: boundedString(64).min(1),
          })
          .strict()
      )
      .min(1)
      .max(MAX_MCP_ARRAY_LENGTH),
    verbosityLevel: z.enum(["Normal", "Minimum", "Full"]).optional(),
  })
  .strict()
  .describe("Parameters to get network configuration diagnostic");

const nextHopBodySchema = z
  .object({
    targetResourceId: boundedString(2048).min(1),
    sourceIPAddress: boundedString(64).min(1),
    destinationIPAddress: boundedString(64).min(1),
    targetNicResourceId: boundedString(2048).optional(),
  })
  .strict()
  .describe("Parameters that define the source and destination endpoint");

const packetCaptureBodySchema = z
  .object({
    properties: z
      .object({
        target: boundedString(2048)
          .min(1)
          .describe("The ID of the targeted resource, only VM is currently supported"),
        storageLocation: z
          .object({
            storageId: boundedString(2048).optional(),
            storagePath: boundedString(2048).optional(),
            filePath: boundedString(2048).optional(),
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
                localIPAddress: boundedString(64).optional(),
                localPort: boundedString(64).optional(),
                remoteIPAddress: boundedString(64).optional(),
                remotePort: boundedString(64).optional(),
              })
              .strict()
          )
          .max(MAX_MCP_ARRAY_LENGTH)
          .optional(),
      })
      .strict(),
  })
  .strict()
  .describe("Parameters that define the create packet capture operation");

const targetResourceIdBodySchema = z
  .object({ targetResourceId: boundedString(2048).min(1) })
  .strict()
  .describe("Parameters that reference a target resource by id");

const troubleshootingBodySchema = z
  .object({
    targetResourceId: boundedString(2048).min(1),
    properties: z
      .object({
        storageId: boundedString(2048)
          .min(1)
          .describe("The ID for the storage account to save the troubleshoot result"),
        storagePath: boundedString(2048)
          .min(1)
          .describe("The path to the blob to save the troubleshoot result in"),
      })
      .strict(),
  })
  .strict()
  .describe("Parameters that define the resource to troubleshoot");

const topologyBodySchema = z
  .object({
    targetResourceGroupName: boundedString(256).optional(),
    targetVirtualNetwork: z.object({ id: boundedString(2048).optional() }).strict().optional(),
    targetSubnet: z.object({ id: boundedString(2048).optional() }).strict().optional(),
  })
  .strict()
  .describe("Parameters that define the representation of topology");

// ---------------------------------------------------------------------------
// Result plumbing
// ---------------------------------------------------------------------------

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

function errorResult(error: unknown, secret?: string): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    const text = redactSecret(`Invalid input: ${detail.join("; ")}`, secret);
    return { content: [{ type: "text", text: text.slice(0, 2048) }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safe = redactSecret(message, secret).slice(0, 2048);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }],
    isError: true,
  };
}

function guardInput(input: unknown): string | null {
  if (typeof input === "string") {
    return input.length > MAX_MCP_INPUT_CHARS ? "MCP input too large" : null;
  }
  if (input === null || typeof input !== "object") {
    return null;
  }
  let serialized: string;
  try {
    serialized = JSON.stringify(input);
  } catch {
    return "MCP input is not serializable";
  }
  if (serialized.length > MAX_MCP_INPUT_CHARS) {
    return "MCP input too large";
  }
  try {
    assertSafePayload(input, "mcp input");
  } catch (error) {
    return error instanceof Error ? error.message : "MCP input rejected";
  }
  return null;
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const rejected = guardInput(input);
  if (rejected !== null) {
    return { content: [{ type: "text", text: rejected }], isError: true };
  }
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

// ---------------------------------------------------------------------------
// Tool catalogue
// ---------------------------------------------------------------------------

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "network_watchers_list_all",
      description: `Gets all network watchers by subscription from GET ${SUBSCRIPTION_WATCHERS}.`,
      method: "GET",
      path: SUBSCRIPTION_WATCHERS,
      operationId: "NetworkWatchers_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (p): Promise<NetworkWatcherListResult> =>
          client.networkWatchersListAll({ subscriptionId: p.subscriptionId, apiVersion: p.apiVersion })
        ),
    },
    {
      name: "network_watchers_list",
      description: `Gets all network watchers by resource group from GET ${WATCHERS}.`,
      method: "GET",
      path: WATCHERS,
      operationId: "NetworkWatchers_List",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (p): Promise<NetworkWatcherListResult> =>
          client.networkWatchersList({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "network_watchers_delete",
      description: `Deletes the specified network watcher resource from DELETE ${WATCHER}.`,
      method: "DELETE",
      path: WATCHER,
      operationId: "NetworkWatchers_Delete",
      inputSchema: watcherSchema,
      handler: (input) =>
        run(watcherSchema, input, async (p): Promise<void> =>
          client.networkWatchersDelete({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            networkWatcherName: p.networkWatcherName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "network_watchers_get",
      description: `Gets the specified network watcher by resource group from GET ${WATCHER}.`,
      method: "GET",
      path: WATCHER,
      operationId: "NetworkWatchers_Get",
      inputSchema: watcherSchema,
      handler: (input) =>
        run(watcherSchema, input, async (p): Promise<NetworkWatcher> =>
          client.networkWatchersGet({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            networkWatcherName: p.networkWatcherName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "network_watchers_update_tags",
      description: `Updates network watcher tags from PATCH ${WATCHER}.`,
      method: "PATCH",
      path: WATCHER,
      operationId: "NetworkWatchers_UpdateTags",
      inputSchema: watcherSchema.extend({ body: tagsBodySchema }).strict(),
      handler: (input) =>
        run(
          watcherSchema.extend({ body: tagsBodySchema }).strict(),
          input,
          async (p): Promise<NetworkWatcher> =>
            client.networkWatchersUpdateTags({
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              networkWatcherName: p.networkWatcherName,
              apiVersion: p.apiVersion,
              body: p.body,
            })
        ),
    },
    {
      name: "network_watchers_create_or_update",
      description: `Creates or updates a network watcher in the resource group from PUT ${WATCHER}.`,
      method: "PUT",
      path: WATCHER,
      operationId: "NetworkWatchers_CreateOrUpdate",
      inputSchema: watcherSchema.extend({ body: networkWatcherBodySchema }).strict(),
      handler: (input) =>
        run(
          watcherSchema.extend({ body: networkWatcherBodySchema }).strict(),
          input,
          async (p): Promise<NetworkWatcher> =>
            client.networkWatchersCreateOrUpdate({
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              networkWatcherName: p.networkWatcherName,
              apiVersion: p.apiVersion,
              body: p.body,
            })
        ),
    },
    {
      name: "network_watchers_list_available_providers",
      description: `Lists all available internet service providers for a specified Azure region from POST ${WATCHER}/availableProvidersList.`,
      method: "POST",
      path: `${WATCHER}/availableProvidersList`,
      operationId: "NetworkWatchers_ListAvailableProviders",
      inputSchema: watcherSchema.extend({ body: availableProvidersListBodySchema }).strict(),
      handler: (input) =>
        run(
          watcherSchema.extend({ body: availableProvidersListBodySchema }).strict(),
          input,
          async (p): Promise<AvailableProvidersList> =>
            client.networkWatchersListAvailableProviders({
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              networkWatcherName: p.networkWatcherName,
              apiVersion: p.apiVersion,
              body: p.body,
            })
        ),
    },
    {
      name: "network_watchers_get_azure_reachability_report",
      description: `Gets the relative latency score for internet service providers from a location to Azure regions from POST ${WATCHER}/azureReachabilityReport.`,
      method: "POST",
      path: `${WATCHER}/azureReachabilityReport`,
      operationId: "NetworkWatchers_GetAzureReachabilityReport",
      inputSchema: watcherSchema.extend({ body: azureReachabilityReportBodySchema }).strict(),
      handler: (input) =>
        run(
          watcherSchema.extend({ body: azureReachabilityReportBodySchema }).strict(),
          input,
          async (p): Promise<AzureReachabilityReport> =>
            client.networkWatchersGetAzureReachabilityReport({
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              networkWatcherName: p.networkWatcherName,
              apiVersion: p.apiVersion,
              body: p.body,
            })
        ),
    },
    {
      name: "network_watchers_set_flow_log_configuration",
      description: `Configures flow log and traffic analytics on a specified resource from POST ${WATCHER}/configureFlowLog.`,
      method: "POST",
      path: `${WATCHER}/configureFlowLog`,
      operationId: "NetworkWatchers_SetFlowLogConfiguration",
      inputSchema: watcherSchema.extend({ body: flowLogInformationBodySchema }).strict(),
      handler: (input) =>
        run(
          watcherSchema.extend({ body: flowLogInformationBodySchema }).strict(),
          input,
          async (p): Promise<FlowLogInformation> =>
            client.networkWatchersSetFlowLogConfiguration({
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              networkWatcherName: p.networkWatcherName,
              apiVersion: p.apiVersion,
              body: p.body,
            })
        ),
    },
    {
      name: "network_watchers_check_connectivity",
      description: `Verifies the possibility of establishing a direct TCP connection from a virtual machine to a given endpoint from POST ${WATCHER}/connectivityCheck.`,
      method: "POST",
      path: `${WATCHER}/connectivityCheck`,
      operationId: "NetworkWatchers_CheckConnectivity",
      inputSchema: watcherSchema.extend({ body: connectivityBodySchema }).strict(),
      handler: (input) =>
        run(
          watcherSchema.extend({ body: connectivityBodySchema }).strict(),
          input,
          async (p): Promise<ConnectivityInformation> =>
            client.networkWatchersCheckConnectivity({
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              networkWatcherName: p.networkWatcherName,
              apiVersion: p.apiVersion,
              body: p.body,
            })
        ),
    },
    {
      name: "network_watchers_verify_ip_flow",
      description: `Verifies the IP flow from the specified VM to a location given the currently configured NSG rules from POST ${WATCHER}/ipFlowVerify.`,
      method: "POST",
      path: `${WATCHER}/ipFlowVerify`,
      operationId: "NetworkWatchers_VerifyIPFlow",
      inputSchema: watcherSchema.extend({ body: ipFlowVerifyBodySchema }).strict(),
      handler: (input) =>
        run(
          watcherSchema.extend({ body: ipFlowVerifyBodySchema }).strict(),
          input,
          async (p): Promise<VerificationIPFlowResult> =>
            client.networkWatchersVerifyIPFlow({
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              networkWatcherName: p.networkWatcherName,
              apiVersion: p.apiVersion,
              body: p.body,
            })
        ),
    },
    {
      name: "network_watchers_get_network_configuration_diagnostic",
      description: `Gets network configuration diagnostic data to understand and debug network behavior from POST ${WATCHER}/networkConfigurationDiagnostic.`,
      method: "POST",
      path: `${WATCHER}/networkConfigurationDiagnostic`,
      operationId: "NetworkWatchers_GetNetworkConfigurationDiagnostic",
      inputSchema: watcherSchema.extend({ body: networkConfigurationDiagnosticBodySchema }).strict(),
      handler: (input) =>
        run(
          watcherSchema.extend({ body: networkConfigurationDiagnosticBodySchema }).strict(),
          input,
          async (p): Promise<NetworkConfigurationDiagnosticResponse> =>
            client.networkWatchersGetNetworkConfigurationDiagnostic({
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              networkWatcherName: p.networkWatcherName,
              apiVersion: p.apiVersion,
              body: p.body,
            })
        ),
    },
    {
      name: "network_watchers_get_next_hop",
      description: `Gets the next hop from the specified VM from POST ${WATCHER}/nextHop.`,
      method: "POST",
      path: `${WATCHER}/nextHop`,
      operationId: "NetworkWatchers_GetNextHop",
      inputSchema: watcherSchema.extend({ body: nextHopBodySchema }).strict(),
      handler: (input) =>
        run(
          watcherSchema.extend({ body: nextHopBodySchema }).strict(),
          input,
          async (p): Promise<NextHopResult> =>
            client.networkWatchersGetNextHop({
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              networkWatcherName: p.networkWatcherName,
              apiVersion: p.apiVersion,
              body: p.body,
            })
        ),
    },
    {
      name: "packet_captures_list",
      description: `Lists all packet capture sessions within the specified resource group from GET ${CAPTURES}.`,
      method: "GET",
      path: CAPTURES,
      operationId: "PacketCaptures_List",
      inputSchema: watcherSchema,
      handler: (input) =>
        run(watcherSchema, input, async (p): Promise<PacketCaptureListResult> =>
          client.packetCapturesList({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            networkWatcherName: p.networkWatcherName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "packet_captures_delete",
      description: `Deletes the specified packet capture session from DELETE ${CAPTURE}.`,
      method: "DELETE",
      path: CAPTURE,
      operationId: "PacketCaptures_Delete",
      inputSchema: captureSchema,
      handler: (input) =>
        run(captureSchema, input, async (p): Promise<void> =>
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
      name: "packet_captures_get",
      description: `Gets a packet capture session by name from GET ${CAPTURE}.`,
      method: "GET",
      path: CAPTURE,
      operationId: "PacketCaptures_Get",
      inputSchema: captureSchema,
      handler: (input) =>
        run(captureSchema, input, async (p): Promise<PacketCaptureResult> =>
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
      description: `Creates and starts a packet capture on the specified VM from PUT ${CAPTURE}.`,
      method: "PUT",
      path: CAPTURE,
      operationId: "PacketCaptures_Create",
      inputSchema: captureSchema.extend({ body: packetCaptureBodySchema }).strict(),
      handler: (input) =>
        run(
          captureSchema.extend({ body: packetCaptureBodySchema }).strict(),
          input,
          async (p): Promise<PacketCaptureResult> =>
            client.packetCapturesCreate({
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              networkWatcherName: p.networkWatcherName,
              packetCaptureName: p.packetCaptureName,
              apiVersion: p.apiVersion,
              body: p.body,
            })
        ),
    },
    {
      name: "packet_captures_get_status",
      description: `Queries the status of a running packet capture session from POST ${CAPTURE}/queryStatus.`,
      method: "POST",
      path: `${CAPTURE}/queryStatus`,
      operationId: "PacketCaptures_GetStatus",
      inputSchema: captureSchema,
      handler: (input) =>
        run(captureSchema, input, async (p): Promise<PacketCaptureQueryStatusResult> =>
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
      description: `Stops a specified packet capture session from POST ${CAPTURE}/stop.`,
      method: "POST",
      path: `${CAPTURE}/stop`,
      operationId: "PacketCaptures_Stop",
      inputSchema: captureSchema,
      handler: (input) =>
        run(captureSchema, input, async (p): Promise<void> =>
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
      description: `Queries status of flow log and traffic analytics on a specified resource from POST ${WATCHER}/queryFlowLogStatus.`,
      method: "POST",
      path: `${WATCHER}/queryFlowLogStatus`,
      operationId: "NetworkWatchers_GetFlowLogStatus",
      inputSchema: watcherSchema.extend({ body: targetResourceIdBodySchema }).strict(),
      handler: (input) =>
        run(
          watcherSchema.extend({ body: targetResourceIdBodySchema }).strict(),
          input,
          async (p): Promise<FlowLogInformation> =>
            client.networkWatchersGetFlowLogStatus({
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              networkWatcherName: p.networkWatcherName,
              apiVersion: p.apiVersion,
              body: p.body,
            })
        ),
    },
    {
      name: "network_watchers_get_troubleshooting_result",
      description: `Gets the last completed troubleshooting result on a specified resource from POST ${WATCHER}/queryTroubleshootResult.`,
      method: "POST",
      path: `${WATCHER}/queryTroubleshootResult`,
      operationId: "NetworkWatchers_GetTroubleshootingResult",
      inputSchema: watcherSchema.extend({ body: targetResourceIdBodySchema }).strict(),
      handler: (input) =>
        run(
          watcherSchema.extend({ body: targetResourceIdBodySchema }).strict(),
          input,
          async (p): Promise<TroubleshootingResult> =>
            client.networkWatchersGetTroubleshootingResult({
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              networkWatcherName: p.networkWatcherName,
              apiVersion: p.apiVersion,
              body: p.body,
            })
        ),
    },
    {
      name: "network_watchers_get_vm_security_rules",
      description: `Gets the configured and effective security group rules on the specified VM from POST ${WATCHER}/securityGroupView.`,
      method: "POST",
      path: `${WATCHER}/securityGroupView`,
      operationId: "NetworkWatchers_GetVMSecurityRules",
      inputSchema: watcherSchema.extend({ body: targetResourceIdBodySchema }).strict(),
      handler: (input) =>
        run(
          watcherSchema.extend({ body: targetResourceIdBodySchema }).strict(),
          input,
          async (p): Promise<SecurityGroupViewResult> =>
            client.networkWatchersGetVMSecurityRules({
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              networkWatcherName: p.networkWatcherName,
              apiVersion: p.apiVersion,
              body: p.body,
            })
        ),
    },
    {
      name: "network_watchers_get_topology",
      description: `Gets the current network topology by resource group from POST ${WATCHER}/topology.`,
      method: "POST",
      path: `${WATCHER}/topology`,
      operationId: "NetworkWatchers_GetTopology",
      inputSchema: watcherSchema.extend({ body: topologyBodySchema }).strict(),
      handler: (input) =>
        run(
          watcherSchema.extend({ body: topologyBodySchema }).strict(),
          input,
          async (p): Promise<Topology> =>
            client.networkWatchersGetTopology({
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              networkWatcherName: p.networkWatcherName,
              apiVersion: p.apiVersion,
              body: p.body,
            })
        ),
    },
    {
      name: "network_watchers_get_troubleshooting",
      description: `Initiates troubleshooting on a specified resource from POST ${WATCHER}/troubleshoot.`,
      method: "POST",
      path: `${WATCHER}/troubleshoot`,
      operationId: "NetworkWatchers_GetTroubleshooting",
      inputSchema: watcherSchema.extend({ body: troubleshootingBodySchema }).strict(),
      handler: (input) =>
        run(
          watcherSchema.extend({ body: troubleshootingBodySchema }).strict(),
          input,
          async (p): Promise<TroubleshootingResult> =>
            client.networkWatchersGetTroubleshooting({
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              networkWatcherName: p.networkWatcherName,
              apiVersion: p.apiVersion,
              body: p.body,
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
        return { content: [{ type: "text", text: `Unknown tool: ${name.slice(0, 128)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
