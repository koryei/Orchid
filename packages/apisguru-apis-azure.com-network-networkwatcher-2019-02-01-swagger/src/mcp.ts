import { z } from "zod";
import { NetworkWatcherClient, SDK_ENDPOINTS, type ClientOptions } from "./client.js";

const FIELDS: Record<string, z.ZodString> = {
  subscriptionId: z.string().min(1).describe("The Azure subscription ID."),
  resourceGroupName: z.string().min(1).describe("The name of the resource group."),
  networkWatcherName: z.string().min(1).describe("The name of the network watcher resource."),
  connectionMonitorName: z.string().min(1).describe("The name of the connection monitor."),
  packetCaptureName: z.string().min(1).describe("The name of the packet capture session."),
};

const jsonObject = z.record(z.string(), z.unknown()).describe("JSON request payload for this operation.");

const BODY_SCHEMAS: Record<string, z.ZodType<unknown>> = {
  NetworkWatchers_UpdateTags: z
    .object({ tags: z.record(z.string(), z.string()).optional().describe("Resource tags.") })
    .strict(),
  ConnectionMonitors_CreateOrUpdate: z.object({
    location: z.string().optional(),
    tags: z.record(z.string(), z.string()).optional(),
    properties: z.record(z.string(), z.unknown()).describe("Parameters that define the connection monitor."),
  }),
  PacketCaptures_Create: z.object({
    properties: z.record(z.string(), z.unknown()).describe("Parameters that define the create packet capture operation."),
  }),
};

const BODY_METHODS: readonly string[] = ["POST", "PUT", "PATCH"];

function buildSchema(template: string, operationId: string, method: string) {
  const shape: z.ZodRawShape = {};
  for (const match of template.matchAll(/\{(\w+)\}/g)) {
    const key = match[1] ?? "";
    const field = FIELDS[key];
    if (field) {
      shape[key] = field;
    }
  }
  const special = BODY_SCHEMAS[operationId];
  if (special) {
    shape["body"] = special;
  } else if (BODY_METHODS.includes(method)) {
    shape["body"] = jsonObject.optional();
  }
  return z.object(shape).strict();
}

type InputSchema = ReturnType<typeof buildSchema>;

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: InputSchema;
  readonly handler: (input: Record<string, unknown>) => Promise<unknown>;
}

function toolName(operationId: string): string {
  return operationId
    .split("_")
    .map((part) => part.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase())
    .join("_");
}

function describeOperation(method: string, template: string, operationId: string): string {
  const words = operationId.replace(/_/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
  return `${words} (${method} ${template})`;
}

const SCHEMAS = new Map<string, InputSchema>();
for (const entry of SDK_ENDPOINTS) {
  SCHEMAS.set(entry.operationId, buildSchema(entry.path, entry.operationId, entry.method));
}

function schemaFor(operationId: string): InputSchema {
  const found = SCHEMAS.get(operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return found;
}

export const NetworkWatchersListAllInput = schemaFor("NetworkWatchers_ListAll");
export const NetworkWatchersListInput = schemaFor("NetworkWatchers_List");
export const NetworkWatchersDeleteInput = schemaFor("NetworkWatchers_Delete");
export const NetworkWatchersGetInput = schemaFor("NetworkWatchers_Get");
export const NetworkWatchersUpdateTagsInput = schemaFor("NetworkWatchers_UpdateTags");
export const NetworkWatchersCreateOrUpdateInput = schemaFor("NetworkWatchers_CreateOrUpdate");
export const NetworkWatchersListAvailableProvidersInput = schemaFor("NetworkWatchers_ListAvailableProviders");
export const NetworkWatchersGetAzureReachabilityReportInput = schemaFor("NetworkWatchers_GetAzureReachabilityReport");
export const NetworkWatchersSetFlowLogConfigurationInput = schemaFor("NetworkWatchers_SetFlowLogConfiguration");
export const ConnectionMonitorsListInput = schemaFor("ConnectionMonitors_List");
export const ConnectionMonitorsDeleteInput = schemaFor("ConnectionMonitors_Delete");
export const ConnectionMonitorsGetInput = schemaFor("ConnectionMonitors_Get");
export const ConnectionMonitorsCreateOrUpdateInput = schemaFor("ConnectionMonitors_CreateOrUpdate");
export const ConnectionMonitorsQueryInput = schemaFor("ConnectionMonitors_Query");
export const ConnectionMonitorsStartInput = schemaFor("ConnectionMonitors_Start");
export const ConnectionMonitorsStopInput = schemaFor("ConnectionMonitors_Stop");
export const NetworkWatchersCheckConnectivityInput = schemaFor("NetworkWatchers_CheckConnectivity");
export const NetworkWatchersVerifyIPFlowInput = schemaFor("NetworkWatchers_VerifyIPFlow");
export const NetworkWatchersGetNetworkConfigurationDiagnosticInput = schemaFor(
  "NetworkWatchers_GetNetworkConfigurationDiagnostic"
);
export const NetworkWatchersGetNextHopInput = schemaFor("NetworkWatchers_GetNextHop");
export const PacketCapturesListInput = schemaFor("PacketCaptures_List");
export const PacketCapturesDeleteInput = schemaFor("PacketCaptures_Delete");
export const PacketCapturesGetInput = schemaFor("PacketCaptures_Get");
export const PacketCapturesCreateInput = schemaFor("PacketCaptures_Create");
export const PacketCapturesGetStatusInput = schemaFor("PacketCaptures_GetStatus");
export const PacketCapturesStopInput = schemaFor("PacketCaptures_Stop");
export const NetworkWatchersGetFlowLogStatusInput = schemaFor("NetworkWatchers_GetFlowLogStatus");
export const NetworkWatchersGetTroubleshootingResultInput = schemaFor("NetworkWatchers_GetTroubleshootingResult");
export const NetworkWatchersGetVMSecurityRulesInput = schemaFor("NetworkWatchers_GetVMSecurityRules");
export const NetworkWatchersGetTopologyInput = schemaFor("NetworkWatchers_GetTopology");
export const NetworkWatchersGetTroubleshootingInput = schemaFor("NetworkWatchers_GetTroubleshooting");

function buildTools(options: ClientOptions): McpTool[] {
  const client = new NetworkWatcherClient(options);
  return SDK_ENDPOINTS.map((entry) => {
    const inputSchema = schemaFor(entry.operationId);
    const keys = [...entry.path.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? "");
    return {
      name: toolName(entry.operationId),
      description: describeOperation(entry.method, entry.path, entry.operationId),
      method: entry.method,
      path: entry.path,
      operationId: entry.operationId,
      inputSchema,
      handler: async (input: Record<string, unknown>): Promise<unknown> => {
        const parsed = inputSchema.parse(input);
        const pathParams: Record<string, string> = {};
        for (const key of keys) {
          pathParams[key] = String(parsed[key]);
        }
        const result = await client.call(entry.method, entry.path, {
          pathParams,
          body: parsed["body"],
        });
        return entry.method === "DELETE" ? { accepted: true } : result;
      },
    };
  });
}

export function createTools(options: ClientOptions = {}): McpTool[] {
  return buildTools(options);
}

export const MCP_TOOLS: readonly McpTool[] = createTools();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
